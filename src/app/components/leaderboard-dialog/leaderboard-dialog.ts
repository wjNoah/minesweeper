import { ChangeDetectionStrategy, Component, ElementRef, signal, viewChild } from '@angular/core';
import { LeaderboardPanel } from '../leaderboard-panel/leaderboard-panel';

/** The online leaderboard, behind its own button in the header. */
@Component({
  selector: 'app-leaderboard-dialog',
  imports: [LeaderboardPanel],
  templateUrl: './leaderboard-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaderboardDialog {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  /** The list is only kept while the dialog is open, so each opening loads it fresh. */
  protected readonly isOpen = signal(false);

  open(): void {
    this.isOpen.set(true);
    this.dialog().nativeElement.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }
}
