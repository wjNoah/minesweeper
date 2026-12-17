/**
 * Ranked games: the same seed always gives the same mines, so the leaderboard server can
 * play a reported game again and check it. Pure functions, used by the game and by the
 * Cloudflare Worker (relay/src/leaderboard.ts).
 */
import { DAILY } from '../models/daily.model';
import { PRESETS, PresetId } from '../models/game.model';
import { GameReport, MoveKind, RankedBoard, rankedBoard } from '../models/leaderboard.model';
import {
  chordCell,
  createEmptyBoard,
  Grid,
  isLost,
  isWon,
  placeMines,
  RandomFn,
  revealCell,
  toggleFlag,
} from './board-logic';
import { GeneratedBoard, generateNoGuessBoard } from './solver';

export const REPLAY_LIMITS = {
  maxMoves: 3000,
  /** The most boards the no-guessing generator may try (as in solver.ts). */
  maxAttempts: 500,
  /** Faster than any person can click, on average over a whole game. */
  minMsPerMove: 30,
  /** The clock stops right after the winning move; this allows for a slow device. */
  endSlackMs: 1500,
};

/**
 * Mulberry32: a tiny random number generator. The same seed gives the same numbers on
 * every device, which Math.random can't do.
 */
export function seededRandom(seed: number): RandomFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The mines of a ranked game. The no-guessing generator throws away boards until one
 * works; doing the same number of throws gives the same board, without the slow solver.
 */
export function buildRankedMinefield(
  board: Grid,
  mines: number,
  row: number,
  col: number,
  seed: number,
  attempts: number,
  safeArea: boolean,
): Grid {
  const random = seededRandom(seed);
  let grid = board;
  for (let i = 0; i < attempts; i++) {
    grid = placeMines(board, mines, row, col, random, safeArea);
  }
  return grid;
}

export type ReplayResult =
  { ok: true; board: RankedBoard; ms: number } | { ok: false; reason: string };

const fail = (reason: string): ReplayResult => ({ ok: false, reason });

/**
 * Plays a reported game again on the board from the seed and checks that it was really won,
 * with the moves at the times they claim. It follows the same rules as GameService: a flagged
 * cell can't be opened, and chords only work once the game has started.
 */
export function replayGame(difficulty: PresetId, seed: number, report: GameReport): ReplayResult {
  const preset = PRESETS.find((p) => p.id === difficulty);
  if (!preset) return fail('Unknown difficulty');
  const { moves, ms, attempts } = report;
  if (moves.length === 0 || moves.length > REPLAY_LIMITS.maxMoves) return fail('Bad move count');
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > REPLAY_LIMITS.maxAttempts) {
    return fail('Bad attempts');
  }

  let grid = createEmptyBoard(preset.rows, preset.cols);
  let started = false;
  let previousMs = 0;
  for (let i = 0; i < moves.length; i++) {
    const [kind, row, col, at] = moves[i];
    if (!isMoveShape(kind, row, col, at, preset.rows, preset.cols)) return fail('Bad move');
    if (at < previousMs || at > ms) return fail('Moves out of order');
    previousMs = at;
    if (started && (isWon(grid) || isLost(grid))) return fail('Moves after the end');

    if (kind === 'f') {
      grid = toggleFlag(grid, row, col);
    } else if (kind === 'r' && !grid[row][col].isFlagged) {
      if (!started) {
        grid = buildRankedMinefield(grid, preset.mines, row, col, seed, attempts, report.safeArea);
        started = true;
      }
      grid = revealCell(grid, row, col);
    } else if (kind === 'c' && started) {
      grid = chordCell(grid, row, col);
    }
    if (started && isLost(grid)) return fail('Hit a mine');
  }

  if (!started || !isWon(grid)) return fail('Not won');
  if (ms - previousMs > REPLAY_LIMITS.endSlackMs) return fail('Time does not match the moves');
  if (ms < (moves.length - 1) * REPLAY_LIMITS.minMsPerMove) return fail('Too fast');
  return { ok: true, board: rankedBoard(difficulty, report.noGuess), ms };
}

/** The board for one day's seed. Runs the solver, so the server does it once per day. */
export function generateDailyBoard(seed: number): GeneratedBoard {
  const preset = PRESETS.find((p) => p.id === DAILY.preset)!;
  const { row, col } = DAILY.start;
  const empty = createEmptyBoard(preset.rows, preset.cols);
  return generateNoGuessBoard(empty, preset.mines, row, col, seededRandom(seed), DAILY.maxAttempts);
}

/** How a day's board was made, as the server stored it. */
export interface DailyBoard {
  seed: number;
  attempts: number;
  noGuess: boolean;
}

/**
 * Checks a daily run: it must start on the start cell, and the board comes from the day's
 * seed and the server's own attempt count, not from what the game sent.
 */
export function replayDaily(board: DailyBoard, report: GameReport): ReplayResult {
  const [kind, row, col] = report.moves[0] ?? [];
  if (kind !== 'r' || row !== DAILY.start.row || col !== DAILY.start.col) {
    return fail('Did not start on the start cell');
  }
  return replayGame(DAILY.preset, board.seed, {
    ...report,
    attempts: board.attempts,
    safeArea: true,
    noGuess: board.noGuess,
  });
}

function isMoveShape(
  kind: unknown,
  row: unknown,
  col: unknown,
  at: unknown,
  rows: number,
  cols: number,
): kind is MoveKind {
  return (
    (kind === 'r' || kind === 'f' || kind === 'c') &&
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    Number.isInteger(at) &&
    (row as number) >= 0 &&
    (row as number) < rows &&
    (col as number) >= 0 &&
    (col as number) < cols &&
    (at as number) >= 0
  );
}

/** Checks the shape of a report that came over the network. Returns null if it is broken. */
export function parseGameReport(data: unknown): GameReport | null {
  if (typeof data !== 'object' || data === null) return null;
  const { ms, safeArea, attempts, noGuess, moves } = data as Record<string, unknown>;
  if (
    !Number.isInteger(ms) ||
    (ms as number) < 0 ||
    typeof safeArea !== 'boolean' ||
    !Number.isInteger(attempts) ||
    typeof noGuess !== 'boolean' ||
    !Array.isArray(moves) ||
    moves.length > REPLAY_LIMITS.maxMoves ||
    !moves.every((move) => Array.isArray(move) && move.length === 4)
  ) {
    return null;
  }
  return {
    ms: ms as number,
    safeArea,
    attempts: attempts as number,
    noGuess,
    moves: moves as GameReport['moves'],
  };
}
