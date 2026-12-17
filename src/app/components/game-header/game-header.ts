import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { dailyShareText, timeUntil } from '../../models/daily.model';
import { gameModeLabel } from '../../models/game-mode.model';
import { PRESETS } from '../../models/game.model';
import { formatRankedTime, RankedBoard } from '../../models/leaderboard.model';
import { BestTimesService } from '../../services/best-times.service';
import { DailyService } from '../../services/daily.service';
import { GameService } from '../../services/game.service';
import { LeaderboardService } from '../../services/leaderboard.service';

@Component({
  selector: 'app-game-header',
  templateUrl: './game-header.html',
  styleUrl: './game-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameHeader {
  protected readonly game = inject(GameService);
  private readonly bestTimes = inject(BestTimesService);
  protected readonly leaderboard = inject(LeaderboardService);
  protected readonly dailyBoard = inject(DailyService);
  /** The player wants to change the game mode. */
  readonly openModes = output<void>();
  /** The player wants to see the leaderboard. */
  readonly openLeaderboard = output<void>();
  protected readonly formatRankedTime = formatRankedTime;

  protected readonly modeLabel = computed(() => gameModeLabel(this.game.gameMode()));

  /** A win that would count on the leaderboard: standard difficulty, Normal mode, no hints. */
  protected readonly rankable = computed(
    () =>
      this.game.difficulty() !== 'custom' &&
      this.game.gameMode() === 'normal' &&
      this.game.hintsUsed() === 0,
  );

  /** Daily: "in 5 h 12 min" until the next board. */
  protected readonly nextBoard = computed(() => {
    const puzzle = this.dailyBoard.puzzle();
    return puzzle ? timeUntil(puzzle.nextAt - this.dailyBoard.now()) : '';
  });

  /** Daily: the streak replaces the best time. A dash for players who haven't joined. */
  protected readonly streakLabel = computed(() => {
    const streak = this.dailyBoard.puzzle()?.you?.streak;
    return streak === undefined ? '–' : String(streak);
  });

  protected readonly copied = signal(false);

  /** Best time for the current difficulty and mode. Custom boards have none. */
  protected readonly bestLabel = computed(() => {
    const key = this.game.bestTimeKey();
    const best = key ? this.bestTimes.times()[key] : undefined;
    return best === undefined ? '–' : this.formatTime(best);
  });

  protected readonly boardSize = computed(() => {
    const { rows, cols, mines } = this.game.config();
    const noGuess = this.game.isNoGuess() ? ', no guessing' : '';
    const mode = this.game.gameMode() === 'normal' ? '' : `, ${this.modeLabel()} mode`;
    return `${cols} × ${rows} board, ${mines} mines${noGuess}${mode}`;
  });

  /** "Expert" or "Expert, no guessing". */
  protected boardName(board: RankedBoard): string {
    const [id, noGuess] = board.split('-');
    const label = PRESETS.find((preset) => preset.id === id)?.label ?? id;
    return noGuess ? `${label}, no guessing` : label;
  }

  /** Copies a short text about the daily run, to paste into a chat. */
  protected async copyResult(): Promise<void> {
    const puzzle = this.dailyBoard.puzzle();
    if (!puzzle) return;
    const run = this.dailyBoard.lastRun();
    const result = run?.state === 'done' ? run.result : null;
    const won = this.game.status() === 'won';
    const time = formatRankedTime(this.game.totalMs());
    try {
      await navigator.clipboard.writeText(
        dailyShareText(result?.day ?? puzzle.day, won, time, result),
      );
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      // No clipboard access: nothing to copy to.
    }
  }

  protected formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
  }
}
