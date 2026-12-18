import { BadRequestException } from '@nestjs/common';
import { parsePromoInput, promoStatus } from './admin-promo.service';
import { clampInt, resolvePeriod } from './admin-insights.service';
import { RateLimiter } from './admin-rate-limit';

describe('promo input', () => {
  it('нормализует код и проверяет награду', () => {
    expect(parsePromoInput({ code: ' easter-24 ', rewardType: 'rubies', amount: 5 }, false)).toMatchObject({ code: 'EASTER-24', rewardType: 'rubies', amount: 5 });
    expect(() => parsePromoInput({ code: 'a', rewardType: 'rubies', amount: 5 }, false)).toThrow(BadRequestException);
    expect(() => parsePromoInput({ code: 'ABC', rewardType: 'gold', amount: 5 }, false)).toThrow(BadRequestException);
    expect(() => parsePromoInput({ code: 'ABC', rewardType: 'rubies', amount: 0 }, false)).toThrow(BadRequestException);
    expect(() => parsePromoInput({ code: 'ABC', rewardType: 'rubies', amount: 10_001 }, false)).toThrow(BadRequestException);
  });
  it('статусы', () => {
    const base = { active: true, expiresAt: null, maxUses: null, uses: 0 };
    expect(promoStatus(base)).toBe('active');
    expect(promoStatus({ ...base, active: false })).toBe('inactive');
    expect(promoStatus({ ...base, expiresAt: new Date(1) })).toBe('expired');
    expect(promoStatus({ ...base, maxUses: 2, uses: 2 })).toBe('exhausted');
  });
});

describe('period / clamp / limiter', () => {
  it('ограничивает период 365 днями и числа границами', () => {
    expect(resolvePeriod({ days: '9999' }).days).toBe(365);
    expect(resolvePeriod({ from: '2026-01-01', to: '2026-01-10' }).days).toBe(10);
    expect(resolvePeriod({ from: '2026-01-10', to: '2026-01-01' }).days).toBe(30);
    expect(clampInt('500', 25, 5, 50)).toBe(50);
    expect(clampInt('abc', 25, 5, 50)).toBe(25);
  });
  it('rate limiter', () => {
    const l = new RateLimiter(2, 1000);
    l.check('a', 0);
    l.check('a', 1);
    expect(() => l.check('a', 2)).toThrow();
    expect(() => l.check('a', 1500)).not.toThrow();
  });
});
