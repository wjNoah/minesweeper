import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  boardSeconds,
  RUSH_FORMATS,
  RUSH_LEVELS,
  rushLevel,
  THREE_BOARDS,
} from '../../models/nonogram-rush.model';
import { NonogramRushService } from '../../services/nonogram-rush.service';
import { formatRecord, formatTime } from './rush-format';

/** Shown instead of the board before a Rush and after it: the rules, then the result. */
@Component({
  selector: 'app-nonogram-rush-panel',
  templateUrl: './nonogram-rush-panel.html',
  styleUrl: './nonogram-rush-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NonogramRushPanel {
  protected readonly rush = inject(NonogramRushService);
  protected readonly formats = RUSH_FORMATS;
  protected readonly levels = RUSH_LEVELS;
  protected readonly formatTime = formatTime;
  protected readonly threeBoards = THREE_BOARDS;

  /** The chosen rules in one sentence. */
  protected readonly rules = computed(() => {
    const level = rushLevel(this.rush.level());
    const size = `${level.size.cols} × ${level.size.rows}`;
    switch (this.rush.format()) {
      case 'three': {
        const times = [0, 1, 2].map((i) => boardSeconds(level.id, i));
        return `Three ${size} boards with ${times[0]}, ${times[1]} and ${times[2]} seconds. Solve all three to win.`;
      }
      case 'endless':
        return `${size} boards, starting with ${level.firstBoard} seconds and ${level.step} less for each next one, down to ${level.shortest}. Keep going until time runs out on a board.`;
      case 'timed':
        return `${formatTime(level.timed)} on one clock. Solve as many ${size} boards as you can.`;
    }
  });

  protected readonly record = computed(() => {
    const record = this.rush.record();
    if (record === undefined) return 'No record yet';
    return this.rush.format() === 'three'
      ? `Record: ${formatTime(record)}`
      : `Record: ${record} ${record === 1 ? 'board' : 'boards'}`;
  });

  protected readonly recordLabel = computed(() =>
    formatRecord(this.rush.format(), this.rush.record()),
  );
}
