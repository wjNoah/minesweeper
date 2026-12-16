import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Mark } from '../../models/nonogram.model';
import { NonogramHint } from '../../services/nonogram-logic';

const LONG_PRESS_MS = 400;
/** A finger moving further than this is scrolling, not pressing. */
const MOVE_TOLERANCE_PX = 10;

const HINT_LABELS: Record<NonogramHint['kind'], string> = {
  fill: 'fill this cell',
  cross: 'this cell stays empty',
  wrong: 'this mark is wrong',
};

/** One nonogram cell. Shows a mark and reports input; the service decides what it means. */
@Component({
  selector: 'app-nonogram-cell',
  templateUrl: './nonogram-cell.html',
  styleUrl: './nonogram-cell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NonogramCell {
  readonly mark = input.required<Mark>();
  readonly row = input.required<number>();
  readonly col = input.required<number>();
  /** Clues of this cell's row and column, read out with the cell. */
  readonly clueText = input('');
  /** The one cell that is reachable with Tab (roving tabindex). */
  readonly focusable = input(false);
  /** In the row or column of the cell being pointed at. */
  readonly highlighted = input(false);
  readonly hint = input<NonogramHint['kind'] | null>(null);
  readonly haptics = input(true);

  /** Click or tap. */
  readonly primary = output<void>();
  /** Right-click, two-finger click, Shift + click or long press. */
  readonly secondary = output<void>();
  readonly hovered = output<void>();

  protected readonly pressing = signal(false);
  private pressTimer: ReturnType<typeof setTimeout> | undefined;
  private pressStartX = 0;
  private pressStartY = 0;
  private suppressNextClick = false;

  protected readonly label = computed(() => {
    const hint = this.hint();
    const parts = [`row ${this.row() + 1}, column ${this.col() + 1}, ${this.mark()}`];
    if (hint) parts.push(`hint: ${HINT_LABELS[hint]}`);
    if (this.clueText()) parts.push(this.clueText());
    return parts.join(', ');
  });

  protected onClick(event: MouseEvent): void {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }
    if (event.shiftKey) {
      this.secondary.emit();
    } else {
      this.primary.emit();
    }
  }

  protected onContextMenu(event: MouseEvent): void {
    event.preventDefault();
    if (this.suppressNextClick) return; // The long press already crossed this cell.
    if (this.pressTimer !== undefined) {
      // Some touch browsers fire contextmenu before our timer: treat it as the long press.
      this.completeLongPress();
      return;
    }
    this.secondary.emit();
  }

  protected onPointerDown(event: PointerEvent): void {
    this.suppressNextClick = false;
    if (event.pointerType !== 'touch') return;
    this.cancelPress();
    this.pressStartX = event.clientX;
    this.pressStartY = event.clientY;
    this.pressing.set(true);
    this.pressTimer = setTimeout(() => this.completeLongPress(), LONG_PRESS_MS);
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.pressTimer === undefined) return;
    const distance = Math.hypot(event.clientX - this.pressStartX, event.clientY - this.pressStartY);
    if (distance > MOVE_TOLERANCE_PX) this.cancelPress();
  }

  protected cancelPress(): void {
    clearTimeout(this.pressTimer);
    this.pressTimer = undefined;
    this.pressing.set(false);
  }

  private completeLongPress(): void {
    this.cancelPress();
    // The browser still sends a click when the finger lifts, which must not fill the cell.
    this.suppressNextClick = true;
    if (this.haptics()) navigator.vibrate?.(30);
    this.secondary.emit();
  }
}
