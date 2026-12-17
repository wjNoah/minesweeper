import { GameReport, RankedMove } from '../models/leaderboard.model';
import { createEmptyBoard, Grid, isWon, revealCell } from './board-logic';
import { DAILY } from '../models/daily.model';
import {
  buildRankedMinefield,
  generateDailyBoard,
  parseGameReport,
  replayDaily,
  replayGame,
  seededRandom,
} from './ranked-replay';
import { generateNoGuessBoard } from './solver';

const SEED = 12345;

/** Opens every safe cell of a board one by one, 100 ms apart, like a careful player. */
function playToWin(grid: Grid, first: { row: number; col: number }): RankedMove[] {
  const moves: RankedMove[] = [['r', first.row, first.col, 0]];
  let board = revealCell(grid, first.row, first.col);
  for (const cell of grid.flat()) {
    if (!cell.hasMine && !board[cell.row][cell.col].isRevealed) {
      moves.push(['r', cell.row, cell.col, moves.length * 100]);
      board = revealCell(board, cell.row, cell.col);
    }
  }
  expect(isWon(board)).toBe(true);
  return moves;
}

function report(moves: RankedMove[], changes: Partial<GameReport> = {}): GameReport {
  const last = moves.at(-1)?.[3] ?? 0;
  return { ms: last + 20, safeArea: true, attempts: 1, noGuess: false, moves, ...changes };
}

const beginner = () => buildRankedMinefield(createEmptyBoard(9, 9), 10, 4, 4, SEED, 1, true);

describe('seededRandom', () => {
  it('gives the same numbers for the same seed, between 0 and 1', () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    const numbers = Array.from({ length: 100 }, () => a());
    expect(numbers).toEqual(Array.from({ length: 100 }, () => b()));
    expect(numbers.every((n) => n >= 0 && n < 1)).toBe(true);
    expect(seededRandom(8)()).not.toBe(seededRandom(7)());
  });
});

describe('buildRankedMinefield', () => {
  it('rebuilds a no-guessing board from the number of tries, without the solver', () => {
    const empty = createEmptyBoard(16, 30);
    const generated = generateNoGuessBoard(empty, 99, 8, 15, seededRandom(SEED));
    const rebuilt = buildRankedMinefield(empty, 99, 8, 15, SEED, generated.attempts, true);
    expect(rebuilt).toEqual(generated.grid);
  });
});

describe('replayGame', () => {
  it('accepts a real win and puts it on the right board', () => {
    const moves = playToWin(beginner(), { row: 4, col: 4 });
    const result = replayGame('beginner', SEED, report(moves));
    expect(result).toEqual({ ok: true, board: 'beginner', ms: moves.at(-1)![3] + 20 });
    expect(replayGame('beginner', SEED, report(moves, { noGuess: true }))).toMatchObject({
      board: 'beginner-ng',
    });
  });

  it('rejects the moves of a different board (another seed)', () => {
    const moves = playToWin(beginner(), { row: 4, col: 4 });
    expect(replayGame('beginner', SEED + 1, report(moves)).ok).toBe(false);
  });

  it('rejects a game that is not finished, or goes on after the end', () => {
    const moves = playToWin(beginner(), { row: 4, col: 4 });
    expect(replayGame('beginner', SEED, report(moves.slice(0, -1)))).toEqual({
      ok: false,
      reason: 'Not won',
    });
    const extra: RankedMove = ['r', 0, 0, moves.at(-1)![3] + 10];
    expect(replayGame('beginner', SEED, report([...moves, extra]))).toEqual({
      ok: false,
      reason: 'Moves after the end',
    });
  });

  it('rejects opening a mine', () => {
    const grid = beginner();
    const mine = grid.flat().find((cell) => cell.hasMine)!;
    const moves: RankedMove[] = [
      ['r', 4, 4, 0],
      ['r', mine.row, mine.col, 100],
    ];
    expect(replayGame('beginner', SEED, report(moves))).toEqual({
      ok: false,
      reason: 'Hit a mine',
    });
  });

  it('checks the times: in order, matching the clock, and humanly possible', () => {
    const moves = playToWin(beginner(), { row: 4, col: 4 });
    const swapped = [...moves];
    [swapped[1], swapped[2]] = [swapped[2], swapped[1]];
    expect(replayGame('beginner', SEED, report(swapped)).ok).toBe(false);

    const last = moves.at(-1)![3];
    expect(replayGame('beginner', SEED, report(moves, { ms: last + 5000 }))).toEqual({
      ok: false,
      reason: 'Time does not match the moves',
    });

    const instant = moves.map(([kind, row, col]) => [kind, row, col, 0] as RankedMove);
    expect(replayGame('beginner', SEED, report(instant, { ms: 50 }))).toEqual({
      ok: false,
      reason: 'Too fast',
    });
  });

  it('follows the game rules for flags: a flagged cell is not opened', () => {
    const grid = beginner();
    const moves = playToWin(grid, { row: 4, col: 4 });
    // A flag before the first click, and a click on it that does nothing, then removing it.
    const safe = grid.flat().find((cell) => !cell.hasMine && (cell.row !== 4 || cell.col !== 4))!;
    const withFlag: RankedMove[] = [
      ['f', safe.row, safe.col, 0],
      ['r', safe.row, safe.col, 0],
      ['f', safe.row, safe.col, 0],
      ...moves,
    ];
    expect(replayGame('beginner', SEED, report(withFlag)).ok).toBe(true);
  });

  it('rejects broken input', () => {
    const moves = playToWin(beginner(), { row: 4, col: 4 });
    const outside: RankedMove = ['r', 9, 0, 0];
    expect(replayGame('beginner', SEED, report([outside, ...moves])).ok).toBe(false);
    expect(replayGame('beginner', SEED, report(moves, { attempts: 0 })).ok).toBe(false);
    expect(replayGame('beginner', SEED, report([])).ok).toBe(false);
  });
});

describe('parseGameReport', () => {
  it('keeps a well-formed report and drops anything else', () => {
    const good = { ms: 5, safeArea: true, attempts: 1, noGuess: false, moves: [['r', 0, 0, 0]] };
    expect(parseGameReport(good)).toEqual(good);
    expect(parseGameReport({ ...good, ms: '5' })).toBeNull();
    expect(parseGameReport({ ...good, moves: [['r', 0]] })).toBeNull();
    expect(parseGameReport(null)).toBeNull();
  });
});

describe('daily board', () => {
  const generated = generateDailyBoard(SEED);
  const board = { seed: SEED, attempts: generated.attempts, noGuess: generated.noGuess };

  it('makes the same Intermediate board from the same seed, opening at the start cell', () => {
    expect(generateDailyBoard(SEED)).toEqual(generated);
    expect(generated.grid.length).toBe(16);
    expect(generated.grid.flat().filter((cell) => cell.hasMine)).toHaveLength(40);
    expect(generated.grid[DAILY.start.row][DAILY.start.col].adjacentMines).toBe(0);
    expect(generateDailyBoard(SEED + 1).grid).not.toEqual(generated.grid);
  });

  it('accepts a real run, using the server’s board and not what the game claims', () => {
    const moves = playToWin(generated.grid, DAILY.start);
    const claimed = report(moves, { attempts: 99, safeArea: false, noGuess: false });
    expect(replayDaily(board, claimed)).toMatchObject({ ok: true, ms: claimed.ms });
  });

  it('rejects a run that did not start on the start cell', () => {
    const moves = playToWin(generated.grid, { row: 0, col: 0 });
    expect(replayDaily(board, report(moves))).toMatchObject({ ok: false });
  });
});
