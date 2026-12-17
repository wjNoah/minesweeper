import {
  checkNickname,
  formatRankedTime,
  formatTransferCode,
  normalizeTransferCode,
  rankedBoard,
} from './leaderboard.model';

describe('nicknames', () => {
  it('keeps a good name, trimmed, with single spaces', () => {
    expect(checkNickname('  Mine   Hunter ')).toEqual({ nickname: 'Mine Hunter' });
    expect(checkNickname('Jürgen_92')).toEqual({ nickname: 'Jürgen_92' });
  });

  it('rejects names that are too short, too long, or use odd characters', () => {
    expect(checkNickname('ab')).toHaveProperty('error');
    expect(checkNickname('a'.repeat(17))).toHaveProperty('error');
    expect(checkNickname('<script>')).toHaveProperty('error');
    expect(checkNickname('emoji 🙂')).toHaveProperty('error');
  });

  it('rejects blocked words, also hidden with dots or capitals', () => {
    expect(checkNickname('The Admin')).toHaveProperty('error');
    expect(checkNickname('a.d.m.i.n')).toHaveProperty('error');
  });

  it('sees through digits used as letters and words run together', () => {
    expect(checkNickname('Sh1t Happens')).toHaveProperty('error');
    expect(checkNickname('xXHitlerXx')).toHaveProperty('error');
    expect(checkNickname('f u c k')).toHaveProperty('error');
    expect(checkNickname('Player1488')).toHaveProperty('error');
  });

  it('blocks short words only when they stand alone', () => {
    expect(checkNickname('SS Officer')).toHaveProperty('error');
    expect(checkNickname('The_Mod')).toHaveProperty('error');
    expect(checkNickname('BigAss')).toHaveProperty('error');
    for (const name of ['Jessica', 'Class Clown', 'Peacock', 'Essex', 'Supporter', 'Grapefruit']) {
      expect(checkNickname(name)).toEqual({ nickname: name });
    }
  });
});

describe('transfer codes', () => {
  it('reads a typed code with dashes, spaces and small letters', () => {
    const code = 'ABCDEFGHJKMNPQRSTUVW';
    expect(formatTransferCode(code)).toBe('ABCD-EFGH-JKMN-PQRS-TUVW');
    expect(normalizeTransferCode(' abcd-efgh jkmn-pqrs-tuvw ')).toBe(code);
  });

  it('rejects codes of the wrong length or with letters that are never used', () => {
    expect(normalizeTransferCode('ABCD')).toBeNull();
    expect(normalizeTransferCode('ABCDEFGHJKMNPQRSTUV0')).toBeNull();
  });
});

describe('leaderboard boards and times', () => {
  it('keeps no-guessing boards apart', () => {
    expect(rankedBoard('expert', false)).toBe('expert');
    expect(rankedBoard('expert', true)).toBe('expert-ng');
  });

  it('shows times with hundredths', () => {
    expect(formatRankedTime(95_123)).toBe('1:35.12');
    expect(formatRankedTime(4_050)).toBe('0:04.05');
  });
});
