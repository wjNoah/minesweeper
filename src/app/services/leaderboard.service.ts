import { Injectable, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { PresetId } from '../models/game.model';
import {
  checkNickname,
  GameReport,
  LeaderboardPage,
  normalizeTransferCode,
  RankedBoard,
  RankedTicket,
  RankResult,
} from '../models/leaderboard.model';

export const LEADERBOARD_STORAGE_KEY = 'minesweeper.leaderboard';

/** Who this browser plays as. The key is the secret behind the transfer code. */
export interface LeaderboardProfile {
  nickname: string;
  key: string;
}

/** What happened to the last won game, for the line under the board. */
export type SubmitState =
  | { state: 'sending' }
  | { state: 'ranked'; result: RankResult }
  | { state: 'failed'; message: string }
  /** The leaderboard couldn't be reached when the game started, so it has no seed. */
  | { state: 'unranked' };

/** A problem to show to the player, in words. */
export class LeaderboardError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

const UNAVAILABLE = 'The leaderboard is not available right now.';

/**
 * The online leaderboard (server: relay/src/leaderboard.ts). Nothing is sent until the
 * player joins, so people who don't take part never contact the server.
 */
@Injectable({ providedIn: 'root' })
export class LeaderboardService {
  readonly enabled = environment.leaderboardUrl !== '';
  readonly profile = signal<LeaderboardProfile | null>(this.enabled ? loadProfile() : null);
  readonly lastResult = signal<SubmitState | null>(null);

  /** The seed for the next game, asked for when it was set up. */
  private ticket: RankedTicket | null = null;
  /** Answers to older requests are ignored when a newer game was set up meanwhile. */
  private ticketRequest = 0;

  /** Joins with a nickname. Returns an error message, or null when it worked. */
  async join(nickname: string): Promise<string | null> {
    const checked = checkNickname(nickname);
    if ('error' in checked) return checked.error;
    return this.attempt(async () => {
      const created = await this.request<LeaderboardProfile>('POST', '/api/players', {
        nickname: checked.nickname,
      });
      this.save(created);
    });
  }

  /** Uses a transfer code from another device. */
  async useCode(raw: string): Promise<string | null> {
    const key = normalizeTransferCode(raw);
    if (!key) return 'A transfer code has 20 letters and digits, like ABCD-EFGH-JKMN-PQRS-TUVW.';
    return this.attempt(async () => {
      const me = await this.request<{ nickname: string }>('GET', '/api/players/me', undefined, key);
      this.save({ nickname: me.nickname, key });
    });
  }

  async rename(nickname: string): Promise<string | null> {
    const checked = checkNickname(nickname);
    if ('error' in checked) return checked.error;
    return this.attempt(async () => {
      const me = await this.request<{ nickname: string }>('PATCH', '/api/players/me', {
        nickname: checked.nickname,
      });
      this.save({ ...this.profile()!, nickname: me.nickname });
    });
  }

  /** Deletes the nickname and all times on the server, then forgets the key here. */
  async leave(): Promise<string | null> {
    return this.attempt(async () => {
      await this.request('DELETE', '/api/players/me');
      this.forget();
    });
  }

  /** Asks for the seed of the next game in the background, so the first click never waits. */
  prepare(difficulty: PresetId): void {
    this.ticket = null;
    const request = ++this.ticketRequest;
    if (!this.profile()) return;
    this.request<RankedTicket>('POST', '/api/games', { difficulty })
      .then((ticket) => {
        if (request === this.ticketRequest) this.ticket = ticket;
      })
      .catch(() => undefined); // No seed: the game is simply not ranked.
  }

  /** The seed for a game that starts now, if it arrived in time. Each seed is used once. */
  take(difficulty: PresetId): RankedTicket | null {
    const ticket = this.ticket?.difficulty === difficulty ? this.ticket : null;
    this.ticket = null;
    this.ticketRequest++;
    return ticket;
  }

  async submit(ticket: RankedTicket, report: GameReport): Promise<void> {
    this.lastResult.set({ state: 'sending' });
    try {
      const result = await this.request<RankResult>(
        'POST',
        `/api/games/${ticket.id}/finish`,
        report,
      );
      this.lastResult.set({ state: 'ranked', result });
    } catch (error) {
      const message = error instanceof LeaderboardError ? error.message : UNAVAILABLE;
      this.lastResult.set({ state: 'failed', message });
    }
  }

  page(board: RankedBoard): Promise<LeaderboardPage> {
    return this.request<LeaderboardPage>('GET', `/api/leaderboard/${board}`);
  }

  /** Runs a request and turns a failure into a message for the player. */
  private async attempt(action: () => Promise<void>): Promise<string | null> {
    try {
      await action();
      return null;
    } catch (error) {
      return error instanceof LeaderboardError ? error.message : UNAVAILABLE;
    }
  }

  /** One call to the leaderboard server. Also used by DailyService. */
  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    key = this.profile()?.key,
  ): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (key) headers['Authorization'] = `Bearer ${key}`;

    let response: Response;
    try {
      response = await fetch(environment.leaderboardUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new LeaderboardError("Can't reach the leaderboard. Check your connection.");
    }
    if (response.status === 204) return null as T;

    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      // The profile was deleted (on another device, or by hand): stop using its key.
      if (response.status === 401 && key === this.profile()?.key) this.forget();
      const message = (data as { error?: unknown } | null)?.error;
      throw new LeaderboardError(
        typeof message === 'string' ? message : UNAVAILABLE,
        response.status,
      );
    }
    return data as T;
  }

  private save(profile: LeaderboardProfile): void {
    this.profile.set(profile);
    try {
      localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Storage blocked: the profile works until the page is closed.
    }
  }

  private forget(): void {
    this.profile.set(null);
    this.ticket = null;
    try {
      localStorage.removeItem(LEADERBOARD_STORAGE_KEY);
    } catch {
      // Nothing stored.
    }
  }
}

function loadProfile(): LeaderboardProfile | null {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(LEADERBOARD_STORAGE_KEY) ?? 'null');
    const { nickname, key } = (data ?? {}) as Record<string, unknown>;
    return typeof nickname === 'string' && typeof key === 'string' && normalizeTransferCode(key)
      ? { nickname, key }
      : null;
  } catch {
    return null;
  }
}
