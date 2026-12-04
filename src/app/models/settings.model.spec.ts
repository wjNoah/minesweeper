import {
  CURSOR_COLORS,
  cursorEdgeColor,
  DEFAULT_SETTINGS,
  isBindableKey,
  keyLabel,
  parseSettings,
  rebindKey,
} from './settings.model';

describe('parseSettings', () => {
  it('returns the defaults for missing or broken data', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('dark')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid values and replaces invalid ones', () => {
    const settings = parseSettings({ theme: 'dark', cellScale: 7, haptics: false, safeArea: 'no' });
    expect(settings.theme).toBe('dark');
    expect(settings.cellScale).toBe(1);
    expect(settings.haptics).toBe(false);
    expect(settings.safeArea).toBe(true);
  });

  it('remembers the game mode and ignores unknown ones', () => {
    expect(parseSettings({}).gameMode).toBe('normal');
    expect(parseSettings({ gameMode: 'fog' }).gameMode).toBe('fog');
    expect(parseSettings({ gameMode: 'chaos' }).gameMode).toBe('normal');
  });

  it('shows the controls and info unless the player turned them off', () => {
    expect(parseSettings({}).showGuide).toBe(true);
    expect(parseSettings({ showGuide: false }).showGuide).toBe(false);
    expect(parseSettings({ showGuide: 'no' }).showGuide).toBe(true);
  });

  it('falls back to default keys when two actions share a key', () => {
    const settings = parseSettings({
      keys: { flag: 'x', reveal: 'x', newGame: 'r', flagMode: 'm' },
    });
    expect(settings.keys).toEqual(DEFAULT_SETTINGS.keys);
  });

  it('ignores reserved keys in stored bindings', () => {
    const settings = parseSettings({ keys: { flag: 'Enter' } });
    expect(settings.keys.flag).toBe('f');
  });

  it('ignores W A S D in stored bindings, because they move the cursor', () => {
    const settings = parseSettings({ keys: { flag: 'w', hint: 'd' } });
    expect(settings.keys.flag).toBe('f');
    expect(settings.keys.hint).toBe('h');
  });
});

describe('rebindKey', () => {
  it('binds a new key in lower case', () => {
    expect(rebindKey(DEFAULT_SETTINGS.keys, 'flag', 'X').flag).toBe('x');
  });

  it('swaps keys when the new key belongs to another action', () => {
    const keys = rebindKey(DEFAULT_SETTINGS.keys, 'flag', 'r');
    expect(keys.flag).toBe('r');
    expect(keys.newGame).toBe('f');
  });
});

describe('isBindableKey and keyLabel', () => {
  it('allows single characters and Space, but not fixed keys', () => {
    expect(isBindableKey('q')).toBe(true);
    expect(isBindableKey(' ')).toBe(true);
    expect(isBindableKey('ArrowUp')).toBe(false);
    expect(isBindableKey('w')).toBe(false);
    expect(isBindableKey('D')).toBe(false);
    expect(isBindableKey('Enter')).toBe(false);
    expect(isBindableKey('Shift')).toBe(false);
  });

  it('shows readable labels', () => {
    expect(keyLabel(' ')).toBe('Space');
    expect(keyLabel('f')).toBe('F');
  });
});

describe('cursor color', () => {
  it('keeps a valid color in lower case and drops anything else', () => {
    expect(parseSettings({ cursorColor: '#FFD60A' }).cursorColor).toBe('#ffd60a');
    expect(parseSettings({ cursorColor: 'red' }).cursorColor).toBeNull();
    expect(parseSettings({ cursorColor: '#fff' }).cursorColor).toBeNull();
    expect(parseSettings({ cursorColor: 'url(x)' }).cursorColor).toBeNull();
    expect(parseSettings({}).cursorColor).toBeNull();
  });

  it('edges light colors in black and dark colors in white', () => {
    expect(cursorEdgeColor('#ffd60a')).toBe('#000000');
    expect(cursorEdgeColor('#ffffff')).toBe('#000000');
    expect(cursorEdgeColor('#00e5ff')).toBe('#000000');
    expect(cursorEdgeColor('#000000')).toBe('#ffffff');
    expect(cursorEdgeColor('#2f62d9')).toBe('#ffffff');
  });

  it('offers the theme color first and only valid colors after it', () => {
    expect(CURSOR_COLORS[0].value).toBeNull();
    const values = CURSOR_COLORS.slice(1).map((option) => option.value);
    expect(values.every((value) => /^#[0-9a-f]{6}$/.test(value ?? ''))).toBe(true);
    expect(new Set(values).size).toBe(values.length);
  });
});

describe('number colors', () => {
  it('keeps a known choice and falls back to the theme colors otherwise', () => {
    expect(parseSettings({ numberColors: 'colorblind' }).numberColors).toBe('colorblind');
    expect(parseSettings({ numberColors: 'single' }).numberColors).toBe('single');
    expect(parseSettings({ numberColors: 'rainbow' }).numberColors).toBe('theme');
    expect(parseSettings({}).numberColors).toBe('theme');
  });
});
