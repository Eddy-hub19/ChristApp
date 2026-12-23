import { TtlCache } from './ttl-cache';

describe('TtlCache', () => {
  let t = 0;
  const make = (ttl = 1000, max = 3) => new TtlCache<number>(ttl, max, () => t);
  beforeEach(() => {
    t = 0;
  });

  it('кэширует в пределах TTL и перезагружает после', async () => {
    const c = make();
    const load = jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    expect(await c.get('k', load)).toBe(1);
    t = 999;
    expect(await c.get('k', load)).toBe(1);
    t = 1000;
    expect(await c.get('k', load)).toBe(2);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('single-flight: параллельные вызовы делят один запрос', async () => {
    const c = make();
    let resolve!: (v: number) => void;
    const load = jest.fn().mockReturnValue(new Promise<number>((r) => (resolve = r)));
    const all = Promise.all([c.get('k', load), c.get('k', load), c.get('k', load)]);
    resolve(7);
    expect(await all).toEqual([7, 7, 7]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('ошибка не кэшируется', async () => {
    const c = make();
    const load = jest.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(5);
    await expect(c.get('k', load)).rejects.toThrow('x');
    expect(await c.get('k', load)).toBe(5);
  });

  it('invalidate сбрасывает ключ, а устаревший результат гонки не оседает в кэше', async () => {
    const c = make();
    let resolveOld!: (v: number) => void;
    const slow = jest.fn().mockReturnValue(new Promise<number>((r) => (resolveOld = r)));
    const first = c.get('k', slow);
    c.invalidate('k'); // запись из админки во время загрузки
    resolveOld(1);
    await first;
    const fresh = jest.fn().mockResolvedValue(2);
    expect(await c.get('k', fresh)).toBe(2);
    expect(fresh).toHaveBeenCalledTimes(1);
  });

  it('isStillValid отбрасывает просроченное значение раньше TTL', async () => {
    const c = make();
    const load = jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    await c.get('k', load);
    expect(await c.get('k', load, (v) => v !== 1)).toBe(2);
  });

  it('ограничивает размер', async () => {
    const c = make(1000, 2);
    for (const k of ['a', 'b', 'c']) await c.get(k, async () => 1);
    const load = jest.fn().mockResolvedValue(9);
    await c.get('a', load);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
