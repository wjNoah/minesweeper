import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { THREE_BOARDS } from '../../models/nonogram-rush.model';
import { BestTimesService } from '../../services/best-times.service';
import { NonogramRushService } from '../../services/nonogram-rush.service';
import { NonogramService } from '../../services/nonogram.service';
import { formatRecord, formatTime } from '../nonogram-rush-panel/rush-format';

/** Seconds left at which the Rush clock turns red. */
const LOW_TIME = 10;

@Component({
  selector: 'app-nonogram-header',
  templateUrl: './nonogram-header.html',
  // Same layout as the Minesweeper header.
  styleUrl: '../game-header/game-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NonogramHeader {
  protected readonly game = inject(NonogramService);
  protected readonly rush = inject(NonogramRushService);
  private readonly bestTimes = inject(BestTimesService);

  protected readonly formatTime = formatTime;
  protected readonly threeBoards = THREE_BOARDS;
  protected readonly confirmingClear = signal(false);
  private confirmTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly bestLabel = computed(() => {
    const key = this.game.bestTimeKey();
    const best = key ? this.bestTimes.times()[key] : undefined;
    return best === undefined ? '–' : formatTime(best);
  });

  protected readonly recordLabel = computed(() =>
    formatRecord(this.rush.format(), this.rush.record()),
  );

  protected readonly lowTime = computed(() => this.rush.secondsLeft() <= LOW_TIME);

  protected readonly puzzleSize = computed(() => {
    const { rows, cols } = this.game.size();
    return `${cols} × ${rows} puzzle`;
  });

  /** Clear asks once, so a slip doesn't wipe a nearly finished puzzle. */
  protected clear(): void {
    clearTimeout(this.confirmTimer);
    if (!this.confirmingClear()) {
      this.confirmingClear.set(true);
      this.confirmTimer = setTimeout(() => this.confirmingClear.set(false), 4000);
      return;
    }
    this.confirmingClear.set(false);
    this.game.clear();
  }
}
