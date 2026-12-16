import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { fitCellSize } from '../../models/board-fit';
import { cursorStep, Position } from '../../models/navigation';
import { column, lineMatches } from '../../services/nonogram-logic';
import { NonogramRushService } from '../../services/nonogram-rush.service';
import { NonogramService } from '../../services/nonogram.service';
import { SettingsService } from '../../services/settings.service';
import { NonogramCell } from '../nonogram-cell/nonogram-cell';

/** Every fifth line gets a wider gap, so long rows are easier to count. */
const GROUP = 5;
/** Size of one clue number, as a share of the cell size (see nonogram-board.scss). */
const CLUE_SHARE = 0.6;

@Component({
  selector: 'app-nonogram-board',
  imports: [NonogramCell],
  templateUrl: './nonogram-board.html',
  styleUrl: './nonogram-board.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
    '(window:resize)': 'scheduleFit()',
    '[style.--cell-size.px]': 'fittedCellSize()',
  },
})
export class NonogramBoard {
  protected readonly game = inject(NonogramService);
  private readonly rush = inject(NonogramRushService);
  protected readonly settings = inject(SettingsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly cursorPosition = signal<Position>({ row: 0, col: 0 });
  /** Keyboard cursor, kept inside the grid when the size changes. It is also where Tab lands. */
  private readonly cursor = computed(() => {
    const { rows, cols } = this.game.size();
    const { row, col } = this.cursorPosition();
    return { row: Math.min(row, rows - 1), col: Math.min(col, cols - 1) };
  });
  /** Cell under the mouse, so the keys work while pointing. */
  private readonly hovered = signal<Position | null>(null);
  private readonly focusInBoard = signal(false);
  /** The cell being pointed at or under the keyboard cursor. */
  private readonly active = computed(
    () => this.hovered() ?? (this.focusInBoard() ? this.cursor() : null),
  );

  /** Lines whose filled cells already match their clue, shown as done. */
  protected readonly rowsDone = computed(() =>
    this.game.marks().map((row, r) => lineMatches(row, this.game.clues().rows[r])),
  );
  protected readonly colsDone = computed(() =>
    this.game.clues().cols.map((clue, c) => lineMatches(column(this.game.marks(), c), clue)),
  );

  private readonly fillScreen = computed(() => !this.settings.settings().showGuide);
  protected readonly fittedCellSize = signal<number | null>(null);

  constructor() {
    effect(() => {
      this.fillScreen();
      this.game.size();
      this.game.clues();
      this.settings.settings().cellScale;
      untracked(() => this.scheduleFit());
    });

    afterNextRender(() => {
      const page = this.host.nativeElement.parentElement;
      if (!page || typeof ResizeObserver !== 'function') return;
      const observer = new ResizeObserver(() => this.scheduleFit());
      observer.observe(page);
      inject(DestroyRef).onDestroy(() => observer.disconnect());
    });

    // Move the keyboard cursor to a new hint and scroll it into view.
    effect(() => {
      const hint = this.game.hint();
      if (!hint) return;
      this.cursorPosition.set({ row: hint.row, col: hint.col });
      const button = this.cellButton(hint.row, hint.col);
      button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (untracked(this.focusInBoard)) button?.focus();
    });
  }

  /** A clue as text, "0" for a line without blocks. */
  protected clueLabel(clue: readonly number[]): string {
    return clue.length === 0 ? '0' : clue.join(' ');
  }

  protected clueText(row: number, col: number): string {
    const { rows, cols } = this.game.clues();
    return `row clue ${this.clueLabel(rows[row])}, column clue ${this.clueLabel(cols[col])}`;
  }

  protected isCursor(row: number, col: number): boolean {
    const cursor = this.cursor();
    return cursor.row === row && cursor.col === col;
  }

  protected isActiveRow(row: number): boolean {
    return this.settings.settings().highlightNeighbors && this.active()?.row === row;
  }

  protected isActiveCol(col: number): boolean {
    return this.settings.settings().highlightNeighbors && this.active()?.col === col;
  }

  protected hintFor(row: number, col: number) {
    const hint = this.game.hint();
    return hint && hint.row === row && hint.col === col ? hint.kind : null;
  }

  protected groupEnd(index: number, count: number): boolean {
    return index % GROUP === GROUP - 1 && index !== count - 1;
  }

  protected onFocusIn(event: FocusEvent): void {
    const target = event.target instanceof HTMLElement ? event.target : null;
    const row = Number(target?.dataset['row']);
    const col = Number(target?.dataset['col']);
    if (target?.dataset['row'] !== undefined && Number.isInteger(row) && Number.isInteger(col)) {
      this.cursorPosition.set({ row, col });
    }
    this.onFocusChange();
  }

  protected onFocusChange(): void {
    // focusout fires before focus lands on the next cell, so check on the next frame.
    requestAnimationFrame(() =>
      this.focusInBoard.set(this.host.nativeElement.contains(document.activeElement)),
    );
  }

  protected onHover(row: number, col: number): void {
    this.hovered.set({ row, col });
  }

  protected onPointerLeave(): void {
    this.hovered.set(null);
  }

  protected onPrimary(row: number, col: number): void {
    this.cursorPosition.set({ row, col });
    this.game.primaryAction(row, col);
  }

  protected onSecondary(row: number, col: number): void {
    this.cursorPosition.set({ row, col });
    this.game.cross(row, col);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target?.closest('input, select, textarea, dialog')) return;

    const keys = this.settings.settings().keys;
    const key = event.key.toLowerCase();
    const focusInBoard = this.host.nativeElement.contains(document.activeElement);
    const noFocus = document.activeElement === document.body;
    // Space on another focused button (like New game) should just press that button.
    if (key === ' ' && !focusInBoard && target?.closest('button, a')) return;

    const active = this.hovered() ?? (focusInBoard ? this.cursor() : null);
    const step = cursorStep(event);
    // Holding a key must not toggle a cell again and again. Only moving repeats.
    if (event.repeat && !step) {
      if (focusInBoard && (key === 'enter' || key === ' ')) event.preventDefault();
      return;
    }
    if (key === keys.newGame) {
      // In Rush a new board would dodge a hard one, so the key does nothing there.
      if (!this.rush.active()) this.game.newGame();
    } else if (key === keys.hint) {
      this.game.showHint();
    } else if (key === keys.flagMode) {
      this.game.setCrossMode(!this.game.crossMode());
    } else if (key === keys.flag && active) {
      this.game.cross(active.row, active.col);
    } else if ((key === 'enter' || key === keys.reveal) && active && (focusInBoard || noFocus)) {
      event.preventDefault();
      this.game.fill(active.row, active.col);
    } else if (step && focusInBoard) {
      event.preventDefault();
      this.moveCursor(step);
    } else {
      return;
    }
    if (key === ' ') event.preventDefault();
  }

  /** Measures once Angular has updated the page, when sizes are final. */
  protected scheduleFit(): void {
    setTimeout(() => this.fitToScreen());
  }

  private fitToScreen(): void {
    const page = this.host.nativeElement.parentElement;
    const board = this.host.nativeElement.querySelector<HTMLElement>('.board');
    if (!this.fillScreen() || !page || !board) {
      this.fittedCellSize.set(null);
      return;
    }
    const pageStyle = getComputedStyle(page);
    const boardStyle = getComputedStyle(board);
    const px = (value: string) => parseFloat(value) || 0;
    const top = this.host.nativeElement.getBoundingClientRect().top + window.scrollY;
    const below = px(pageStyle.paddingBottom) + px(pageStyle.marginBottom);
    const width = page.clientWidth - px(pageStyle.paddingLeft) - px(pageStyle.paddingRight);
    const frame = px(boardStyle.paddingLeft) * 2 + px(boardStyle.borderLeftWidth) * 2;

    // The clues take room too: count them as part-cells.
    const { rows, cols } = this.game.clues();
    const longest = (clues: number[][]) => Math.max(1, ...clues.map((clue) => clue.length));
    const grid = {
      rows: this.game.size().rows + longest(cols) * CLUE_SHARE + 1,
      cols: this.game.size().cols + longest(rows) * CLUE_SHARE + 1,
    };
    const normal = 32 * this.settings.settings().cellScale;
    this.fittedCellSize.set(
      fitCellSize({ width, height: window.innerHeight - top - below }, grid, frame, normal),
    );
  }

  private moveCursor(step: Position): void {
    const { rows, cols } = this.game.size();
    const { row, col } = this.cursor();
    const next = {
      row: Math.min(rows - 1, Math.max(0, row + step.row)),
      col: Math.min(cols - 1, Math.max(0, col + step.col)),
    };
    this.cursorPosition.set(next);
    this.hovered.set(null);
    this.cellButton(next.row, next.col)?.focus();
  }

  private cellButton(row: number, col: number): HTMLButtonElement | null {
    return this.host.nativeElement.querySelector<HTMLButtonElement>(
      `[data-row="${row}"][data-col="${col}"]`,
    );
  }
}
