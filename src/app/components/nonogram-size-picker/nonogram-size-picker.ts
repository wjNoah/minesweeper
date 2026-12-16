import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NONOGRAM_LIMITS, NONOGRAM_PRESETS, NonogramPresetId } from '../../models/nonogram.model';
import { NonogramRushService } from '../../services/nonogram-rush.service';
import { NonogramService } from '../../services/nonogram.service';

@Component({
  selector: 'app-nonogram-size-picker',
  templateUrl: './nonogram-size-picker.html',
  // Same look as the Minesweeper difficulty tabs.
  styleUrl: '../difficulty-picker/difficulty-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NonogramSizePicker {
  protected readonly game = inject(NonogramService);
  protected readonly rush = inject(NonogramRushService);
  protected readonly presets = NONOGRAM_PRESETS;
  protected readonly limits = NONOGRAM_LIMITS;

  protected pick(id: NonogramPresetId | 'custom'): void {
    this.rush.leave();
    this.game.setSize(id);
  }

  protected applyCustom(rows: number, cols: number): void {
    this.rush.leave();
    this.game.setSize('custom', { rows, cols });
  }
}
