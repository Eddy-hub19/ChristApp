import {
  applyVisit,
  effectiveStreak,
  isPlausibleYmd,
  sanitizeSeed,
} from './day-streak';

describe('day streak', () => {
  it('first visit, same day, next day, gap', () => {
    let s = applyVisit({ lastYmd: null, count: 0 }, '2026-12-07');
    expect(s).toEqual({ lastYmd: '2026-12-07', count: 1 });
    expect(applyVisit(s, '2026-12-07')).toEqual(s);
    s = applyVisit(s, '2026-12-08');
    expect(s.count).toBe(2);
    s = applyVisit(s, '2026-12-10');
    expect(s).toEqual({ lastYmd: '2026-12-10', count: 1 });
  });

  it('month and year boundaries count as consecutive days', () => {
    expect(
      applyVisit({ lastYmd: '2026-12-31', count: 4 }, '2027-01-01').count,
    ).toBe(5);
    expect(
      applyVisit({ lastYmd: '2028-02-28', count: 2 }, '2028-02-29').count,
    ).toBe(3);
  });

  it('a date in the past does not touch the streak', () => {
    const prev = { lastYmd: '2026-12-07', count: 5 };
    expect(applyVisit(prev, '2026-12-06')).toBe(prev);
  });

  it('shown streak survives until the end of the next day', () => {
    const s = { lastYmd: '2026-12-07', count: 3 };
    expect(effectiveStreak(s, '2026-12-07')).toBe(3);
    expect(effectiveStreak(s, '2026-12-08')).toBe(3);
    expect(effectiveStreak(s, '2026-12-09')).toBe(0);
    expect(effectiveStreak({ lastYmd: null, count: 0 }, '2026-12-09')).toBe(0);
  });

  it('accepts only plausible client dates', () => {
    const now = Date.UTC(2026, 11, 7, 12);
    expect(isPlausibleYmd('2026-12-07', now)).toBe(true);
    expect(isPlausibleYmd('2026-12-08', now)).toBe(true);
    expect(isPlausibleYmd('2026-12-09', now)).toBe(false);
    expect(isPlausibleYmd('2026-02-30', now)).toBe(false);
    expect(isPlausibleYmd('nope', now)).toBe(false);
  });

  it('sanitizes the one-time seed', () => {
    expect(
      sanitizeSeed({ lastYmd: '2026-12-06', count: 9 }, '2026-12-07'),
    ).toEqual({ lastYmd: '2026-12-06', count: 9 });
    expect(
      sanitizeSeed({ lastYmd: '2026-12-08', count: 9 }, '2026-12-07'),
    ).toBeNull();
    expect(
      sanitizeSeed({ lastYmd: '2026-12-06', count: 999999 }, '2026-12-07')
        ?.count,
    ).toBe(3650);
    expect(
      sanitizeSeed({ lastYmd: '2026-12-06', count: -1 }, '2026-12-07'),
    ).toBeNull();
    expect(sanitizeSeed('x', '2026-12-07')).toBeNull();
  });
});
