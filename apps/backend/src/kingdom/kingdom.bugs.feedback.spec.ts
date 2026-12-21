import { KingdomBugsService } from './kingdom.bugs.service';

/** Мини-хранилище вместо Prisma: достаточно полей и условий, которые использует сервис. */
function store(rows: any[]) {
  const match = (r: any, w: any): boolean =>
    Object.entries(w).every(([k, v]: [string, any]) => {
      if (v && typeof v === 'object' && 'not' in v) return r[k] !== v.not;
      if (v && typeof v === 'object' && 'in' in v) return v.in.includes(r[k]);
      return r[k] === v;
    });
  const prisma = {
    kingdomBugReport: {
      updateMany: async ({ where, data }: any) => {
        const hit = rows.filter((r) => match(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      },
      count: async ({ where }: any) => rows.filter((r) => match(r, where)).length,
      findMany: async ({ where }: any) => rows.filter((r) => match(r, where)),
    },
  };
  return new KingdomBugsService(prisma as never, {} as never);
}
const row = (id: string, userId: string, status = 'new') => ({ id, userId, text: id, status, createdAt: new Date(), fixedAt: null as Date | null, seenAt: null as Date | null });

describe('уведомления об исправленных багах', () => {
  it('исправление создаёт одно уведомление автору, повтор не дублирует', async () => {
    const rows = [row('a', 'u1'), row('b', 'u2')];
    const s = store(rows);
    await s.setStatus('a', 'fixed');
    await s.setStatus('a', 'fixed');
    expect(await s.unread('u1')).toBe(1);
    expect(await s.unread('u2')).toBe(0);
    expect(rows[0].fixedAt).toBeInstanceOf(Date);
  });

  it('просмотр убирает счётчик, возврат в работу и снова «Исправлен» не воскрешает его', async () => {
    const rows = [row('a', 'u1')];
    const s = store(rows);
    await s.setStatus('a', 'fixed');
    expect(await s.markSeen('u1')).toBe(0);
    await s.setStatus('a', 'work');
    await s.setStatus('a', 'fixed');
    expect(await s.unread('u1')).toBe(0);
  });

  it('чужие репорты нельзя пометить просмотренными', async () => {
    const rows = [row('a', 'u1', 'fixed'), row('b', 'u2', 'fixed')];
    rows.forEach((r) => (r.fixedAt = new Date()));
    const s = store(rows);
    expect(await s.markSeen('u1', ['b'])).toBe(1);
    expect(rows[1].seenAt).toBeNull();
    const m = await s.mine('u2');
    expect(m.unread).toBe(1);
    expect(m.items).toHaveLength(1);
    expect(m.items[0].unseen).toBe(true);
  });

  it('мои репорты: непрочитанные исправления первыми, скриншоты и дата исправления на месте', async () => {
    const rows = [row('old', 'u1', 'new'), row('fix', 'u1', 'fixed'), row('mid', 'u1', 'work')];
    (rows[1] as any).images = ['https://img/1.jpg'];
    rows[1].fixedAt = new Date();
    const m = await store(rows).mine('u1');
    expect(m.items.map((i) => i.id)).toEqual(['fix', 'old', 'mid']);
    expect(m.items[0]).toMatchObject({ unseen: true, images: ['https://img/1.jpg'] });
    expect(m.items[0].fixedAt).toBeInstanceOf(Date);
  });

  it('несуществующий репорт - false', async () => {
    expect(await store([]).setStatus('x', 'fixed')).toBe(false);
  });
});
