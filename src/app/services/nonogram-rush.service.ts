import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import {
  boardSeconds,
  isBetterRecord,
  parseRushRecords,
  rushLevel,
  rushRecordKey,
  RushFormat,
  RushLevel,
  RushRecords,
  THREE_BOARDS,
} from '../models/nonogram-rush.model';
import { GameSwitchService } from './game-switch.service';
import { NonogramService } from './nonogram.service';

export const RUSH_STORAGE_KEY = 'minesweeper.nonogramRush';

/** off: normal puzzles. ready: choosing the rules. playing: the clock runs. finished: result. */
export type RushPhase = 'off' | 'ready' | 'playing' | 'finished';

export interface RushResult {
  /** Three boards: all three solved in time. Endless and Time attack always end on the clock. */
  won: boolean;
  solved: number;
  /** Time spent on the solved boards. */
  seconds: number;
  newRecord: boolean;
}

/**
 * Rush: solve boards against the clock. This service runs the clock and the rules; the
 * puzzles themselves are played in NonogramService, like any other.
 */
@Injectable({ providedIn: 'root' })
export class NonogramRushService {
  private readonly game = inject(NonogramService);

  readonly format = signal<RushFormat>('three');
  readonly level = signal<RushLevel>('easy');
  readonly phase = signal<RushPhase>('off');
  readonly solved = signal(0);
  readonly secondsLeft = signal(0);
  readonly result = signal<RushResult | null>(null);
  readonly records = signal<RushRecords>(parseRushRecords(readStorage()));

  /** True while Rush is chosen, whatever the phase. */
  readonly active = computed(() => this.phase() !== 'off');
  readonly record = computed(() => this.records()[rushRecordKey(this.format(), this.level())]);
  /** Seconds the current board started with (Three boards and Endless). */
  readonly boardLimit = computed(() => boardSeconds(this.level(), this.solved()));

  private timerId: ReturnType<typeof setInterval> | undefined;
  private deadline = 0;
  private boardStartedAt = 0;
  private usedMs = 0;

  constructor() {
    // A solved board: count it and bring the next one.
    effect(() => {
      if (this.game.status() === 'won' && untracked(this.phase) === 'playing') {
        untracked(() => this.boardSolved());
      }
    });

    // Switching to Minesweeper stops a run instead of letting the clock run out unseen.
    const switcher = inject(GameSwitchService);
    effect(() => {
      if (switcher.game() !== 'nonogram' && untracked(this.phase) === 'playing') {
        untracked(() => this.stop());
      }
    });

    inject(DestroyRef).onDestroy(() => clearInterval(this.timerId));
  }

  /** The Rush tab: show the rules, ready to start. */
  open(): void {
    this.stopClock();
    this.phase.set('ready');
    this.result.set(null);
    this.solved.set(0);
    this.secondsLeft.set(this.startSeconds());
    this.game.setSize('rush', rushLevel(this.level()).size);
  }

  /** Back to normal puzzles. */
  leave(): void {
    this.stopClock();
    this.phase.set('off');
    this.result.set(null);
  }

  setFormat(format: RushFormat): void {
    this.format.set(format);
    this.open();
  }

  setLevel(level: RushLevel): void {
    this.level.set(level);
    this.open();
  }

  start(): void {
    this.stopClock();
    this.solved.set(0);
    this.usedMs = 0;
    this.result.set(null);
    this.game.setSize('rush', rushLevel(this.level()).size);
    this.phase.set('playing');

    const now = Date.now();
    this.boardStartedAt = now;
    this.deadline = now + 1000 * this.startSeconds();
    this.updateClock();
    this.timerId = setInterval(() => this.updateClock(), 250);
  }

  /** Ends a run early, without a result. */
  stop(): void {
    this.open();
  }

  /** Part of "Reset best times" in the settings. */
  clearRecords(): void {
    this.records.set({});
    writeStorage({});
  }

  /** The clock at the start: the whole run for Time attack, else the first board. */
  private startSeconds(): number {
    return this.format() === 'timed'
      ? rushLevel(this.level()).timed
      : boardSeconds(this.level(), 0);
  }

  private boardSolved(): void {
    const now = Date.now();
    this.usedMs += now - this.boardStartedAt;
    this.solved.update((count) => count + 1);
    if (this.format() === 'three' && this.solved() === THREE_BOARDS) {
      this.finish(true);
      return;
    }
    this.game.newGame();
    this.boardStartedAt = now;
    // Time attack has one clock for the whole run; the others start each board afresh.
    if (this.format() !== 'timed') this.deadline = now + 1000 * this.boardLimit();
    this.updateClock();
  }

  private updateClock(): void {
    const left = this.deadline - Date.now();
    this.secondsLeft.set(Math.max(0, Math.ceil(left / 1000)));
    if (left <= 0) this.finish(false);
  }

  private finish(won: boolean): void {
    this.stopClock();
    this.game.stopClock();
    const format = this.format();
    const seconds = Math.floor(this.usedMs / 1000);
    // Three boards counts only a full run; the others need at least one solved board.
    const value = format === 'three' ? (won ? seconds : null) : this.solved() || null;
    const key = rushRecordKey(format, this.level());
    const newRecord = value !== null && isBetterRecord(format, value, this.records()[key]);
    if (newRecord) {
      this.records.update((records) => ({ ...records, [key]: value }));
      writeStorage(this.records());
    }
    this.result.set({ won, solved: this.solved(), seconds, newRecord });
    this.phase.set('finished');
  }

  private stopClock(): void {
    clearInterval(this.timerId);
    this.timerId = undefined;
  }
}

function readStorage(): string | null {
  try {
    return localStorage.getItem(RUSH_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(records: RushRecords): void {
  try {
    localStorage.setItem(RUSH_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Storage full or blocked: the record still shows for this visit.
  }
}
