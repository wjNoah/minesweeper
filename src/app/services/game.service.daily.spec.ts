import { TestBed } from '@angular/core/testing';
import { DAILY, DailyPuzzle } from '../models/daily.model';
import { GameReport } from '../models/leaderboard.model';
import { DailyService } from './daily.service';
import { GameService } from './game.service';
import { LEADERBOARD_STORAGE_KEY, LeaderboardService } from './leaderboard.service';
import { generateDailyBoard, replayDaily } from './ranked-replay';

const SEED = 20261217;
const generated = generateDailyBoard(SEED);
const PUZZLE: DailyPuzzle = {
  day: 1,
  date: '2026-12-17',
  seed: SEED,
  attempts: generated.attempts,
  noGuess: generated.noGuess,
  nextAt: Date.now() + 24 * 60 * 60_000,
  you: { result: null, ms: null, streak: 0 },
};
const { row, col } = DAILY.start;

/** The daily board: everyone gets the same board, and the counted run passes the server. */
describe('GameService and the daily board', () => {
  let game: GameService;
  let daily: DailyService;
  let finish: ReturnType<typeof vi.spyOn>;

  function joinAs(nickname: string | null): void {
    localStorage.clear();
    if (nickname) {
      const profile = { nickname, key: 'ABCDEFGHJKMNPQRSTUVW' };
      localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(profile));
    }
  }

  function setUp(puzzle: DailyPuzzle): void {
    vi.useFakeTimers();
    daily = TestBed.inject(DailyService);
    vi.spyOn(daily, 'load').mockImplementation(async () => daily.puzzle.set(puzzle));
    vi.spyOn(daily, 'begin').mockImplementation(() => undefined);
    finish = vi.spyOn(daily, 'finish').mockResolvedValue();
    vi.spyOn(TestBed.inject(LeaderboardService), 'prepare').mockImplementation(() => undefined);
    game = TestBed.inject(GameService);
    game.startDaily();
  }

  /** Opens every safe cell, 50 ms apart. */
  function playToWin(): void {
    game.reveal(row, col);
    for (const cell of game.board().flat()) {
      if (!cell.hasMine && !game.board()[cell.row][cell.col].isRevealed) {
        vi.advanceTimersByTime(50);
        game.reveal(cell.row, cell.col);
      }
    }
    expect(game.status()).toBe('won');
  }

  const mines = () => game.board().map((cells) => cells.map((cell) => cell.hasMine));

  afterEach(() => vi.useRealTimers());

  describe('for a joined player', () => {
    beforeEach(() => {
      joinAs('Anna');
      setUp(PUZZLE);
    });

    it('sets up Intermediate with the start cell outlined, without best times', () => {
      expect(game.config()).toEqual({ rows: 16, cols: 16, mines: 40 });
      expect(game.hint()).toEqual({ kind: 'safe', row, col });
      expect(game.isNoGuess()).toBe(true);
      expect(game.bestTimeKey()).toBeNull();
      expect(game.gameMode()).toBe('normal');
    });

    it('starts only on the start cell, and allows no flags before', () => {
      game.reveal(0, 0);
      game.toggleFlag(1, 1);
      expect(game.status()).toBe('ready');
      expect(game.board()[1][1].isFlagged).toBe(false);
    });

    it('gives everyone the board of the day, and uses the attempt', () => {
      game.reveal(row, col);
      expect(mines()).toEqual(generated.grid.map((cells) => cells.map((cell) => cell.hasMine)));
      expect(game.dailyRun()).toBe('counted');
      expect(daily.begin).toHaveBeenCalledOnce();
    });

    it('sends a won run that the server accepts', () => {
      playToWin();
      const [won, report] = finish.mock.calls[0] as [boolean, GameReport];
      expect(won).toBe(true);
      expect(replayDaily(PUZZLE, report)).toMatchObject({ ok: true });
    });

    it('sends a lost run too, so the streak ends', () => {
      game.reveal(row, col);
      const mine = game
        .board()
        .flat()
        .find((cell) => cell.hasMine)!;
      game.reveal(mine.row, mine.col);
      expect(finish).toHaveBeenCalledWith(false, expect.anything());
    });

    it('gives no hints during the daily', () => {
      game.reveal(row, col);
      game.showHint();
      expect(game.hint()).toBeNull();
    });

    it('is left by picking another difficulty', () => {
      game.setDifficulty('beginner');
      expect(game.daily()).toBe(false);
      expect(game.hint()).toBeNull();
    });
  });

  it('makes a second run practice, which sends nothing', () => {
    joinAs('Anna');
    setUp({ ...PUZZLE, you: { result: 'won', ms: 5000, streak: 1 } });
    const submit = vi.spyOn(TestBed.inject(LeaderboardService), 'submit');
    playToWin();
    expect(game.dailyRun()).toBe('practice');
    expect(daily.begin).not.toHaveBeenCalled();
    expect(finish).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  it('lets guests play the same board without sending anything', () => {
    joinAs(null);
    setUp({ ...PUZZLE, you: null });
    game.reveal(row, col);
    expect(game.dailyRun()).toBe('guest');
    expect(mines()).toEqual(generated.grid.map((cells) => cells.map((cell) => cell.hasMine)));
    expect(daily.begin).not.toHaveBeenCalled();
  });
});
