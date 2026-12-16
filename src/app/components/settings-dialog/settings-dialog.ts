import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  CURSOR_COLORS,
  isBindableKey,
  isHexColor,
  KEY_ACTIONS,
  KeyAction,
  keyLabel,
  NUMBER_COLORS,
  NumberColors,
  Settings,
} from '../../models/settings.model';
import { BestTimesService } from '../../services/best-times.service';
import { NonogramRushService } from '../../services/nonogram-rush.service';
import { SettingsService } from '../../services/settings.service';

type ToggleKey = 'safeArea' | 'chordOnClick' | 'highlightNeighbors' | 'haptics' | 'showGuide';

const TOGGLES: readonly { key: ToggleKey; label: string; hint: string }[] = [
  {
    key: 'safeArea',
    label: 'Open an area on the first click',
    hint: 'Off: only the clicked cell is guaranteed to be safe',
  },
  {
    key: 'chordOnClick',
    label: 'Click a number to open its neighbors',
    hint: 'Off: use double-click, Shift + click or the reveal key instead',
  },
  {
    key: 'highlightNeighbors',
    label: 'Highlight what you point at',
    hint: 'Minesweeper: the hidden cells a number touches. Nonogram: the row and column',
  },
  {
    key: 'haptics',
    label: 'Vibrate on long press',
    hint: 'On phones that support it',
  },
  {
    key: 'showGuide',
    label: 'Show controls, info and feedback',
    hint: 'Off: only the game is shown, with nothing below the board',
  },
];

@Component({
  selector: 'app-settings-dialog',
  templateUrl: './settings-dialog.html',
  styleUrl: './settings-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsDialog {
  protected readonly settings = inject(SettingsService);
  private readonly bestTimes = inject(BestTimesService);
  private readonly rush = inject(NonogramRushService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly toggles = TOGGLES;
  protected readonly keyActions = KEY_ACTIONS;
  protected readonly keyLabel = keyLabel;
  protected readonly cursorColors = CURSOR_COLORS;
  protected readonly numberColors = NUMBER_COLORS;
  protected readonly sampleNumbers = [1, 2, 3, 4, 5, 6];

  /** The action waiting for its new key, if any. */
  protected readonly listeningFor = signal<KeyAction | null>(null);
  protected readonly keyError = signal('');
  protected readonly confirmingReset = signal(false);
  protected readonly statusMessage = signal('');
  private confirmTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.confirmTimer));
  }

  open(): void {
    this.statusMessage.set('');
    this.dialog().nativeElement.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  protected onClosed(): void {
    this.listeningFor.set(null);
    this.keyError.set('');
    this.confirmingReset.set(false);
  }

  /** A click on the dimmed area outside the panel lands on the dialog element itself. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  protected setToggle(key: ToggleKey, event: Event): void {
    const changes: Partial<Settings> = {};
    changes[key] = (event.target as HTMLInputElement).checked;
    this.settings.update(changes);
  }

  protected setNumberColors(value: NumberColors): void {
    this.settings.update({ numberColors: value });
  }

  protected setCursorColor(color: string | null): void {
    this.settings.update({ cursorColor: color });
  }

  protected onCustomCursor(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    if (isHexColor(value)) this.setCursorColor(value.toLowerCase());
  }

  /** True when the chosen color is not one of the ready-made ones. */
  protected isCustomCursor(): boolean {
    const color = this.settings.settings().cursorColor;
    return color !== null && !CURSOR_COLORS.some((option) => option.value === color);
  }

  protected startListening(action: KeyAction): void {
    this.keyError.set('');
    this.listeningFor.set(this.listeningFor() === action ? null : action);
  }

  protected stopListening(): void {
    this.listeningFor.set(null);
  }

  protected onBindingKeydown(event: KeyboardEvent, action: KeyAction): void {
    if (this.listeningFor() !== action || event.key === 'Tab') return;
    // While listening, the key is the answer: it must not close the dialog or press the button.
    event.preventDefault();
    event.stopPropagation();

    if (event.key === 'Escape') {
      this.listeningFor.set(null);
    } else if (isBindableKey(event.key)) {
      this.settings.setKey(action, event.key);
      this.listeningFor.set(null);
      this.keyError.set('');
    } else {
      this.keyError.set(`${event.key} has a fixed use. Choose a letter, digit, symbol or Space.`);
    }
  }

  protected resetBestTimes(): void {
    clearTimeout(this.confirmTimer);
    if (!this.confirmingReset()) {
      this.confirmingReset.set(true);
      this.confirmTimer = setTimeout(() => this.confirmingReset.set(false), 4000);
      return;
    }
    this.bestTimes.clear();
    this.rush.clearRecords();
    this.confirmingReset.set(false);
    this.statusMessage.set('Best times deleted.');
  }

  protected restoreDefaults(): void {
    this.settings.reset();
    this.statusMessage.set('Settings restored to defaults.');
  }
}
