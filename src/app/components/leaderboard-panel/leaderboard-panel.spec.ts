import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LeaderboardPage } from '../../models/leaderboard.model';
import { DailyService } from '../../services/daily.service';
import { LeaderboardError, LeaderboardService } from '../../services/leaderboard.service';
import { LeaderboardPanel } from './leaderboard-panel';

const PAGE: LeaderboardPage = {
  board: 'beginner',
  entries: [
    { rank: 1, nickname: 'Ben', ms: 4_210 },
    { rank: 2, nickname: 'Cleo', ms: 5_000 },
  ],
  you: { rank: 7, nickname: 'Anna', ms: 9_990 },
  total: 9,
};

describe('LeaderboardPanel', () => {
  let fixture: ComponentFixture<LeaderboardPanel>;
  let host: HTMLElement;
  let leaderboard: LeaderboardService;
  let page: ReturnType<typeof vi.spyOn>;

  async function render(): Promise<void> {
    fixture = TestBed.createComponent(LeaderboardPanel);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const rows = () =>
    [...host.querySelectorAll('tbody tr:not(.gap)')].map((row) =>
      [...row.querySelectorAll('td')]
        .map((cell) => cell.textContent?.replace(/\s+/g, ' ').trim())
        .join(' '),
    );

  beforeEach(() => {
    localStorage.clear();
    leaderboard = TestBed.inject(LeaderboardService);
    page = vi.spyOn(leaderboard, 'page').mockResolvedValue(PAGE);
  });

  it('offers to join when this browser has no profile', async () => {
    await render();
    expect(host.querySelector('input[autocomplete="nickname"]')).not.toBeNull();
    expect(host.textContent).toContain('No email, no password');
  });

  it('lists the best times, with the player below the list when further down', async () => {
    leaderboard.profile.set({ nickname: 'Anna', key: 'ABCDEFGHJKMNPQRSTUVW' });
    await render();
    expect(rows()).toEqual(['1 Ben 0:04.21', '2 Cleo 0:05.00', '7 Anna you 0:09.99']);
    expect(host.querySelector('tr.you')?.textContent).toContain('Anna');
  });

  it('loads another board when the difficulty or no-guessing changes', async () => {
    await render();
    [...host.querySelectorAll<HTMLButtonElement>('.segmented button')]
      .find((b) => b.textContent?.trim() === 'Expert')!
      .click();
    await fixture.whenStable();
    host.querySelector<HTMLInputElement>('.check input')!.click();
    await fixture.whenStable();
    expect(page).toHaveBeenCalledWith('expert');
    expect(page).toHaveBeenLastCalledWith('expert-ng');
  });

  it('says when the leaderboard can’t be reached, with a way to try again', async () => {
    page.mockRejectedValueOnce(new LeaderboardError("Can't reach the leaderboard."));
    await render();
    expect(host.querySelector('.error')?.textContent).toContain("Can't reach the leaderboard.");
    host.querySelector<HTMLButtonElement>('.error .link')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(rows().length).toBe(3);
  });

  it('shows the transfer code in groups of four', async () => {
    leaderboard.profile.set({ nickname: 'Anna', key: 'ABCDEFGHJKMNPQRSTUVW' });
    await render();
    [...host.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent?.trim() === 'Transfer code')!
      .click();
    fixture.detectChanges();
    expect(host.querySelector('code')?.textContent).toBe('ABCD-EFGH-JKMN-PQRS-TUVW');
  });

  it('shows the daily ranking for today, and yesterday on request', async () => {
    const daily = TestBed.inject(DailyService);
    vi.spyOn(daily, 'today').mockResolvedValue(5);
    const dailyPage = vi
      .spyOn(daily, 'page')
      .mockResolvedValue({
        day: 5,
        entries: [{ rank: 1, nickname: 'Ben', ms: 61_000 }],
        you: null,
        total: 1,
      });
    daily.puzzle.set({
      day: 5,
      date: '2026-12-21',
      seed: 1,
      attempts: 1,
      noGuess: true,
      nextAt: Date.now() + 60_000,
      you: null,
    });
    await render();
    const button = (label: string) =>
      [...host.querySelectorAll<HTMLButtonElement>('.segmented button')].find(
        (b) => b.textContent?.trim() === label,
      )!;

    button('Daily').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(dailyPage).toHaveBeenLastCalledWith(5);
    expect(rows()).toEqual(['1 Ben 1:01.00']);
    expect(host.textContent).toContain('1 player cleared this daily board.');
    expect(host.querySelector('.check')).toBeNull();

    button('Yesterday').click();
    await fixture.whenStable();
    expect(dailyPage).toHaveBeenLastCalledWith(4);
  });
});
