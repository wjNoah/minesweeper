/** What the player has put in a cell. Crossed means "I know this one stays empty". */
export type Mark = 'empty' | 'filled' | 'crossed';

/** The player's grid, row by row. */
export type MarkGrid = readonly (readonly Mark[])[];

/** The hidden picture: true where a cell belongs to it. */
export type Solution = readonly (readonly boolean[])[];

/** 'ready' means nothing has been marked yet, so the timer has not started. */
export type NonogramStatus = 'ready' | 'playing' | 'won';

export type NonogramPresetId = 'small' | 'medium' | 'large';
/** 'rush' is a board of a Rush run (nonogram-rush.service.ts). */
export type NonogramSizeId = NonogramPresetId | 'custom' | 'rush';

export interface NonogramSize {
  rows: number;
  cols: number;
}

export interface NonogramPreset extends NonogramSize {
  id: NonogramPresetId;
  label: string;
}

export const NONOGRAM_PRESETS: readonly NonogramPreset[] = [
  { id: 'small', label: 'Small', rows: 5, cols: 5 },
  { id: 'medium', label: 'Medium', rows: 10, cols: 10 },
  { id: 'large', label: 'Large', rows: 15, cols: 15 },
];

/** Bigger random puzzles rarely work out without guessing, and their clues get very long. */
export const NONOGRAM_LIMITS = { min: 4, max: 20 };

/** Keeps a custom size inside the limits. */
export function normalizeNonogramSize(size: NonogramSize): NonogramSize {
  const clamp = (value: number) =>
    Number.isNaN(value)
      ? NONOGRAM_LIMITS.min
      : Math.min(NONOGRAM_LIMITS.max, Math.max(NONOGRAM_LIMITS.min, Math.round(value)));
  return { rows: clamp(size.rows), cols: clamp(size.cols) };
}
