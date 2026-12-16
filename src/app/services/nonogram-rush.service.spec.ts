import { TestBed } from '@angular/core/testing';
import { GameSwitchService } from './game-switch.service';
import { NonogramRushService, RUSH_STORAGE_KEY } from './nonogram-rush.service';
import { NonogramService } from './nonogram.service';

describe('NonogramRushService', () => {
  let rush: NonogramRushService;
  let game: NonogramService;

  /** Fills the picture of the current board, as a player would. */
  function solveBoard(): void {
    game.solution().forEach((row, r) =>
      row.forEach((filled, c) => {
        if (filled) game.fill(r, c);
      }),
    );
    TestBed.tick();
  }

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    TestBed.inject(GameSwitchService).game.set('nonogram');
    rush = TestBed.inject(NonogramRushService);
    game = TestBed.inject(NonogramService);
    rush.open();
  });

  afterEach(() => vi.useRealTimers());

  it('opens ready on a board of the chosen level, with the clock stopped', () => {
    rush.setLevel('normal');
    expect(rush.phase()).toBe('ready');
    expect(game.sizeId()).toBe('rush');
    expect(game.size()).toEqual({ rows: 7, cols: 7 });
  });

  it('Three boards: less time for each board, and a record for all three', () => {
    rush.start();
    expect(rush.secondsLeft()).toBe(60);

    vi.advanceTimersByTime(20_000);
    solveBoard();
    expect(rush.solved()).toBe(1);
    expect(rush.secondsLeft()).toBe(50);
    expect(game.status()).toBe('ready');

    vi.advanceTimersByTime(10_000);
    solveBoard();
    expect(rush.secondsLeft()).toBe(40);

    vi.advanceTimersByTime(5_000);
    solveBoard();
    expect(rush.phase()).toBe('finished');
    expect(rush.result()).toEqual({ won: true, solved: 3, seconds: 35, newRecord: true });
    expect(JSON.parse(localStorage.getItem(RUSH_STORAGE_KEY) ?? '{}')).toEqual({
      'three-easy': 35,
    });
  });

  it('Three boards ends when a board runs out of time, with no record', () => {
    rush.start();
    solveBoard();
    vi.advanceTimersByTime(50_000);
    expect(rush.phase()).toBe('finished');
    expect(rush.result()).toMatchObject({ won: false, solved: 1, newRecord: false });
    expect(rush.record()).toBeUndefined();
  });

  it('Endless goes on past three boards and counts them', () => {
    rush.setFormat('endless');
    rush.start();
    for (let i = 0; i < 5; i++) solveBoard();
    expect(rush.phase()).toBe('playing');
    expect(rush.secondsLeft()).toBe(20);

    vi.advanceTimersByTime(20_000);
    expect(rush.result()).toMatchObject({ won: false, solved: 5, newRecord: true });
    expect(rush.record()).toBe(5);
  });

  it('Time attack has one clock for the whole run', () => {
    rush.setFormat('timed');
    rush.start();
    expect(rush.secondsLeft()).toBe(120);
    vi.advanceTimersByTime(30_000);
    solveBoard();
    expect(rush.secondsLeft()).toBe(90);
    solveBoard();
    vi.advanceTimersByTime(90_000);
    expect(rush.result()).toMatchObject({ solved: 2, newRecord: true });
  });

  it('a worse run keeps the old record', () => {
    rush.setFormat('timed');
    rush.start();
    solveBoard();
    solveBoard();
    vi.advanceTimersByTime(120_000);
    rush.start();
    solveBoard();
    vi.advanceTimersByTime(120_000);
    expect(rush.result()?.newRecord).toBe(false);
    expect(rush.record()).toBe(2);
  });

  it('has no hints, and solved boards count for the quests', () => {
    rush.start();
    game.showHint();
    expect(game.hint()).toBeNull();
    expect(game.bestTimeKey()).toBeNull();
  });

  it('Stop ends a run without a result; leaving goes back to normal puzzles', () => {
    rush.start();
    rush.stop();
    expect(rush.phase()).toBe('ready');
    expect(rush.result()).toBeNull();
    vi.advanceTimersByTime(100_000);
    expect(rush.phase()).toBe('ready');

    rush.leave();
    expect(rush.active()).toBe(false);
  });

  it('switching to Minesweeper stops a run', () => {
    rush.start();
    TestBed.inject(GameSwitchService).game.set('minesweeper');
    TestBed.tick();
    expect(rush.phase()).toBe('ready');
  });

  it('records are deleted with the best times', () => {
    rush.setFormat('timed');
    rush.start();
    solveBoard();
    vi.advanceTimersByTime(120_000);
    rush.clearRecords();
    expect(rush.record()).toBeUndefined();
    expect(localStorage.getItem(RUSH_STORAGE_KEY)).toBe('{}');
  });
});
