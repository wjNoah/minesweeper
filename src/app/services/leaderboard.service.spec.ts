import { TestBed } from '@angular/core/testing';
import { LEADERBOARD_STORAGE_KEY, LeaderboardService } from './leaderboard.service';

const KEY = 'ABCDEFGHJKMNPQRSTUVW';

describe('LeaderboardService', () => {
  let service: LeaderboardService;
  let fetchMock: ReturnType<typeof vi.fn>;

  /** The next answer of the server. */
  function answer(status: number, body: unknown = null): void {
    fetchMock.mockResolvedValueOnce(
      new Response(body === null ? null : JSON.stringify(body), { status }),
    );
  }

  const lastCall = () => fetchMock.mock.calls.at(-1) as [string, RequestInit];

  beforeEach(() => {
    localStorage.clear();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    service = TestBed.inject(LeaderboardService);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('sends nothing before the player joins', () => {
    service.prepare('expert');
    expect(service.profile()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('joins with a nickname and keeps the key in this browser', async () => {
    answer(200, { nickname: 'Anna', key: KEY });
    expect(await service.join('  Anna ')).toBeNull();
    expect(JSON.parse(lastCall()[1].body as string)).toEqual({ nickname: 'Anna' });
    expect(service.profile()).toEqual({ nickname: 'Anna', key: KEY });
    expect(JSON.parse(localStorage.getItem(LEADERBOARD_STORAGE_KEY)!)).toEqual({
      nickname: 'Anna',
      key: KEY,
    });
  });

  it('checks the name before asking the server, and shows the server’s answer', async () => {
    expect(await service.join('x')).toContain('3 to 16');
    expect(fetchMock).not.toHaveBeenCalled();

    answer(409, { error: 'This name is taken. Please choose another one.' });
    expect(await service.join('Anna')).toBe('This name is taken. Please choose another one.');
    expect(service.profile()).toBeNull();
  });

  it('says so when the server can’t be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    expect(await service.join('Anna')).toContain("Can't reach");
  });

  it('uses a transfer code typed in any form', async () => {
    answer(200, { nickname: 'Anna' });
    expect(await service.useCode('abcd-efgh-jkmn-pqrs-tuvw')).toBeNull();
    expect(lastCall()[1].headers).toEqual({ Authorization: `Bearer ${KEY}` });
    expect(service.profile()).toEqual({ nickname: 'Anna', key: KEY });
    expect(await service.useCode('nope')).toContain('20 letters');
  });

  it('gets a seed for the next game and hands it out once', async () => {
    answer(200, { nickname: 'Anna', key: KEY });
    await service.join('Anna');
    answer(200, { id: 'g1', seed: 42, difficulty: 'expert' });
    service.prepare('expert');
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await Promise.resolve();

    expect(service.take('beginner')).toBeNull();
    service.prepare('expert');
    answer(200, { id: 'g2', seed: 7, difficulty: 'expert' });
    // A seed that arrives for an older game is not used for the next one.
    expect(service.take('expert')).toBeNull();
  });

  it('reports a game and keeps the result for the message under the board', async () => {
    answer(200, { nickname: 'Anna', key: KEY });
    await service.join('Anna');
    const result = { board: 'expert', ms: 95000, bestMs: 95000, newBest: true, rank: 3, total: 40 };
    answer(200, result);
    await service.submit(
      { id: 'g1', seed: 1, difficulty: 'expert' },
      { ms: 95000, safeArea: true, attempts: 1, noGuess: false, moves: [] },
    );
    expect(lastCall()[0]).toContain('/api/games/g1/finish');
    expect(service.lastResult()).toEqual({ state: 'ranked', result });

    answer(422, { error: 'This game could not be confirmed.' });
    await service.submit(
      { id: 'g2', seed: 1, difficulty: 'expert' },
      { ms: 1, safeArea: true, attempts: 1, noGuess: false, moves: [] },
    );
    expect(service.lastResult()).toEqual({
      state: 'failed',
      message: 'This game could not be confirmed.',
    });
  });

  it('forgets a profile the server no longer knows', async () => {
    answer(200, { nickname: 'Anna', key: KEY });
    await service.join('Anna');
    answer(401, { error: 'This transfer code is unknown.' });
    expect(await service.rename('Anna B')).toBe('This transfer code is unknown.');
    expect(service.profile()).toBeNull();
    expect(localStorage.getItem(LEADERBOARD_STORAGE_KEY)).toBeNull();
  });

  it('leave deletes the profile on the server and here', async () => {
    answer(200, { nickname: 'Anna', key: KEY });
    await service.join('Anna');
    answer(204);
    expect(await service.leave()).toBeNull();
    expect(lastCall()[1].method).toBe('DELETE');
    expect(service.profile()).toBeNull();
  });
});
