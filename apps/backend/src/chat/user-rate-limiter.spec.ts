import { UserRateLimiter } from './user-rate-limiter';

describe('UserRateLimiter', () => {
  let t = 0;
  const make = (max = 3, win = 1000, keys = 5000) => new UserRateLimiter(max, win, keys, () => t);
  beforeEach(() => {
    t = 0;
  });

  it('пропускает max событий за окно и отсекает лишние, потом снова пропускает', () => {
    const l = make();
    expect([1, 2, 3, 4].map(() => l.allow('u'))).toEqual([true, true, true, false]);
    t = 999;
    expect(l.allow('u')).toBe(false);
    t = 1001;
    expect(l.allow('u')).toBe(true);
  });

  it('ключи независимы; одна и та же строка-ключ (пользователь) делит лимит между вкладками', () => {
    const l = make(1);
    expect(l.allow('alice')).toBe(true);
    expect(l.allow('bob')).toBe(true);
    expect(l.allow('alice')).toBe(false); // вторая вкладка Alice
  });

  it('отклонённое событие не продлевает блокировку', () => {
    const l = make(1, 1000);
    expect(l.allow('u')).toBe(true);
    t = 500;
    expect(l.allow('u')).toBe(false);
    t = 1001;
    expect(l.allow('u')).toBe(true);
  });

  it('число ключей ограничено', () => {
    const l = make(1, 1000, 10);
    for (let i = 0; i < 50; i++) l.allow(`u${i}`);
    expect((l as unknown as { hits: Map<string, unknown> }).hits.size).toBeLessThanOrEqual(10);
  });
});
