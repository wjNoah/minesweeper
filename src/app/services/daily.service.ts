import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { DailyPage, DailyPuzzle, DailyResult } from '../models/daily.model';
import { GameReport } from '../models/leaderboard.model';
import { LeaderboardError, LeaderboardService } from './leaderboard.service';

/** What happened to the run that counted, for the line under the board. */
export type DailyRunState =
  | { state: 'sending' }
  | { state: 'done'; result: DailyResult }
  | { state: 'failed'; message: string };

const UNAVAILABLE = 'The daily board is not available right now.';

/** The daily board (server: relay/src/daily.ts): loading it, using the attempt, the results. */
@Injectable({ providedIn: 'root' })
export class DailyService {
  private readonly leaderboard = inject(LeaderboardService);

  readonly puzzle = signal<DailyPuzzle | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly lastRun = signal<DailyRunState | null>(null);
  /** The time, updated twice a minute, for "next board in 5 h 12 min". */
  readonly now = signal(Date.now());

  /** Resolves to null once the server has counted the start, or to the reason it didn't. */
  private started: Promise<string | null> = Promise.resolve(null);
  private loadRequest = 0;
  private clock: ReturnType<typeof setInterval> | undefined;

  constructor() {
    // After joining or leaving, load again: whether the attempt is still free depends on who plays.
    effect(() => {
      this.leaderboard.profile();
      if (untracked(this.puzzle)) untracked(() => void this.load());
    });
    inject(DestroyRef).onDestroy(() => clearInterval(this.clock));
  }

  /** Loads today's board. Does nothing while the loaded one is still today's. */
  async load(force = true): Promise<void> {
    const loaded = this.puzzle();
    if (!force && loaded && Date.now() < loaded.nextAt) return;
    const request = ++this.loadRequest;
    this.loading.set(true);
    this.error.set(null);
    this.clock ??= setInterval(() => this.now.set(Date.now()), 30_000);
    try {
      const puzzle = await this.leaderboard.request<DailyPuzzle>('GET', '/api/daily');
      if (request === this.loadRequest) this.puzzle.set(puzzle);
    } catch (error) {
      if (request === this.loadRequest) this.error.set(messageOf(error));
    } finally {
      if (request === this.loadRequest) {
        this.loading.set(false);
        this.now.set(Date.now());
      }
    }
  }

  /** The day number of today's board, loading it first if needed. */
  async today(): Promise<number> {
    await this.load(false);
    const puzzle = this.puzzle();
    if (!puzzle) throw new LeaderboardError(this.error() ?? UNAVAILABLE);
    return puzzle.day;
  }

  /** Whether a run that starts now counts: the player joined and hasn't used today's attempt. */
  counts(): boolean {
    const you = this.puzzle()?.you;
    return this.leaderboard.profile() !== null && !!you && you.result === null;
  }

  /** Uses up today's attempt. Doesn't wait for the server, so the board opens at once. */
  begin(): void {
    const puzzle = this.puzzle();
    if (!puzzle?.you) return;
    this.lastRun.set(null);
    this.puzzle.set({ ...puzzle, you: { ...puzzle.you, result: 'playing' } });
    this.started = this.leaderboard
      .request('POST', '/api/daily/start', { day: puzzle.day })
      .then(() => null)
      .catch((error: unknown) => messageOf(error));
  }

  /** Sends the end of the counted run. A win includes its moves, so the server can check it. */
  async finish(won: boolean, report: GameReport): Promise<void> {
    const puzzle = this.puzzle();
    if (!puzzle) return;
    this.lastRun.set({ state: 'sending' });
    const notStarted = await this.started;
    if (notStarted) {
      this.lastRun.set({ state: 'failed', message: notStarted });
      return;
    }
    try {
      const result = await this.leaderboard.request<DailyResult>('POST', '/api/daily/finish', {
        day: puzzle.day,
        result: won ? 'won' : 'lost',
        report: won ? report : undefined,
      });
      this.lastRun.set({ state: 'done', result });
      const current = this.puzzle();
      if (current?.day === result.day && current.you) {
        const you = { result: result.result, ms: result.ms, streak: result.streak };
        this.puzzle.set({ ...current, you });
      }
    } catch (error) {
      this.lastRun.set({ state: 'failed', message: messageOf(error) });
    }
  }

  page(day: number): Promise<DailyPage> {
    return this.leaderboard.request<DailyPage>('GET', `/api/daily/${day}`);
  }
}

function messageOf(error: unknown): string {
  return error instanceof LeaderboardError ? error.message : UNAVAILABLE;
}
