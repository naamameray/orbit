/// <reference types="jest" />
import { hebrewYear, isCurrentTerm, termFromDates, termLabel, termOf, termRank } from './semester';

const ts = (y: number, m: number, d: number) => Math.floor(new Date(y, m - 1, d).getTime() / 1000);

describe('semester', () => {
  it('writes Hebrew years', () => {
    expect(hebrewYear(5787)).toBe('תשפ"ז');
    expect(hebrewYear(5786)).toBe('תשפ"ו');
    expect(hebrewYear(5790)).toBe('תש"צ');
    expect(hebrewYear(5775)).toBe('תשע"ה');
    expect(hebrewYear(5815)).toBe('תתט"ו');
  });

  it('knows the current term', () => {
    expect(termOf(new Date(2026, 11, 15))).toEqual({ year: 5787, part: 'a' });
    expect(termOf(new Date(2027, 0, 20))).toEqual({ year: 5787, part: 'a' });
    expect(termOf(new Date(2027, 3, 1))).toEqual({ year: 5787, part: 'b' });
    expect(termOf(new Date(2027, 7, 1))).toEqual({ year: 5787, part: 'summer' });
    expect(termLabel({ year: 5787, part: 'a' })).toBe('תשפ"ז · סמסטר א\'');
  });

  it('reads a course term from its dates', () => {
    expect(termFromDates(ts(2026, 10, 18), ts(2027, 2, 1))).toEqual({ year: 5787, part: 'a' });
    expect(termFromDates(ts(2027, 3, 8), ts(2027, 7, 1))).toEqual({ year: 5787, part: 'b' });
    expect(termFromDates(ts(2026, 9, 25), ts(2027, 1, 30))).toEqual({ year: 5787, part: 'a' });
    expect(termFromDates(ts(2026, 10, 18), ts(2027, 7, 1))).toEqual({ year: 5787, part: 'year' });
    expect(termFromDates(0, 0)).toBeUndefined();
  });

  it('orders newest first and counts year-long courses as current', () => {
    expect(termRank({ year: 5787, part: 'a' })).toBeGreaterThan(termRank({ year: 5786, part: 'summer' }));
    expect(isCurrentTerm({ year: 5787, part: 'year' }, new Date(2027, 3, 1))).toBe(true);
    expect(isCurrentTerm({ year: 5786, part: 'a' }, new Date(2026, 11, 15))).toBe(false);
  });
});
