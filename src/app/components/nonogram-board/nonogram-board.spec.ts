import { ComponentFixture, TestBed } from '@angular/core/testing';
import { createMarks } from '../../services/nonogram-logic';
import { NonogramService } from '../../services/nonogram.service';
import { NonogramBoard } from './nonogram-board';

/** Rows: 3, 2, 1 1, 2, 3 1. Columns: 3, 2, 2 1, 2, 1 1 1. */
const EXAMPLE = ['..###', '..##.', '#...#', '##...', '###.#'].map((row) =>
  [...row].map((ch) => ch === '#'),
);

describe('NonogramBoard', () => {
  let fixture: ComponentFixture<NonogramBoard>;
  let game: NonogramService;
  let host: HTMLElement;

  const cell = (row: number, col: number) =>
    host.querySelector(`[data-row="${row}"][data-col="${col}"]`) as HTMLButtonElement;
  /** Each clue as its numbers joined by spaces. */
  const texts = (selector: string) =>
    [...host.querySelectorAll(selector)].map((clue) =>
      [...clue.querySelectorAll('span')].map((n) => n.textContent?.trim()).join(' '),
    );

  function refresh(): void {
    TestBed.tick();
    fixture.detectChanges();
  }

  function press(key: string, options: KeyboardEventInit = {}): void {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...options,
    });
    (document.activeElement ?? document.body).dispatchEvent(event);
    refresh();
  }

  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      setTimeout(() => callback(0)),
    );
    Element.prototype.scrollIntoView = () => undefined;

    game = TestBed.inject(NonogramService);
    game.setSize('small');
    game.solution.set(EXAMPLE);
    game.marks.set(createMarks({ rows: 5, cols: 5 }));
    fixture = TestBed.createComponent(NonogramBoard);
    host = fixture.nativeElement as HTMLElement;
    document.body.appendChild(host);
    refresh();
  });

  afterEach(() => {
    host.remove();
    vi.unstubAllGlobals();
  });

  it('shows the clues of every row and column', () => {
    expect(texts('.row-clue')).toEqual(['3', '2', '1 1', '2', '3 1']);
    expect(texts('.col-clue')).toEqual(['3', '2', '2 1', '2', '1 1 1']);
  });

  it('fills with a click and crosses with a right-click or Shift + click', () => {
    cell(0, 2).click();
    refresh();
    expect(cell(0, 2).classList).toContain('filled');

    cell(0, 0).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    refresh();
    expect(cell(0, 0).classList).toContain('crossed');

    cell(0, 1).dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    refresh();
    expect(cell(0, 1).classList).toContain('crossed');
  });

  it('marks a line as done once its filled cells match the clue', () => {
    expect(host.querySelectorAll('.row-clue.done').length).toBe(0);
    [2, 3, 4].forEach((col) => cell(0, col).click());
    refresh();
    expect(host.querySelectorAll('.row-clue')[0].classList).toContain('done');
  });

  it('plays with the keyboard: move, fill, cross, switch mode', () => {
    cell(0, 0).focus();
    refresh();
    press('ArrowRight');
    press('ArrowRight');
    expect(document.activeElement).toBe(cell(0, 2));

    press('Enter');
    expect(game.marks()[0][2]).toBe('filled');
    press('ArrowLeft');
    press('f');
    expect(game.marks()[0][1]).toBe('crossed');

    press('m');
    expect(game.crossMode()).toBe(true);
  });

  it('starts a new puzzle and shows a hint from the keyboard', () => {
    press('h');
    expect(game.hint()).not.toBeNull();
    press('r');
    expect(game.hint()).toBeNull();
    expect(game.status()).toBe('ready');
  });

  it('reads out each cell with its state and the clues of its lines', () => {
    expect(cell(2, 0).getAttribute('aria-label')).toBe(
      'row 3, column 1, empty, row clue 1 1, column clue 3',
    );
    cell(2, 0).click();
    refresh();
    expect(cell(2, 0).getAttribute('aria-label')).toContain('filled');
  });

  it('only the cursor cell is reachable with Tab', () => {
    const reachable = [...host.querySelectorAll('.cell')].filter(
      (el) => (el as HTMLButtonElement).tabIndex === 0,
    );
    expect(reachable).toEqual([cell(0, 0)]);
  });
});
