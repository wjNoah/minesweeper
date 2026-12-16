import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { Quest, QuestGame, rewardLabels } from '../../models/quest.model';
import { GameSwitchService } from '../../services/game-switch.service';
import { QuestService } from '../../services/quest.service';

const GAME_TITLES: Record<QuestGame, string> = {
  minesweeper: 'Minesweeper',
  nonogram: 'Nonogram',
};

@Component({
  selector: 'app-quests-dialog',
  templateUrl: './quests-dialog.html',
  styleUrl: './quests-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestsDialog {
  protected readonly quests = inject(QuestService);
  private readonly switcher = inject(GameSwitchService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /**
   * One group per game, the one on screen first. In each, open quests first in their
   * order, finished ones at the end.
   */
  protected readonly groups = computed(() => {
    const list = this.quests.list();
    const current = this.switcher.game();
    const games: QuestGame[] =
      current === 'nonogram' ? ['nonogram', 'minesweeper'] : ['minesweeper', 'nonogram'];
    return games.map((game) => {
      const entries = list.filter((entry) => entry.quest.game === game);
      return {
        game,
        title: GAME_TITLES[game],
        entries: [
          ...entries.filter((entry) => entry.completedAt === null),
          ...entries.filter((entry) => entry.completedAt !== null),
        ],
      };
    });
  });

  open(): void {
    this.dialog().nativeElement.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  /** "the No flags mode and the Mirror mode", or empty for quests without a reward. */
  protected rewardText(quest: Quest): string {
    return rewardLabels(quest).join(' and ');
  }

  protected percent(progress: number, goal: number): number {
    return Math.round((100 * progress) / goal);
  }
}
