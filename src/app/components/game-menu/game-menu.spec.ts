import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GameSwitchService } from '../../services/game-switch.service';
import { GameService } from '../../services/game.service';
import { GameMenu } from './game-menu';

describe('GameMenu', () => {
  let fixture: ComponentFixture<GameMenu>;
  let host: HTMLElement;

  const trigger = () => host.querySelector('[aria-haspopup="menu"]') as HTMLButtonElement;
  const items = () => [...host.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];

  function refresh(): void {
    TestBed.tick();
    fixture.detectChanges();
  }

  function key(name: string): void {
    (document.activeElement as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
    refresh();
  }

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    fixture = TestBed.createComponent(GameMenu);
    host = fixture.nativeElement as HTMLElement;
    document.body.appendChild(host);
    refresh();
  });

  afterEach(() => {
    host.remove();
    vi.useRealTimers();
  });

  it('is an icon button that opens a menu with both games, the current one checked', () => {
    expect(trigger().getAttribute('aria-label')).toBe('Choose game');
    expect(items()).toEqual([]);

    trigger().click();
    refresh();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(items().map((i) => i.querySelector('.label')?.textContent)).toEqual([
      'Minesweeper',
      'Nonogram',
    ]);
    expect(items().map((i) => i.getAttribute('aria-checked'))).toEqual(['true', 'false']);
  });

  it('switches the game and closes', () => {
    trigger().click();
    refresh();
    items()[1].click();
    refresh();
    expect(TestBed.inject(GameSwitchService).game()).toBe('nonogram');
    expect(items()).toEqual([]);
    expect(document.activeElement).toBe(trigger());
  });

  it('works with the keyboard: arrows move, Escape closes', () => {
    trigger().click();
    refresh();
    vi.runAllTimers();
    expect(document.activeElement).toBe(items()[0]);

    key('ArrowDown');
    expect(document.activeElement).toBe(items()[1]);
    key('ArrowDown');
    expect(document.activeElement).toBe(items()[0]);

    key('Escape');
    expect(items()).toEqual([]);
    expect(document.activeElement).toBe(trigger());
  });

  it('closes on a click outside', () => {
    trigger().click();
    refresh();
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    refresh();
    expect(items()).toEqual([]);
  });

  it('is locked during a 1v1 round', () => {
    TestBed.inject(GameService).mode.set('match');
    refresh();
    expect(trigger().disabled).toBe(true);
  });
});
