import { NonogramSize } from './nonogram.model';

/**
 * Three boards: three puzzles, each with less time than the one before.
 * Endless: the same, but it goes on until time runs out on a board.
 * Time attack: one clock for the whole run; solve as many as you can.
 */
export type RushFormat = 'three' | 'endless' | 'timed';
export type RushLevel = 'easy' | 'normal' | 'hard';

export interface RushFormatInfo {
  id: RushFormat;
  label: string;
}

export interface RushLevelInfo {
  id: RushLevel;
  label: string;
  size: NonogramSize;
  /** Seconds for the first board. */
  firstBoard: number;
  /** Each next board gets this many seconds less... */
  step: number;
  /** ...but never less than this. */
  shortest: number;
  /** Seconds for the whole run in Time attack. */
  timed: number;
}

export const RUSH_FORMATS: readonly RushFormatInfo[] = [
  { id: 'three', label: 'Three boards' },
  { id: 'endless', label: 'Endless' },
  { id: 'timed', label: 'Time attack' },
];

export const RUSH_LEVELS: readonly RushLevelInfo[] = [
  {
    id: 'easy',
    label: 'Easy',
    size: { rows: 5, cols: 5 },
    firstBoard: 60,
    step: 10,
    shortest: 20,
    timed: 120,
  },
  {
    id: 'normal',
    label: 'Normal',
    size: { rows: 7, cols: 7 },
    firstBoard: 120,
    step: 20,
    shortest: 40,
    timed: 240,
  },
  {
    id: 'hard',
    label: 'Hard',
    size: { rows: 10, cols: 10 },
    firstBoard: 240,
    step: 40,
    shortest: 80,
    timed: 420,
  },
];

/** Three boards ends after this many. */
export const THREE_BOARDS = 3;

export function rushLevel(id: RushLevel): RushLevelInfo {
  return RUSH_LEVELS.find((level) => level.id === id) ?? RUSH_LEVELS[0];
}

/** Seconds for board `index` (0 is the first) in Three boards and Endless. */
export function boardSeconds(level: RushLevel, index: number): number {
  const { firstBoard, step, shortest } = rushLevel(level);
  return Math.max(shortest, firstBoard - index * step);
}

/**
 * A record is the fastest total time for Three boards (lower is better), and the most
 * boards solved for Endless and Time attack (higher is better).
 */
export function isBetterRecord(
  format: RushFormat,
  value: number,
  old: number | undefined,
): boolean {
  if (old === undefined) return true;
  return format === 'three' ? value < old : value > old;
}

export type RushRecordKey = `${RushFormat}-${RushLevel}`;
export type RushRecords = Partial<Record<RushRecordKey, number>>;

export const rushRecordKey = (format: RushFormat, level: RushLevel): RushRecordKey =>
  `${format}-${level}`;

const RECORD_KEYS = new Set<string>(
  RUSH_FORMATS.flatMap((format) => RUSH_LEVELS.map((level) => rushRecordKey(format.id, level.id))),
);

/** Reads stored records, dropping unknown keys and broken values. */
export function parseRushRecords(raw: string | null): RushRecords {
  try {
    const data: unknown = JSON.parse(raw ?? '{}');
    if (typeof data !== 'object' || data === null) return {};
    const records: RushRecords = {};
    for (const [key, value] of Object.entries(data)) {
      if (RECORD_KEYS.has(key) && Number.isInteger(value) && value >= 0) {
        records[key as RushRecordKey] = value;
      }
    }
    return records;
  } catch {
    return {};
  }
}
