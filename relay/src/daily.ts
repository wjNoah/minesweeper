/**
 * The daily board: the same Intermediate board for everyone, one attempt per player and day.
 *
 * Each day's seed is an HMAC of the date with DAILY_SECRET, so nobody can work out tomorrow's
 * board from the code. The first request of a day makes the board and stores how it was made.
 */
import {
  currentStreak,
  dailyDate,
  DailyPage,
  DailyPuzzle,
  DailyResult,
  DailyStatus,
  dayNumber,
  nextDailyAt,
} from '../../src/app/models/daily.model';
import { LeaderboardEntry } from '../../src/app/models/leaderboard.model';
import {
  DailyBoard,
  generateDailyBoard,
  parseGameReport,
  replayDaily,
} from '../../src/app/services/ranked-replay';
import {
  ApiError,
  authenticate,
  CLOCK_SLACK_MS,
  GAME_LIFETIME_MS,
  LeaderboardEnv,
  PAGE_SIZE,
  Player,
  readJson,
} from './leaderboard';

/** How far back a streak is counted. */
const STREAK_DAYS = 1000;

export async function routeDaily(
  request: Request,
  env: LeaderboardEnv,
  pathname: string,
  method: string,
): Promise<unknown> {
  const db = env.DB;
  const optionalPlayer = () =>
    request.headers.has('Authorization') ? authenticate(db, request) : Promise.resolve(null);

  if (pathname === '/api/daily' && method === 'GET') {
    return todaysPuzzle(env, await optionalPlayer());
  }
  if (pathname === '/api/daily/start' && method === 'POST') {
    return startRun(db, await authenticate(db, request), await readJson(request));
  }
  if (pathname === '/api/daily/finish' && method === 'POST') {
    return finishRun(db, await authenticate(db, request), await readJson(request));
  }
  const page = pathname.match(/^\/api\/daily\/(\d{1,6})$/);
  if (page && method === 'GET') {
    return dailyPage(db, Number(page[1]), await optionalPlayer());
  }
  throw new ApiError(404, 'Not found');
}

function today(now = Date.now()): { day: number; date: string } {
  const date = dailyDate(now);
  return { day: dayNumber(date), date };
}

async function todaysPuzzle(env: LeaderboardEnv, player: Player | null): Promise<DailyPuzzle> {
  const now = Date.now();
  const { day, date } = today(now);
  const board = await boardFor(env, day, date);
  return {
    day,
    date,
    seed: board.seed,
    attempts: board.attempts,
    noGuess: board.noGuess,
    nextAt: nextDailyAt(now),
    you: player ? await statusOf(env.DB, player, day) : null,
  };
}

/** The day's board, made and stored on the first request of the day. */
async function boardFor(env: LeaderboardEnv, day: number, date: string): Promise<DailyBoard> {
  const stored = await storedBoard(env.DB, day);
  if (stored) return stored;
  if (!env.DAILY_SECRET) throw new ApiError(503, 'The daily board is not set up yet.');

  const seed = await daySeed(env.DAILY_SECRET, date);
  const generated = generateDailyBoard(seed);
  const board = { seed, attempts: generated.attempts, noGuess: generated.noGuess };
  // Two first requests at once make the same board, so whichever is second changes nothing.
  await env.DB.prepare(
    'INSERT OR IGNORE INTO daily_boards (day, seed, attempts, no_guess) VALUES (?, ?, ?, ?)',
  )
    .bind(day, seed, board.attempts, board.noGuess ? 1 : 0)
    .run();
  return board;
}

async function storedBoard(db: D1Database, day: number): Promise<DailyBoard | null> {
  const row = await db
    .prepare('SELECT seed, attempts, no_guess FROM daily_boards WHERE day = ?')
    .bind(day)
    .first<{ seed: number; attempts: number; no_guess: number }>();
  return row ? { seed: row.seed, attempts: row.attempts, noGuess: row.no_guess === 1 } : null;
}

/** The first 4 bytes of HMAC-SHA256(secret, date): unknown until the secret is. */
async function daySeed(secret: string, date: string): Promise<number> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`daily:${date}`));
  return new DataView(mac).getUint32(0);
}

/** Uses up today's attempt. The run counts from now on, even if it is never finished. */
async function startRun(db: D1Database, player: Player, body: unknown): Promise<null> {
  const day = (body as { day?: unknown } | null)?.day;
  if (day !== today().day) {
    throw new ApiError(409, 'A new daily board has started. Load it first.');
  }
  const { meta } = await db
    .prepare(
      `INSERT INTO daily_results (day, player_id, started_at, result) VALUES (?, ?, ?, 'playing')
       ON CONFLICT DO NOTHING`,
    )
    .bind(day, player.id, Date.now())
    .run();
  if (meta.changes === 0) throw new ApiError(409, "You already played today's daily board.");
  return null;
}

async function finishRun(db: D1Database, player: Player, body: unknown): Promise<DailyResult> {
  const { day, result, report: rawReport } = (body ?? {}) as Record<string, unknown>;
  if (!Number.isInteger(day) || (result !== 'won' && result !== 'lost')) {
    throw new ApiError(400, 'Broken request.');
  }
  const run = await db
    .prepare(
      `SELECT started_at FROM daily_results WHERE day = ? AND player_id = ? AND result = 'playing'`,
    )
    .bind(day, player.id)
    .first<{ started_at: number }>();
  if (!run) throw new ApiError(404, 'There is no daily run to finish.');
  const now = Date.now();
  if (now - run.started_at > GAME_LIFETIME_MS) throw new ApiError(410, 'This run is too old.');

  let ms: number | null = null;
  if (result === 'won') {
    const report = parseGameReport(rawReport);
    if (!report) throw new ApiError(400, 'Broken game report.');
    if (report.ms > now - run.started_at + CLOCK_SLACK_MS) {
      throw new ApiError(422, 'The time does not match the server clock.');
    }
    const board = await storedBoard(db, day as number);
    const replay = board ? replayDaily(board, report) : null;
    if (!replay?.ok) {
      console.log('Rejected daily run', day, player.id, replay?.reason ?? 'No board');
      throw new ApiError(422, 'This run could not be confirmed.');
    }
    ms = replay.ms;
  }

  // "result = 'playing'" again, so two reports at once can't both count.
  const { meta } = await db
    .prepare(
      `UPDATE daily_results SET result = ?, ms = ?, finished_at = ?
       WHERE day = ? AND player_id = ? AND result = 'playing'`,
    )
    .bind(result, ms, now, day, player.id)
    .run();
  if (meta.changes === 0) throw new ApiError(409, 'This run was already reported.');

  return {
    day: day as number,
    result,
    ms,
    rank: ms === null ? null : await rankOf(db, day as number, ms, now),
    total: await winnersOn(db, day as number),
    streak: (await statusOf(db, player, today().day)).streak,
  };
}

async function dailyPage(db: D1Database, day: number, player: Player | null): Promise<DailyPage> {
  if (day < 1 || day > today().day) throw new ApiError(404, 'Unknown day.');
  const { results } = await db
    .prepare(
      `SELECT p.nickname, r.ms FROM daily_results r JOIN players p ON p.id = r.player_id
       WHERE r.day = ? AND r.result = 'won' ORDER BY r.ms, r.finished_at LIMIT ?`,
    )
    .bind(day, PAGE_SIZE)
    .all<{ nickname: string; ms: number }>();
  const entries: LeaderboardEntry[] = results.map((row, index) => ({ rank: index + 1, ...row }));

  let you: LeaderboardEntry | null = null;
  if (player) {
    const won = await db
      .prepare(
        `SELECT ms, finished_at FROM daily_results
         WHERE day = ? AND player_id = ? AND result = 'won'`,
      )
      .bind(day, player.id)
      .first<{ ms: number; finished_at: number }>();
    if (won) {
      const rank = await rankOf(db, day, won.ms, won.finished_at);
      you = { rank, nickname: player.nickname, ms: won.ms };
    }
  }
  return { day, entries, you, total: await winnersOn(db, day) };
}

/** Today's attempt and the streak of days won in a row. */
async function statusOf(db: D1Database, player: Player, day: number): Promise<DailyStatus> {
  const { results } = await db
    .prepare(
      `SELECT day, result, ms FROM daily_results
       WHERE player_id = ? AND day > ? ORDER BY day DESC`,
    )
    .bind(player.id, day - STREAK_DAYS)
    .all<{ day: number; result: 'playing' | 'won' | 'lost'; ms: number | null }>();
  const todays = results.find((row) => row.day === day);
  const won = new Set(results.filter((row) => row.result === 'won').map((row) => row.day));
  return {
    result: todays?.result ?? null,
    ms: todays?.ms ?? null,
    streak: currentStreak(won, day, todays?.result === 'lost'),
  };
}

/** Place on the day's board: everyone faster, or as fast but done earlier, is ahead. */
async function rankOf(
  db: D1Database,
  day: number,
  ms: number,
  finishedAt: number,
): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS ahead FROM daily_results
       WHERE day = ? AND result = 'won' AND (ms < ? OR (ms = ? AND finished_at < ?))`,
    )
    .bind(day, ms, ms, finishedAt)
    .first<{ ahead: number }>();
  return (row?.ahead ?? 0) + 1;
}

async function winnersOn(db: D1Database, day: number): Promise<number> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS total FROM daily_results WHERE day = ? AND result = 'won'`)
    .bind(day)
    .first<{ total: number }>();
  return row?.total ?? 0;
}
