import {
  currentStreak,
  dailyDate,
  dailyShareText,
  dayNumber,
  nextDailyAt,
  timeUntil,
} from './daily.model';

const at = (iso: string) => Date.parse(iso);

describe('daily dates', () => {
  it('counts days from Daily #1', () => {
    expect(dayNumber('2026-12-17')).toBe(1);
    expect(dayNumber('2026-12-18')).toBe(2);
    expect(dayNumber('2027-01-01')).toBe(16);
  });

  it('uses German time, so the day changes at midnight there, not in London', () => {
    // 23:30 UTC in winter is already 00:30 in Germany.
    expect(dailyDate(at('2026-12-17T22:59:00Z'))).toBe('2026-12-17');
    expect(dailyDate(at('2026-12-17T23:30:00Z'))).toBe('2026-12-18');
    // In summer Germany is two hours ahead.
    expect(dailyDate(at('2027-07-01T21:59:00Z'))).toBe('2027-07-01');
    expect(dailyDate(at('2027-07-01T22:00:00Z'))).toBe('2027-07-02');
  });

  it('knows when the next board starts, in winter, in summer and around the clock change', () => {
    expect(nextDailyAt(at('2026-12-17T10:00:00Z'))).toBe(at('2026-12-17T23:00:00Z'));
    expect(nextDailyAt(at('2027-07-01T10:00:00Z'))).toBe(at('2027-07-01T22:00:00Z'));
    // Clocks go forward in the night to 28 March 2027; that midnight is still winter time.
    expect(nextDailyAt(at('2027-03-27T12:00:00Z'))).toBe(at('2027-03-27T23:00:00Z'));
    expect(nextDailyAt(at('2027-03-28T12:00:00Z'))).toBe(at('2027-03-28T22:00:00Z'));
  });

  it('says how long until then', () => {
    expect(timeUntil((5 * 60 + 12) * 60_000)).toBe('in 5 h 12 min');
    expect(timeUntil(8 * 60_000)).toBe('in 8 min');
    expect(timeUntil(0)).toBe('in 1 min');
  });
});

describe('daily streak', () => {
  it('counts the days won in a row up to today', () => {
    expect(currentStreak(new Set([3, 4, 5]), 5, false)).toBe(3);
    expect(currentStreak(new Set([1, 3, 4, 5]), 5, false)).toBe(3);
  });

  it('keeps yesterday’s streak while today is still open', () => {
    expect(currentStreak(new Set([3, 4]), 5, false)).toBe(2);
  });

  it('ends after a loss today or a missed day', () => {
    expect(currentStreak(new Set([3, 4]), 5, true)).toBe(0);
    expect(currentStreak(new Set([2, 3]), 5, false)).toBe(0);
  });
});

describe('daily share text', () => {
  it('describes a won run with place and streak, without emojis', () => {
    const text = dailyShareText(12, true, '1:23.45', { rank: 3, total: 17, streak: 5 });
    expect(text).toBe(
      'Minesweeper Duel, Daily #12\nCleared in 1:23.45, place 3 of 17\nStreak: 5 days\nminesweeperduel.com',
    );
  });

  it('describes a lost run, or a run without a place', () => {
    expect(dailyShareText(12, false, '0:42.00', null)).toContain('Hit a mine after 0:42.00');
    expect(dailyShareText(12, true, '1:23.45', null)).toContain('Cleared in 1:23.45\n');
  });
});
