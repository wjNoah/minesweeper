import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import {
  MarkGrid,
  NONOGRAM_PRESETS,
  NonogramSize,
  NonogramSizeId,
  NonogramStatus,
  normalizeNonogramSize,
  Solution,
} from '../models/nonogram.model';
import { BestTimeKey, BestTimesService } from './best-times.service';
import {
  cluesFor,
  countFilled,
  createMarks,
  crossTheRest,
  findNonogramHint,
  generatePuzzle,
  isSolved,
  NonogramHint,
  RandomFn,
  toggleCross,
  toggleFill,
} from './nonogram-logic';
import { QuestService } from './quest.service';

/** Holds one nonogram game. The rules are pure functions in nonogram-logic.ts. */
@Injectable({ providedIn: 'root' })
export class NonogramService {
  private readonly bestTimes = inject(BestTimesService);
  private readonly quests = inject(QuestService);

  /** Replaceable in tests to get a predictable puzzle. */
  random: RandomFn = Math.random;

  readonly sizeId = signal<NonogramSizeId>('small');
  readonly size = signal<NonogramSize>(NONOGRAM_PRESETS[0]);
  readonly solution = signal<Solution>([]);
  readonly marks = signal<MarkGrid>([]);
  readonly status = signal<NonogramStatus>('ready');
  /** When on, a normal click places or removes crosses instead of filling. */
  readonly crossMode = signal(false);
  readonly elapsedSeconds = signal(0);
  readonly isNewBest = signal(false);
  readonly hint = signal<NonogramHint | null>(null);
  readonly hintsUsed = signal(0);
  /** True if no puzzle without guessing was found in time (very unlikely). */
  readonly mayNeedGuess = signal(false);

  readonly clues = computed(() => cluesFor(this.solution()));
  readonly filledCount = computed(() => countFilled(this.marks()));
  /** Anything to clear: a filled or crossed cell. */
  readonly hasMarks = computed(() => this.marks().some((row) => row.some((m) => m !== 'empty')));
  /** How many cells the picture has. The clues say the same, so this gives nothing away. */
  readonly pictureCells = computed(() =>
    this.clues().rows.reduce((sum, clue) => sum + clue.reduce((a, b) => a + b, 0), 0),
  );

  /** Custom sizes and Rush boards have no best time. */
  readonly bestTimeKey = computed((): BestTimeKey | null => {
    const id = this.sizeId();
    return id === 'custom' || id === 'rush' ? null : `nonogram-${id}`;
  });

  private timerId: ReturnType<typeof setInterval> | undefined;
  private startedAt = 0;

  constructor() {
    this.newGame();
    inject(DestroyRef).onDestroy(() => this.stopTimer());
  }

  newGame(): void {
    this.stopTimer();
    const { solution, noGuess } = generatePuzzle(this.size(), this.random);
    this.solution.set(solution);
    this.marks.set(createMarks(this.size()));
    this.status.set('ready');
    this.elapsedSeconds.set(0);
    this.isNewBest.set(false);
    this.hint.set(null);
    this.hintsUsed.set(0);
    this.mayNeedGuess.set(!noGuess);
  }

  setSize(id: NonogramSizeId, custom?: NonogramSize): void {
    const preset = NONOGRAM_PRESETS.find((p) => p.id === id);
    const size = preset ?? normalizeNonogramSize(custom ?? this.size());
    this.sizeId.set(id);
    this.size.set({ rows: size.rows, cols: size.cols });
    this.newGame();
  }

  /** Empties every cell. The clock keeps running. */
  clear(): void {
    if (this.status() === 'won') return;
    this.hint.set(null);
    this.marks.set(createMarks(this.size()));
  }

  /** Stops the clock, for a Rush that has ended. */
  stopClock(): void {
    this.stopTimer();
  }

  setCrossMode(on: boolean): void {
    this.crossMode.set(on);
  }

  /** Click or tap: fill, or cross while cross mode is on. */
  primaryAction(row: number, col: number): void {
    if (this.crossMode()) {
      this.cross(row, col);
    } else {
      this.fill(row, col);
    }
  }

  fill(row: number, col: number): void {
    this.move(toggleFill(this.marks(), row, col));
  }

  cross(row: number, col: number): void {
    this.move(toggleCross(this.marks(), row, col));
  }

  showHint(): void {
    // No hints in Rush: it is a race.
    if (this.status() === 'won' || this.sizeId() === 'rush') return;
    const hint = findNonogramHint(this.marks(), this.solution());
    this.hint.set(hint);
    if (hint) this.hintsUsed.update((count) => count + 1);
  }

  private move(next: MarkGrid): void {
    if (this.status() === 'won') return;
    if (this.status() === 'ready') {
      this.status.set('playing');
      this.startTimer();
    }
    this.hint.set(null);
    this.marks.set(next);
    if (isSolved(next, this.clues())) this.win();
  }

  private win(): void {
    this.updateElapsed();
    this.stopTimer();
    this.marks.set(crossTheRest(this.marks()));
    this.status.set('won');

    const key = this.bestTimeKey();
    if (key && this.hintsUsed() === 0) {
      this.isNewBest.set(this.bestTimes.record(key, this.elapsedSeconds()));
    }
    this.quests.record({
      type: 'nonogram-won',
      size: this.sizeId(),
      seconds: this.elapsedSeconds(),
      hintsUsed: this.hintsUsed(),
    });
  }

  private startTimer(): void {
    this.startedAt = Date.now();
    this.timerId = setInterval(() => this.updateElapsed(), 250);
  }

  private stopTimer(): void {
    clearInterval(this.timerId);
    this.timerId = undefined;
  }

  private updateElapsed(): void {
    this.elapsedSeconds.set(Math.floor(Math.max(0, Date.now() - this.startedAt) / 1000));
  }
}
