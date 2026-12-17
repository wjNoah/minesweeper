/**
 * The online leaderboard: an HTTP API next to the 1v1 relay, with its data in D1.
 *
 * A player is only a nickname and a secret key. The key is shown once as a transfer code;
 * the database keeps a SHA-256 hash of it, so a leaked database reveals no keys.
 *
 * Scores can't simply be sent in. Every ranked game gets its mines from a seed the server
 * picks, and after a win the game sends its moves. The server plays them again with the
 * game's own rules (src/app/services/ranked-replay.ts) and only then saves the time.
 */
import { PRESETS, PresetId } from '../../src/app/models/game.model';
import {
  checkNickname,
  CODE_ALPHABET,
  CODE_LENGTH,
  LeaderboardEntry,
  LeaderboardPage,
  normalizeTransferCode,
  RANKED_BOARDS,
  RankedBoard,
  RankResult,
} from '../../src/app/models/leaderboard.model';
import { parseGameReport, replayGame } from '../../src/app/services/ranked-replay';
import { routeDaily } from './daily';

export interface LeaderboardEnv {
  DB: D1Database;
  /** Optional, so the relay still runs locally without it. */
  LIMITER?: RateLimit;
  ALLOWED_ORIGINS: string;
  /** Makes the daily seeds. A secret, set with: npx wrangler@4 secret put DAILY_SECRET */
  DAILY_SECRET?: string;
}

/** How many places a leaderboard shows. */
export const PAGE_SIZE = 50;
/** Unplayed games are forgotten after a day; a reported game must be newer than this too. */
export const GAME_LIFETIME_MS = 24 * 60 * 60 * 1000;
/** The server's clock started when the seed was given out, a little before the game's. */
export const CLOCK_SLACK_MS = 2000;
/** Real reports are a few kilobytes. */
const MAX_BODY_CHARS = 64_000;

export interface Player {
  id: string;
  nickname: string;
}

/** An error the game shows to the player. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function handleLeaderboard(request: Request, env: LeaderboardEnv): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (!isAllowedOrigin(origin, env.ALLOWED_ORIGINS)) {
    return new Response('Forbidden', { status: 403 });
  }
  const cors = corsHeaders(origin!);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  try {
    if (env.LIMITER) {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      const { success } = await env.LIMITER.limit({ key: ip });
      if (!success) throw new ApiError(429, 'Too many requests. Wait a minute and try again.');
    }
    const result = await route(request, env);
    if (result === null) return new Response(null, { status: 204, headers: cors });
    return Response.json(result, { headers: cors });
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ error: error.message }, { status: error.status, headers: cors });
    }
    console.error('Leaderboard error', error);
    return Response.json(
      { error: 'The leaderboard is not available right now.' },
      { status: 500, headers: cors },
    );
  }
}

async function route(request: Request, env: LeaderboardEnv): Promise<unknown> {
  const { pathname } = new URL(request.url);
  const method = request.method;
  const db = env.DB;

  if (pathname === '/api/players' && method === 'POST') {
    return createPlayer(db, await readJson(request));
  }
  if (pathname === '/api/players/me') {
    const player = await authenticate(db, request);
    if (method === 'GET') return { nickname: player.nickname };
    if (method === 'PATCH') return renamePlayer(db, player, await readJson(request));
    if (method === 'DELETE') return deletePlayer(db, player);
  }
  if (pathname === '/api/games' && method === 'POST') {
    return startGame(db, await authenticate(db, request), await readJson(request));
  }
  const finish = pathname.match(/^\/api\/games\/([0-9a-f-]{36})\/finish$/);
  if (finish && method === 'POST') {
    return finishGame(db, await authenticate(db, request), finish[1], await readJson(request));
  }
  if (pathname.startsWith('/api/daily')) return routeDaily(request, env, pathname, method);
  const board = pathname.match(/^\/api\/leaderboard\/([a-z-]+)$/);
  if (board && method === 'GET') {
    const player = request.headers.has('Authorization') ? await authenticate(db, request) : null;
    return leaderboardPage(db, board[1], player);
  }
  throw new ApiError(404, 'Not found');
}

async function createPlayer(db: D1Database, body: unknown): Promise<unknown> {
  const nickname = nicknameFrom(body);
  const key = randomCode();
  const id = crypto.randomUUID();
  try {
    await db
      .prepare('INSERT INTO players (id, nickname, key_hash, created_at) VALUES (?, ?, ?, ?)')
      .bind(id, nickname, await hashKey(key), Date.now())
      .run();
  } catch (error) {
    throw nameTakenOr(error);
  }
  // The only time the key leaves the server. The game stores it and shows it as a transfer code.
  return { nickname, key };
}

async function renamePlayer(db: D1Database, player: Player, body: unknown): Promise<unknown> {
  const nickname = nicknameFrom(body);
  try {
    await db
      .prepare('UPDATE players SET nickname = ? WHERE id = ?')
      .bind(nickname, player.id)
      .run();
  } catch (error) {
    throw nameTakenOr(error);
  }
  return { nickname };
}

/** Removes the player and everything about them. */
async function deletePlayer(db: D1Database, player: Player): Promise<null> {
  await db.batch([
    db.prepare('DELETE FROM best_times WHERE player_id = ?').bind(player.id),
    db.prepare('DELETE FROM daily_results WHERE player_id = ?').bind(player.id),
    db.prepare('DELETE FROM games WHERE player_id = ?').bind(player.id),
    db.prepare('DELETE FROM players WHERE id = ?').bind(player.id),
  ]);
  return null;
}

/** A new ranked game: a fresh seed for its mines. */
async function startGame(db: D1Database, player: Player, body: unknown): Promise<unknown> {
  const difficulty = (body as { difficulty?: unknown } | null)?.difficulty;
  if (!PRESETS.some((preset) => preset.id === difficulty)) {
    throw new ApiError(400, 'Unknown difficulty.');
  }
  const id = crypto.randomUUID();
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const now = Date.now();
  await db.batch([
    db.prepare('DELETE FROM games WHERE issued_at < ?').bind(now - GAME_LIFETIME_MS),
    db
      .prepare(
        'INSERT INTO games (id, player_id, difficulty, seed, issued_at) VALUES (?, ?, ?, ?, ?)',
      )
      .bind(id, player.id, difficulty, seed, now),
  ]);
  return { id, seed, difficulty };
}

async function finishGame(
  db: D1Database,
  player: Player,
  gameId: string,
  body: unknown,
): Promise<RankResult> {
  // Each seed counts once: the game is removed before it is checked.
  const game = await db
    .prepare(
      'DELETE FROM games WHERE id = ? AND player_id = ? RETURNING difficulty, seed, issued_at',
    )
    .bind(gameId, player.id)
    .first<{ difficulty: PresetId; seed: number; issued_at: number }>();
  if (!game) throw new ApiError(404, 'This game is unknown or was already reported.');

  const report = parseGameReport(body);
  if (!report) throw new ApiError(400, 'Broken game report.');
  const now = Date.now();
  if (now - game.issued_at > GAME_LIFETIME_MS) throw new ApiError(410, 'This game is too old.');
  // The game can't have taken longer than the time since its seed was given out.
  if (report.ms > now - game.issued_at + CLOCK_SLACK_MS) {
    throw new ApiError(422, 'The time does not match the server clock.');
  }
  const replay = replayGame(game.difficulty, game.seed, report);
  if (!replay.ok) {
    console.log('Rejected game', gameId, replay.reason);
    throw new ApiError(422, 'This game could not be confirmed.');
  }

  const before = await bestOf(db, player.id, replay.board);
  await db
    .prepare(
      `INSERT INTO best_times (player_id, board, ms, achieved_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (player_id, board) DO UPDATE SET ms = excluded.ms, achieved_at = excluded.achieved_at
       WHERE excluded.ms < best_times.ms`,
    )
    .bind(player.id, replay.board, replay.ms, now)
    .run();
  const best = (await bestOf(db, player.id, replay.board))!;
  return {
    board: replay.board,
    ms: replay.ms,
    bestMs: best.ms,
    newBest: before === null || replay.ms < before.ms,
    rank: await rankOf(db, replay.board, best),
    total: await countOn(db, replay.board),
  };
}

async function leaderboardPage(
  db: D1Database,
  board: string,
  player: Player | null,
): Promise<LeaderboardPage> {
  if (!isRankedBoard(board)) throw new ApiError(404, 'Unknown leaderboard.');
  const { results } = await db
    .prepare(
      `SELECT p.nickname, b.ms FROM best_times b JOIN players p ON p.id = b.player_id
       WHERE b.board = ? ORDER BY b.ms, b.achieved_at LIMIT ?`,
    )
    .bind(board, PAGE_SIZE)
    .all<{ nickname: string; ms: number }>();
  const entries: LeaderboardEntry[] = results.map((row, index) => ({ rank: index + 1, ...row }));

  let you: LeaderboardEntry | null = null;
  const best = player ? await bestOf(db, player.id, board) : null;
  if (player && best) {
    you = { rank: await rankOf(db, board, best), nickname: player.nickname, ms: best.ms };
  }
  return { board, entries, you, total: await countOn(db, board) };
}

export async function authenticate(db: D1Database, request: Request): Promise<Player> {
  const header = request.headers.get('Authorization') ?? '';
  const key = normalizeTransferCode(header.replace(/^Bearer\s+/i, ''));
  const player = key
    ? await db
        .prepare('SELECT id, nickname FROM players WHERE key_hash = ?')
        .bind(await hashKey(key))
        .first<Player>()
    : null;
  if (!player) throw new ApiError(401, 'This transfer code is unknown.');
  return player;
}

interface Best {
  ms: number;
  achieved_at: number;
}

function bestOf(db: D1Database, playerId: string, board: RankedBoard): Promise<Best | null> {
  return db
    .prepare('SELECT ms, achieved_at FROM best_times WHERE player_id = ? AND board = ?')
    .bind(playerId, board)
    .first<Best>();
}

/** Place on the board: everyone faster, or as fast but earlier, is ahead. */
async function rankOf(db: D1Database, board: RankedBoard, best: Best): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS ahead FROM best_times
       WHERE board = ? AND (ms < ? OR (ms = ? AND achieved_at < ?))`,
    )
    .bind(board, best.ms, best.ms, best.achieved_at)
    .first<{ ahead: number }>();
  return (row?.ahead ?? 0) + 1;
}

async function countOn(db: D1Database, board: RankedBoard): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS total FROM best_times WHERE board = ?')
    .bind(board)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

function isRankedBoard(board: string): board is RankedBoard {
  return (RANKED_BOARDS as readonly string[]).includes(board);
}

function nicknameFrom(body: unknown): string {
  const raw = (body as { nickname?: unknown } | null)?.nickname;
  const checked = checkNickname(typeof raw === 'string' ? raw : '');
  if ('error' in checked) throw new ApiError(400, checked.error);
  return checked.nickname;
}

function nameTakenOr(error: unknown): unknown {
  return String(error).includes('UNIQUE') && String(error).includes('nickname')
    ? new ApiError(409, 'This name is taken. Please choose another one.')
    : error;
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) throw new ApiError(413, 'Request too big.');
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, 'Broken request.');
  }
}

/** A secret key in the transfer code alphabet, from the system's secure random numbers. */
function randomCode(): string {
  let code = '';
  while (code.length < CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(CODE_LENGTH))) {
      // 248 is the largest multiple of 31 below 256: skipping higher bytes keeps
      // every letter equally likely.
      if (byte < 248 && code.length < CODE_LENGTH) code += CODE_ALPHABET[byte % 31];
    }
  }
  return code;
}

async function hashKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    'Cache-Control': 'no-store',
  };
}

export function isAllowedOrigin(origin: string | null, allowed: string): boolean {
  return (
    origin !== null &&
    allowed
      .split(',')
      .map((entry) => entry.trim())
      .includes(origin)
  );
}
