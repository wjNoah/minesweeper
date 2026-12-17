/**
 * The daily board: one Intermediate board per day, the same for everyone, with one attempt.
 * Shared by the game and the server (relay/src/leaderboard.ts), so no Angular here.
 */
import { PresetId } from './game.model';
import { GameReport, LeaderboardEntry } from './leaderboard.model';

export const DAILY = {
  preset: 'intermediate' as PresetId,
  /** Everyone starts by opening this cell, so everyone gets the same board. */
  start: { row: 8, col: 8 },
  /** Daily #1. */
  firstDate: '2026-12-17',
  /** A new board starts at midnight here. */
  timeZone: 'Europe/Berlin',
  /** Boards the no-guessing generator may try. Intermediate needs about 5 at most. */
  maxAttempts: 20,
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Today's board, as the server sends it. Anyone may play it; it counts only for joined players. */
export interface DailyPuzzle {
  day: number;
  /** "2026-12-17" */
  date: string;
  seed: number;
  /** How many boards the generator tried, so the game builds the same one without the solver. */
  attempts: number;
  noGuess: boolean;
  /** When the next board starts, in milliseconds since 1970. */
  nextAt: number;
  /** Only for joined players. */
  you: DailyStatus | null;
}

/** 'playing': started but not finished (the page was closed). It still used the attempt. */
export type DailyOutcome = 'playing' | 'won' | 'lost';

export interface DailyStatus {
  /** Null while today's attempt is still unused. */
  result: DailyOutcome | null;
  ms: number | null;
  streak: number;
}

/** What the game sends when the counted run ends. A win includes its moves. */
export interface DailyFinish {
  day: number;
  result: 'won' | 'lost';
  report?: GameReport;
}

/** The answer to a finished run. */
export interface DailyResult {
  day: number;
  result: 'won' | 'lost';
  ms: number | null;
  /** Place among everyone who cleared this day's board. Null after a loss. */
  rank: number | null;
  total: number;
  streak: number;
}

export interface DailyPage {
  day: number;
  entries: LeaderboardEntry[];
  you: LeaderboardEntry | null;
  total: number;
}

/** The calendar date in the daily's time zone, like "2026-12-17". */
export function dailyDate(ms: number): string {
  const { year, month, day } = zonedParts(ms);
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Daily #1 on DAILY.firstDate, #2 the day after, and so on. */
export function dayNumber(date: string): number {
  return Math.round((utcMidnight(date) - utcMidnight(DAILY.firstDate)) / DAY_MS) + 1;
}

/** When the board after the one on this date starts: the next midnight in the time zone. */
export function nextDailyAt(ms: number): number {
  const { year, month, day } = zonedParts(ms);
  const midnightUtc = Date.UTC(year, month - 1, day + 1);
  // Germany is 1 or 2 hours ahead of UTC; the switch happens at night, never at midnight.
  return midnightUtc - zoneOffset(midnightUtc);
}

/**
 * Days won in a row, up to today. Today still counts as open until it is lost,
 * so a streak doesn't break in the morning before the player has played.
 */
export function currentStreak(
  wonDays: ReadonlySet<number>,
  today: number,
  lostToday: boolean,
): number {
  if (lostToday) return 0;
  let day = wonDays.has(today) ? today : today - 1;
  let streak = 0;
  while (wonDays.has(day)) {
    streak++;
    day--;
  }
  return streak;
}

/** Text to paste into a chat. Plain words, no emojis. */
export function dailyShareText(
  day: number,
  won: boolean,
  time: string,
  result: Pick<DailyResult, 'rank' | 'total' | 'streak'> | null,
): string {
  const lines = [`Minesweeper Duel, Daily #${day}`];
  if (won) {
    const place = result?.rank ? `, place ${result.rank} of ${result.total}` : '';
    lines.push(`Cleared in ${time}${place}`);
  } else {
    lines.push(`Hit a mine after ${time}`);
  }
  if (result && result.streak > 1) lines.push(`Streak: ${result.streak} days`);
  lines.push('minesweeperduel.com');
  return lines.join('\n');
}

/** "in 5 h 12 min" or "in 8 min" until the next board. */
export function timeUntil(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `in ${hours} h ${minutes % 60} min` : `in ${minutes} min`;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const zoneFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: DAILY.timeZone,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

/** The wall clock in the daily's time zone at this moment. */
function zonedParts(ms: number): ZonedParts {
  const parts: Record<string, number> = {};
  for (const part of zoneFormat.formatToParts(new Date(ms))) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return parts as unknown as ZonedParts;
}

/** How far the time zone's clock is ahead of UTC at this moment. */
function zoneOffset(ms: number): number {
  const p = zonedParts(ms);
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wall - Math.floor(ms / 1000) * 1000;
}

function utcMidnight(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}
