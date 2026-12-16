import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { keyLabel } from '../../models/settings.model';
import { SettingsService } from '../../services/settings.service';

@Component({
  selector: 'app-nonogram-controls',
  templateUrl: './nonogram-controls.html',
  styleUrl: '../controls-hint/controls-hint.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NonogramControls {
  private readonly settings = inject(SettingsService);

  /** The same keys as Minesweeper: reveal fills, flag crosses. */
  protected readonly keys = computed(() => {
    const { flag, reveal, newGame, flagMode, hint } = this.settings.settings().keys;
    return {
      cross: keyLabel(flag),
      fill: keyLabel(reveal),
      newGame: keyLabel(newGame),
      mode: keyLabel(flagMode),
      hint: keyLabel(hint),
    };
  });
}
