/**
 * The colors of each theme live in src/_board-themes.scss; this list is for the picker.
 * All after Slate are unlocked by quests (see the rewards in quest.model.ts).
 */
export const BOARD_THEMES = [
  { id: 'classic', label: 'Classic' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'forest', label: 'Forest' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'lavender', label: 'Lavender' },
  { id: 'slate', label: 'Slate' },
  { id: 'blueprint', label: 'Blueprint' },
  { id: 'candy', label: 'Candy' },
  { id: 'neon', label: 'Neon Nights' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'lava', label: 'Lava' },
  { id: 'cat', label: 'Cat Café' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'chalkboard', label: 'Chalkboard' },
  { id: 'notebook', label: 'Notebook' },
  { id: 'royal', label: 'Royal' },
  { id: 'galaxy', label: 'Galaxy' },
  { id: 'retro', label: 'OG' },
  // Unlocked by Nonogram quests, and usable in both games.
  { id: 'stitch', label: 'Cross-Stitch' },
  { id: 'ink', label: 'Ink & Paper' },
  { id: 'mosaic', label: 'Mosaic' },
] as const;

export type BoardThemeId = (typeof BOARD_THEMES)[number]['id'];

/** 'tile': the picture is repeated on each block. 'board': one picture across the board. */
export type TileImageMode = 'tile' | 'board';

export interface AppearanceChoices {
  boardTheme: BoardThemeId;
  tileImageMode: TileImageMode;
}

export const DEFAULT_APPEARANCE: AppearanceChoices = {
  boardTheme: 'classic',
  tileImageMode: 'tile',
};

export function isBoardThemeId(value: unknown): value is BoardThemeId {
  return BOARD_THEMES.some((theme) => theme.id === value);
}

export function parseAppearance(value: unknown): AppearanceChoices {
  if (typeof value !== 'object' || value === null) return { ...DEFAULT_APPEARANCE };
  const stored = value as Record<string, unknown>;
  return {
    boardTheme: isBoardThemeId(stored['boardTheme'])
      ? stored['boardTheme']
      : DEFAULT_APPEARANCE.boardTheme,
    tileImageMode: stored['tileImageMode'] === 'board' ? 'board' : 'tile',
  };
}
