import { effect, Injectable, signal } from '@angular/core';

export type GameId = 'minesweeper' | 'nonogram';

export const GAME_STORAGE_KEY = 'minesweeper.game';

const TITLES: Record<GameId, string> = {
  minesweeper: 'Minesweeper Duel: Play Free Online, 1v1 and No-Guess Mode',
  nonogram: 'Nonogram: Free Picture Logic Puzzles | Minesweeper Duel',
};

/** Which game is on screen. Remembered in this browser, so the next visit opens the same one. */
@Injectable({ providedIn: 'root' })
export class GameSwitchService {
  readonly game = signal<GameId>(load());

  constructor() {
    effect(() => {
      const game = this.game();
      document.title = TITLES[game];
      try {
        localStorage.setItem(GAME_STORAGE_KEY, game);
      } catch {
        // Storage full or blocked: the choice still holds for this visit.
      }
    });
  }
}

function load(): GameId {
  try {
    return localStorage.getItem(GAME_STORAGE_KEY) === 'nonogram' ? 'nonogram' : 'minesweeper';
  } catch {
    return 'minesweeper';
  }
}
