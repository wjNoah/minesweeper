/**
 * The online leaderboard: the rules shared by the game and the server (relay/src/leaderboard.ts).
 * No Angular here, so the Cloudflare Worker can import this file as it is.
 */
import { BLOCKED_ANYWHERE, BLOCKED_WHOLE_WORDS } from './blocked-words';
import { PresetId } from './game.model';

/** One leaderboard per difficulty, with no-guessing boards apart (like the best times). */
export type RankedBoard = PresetId | `${PresetId}-ng`;

export const RANKED_BOARDS: readonly RankedBoard[] = [
  'beginner',
  'intermediate',
  'expert',
  'beginner-ng',
  'intermediate-ng',
  'expert-ng',
];

export function rankedBoard(difficulty: PresetId, noGuess: boolean): RankedBoard {
  return noGuess ? `${difficulty}-ng` : difficulty;
}

/** r: reveal, f: flag or unflag, c: chord. */
export type MoveKind = 'r' | 'f' | 'c';

/** One move and when it happened, in milliseconds after the first reveal. */
export type RankedMove = readonly [kind: MoveKind, row: number, col: number, ms: number];

/** What the game sends after a win, so the server can play the game again. */
export interface GameReport {
  /** The time the game showed, in milliseconds. */
  ms: number;
  /** Whether the first click kept its neighbors free of mines. */
  safeArea: boolean;
  /** How many boards the no-guessing generator tried (1 for a normal game). */
  attempts: number;
  /** The board was proven solvable without guessing. */
  noGuess: boolean;
  moves: RankedMove[];
}

/** A ticket for one ranked game: the server's seed for its mines. */
export interface RankedTicket {
  id: string;
  seed: number;
  difficulty: PresetId;
}

export interface LeaderboardEntry {
  rank: number;
  nickname: string;
  ms: number;
}

export interface LeaderboardPage {
  board: RankedBoard;
  entries: LeaderboardEntry[];
  /** This player's place, also when it is below the list. Null without a time. */
  you: LeaderboardEntry | null;
  total: number;
}

/** The answer to a submitted game. */
export interface RankResult {
  board: RankedBoard;
  ms: number;
  bestMs: number;
  newBest: boolean;
  rank: number;
  total: number;
}

export const NICKNAME_LENGTH = { min: 3, max: 16 };

/** Letters (with German umlauts), digits, spaces, dots, dashes and underscores. */
const NICKNAME_CHARS = /^[A-Za-z0-9ÄÖÜäöüß ._-]+$/;

/** Digits used as letters, as in "sh1t" or "n4zi". */
const LOOKALIKES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' };

/** The ways a word in a name can be read: as typed, with digits as letters, without digits. */
function readings(word: string): string[] {
  const asLetters = word.replace(/[013457]/g, (digit) => LOOKALIKES[digit]);
  return [word, asLetters, asLetters.replace(/i/g, 'l'), word.replace(/[0-9]/g, '')];
}

function hasBlockedWord(nickname: string): boolean {
  // "TheAdmin" and "the.admin" both become the words "the" and "admin".
  const words = nickname
    .replace(/([a-zäöü])([A-ZÄÖÜ])/g, '$1 $2')
    .toLowerCase()
    .split(/[ ._-]+/)
    .filter((word) => word !== '');
  // Joined without separators, so "a.d.m.i.n" and "f u c k" are caught too.
  const joined = readings(words.join(''));
  return (
    BLOCKED_ANYWHERE.some((bad) => joined.some((text) => text.includes(bad))) ||
    [...words.flatMap(readings), ...joined].some((text) => BLOCKED_WHOLE_WORDS.includes(text))
  );
}

/** The nickname as it will be stored, or an error message for the player. */
export function checkNickname(raw: string): { nickname: string } | { error: string } {
  const nickname = raw.trim().replace(/\s+/g, ' ');
  if (nickname.length < NICKNAME_LENGTH.min || nickname.length > NICKNAME_LENGTH.max) {
    return {
      error: `Use ${NICKNAME_LENGTH.min} to ${NICKNAME_LENGTH.max} characters.`,
    };
  }
  if (!NICKNAME_CHARS.test(nickname)) {
    return { error: 'Use letters, digits, spaces, dots, dashes or underscores.' };
  }
  if (hasBlockedWord(nickname)) {
    return { error: 'Please choose another name.' };
  }
  return { nickname };
}

/** Letters that can't be mixed up: no 0/O, no 1/I/L (as in room codes). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** 20 characters from 31 letters: about 99 bits, far too many to guess. */
export const CODE_LENGTH = 20;

/** "abcd-efgh ..." as typed by a player to the stored form, or null if it can't be a code. */
export function normalizeTransferCode(raw: string): string | null {
  const code = raw.toUpperCase().replace(/[\s-]/g, '');
  if (code.length !== CODE_LENGTH) return null;
  return [...code].every((char) => CODE_ALPHABET.includes(char)) ? code : null;
}

/** Groups of four, easier to read and copy: "ABCD-EFGH-JKMN-PQRS-TUVW". */
export function formatTransferCode(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? code;
}

/** 95 123 ms → "1:35.12". Leaderboards show hundredths, so ties are rare. */
export function formatRankedTime(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}
