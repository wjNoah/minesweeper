import { TestBed } from '@angular/core/testing';
import { DailyPuzzle } from '../models/daily.model';
import { GameReport } from '../models/leaderboard.model';
import { DailyService } from './daily.service';
import { LEADERBOARD_STORAGE_KEY } from './leaderboard.service';

const PUZZLE: DailyPuzzle = {
  day: 3,
  date: '2026-12-19',
  seed: 42,
  attempts: 2,
  noGuess: true,
  nextAt: Date.now() + 60 * 60_000,
  you: { result: null, ms: null, streak: 2 },
};
const REPORT: GameReport = { ms: 5000, safeArea: true, attempts: 2, noGuess: true, moves: [] };

describe('DailyService', () => {
  let daily: DailyService;
  let fetchMock: ReturnType<typeof vi.fn>;

  function answer(status: number, body: unknown = null): void {
    fetchMock.mockResolvedValueOnce(
      new Response(body === null ? null : JSON.stringify(body), { status }),
    );
  }

  const call = (index: number) => fetchMock.mock.calls[index] as [string, RequestInit];

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      LEADERBOARD_STORAGE_KEY,
      JSON.stringify({ nickname: 'Anna', key: 'ABCDEFGHJKMNPQRSTUVW' }),
    );
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    daily = TestBed.inject(DailyService);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('loads today’s board once, until the next one starts', async () => {
    answer(200, PUZZLE);
    await daily.load(false);
    await daily.load(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(call(0)[0]).toMatch(/\/api\/daily$/);
    expect(daily.puzzle()).toEqual(PUZZLE);
    expect(daily.counts()).toBe(true);
  });

  it('shows why the board could not be loaded', async () => {
    answer(503, { error: 'The daily board is not set up yet.' });
    await daily.load();
    expect(daily.error()).toBe('The daily board is not set up yet.');
    answer(503, { error: 'The daily board is not set up yet.' });
    await expect(daily.today()).rejects.toThrow('not set up');
  });

  it('uses the attempt, then sends the run and keeps the new streak', async () => {
    answer(200, PUZZLE);
    await daily.load();
    answer(204);
    daily.begin();
    expect(daily.counts()).toBe(false);
    expect(JSON.parse(call(1)[1].body as string)).toEqual({ day: 3 });

    const result = { day: 3, result: 'won', ms: 5000, rank: 1, total: 4, streak: 3 };
    answer(200, result);
    await daily.finish(true, REPORT);
    expect(JSON.parse(call(2)[1].body as string)).toEqual({
      day: 3,
      result: 'won',
      report: REPORT,
    });
    expect(daily.lastRun()).toEqual({ state: 'done', result });
    expect(daily.puzzle()?.you).toEqual({ result: 'won', ms: 5000, streak: 3 });
  });

  it('sends no moves for a lost run', async () => {
    answer(200, PUZZLE);
    await daily.load();
    answer(204);
    daily.begin();
    answer(200, { day: 3, result: 'lost', ms: null, rank: null, total: 4, streak: 0 });
    await daily.finish(false, REPORT);
    expect(JSON.parse(call(2)[1].body as string)).toEqual({ day: 3, result: 'lost' });
  });

  it('reports a run as not counted when the server refused its start', async () => {
    answer(200, PUZZLE);
    await daily.load();
    answer(409, { error: "You already played today's daily board." });
    daily.begin();
    await daily.finish(true, REPORT);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(daily.lastRun()).toEqual({
      state: 'failed',
      message: "You already played today's daily board.",
    });
  });

  it('lets a used attempt or a guest not count', async () => {
    answer(200, { ...PUZZLE, you: { result: 'lost', ms: null, streak: 0 } });
    await daily.load();
    expect(daily.counts()).toBe(false);

    answer(200, { ...PUZZLE, you: null });
    await daily.load();
    expect(daily.counts()).toBe(false);
  });
});
