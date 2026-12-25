import { Prisma } from '@prisma/client';
import { BethlehemService, cleanNote } from './bethlehem.service';
import { canPlace, extentFor } from './bethlehem.geometry';

/** Фейковая БД с настоящим уникальным индексом (userId, slot): так проверяем гонки без Postgres. */
function fakeDb() {
  const rows: any[] = [];
  let seq = 0;
  const tick = () => new Promise((r) => setTimeout(r, 1)); // даём запросам перемешаться
  return {
    rows,
    prisma: {
      bethlehemGift: {
        findMany: async () => rows.map((r) => ({ ...r, user: { username: 'u' + r.userId, nickname: null } })),
        create: async ({ data }: any) => {
          await tick();
          if (rows.some((r) => r.userId === data.userId && r.slot === data.slot)) throw new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });
          const row = { id: ++seq, hidden: false, createdAt: new Date(), note: null, ...data };
          rows.push(row);
          return row;
        },
        update: async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data),
        delete: async ({ where }: any) => rows.splice(rows.findIndex((r) => r.id === where.id), 1),
        updateMany: async ({ where, data }: any) => {
          const hit = rows.filter((r) => r.id === where.id && r.userId === where.userId && r.hidden === where.hidden);
          hit.forEach((r) => Object.assign(r, data));
          return { count: hit.length };
        },
        deleteMany: async ({ where }: any) => {
          const i = rows.findIndex((r) => r.id === where.id && r.userId === where.userId && r.hidden === where.hidden);
          if (i >= 0) rows.splice(i, 1);
          return { count: i >= 0 ? 1 : 0 };
        },
      },
    },
  };
}
const open = { bethlehemConfig: async () => ({ enabled: true, startsAt: null, endsAt: null }) };
const mk = (cfg: any = open) => {
  const db = fakeDb();
  return { db, svc: new BethlehemService(db.prisma as never, cfg as never) };
};
// точки на лугу вне зоны хлева, не ближе 40 друг к другу
const SPOTS: { x: number; y: number }[] = [];
for (let y = -40; y < 300 && SPOTS.length < 12; y += 50) for (let x = -90; x < 340 && SPOTS.length < 12; x += 50) if (canPlace(x, y, extentFor(0))) SPOTS.push({ x, y });
const spot = (i: number) => SPOTS[i];

describe('Вифлеем: дары', () => {
  it('геометрия: хлев и пустота закрыты, луг открыт, растёт с числом даров', () => {
    const e = extentFor(0);
    expect(canPlace(120, 120, e)).toBe(true); // ясли
    expect(canPlace(0, 90, e)).toBe(true);
    expect(canPlace(-60, -60, e)).toBe(true); // крыша хлева
    expect(canPlace(2000, 2000, e)).toBe(false);
    expect(SPOTS.length).toBeGreaterThanOrEqual(6);
    expect(canPlace(SPOTS[0].x, SPOTS[0].y, e)).toBe(true);
    expect(extentFor(400)).toBeGreaterThan(extentFor(10));
    expect(extentFor(1e9)).toBeLessThanOrEqual(1.32);
  });

  it('лимит 3: четвёртый дар отклоняется, слоты не пересекаются', async () => {
    const { svc, db } = mk();
    const r: Awaited<ReturnType<BethlehemService["place"]>>[] = [];
    for (let i = 0; i < 4; i++) r.push(await svc.place('A', 'A', { kind: 'gold', ...spot(i), note: 'спасибо' }));
    expect(r.map((x) => (x.ok ? 'ok' : x.error))).toEqual(['ok', 'ok', 'ok', 'limit']);
    expect(db.rows).toHaveLength(3);
    expect(db.rows.map((x) => x.slot).sort()).toEqual([1, 2, 3]);
    expect((r[2] as any).left).toBe(0);
  });

  it('параллельные запросы с разных устройств: ровно три дара', async () => {
    const { svc, db } = mk();
    const res = await Promise.all(Array.from({ length: 6 }, (_, i) => svc.place('A', 'A', { kind: 'lamb', ...spot(i) })));
    expect(res.filter((x) => x.ok)).toHaveLength(3);
    expect(res.filter((x) => !x.ok && x.error === 'limit').length + res.filter((x) => !x.ok && x.error === 'busy').length).toBe(3);
    expect(db.rows.filter((x) => x.userId === 'A')).toHaveLength(3);
  });

  it('проверки: закрыто, неверный вид, зона хлева, занято рядом', async () => {
    const closed = mk({ bethlehemConfig: async () => ({ enabled: false, startsAt: null, endsAt: null }) });
    expect(await closed.svc.place('A', 'A', { kind: 'gold', ...spot(0) })).toEqual({ ok: false, error: 'closed' });
    const { svc } = mk();
    expect(await svc.place('A', 'A', { kind: 'bomb', ...spot(0) })).toEqual({ ok: false, error: 'bad' });
    expect(await svc.place('A', 'A', { kind: 'gold', x: 'a', y: 1 })).toEqual({ ok: false, error: 'bad' });
    expect(await svc.place('A', 'A', { kind: 'gold', x: 2000, y: 2000 })).toEqual({ ok: false, error: 'zone' });
    expect((await svc.place('A', 'A', { kind: 'gold', ...spot(0) })).ok).toBe(true);
    expect(await svc.place('B', 'B', { kind: 'gold', x: spot(0).x + 10, y: spot(0).y })).toEqual({ ok: false, error: 'busy' });
  });

  it('записка очищается, инфо отдаёт имя и записку, скрытый дар не виден', async () => {
    expect(cleanNote('  привет\n\tмир  ')).toBe('привет мир');
    expect(cleanNote('x'.repeat(500))).toHaveLength(140);
    expect(cleanNote('   ')).toBeNull();
    const { svc } = mk();
    const r: any = await svc.place('A', 'Анна', { kind: 'candle', ...spot(0), note: 'Свет всем' });
    expect(await svc.info(r.gift[0])).toEqual({ name: 'Анна', note: 'Свет всем' });
    expect((await svc.snapshot('A')).gifts).toHaveLength(1);
    await svc.setHidden(r.gift[0], true);
    expect(await svc.info(r.gift[0])).toBeNull();
    expect((await svc.snapshot('A')).gifts).toHaveLength(0);
    expect((await svc.snapshot('A')).left).toBe(2); // слот скрытого дара остаётся занятым
    await svc.remove(r.gift[0]);
    expect((await svc.snapshot('A')).left).toBe(3);
  });

  it('свой дар: записку можно изменить, дар можно забрать; чужой и скрытый - нельзя', async () => {
    const { svc, db } = mk();
    const r: any = await svc.place('A', 'A', { kind: 'cross', ...spot(0), note: 'было' });
    const id = r.gift[0];
    expect(await svc.editNote('B', id, 'чужое')).toBe(false);
    expect(await svc.take('B', id)).toBe(false);
    expect(await svc.editNote('A', id, '  стало\n ')).toBe(true);
    expect((await svc.snapshot('A')).mine).toEqual([[id, 'стало']]);
    expect((await svc.snapshot('B')).mine).toEqual([]);
    await svc.setHidden(id, true);
    expect(await svc.take('A', id)).toBe(false); // иначе скрытый дар можно было бы тут же поставить заново
    expect(await svc.editNote('A', id, 'x')).toBe(false);
    await svc.setHidden(id, false);
    expect(await svc.take('A', id)).toBe(true);
    expect(db.rows).toHaveLength(0);
    expect((await svc.snapshot('A')).left).toBe(3);
  });

  it('счётчики: участники и дары', async () => {
    const { svc } = mk();
    await svc.place('A', 'A', { kind: 'gold', ...spot(0) });
    await svc.place('A', 'A', { kind: 'gold', ...spot(1) });
    await svc.place('B', 'B', { kind: 'gold', ...spot(2) });
    expect(svc.stats()).toEqual({ gifts: 3, users: 2 });
  });
});
