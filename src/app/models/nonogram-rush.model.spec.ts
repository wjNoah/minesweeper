import {
  boardSeconds,
  isBetterRecord,
  parseRushRecords,
  RUSH_LEVELS,
  rushRecordKey,
} from './nonogram-rush.model';

describe('Rush rules', () => {
  it('gives each board less time, but never less than the shortest', () => {
    expect([0, 1, 2].map((i) => boardSeconds('easy', i))).toEqual([60, 50, 40]);
    expect(boardSeconds('easy', 4)).toBe(20);
    expect(boardSeconds('easy', 50)).toBe(20);
    expect([0, 1, 2].map((i) => boardSeconds('hard', i))).toEqual([240, 200, 160]);
  });

  it('harder levels have bigger boards and more time', () => {
    const sizes = RUSH_LEVELS.map((level) => level.size.rows);
    expect(sizes).toEqual([5, 7, 10]);
    for (let i = 1; i < RUSH_LEVELS.length; i++) {
      expect(RUSH_LEVELS[i].firstBoard).toBeGreaterThan(RUSH_LEVELS[i - 1].firstBoard);
      expect(RUSH_LEVELS[i].timed).toBeGreaterThan(RUSH_LEVELS[i - 1].timed);
    }
  });

  it('Three boards keeps the fastest time, the others the most boards', () => {
    expect(isBetterRecord('three', 90, undefined)).toBe(true);
    expect(isBetterRecord('three', 80, 90)).toBe(true);
    expect(isBetterRecord('three', 95, 90)).toBe(false);
    expect(isBetterRecord('endless', 6, 5)).toBe(true);
    expect(isBetterRecord('timed', 5, 5)).toBe(false);
  });

  it('reads stored records and drops anything broken', () => {
    const raw = JSON.stringify({
      'three-easy': 75,
      'timed-hard': 4,
      'endless-medium': 3,
      'endless-easy': -1,
      'three-normal': 'fast',
    });
    expect(parseRushRecords(raw)).toEqual({ 'three-easy': 75, 'timed-hard': 4 });
    expect(parseRushRecords('not json')).toEqual({});
    expect(parseRushRecords(null)).toEqual({});
    expect(rushRecordKey('endless', 'normal')).toBe('endless-normal');
  });
});
