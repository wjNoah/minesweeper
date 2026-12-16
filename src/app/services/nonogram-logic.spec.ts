import { Mark } from '../models/nonogram.model';
import {
  cluesFor,
  countFilled,
  createMarks,
  crossTheRest,
  findNonogramHint,
  generatePuzzle,
  isSolvableByLogic,
  isSolved,
  lineClue,
  lineMatches,
  solveByLines,
  solveLine,
  toggleCross,
  toggleFill,
} from './nonogram-logic';

/** '#' is part of the picture, '.' is not. */
function picture(...rows: string[]): boolean[][] {
  return rows.map((row) => [...row].map((ch) => ch === '#'));
}

/** '#' filled, 'x' crossed, '.' empty. */
function marks(...rows: string[]): Mark[][] {
  return rows.map((row) =>
    [...row].map((ch): Mark => (ch === '#' ? 'filled' : ch === 'x' ? 'crossed' : 'empty')),
  );
}

/** A seeded random source, so generated puzzles are the same on every run. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// The 5×5 puzzle from the screenshot: rows 3, 2, 1 1, 2, 3 1 and columns 3, 2, 2 1, 2, 1 1 1.
const EXAMPLE = picture('..###', '..##.', '#...#', '##...', '###.#');

describe('clues', () => {
  it('counts the blocks of a line in order', () => {
    expect(lineClue([true, true, false, true])).toEqual([2, 1]);
    expect(lineClue([false, true, true, true, false])).toEqual([3]);
    expect(lineClue([false, false])).toEqual([]);
    expect(lineClue([true, true, true])).toEqual([3]);
  });

  it('gives every row and column its clue', () => {
    expect(cluesFor(EXAMPLE)).toEqual({
      rows: [[3], [2], [1, 1], [2], [3, 1]],
      cols: [[3], [2], [2, 1], [2], [1, 1, 1]],
    });
  });
});

describe('solveLine', () => {
  const unknown = (n: number) => Array(n).fill('unknown');

  it('fills a line whose blocks and gaps take every cell', () => {
    expect(solveLine([1, 1, 1], unknown(5))).toEqual([
      'filled',
      'empty',
      'filled',
      'empty',
      'filled',
    ]);
  });

  it('fills only the overlap when a block can move', () => {
    // A 4 in 5 cells: the middle three are filled either way.
    expect(solveLine([4], unknown(5))).toEqual([
      'unknown',
      'filled',
      'filled',
      'filled',
      'unknown',
    ]);
  });

  it('empties the rest once the blocks are placed', () => {
    const cells = ['filled', 'filled', 'unknown', 'unknown', 'unknown'] as const;
    expect(solveLine([2], [...cells])).toEqual(['filled', 'filled', 'empty', 'empty', 'empty']);
  });

  it('empties a line with no blocks', () => {
    expect(solveLine([], unknown(3))).toEqual(['empty', 'empty', 'empty']);
  });

  it('reports a line the known cells make impossible', () => {
    expect(solveLine([3], ['unknown', 'empty', 'unknown', 'empty', 'unknown'])).toBeNull();
    expect(solveLine([1], ['filled', 'unknown', 'filled'])).toBeNull();
  });
});

describe('solving a whole puzzle', () => {
  it('solves the example by logic alone, matching the picture', () => {
    const solved = solveByLines(cluesFor(EXAMPLE));
    expect(solved?.map((row) => row.map((cell) => cell === 'filled'))).toEqual(EXAMPLE);
    expect(isSolvableByLogic(cluesFor(EXAMPLE))).toBe(true);
  });

  it('refuses a puzzle with two solutions, which would need a guess', () => {
    // A diagonal pair: rows 1, 1 and columns 1, 1 fit both diagonals.
    expect(isSolvableByLogic(cluesFor(picture('#.', '.#')))).toBe(false);
  });
});

describe('generatePuzzle', () => {
  it('makes puzzles that logic alone can solve, at every preset size', () => {
    for (const size of [5, 10, 15]) {
      const { solution, noGuess } = generatePuzzle({ rows: size, cols: size }, seeded(size));
      expect(noGuess).toBe(true);
      expect(solution.length).toBe(size);
      expect(solution[0].length).toBe(size);
      expect(isSolvableByLogic(cluesFor(solution))).toBe(true);
    }
  });

  it('works for boards that are not square', () => {
    const { solution, noGuess } = generatePuzzle({ rows: 6, cols: 12 }, seeded(7));
    expect(noGuess).toBe(true);
    expect(solution.length).toBe(6);
    expect(solution[0].length).toBe(12);
  });

  it('says so when it had to give up', () => {
    // Always the same diagonal pair (filled, empty / empty, filled), which has two solutions.
    let calls = 0;
    const diagonal = () => [0, 0.99, 0.99, 0][calls++ % 4];
    const result = generatePuzzle({ rows: 2, cols: 2 }, diagonal, 3);
    expect(result.noGuess).toBe(false);
  });
});

describe('moves', () => {
  it('fills, clears and crosses cells without changing the old grid', () => {
    const start = createMarks({ rows: 2, cols: 2 });
    const filled = toggleFill(start, 0, 1);
    expect(filled[0][1]).toBe('filled');
    expect(start[0][1]).toBe('empty');
    expect(toggleFill(filled, 0, 1)[0][1]).toBe('empty');

    const crossed = toggleCross(filled, 0, 1);
    expect(crossed[0][1]).toBe('crossed');
    expect(toggleCross(crossed, 0, 1)[0][1]).toBe('empty');
    expect(toggleFill(crossed, 0, 1)[0][1]).toBe('filled');
  });

  it('counts filled cells and crosses the rest after a win', () => {
    const grid = marks('#.', 'x#');
    expect(countFilled(grid)).toBe(2);
    expect(crossTheRest(grid)).toEqual(marks('#x', 'x#'));
  });
});

describe('win detection', () => {
  const clues = cluesFor(EXAMPLE);

  it('is won when every line matches, whatever is crossed', () => {
    expect(isSolved(marks('..###', '..##.', '#...#', '##...', '###.#'), clues)).toBe(true);
    expect(isSolved(marks('xx###', 'xx##x', '#xxx#', '##xxx', '###x#'), clues)).toBe(true);
  });

  it('is not won with a missing or an extra filled cell', () => {
    expect(isSolved(marks('..###', '..##.', '#...#', '##...', '###..'), clues)).toBe(false);
    expect(isSolved(marks('#.###', '..##.', '#...#', '##...', '###.#'), clues)).toBe(false);
  });

  it('checks a single line against its clue', () => {
    expect(lineMatches(marks('#x##.')[0], [1, 2])).toBe(true);
    expect(lineMatches(marks('###..')[0], [1, 2])).toBe(false);
    expect(lineMatches(marks('xxx')[0], [])).toBe(true);
  });
});

describe('hints', () => {
  it('points out a wrong mark first', () => {
    expect(findNonogramHint(marks('#....', '.....', '.....', '.....', '.....'), EXAMPLE)).toEqual({
      row: 0,
      col: 0,
      kind: 'wrong',
    });
    expect(findNonogramHint(marks('....x', '.....', '.....', '.....', '.....'), EXAMPLE)).toEqual({
      row: 0,
      col: 4,
      kind: 'wrong',
    });
  });

  it('otherwise shows a cell that logic proves, and prefers filling', () => {
    const hint = findNonogramHint(createMarks({ rows: 5, cols: 5 }), EXAMPLE);
    expect(hint?.kind).toBe('fill');
    expect(EXAMPLE[hint!.row][hint!.col]).toBe(true);
  });

  it('suggests a cross once only crosses are left', () => {
    const hint = findNonogramHint(marks('..###', '..##.', '#...#', '##...', '###.#'), EXAMPLE);
    expect(hint?.kind).toBe('cross');
    expect(EXAMPLE[hint!.row][hint!.col]).toBe(false);
  });

  it('has nothing to say on a finished grid', () => {
    expect(
      findNonogramHint(marks('xx###', 'xx##x', '#xxx#', '##xxx', '###x#'), EXAMPLE),
    ).toBeNull();
  });
});
