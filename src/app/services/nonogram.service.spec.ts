import { TestBed } from '@angular/core/testing';
import { BestTimesService } from './best-times.service';
import { createMarks } from './nonogram-logic';
import { NonogramService } from './nonogram.service';
import { QuestService } from './quest.service';

/** '#' is part of the picture. Rows: 3, 2, 1 1, 2, 3 1 (the example from nonogram-logic.spec). */
const EXAMPLE = ['..###', '..##.', '#...#', '##...', '###.#'].map((row) =>
  [...row].map((ch) => ch === '#'),
);

describe('NonogramService', () => {
  let game: NonogramService;

  /** Starts a fresh 5×5 game on the example picture. */
  function startExample(): void {
    game.setSize('small');
    game.solution.set(EXAMPLE);
    game.marks.set(createMarks({ rows: 5, cols: 5 }));
  }

  /** Fills every cell of the picture, which wins the game. */
  function solve(): void {
    EXAMPLE.forEach((row, r) =>
      row.forEach((filled, c) => {
        if (filled && game.marks()[r][c] !== 'filled') game.fill(r, c);
      }),
    );
  }

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    game = TestBed.inject(NonogramService);
    startExample();
  });

  afterEach(() => vi.useRealTimers());

  it('starts with a puzzle that logic can solve, and an empty grid', () => {
    game.setSize('medium');
    expect(game.solution().length).toBe(10);
    expect(
      game
        .marks()
        .flat()
        .every((mark) => mark === 'empty'),
    ).toBe(true);
    expect(game.status()).toBe('ready');
    expect(game.mayNeedGuess()).toBe(false);
  });

  it('starts the timer with the first mark', () => {
    vi.advanceTimersByTime(5000);
    expect(game.elapsedSeconds()).toBe(0);

    game.cross(0, 0);
    expect(game.status()).toBe('playing');
    vi.advanceTimersByTime(3000);
    expect(game.elapsedSeconds()).toBe(3);
  });

  it('fills on click, or crosses while cross mode is on', () => {
    game.primaryAction(0, 2);
    expect(game.marks()[0][2]).toBe('filled');
    game.setCrossMode(true);
    game.primaryAction(0, 0);
    expect(game.marks()[0][0]).toBe('crossed');
    expect(game.filledCount()).toBe(1);
  });

  it('counts the cells of the picture from the clues', () => {
    expect(game.pictureCells()).toBe(13);
  });

  it('wins when every line matches, crosses the rest and stops the clock', () => {
    game.fill(0, 2);
    vi.advanceTimersByTime(42_000);
    solve();
    expect(game.status()).toBe('won');
    expect(game.elapsedSeconds()).toBe(42);
    expect(game.marks()[0][0]).toBe('crossed');

    vi.advanceTimersByTime(10_000);
    expect(game.elapsedSeconds()).toBe(42);
    game.fill(0, 0);
    expect(game.marks()[0][0]).toBe('crossed');
  });

  it('records the best time per size, and reports the win to the quests', () => {
    const record = vi.spyOn(TestBed.inject(QuestService), 'record');
    game.fill(0, 2);
    vi.advanceTimersByTime(30_000);
    solve();
    expect(TestBed.inject(BestTimesService).times()['nonogram-small']).toBe(30);
    expect(game.isNewBest()).toBe(true);
    expect(record).toHaveBeenCalledWith({
      type: 'nonogram-won',
      size: 'small',
      seconds: 30,
      hintsUsed: 0,
    });
  });

  it('a hint points at a cell, counts, and keeps the time out of the records', () => {
    game.showHint();
    expect(game.hint()?.kind).toBe('fill');
    expect(game.hintsUsed()).toBe(1);

    solve();
    expect(game.status()).toBe('won');
    expect(TestBed.inject(BestTimesService).times()['nonogram-small']).toBeUndefined();
  });

  it('a hint names a wrong mark, and goes away with the next move', () => {
    game.fill(0, 0);
    game.showHint();
    expect(game.hint()).toEqual({ row: 0, col: 0, kind: 'wrong' });
    game.fill(0, 0);
    expect(game.hint()).toBeNull();
  });

  it('Clear empties every cell and keeps the clock running', () => {
    game.fill(0, 2);
    game.cross(0, 0);
    expect(game.hasMarks()).toBe(true);
    vi.advanceTimersByTime(4000);
    game.clear();
    expect(game.hasMarks()).toBe(false);
    expect(game.status()).toBe('playing');
    vi.advanceTimersByTime(1000);
    expect(game.elapsedSeconds()).toBe(5);
  });

  it('custom sizes stay inside the limits and have no records', () => {
    game.setSize('custom', { rows: 2, cols: 50 });
    expect(game.size()).toEqual({ rows: 4, cols: 20 });
    expect(game.marks().length).toBe(4);
    expect(game.bestTimeKey()).toBeNull();
  });

  it('a new game resets the clock, the marks and the hints', () => {
    game.fill(0, 2);
    game.showHint();
    vi.advanceTimersByTime(5000);
    game.newGame();
    expect(game.status()).toBe('ready');
    expect(game.elapsedSeconds()).toBe(0);
    expect(game.hintsUsed()).toBe(0);
    expect(game.filledCount()).toBe(0);
  });
});
