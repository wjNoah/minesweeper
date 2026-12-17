import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { PRESETS, PresetId } from '../../models/game.model';
import {
  formatRankedTime,
  formatTransferCode,
  LeaderboardEntry,
  NICKNAME_LENGTH,
  rankedBoard,
} from '../../models/leaderboard.model';
import { DailyService } from '../../services/daily.service';
import { GameService } from '../../services/game.service';
import { LeaderboardError, LeaderboardService } from '../../services/leaderboard.service';
import { SettingsService } from '../../services/settings.service';

/** Which form is open in the profile box. */
type ProfileForm = 'none' | 'code' | 'rename';

/** A difficulty's best times, or the daily board's ranking. */
type BoardChoice = PresetId | 'daily';

/** The part of a page the table shows. Best-time and daily pages both have it. */
interface Ranking {
  entries: LeaderboardEntry[];
  you: LeaderboardEntry | null;
  total: number;
}

/** The Leaderboard tab of the trophy dialog: the player's profile and one board's best times. */
@Component({
  selector: 'app-leaderboard-panel',
  templateUrl: './leaderboard-panel.html',
  styleUrl: './leaderboard-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaderboardPanel {
  protected readonly leaderboard = inject(LeaderboardService);
  protected readonly dailyBoard = inject(DailyService);
  private readonly game = inject(GameService);

  protected readonly presets = PRESETS;
  protected readonly nameLength = NICKNAME_LENGTH;
  protected readonly formatRankedTime = formatRankedTime;

  /** Starts on the board the player is playing. */
  protected readonly difficulty = signal<BoardChoice>(this.currentBoard());
  protected readonly noGuess = signal(inject(SettingsService).settings().noGuess);
  /** Daily: 0 for today, 1 for yesterday. */
  protected readonly daysAgo = signal(0);
  /** What to load: a best-time board, or a daily board by days ago. */
  protected readonly board = computed(() => {
    const difficulty = this.difficulty();
    return difficulty === 'daily'
      ? { daysAgo: this.daysAgo() }
      : rankedBoard(difficulty, this.noGuess());
  });

  protected readonly page = signal<Ranking | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);

  protected readonly form = signal<ProfileForm>('none');
  protected readonly formError = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly showCode = signal(false);
  protected readonly copied = signal(false);
  protected readonly confirmingLeave = signal(false);

  protected readonly transferCode = computed(() => {
    const key = this.leaderboard.profile()?.key;
    return key ? formatTransferCode(key) : '';
  });

  /** "You" is in the list already, or shown below it when further down. */
  protected readonly youBelow = computed(() => {
    const page = this.page();
    return page?.you && page.you.rank > page.entries.length ? page.you : null;
  });

  private loadRequest = 0;
  private leaveTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // Reload when the board changes, or after joining or leaving (to show "you").
    effect(() => {
      const board = this.board();
      this.leaderboard.profile();
      untracked(() => void this.load(board));
    });
  }

  protected async load(board = this.board()): Promise<void> {
    const request = ++this.loadRequest;
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const page =
        typeof board === 'string'
          ? await this.leaderboard.page(board)
          : await this.dailyBoard.page((await this.dailyBoard.today()) - board.daysAgo);
      if (request === this.loadRequest) this.page.set(page);
    } catch (error) {
      if (request !== this.loadRequest) return;
      this.page.set(null);
      this.loadError.set(
        error instanceof LeaderboardError ? error.message : 'The leaderboard is not available.',
      );
    } finally {
      if (request === this.loadRequest) this.loading.set(false);
    }
  }

  protected isYou(nickname: string): boolean {
    return nickname === this.leaderboard.profile()?.nickname;
  }

  protected openForm(form: ProfileForm): void {
    this.form.set(form);
    this.formError.set(null);
  }

  protected join(nickname: string): Promise<void> {
    return this.run(() => this.leaderboard.join(nickname));
  }

  protected useCode(code: string): Promise<void> {
    return this.run(() => this.leaderboard.useCode(code));
  }

  protected rename(nickname: string): Promise<void> {
    return this.run(() => this.leaderboard.rename(nickname));
  }

  /** Leave asks once, because it deletes every time on the server. */
  protected leave(): Promise<void> | void {
    clearTimeout(this.leaveTimer);
    if (!this.confirmingLeave()) {
      this.confirmingLeave.set(true);
      this.leaveTimer = setTimeout(() => this.confirmingLeave.set(false), 4000);
      return;
    }
    this.confirmingLeave.set(false);
    this.showCode.set(false);
    return this.run(() => this.leaderboard.leave());
  }

  protected async copyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.transferCode());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      // No clipboard access: the code is on screen to copy by hand.
    }
  }

  /** Runs a profile action and shows its error, or closes the form when it worked. */
  private async run(action: () => Promise<string | null>): Promise<void> {
    this.busy.set(true);
    this.formError.set(null);
    const error = await action();
    this.busy.set(false);
    this.formError.set(error);
    if (!error) this.form.set('none');
  }

  private currentBoard(): BoardChoice {
    const difficulty = this.game.difficulty();
    if (this.game.daily()) return 'daily';
    return difficulty === 'custom' ? 'beginner' : difficulty;
  }
}
