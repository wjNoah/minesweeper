import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { GameId, GameSwitchService } from '../../services/game-switch.service';
import { GameService } from '../../services/game.service';

interface GameEntry {
  id: GameId;
  label: string;
  description: string;
}

const GAMES: readonly GameEntry[] = [
  { id: 'minesweeper', label: 'Minesweeper', description: 'Find the mines' },
  { id: 'nonogram', label: 'Nonogram', description: 'Fill in the picture' },
];

/** Icon button in the header that opens a small menu to pick the game. */
@Component({
  selector: 'app-game-menu',
  templateUrl: './game-menu.html',
  styleUrl: './game-menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerdown)': 'onOutsidePointer($event)',
    '(keydown)': 'onKeydown($event)',
  },
})
export class GameMenu {
  protected readonly switcher = inject(GameSwitchService);
  private readonly game = inject(GameService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');

  protected readonly games = GAMES;
  protected readonly open = signal(false);
  /** Switching during a 1v1 round would lose it. */
  protected readonly locked = computed(() => this.game.mode() === 'match');

  protected toggle(): void {
    if (this.open()) {
      this.close();
    } else {
      this.open.set(true);
      // Focus the current game once the menu is on screen.
      setTimeout(() =>
        this.items()
          .find((item) => item.ariaChecked === 'true')
          ?.focus(),
      );
    }
  }

  protected choose(id: GameId): void {
    this.switcher.game.set(id);
    this.close();
  }

  protected onOutsidePointer(event: PointerEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.open()) return;
    const items = this.items();
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape') {
      this.close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    } else if (event.key === 'Tab') {
      this.open.set(false);
      return;
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  private close(): void {
    this.open.set(false);
    this.trigger().nativeElement.focus();
  }

  private items(): HTMLButtonElement[] {
    return [
      ...this.host.nativeElement.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'),
    ];
  }
}
