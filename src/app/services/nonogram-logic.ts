import { Mark, MarkGrid, NonogramSize, Solution } from '../models/nonogram.model';

export type RandomFn = () => number;

/** A cell during solving: not known yet, part of the picture, or known to be empty. */
export type Known = 'unknown' | 'filled' | 'empty';

export interface NonogramClues {
  rows: number[][];
  cols: number[][];
}

/** A cell logic proves right now, or a mark the player got wrong. */
export interface NonogramHint {
  row: number;
  col: number;
  kind: 'fill' | 'cross' | 'wrong';
}

// ---------------------------------------------------------------------------
// Clues and checking
// ---------------------------------------------------------------------------

/** The lengths of the filled blocks in a line, for example [true, true, false, true] → [2, 1]. */
export function lineClue(line: readonly boolean[]): number[] {
  const clue: number[] = [];
  let run = 0;
  for (const filled of line) {
    if (filled) {
      run++;
    } else if (run > 0) {
      clue.push(run);
      run = 0;
    }
  }
  if (run > 0) clue.push(run);
  return clue;
}

export function column<T>(grid: readonly (readonly T[])[], col: number): T[] {
  return grid.map((row) => row[col]);
}

export function cluesFor(solution: Solution): NonogramClues {
  return {
    rows: solution.map((row) => lineClue(row)),
    cols: solution[0].map((_, col) => lineClue(column(solution, col))),
  };
}

/** True when the filled cells of a line form exactly the blocks the clue asks for. */
export function lineMatches(marks: readonly Mark[], clue: readonly number[]): boolean {
  const blocks = lineClue(marks.map((mark) => mark === 'filled'));
  return blocks.length === clue.length && blocks.every((length, i) => length === clue[i]);
}

/** Won when every row and column matches its clue. Crosses don't matter. */
export function isSolved(marks: MarkGrid, clues: NonogramClues): boolean {
  return (
    marks.every((row, r) => lineMatches(row, clues.rows[r])) &&
    clues.cols.every((clue, c) => lineMatches(column(marks, c), clue))
  );
}

export function countFilled(marks: MarkGrid): number {
  return marks.reduce((sum, row) => sum + row.filter((mark) => mark === 'filled').length, 0);
}

// ---------------------------------------------------------------------------
// Player moves (each returns a new grid)
// ---------------------------------------------------------------------------

export function createMarks({ rows, cols }: NonogramSize): Mark[][] {
  return Array.from({ length: rows }, () => Array<Mark>(cols).fill('empty'));
}

function setMark(marks: MarkGrid, row: number, col: number, mark: Mark): Mark[][] {
  return marks.map((line, r) =>
    r === row ? line.map((m, c) => (c === col ? mark : m)) : [...line],
  );
}

/** Fills an empty or crossed cell; a filled one is cleared again. */
export function toggleFill(marks: MarkGrid, row: number, col: number): Mark[][] {
  return setMark(marks, row, col, marks[row][col] === 'filled' ? 'empty' : 'filled');
}

/** Crosses an empty or filled cell; a crossed one is cleared again. */
export function toggleCross(marks: MarkGrid, row: number, col: number): Mark[][] {
  return setMark(marks, row, col, marks[row][col] === 'crossed' ? 'empty' : 'crossed');
}

/** After a win: every cell that is not filled gets a cross, so the picture stands out. */
export function crossTheRest(marks: MarkGrid): Mark[][] {
  return marks.map((row) => row.map((mark) => (mark === 'filled' ? 'filled' : 'crossed')));
}

// ---------------------------------------------------------------------------
// Line solver
// ---------------------------------------------------------------------------

/**
 * Everything one line's clue proves about its cells, given what is already known.
 * Returns null when the clue cannot fit at all (the known cells contradict it).
 *
 * How: fits[i][j] says whether blocks j… still fit into cells i…. Walking from the left
 * through every way the blocks can be placed, each cell remembers whether it was ever
 * inside a block and ever outside one. A cell that was only ever one of the two is proven.
 */
export function solveLine(clue: readonly number[], cells: readonly Known[]): Known[] | null {
  const n = cells.length;
  const k = clue.length;
  // A block of length len can start at i when none of its cells is known to be empty
  // and the cell right after it is not known to be filled.
  const canStart = (i: number, len: number): boolean => {
    if (i + len > n) return false;
    for (let c = i; c < i + len; c++) if (cells[c] === 'empty') return false;
    return i + len === n || cells[i + len] !== 'filled';
  };

  const fits: boolean[][] = Array.from({ length: n + 2 }, () => Array<boolean>(k + 1).fill(false));
  fits[n][k] = true;
  fits[n + 1][k] = true;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = k; j >= 0; j--) {
      const skip = cells[i] !== 'filled' && fits[i + 1][j];
      const place = j < k && canStart(i, clue[j]) && fits[i + clue[j] + 1][j + 1];
      fits[i][j] = skip || place;
    }
  }
  if (!fits[0][0]) return null;

  const canFill = Array<boolean>(n).fill(false);
  const canEmpty = Array<boolean>(n).fill(false);
  const reached: boolean[][] = Array.from({ length: n + 2 }, () =>
    Array<boolean>(k + 1).fill(false),
  );
  reached[0][0] = true;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= k; j++) {
      if (!reached[i][j]) continue;
      if (cells[i] !== 'filled' && fits[i + 1][j]) {
        canEmpty[i] = true;
        reached[i + 1][j] = true;
      }
      if (j < k && canStart(i, clue[j]) && fits[i + clue[j] + 1][j + 1]) {
        const end = i + clue[j];
        for (let c = i; c < end; c++) canFill[c] = true;
        if (end < n) canEmpty[end] = true;
        reached[Math.min(end + 1, n)][j + 1] = true;
      }
    }
  }

  return cells.map((cell, i) => {
    if (canFill[i] && !canEmpty[i]) return 'filled';
    if (canEmpty[i] && !canFill[i]) return 'empty';
    return cell;
  });
}

/**
 * Applies the line solver to rows and columns again and again until nothing changes.
 * Returns the known cells, or null when the grid contradicts the clues.
 */
export function solveByLines(
  clues: NonogramClues,
  start?: readonly (readonly Known[])[],
): Known[][] | null {
  const rows = clues.rows.length;
  const cols = clues.cols.length;
  const grid: Known[][] = start
    ? start.map((row) => [...row])
    : Array.from({ length: rows }, () => Array<Known>(cols).fill('unknown'));

  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < rows; r++) {
      const next = solveLine(clues.rows[r], grid[r]);
      if (!next) return null;
      for (let c = 0; c < cols; c++) {
        if (next[c] !== grid[r][c]) {
          grid[r][c] = next[c];
          changed = true;
        }
      }
    }
    for (let c = 0; c < cols; c++) {
      const next = solveLine(clues.cols[c], column(grid, c));
      if (!next) return null;
      for (let r = 0; r < rows; r++) {
        if (next[r] !== grid[r][c]) {
          grid[r][c] = next[r];
          changed = true;
        }
      }
    }
  }
  return grid;
}

/** True when line logic alone finds every cell: then there is exactly one solution, and no guessing. */
export function isSolvableByLogic(clues: NonogramClues): boolean {
  const grid = solveByLines(clues);
  return grid !== null && grid.every((row) => row.every((cell) => cell !== 'unknown'));
}

// ---------------------------------------------------------------------------
// Generating puzzles
// ---------------------------------------------------------------------------

export function randomSolution(
  { rows, cols }: NonogramSize,
  density: number,
  random: RandomFn,
): boolean[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => random() < density));
}

export interface GeneratedPuzzle {
  solution: boolean[][];
  /** False only if no puzzle without guessing was found in the time allowed. */
  noGuess: boolean;
}

/**
 * A random picture that logic alone can solve. Random grids with more filled cells are
 * easier to solve, so the density rises a little after every failed try. Empty rows or
 * columns are allowed: their clue is 0.
 */
export function generatePuzzle(
  size: NonogramSize,
  random: RandomFn,
  maxTries = 400,
): GeneratedPuzzle {
  let last = randomSolution(size, 0.6, random);
  for (let attempt = 0; attempt < maxTries; attempt++) {
    const density = Math.min(0.75, 0.55 + attempt * 0.002);
    last = randomSolution(size, density, random);
    if (isSolvableByLogic(cluesFor(last))) return { solution: last, noGuess: true };
  }
  return { solution: last, noGuess: false };
}

// ---------------------------------------------------------------------------
// Hints
// ---------------------------------------------------------------------------

/**
 * First a wrong mark, if there is one (a filled cell outside the picture, or a cross on it).
 * Otherwise the first cell that line logic proves from the player's correct marks.
 */
export function findNonogramHint(marks: MarkGrid, solution: Solution): NonogramHint | null {
  for (let r = 0; r < marks.length; r++) {
    for (let c = 0; c < marks[r].length; c++) {
      const mark = marks[r][c];
      if ((mark === 'filled' && !solution[r][c]) || (mark === 'crossed' && solution[r][c])) {
        return { row: r, col: c, kind: 'wrong' };
      }
    }
  }

  const start = marks.map((row) =>
    row.map((mark): Known =>
      mark === 'filled' ? 'filled' : mark === 'crossed' ? 'empty' : 'unknown',
    ),
  );
  const known = solveByLines(cluesFor(solution), start);
  if (!known) return null;
  // Prefer a cell to fill, as that is the move that moves the picture forward.
  for (const kind of ['fill', 'cross'] as const) {
    const wanted: Known = kind === 'fill' ? 'filled' : 'empty';
    for (let r = 0; r < marks.length; r++) {
      for (let c = 0; c < marks[r].length; c++) {
        if (start[r][c] === 'unknown' && known[r][c] === wanted) return { row: r, col: c, kind };
      }
    }
  }
  return null;
}
