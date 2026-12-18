import 'reflect-metadata';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { AdminPromoService, promoStatus, unavailableReason } from './admin-promo.service';

describe('статус и причина недоступности кода', () => {
  const base = { active: true, expiresAt: null, maxUses: null, uses: 0 };
  it('различает причины', () => {
    expect(promoStatus(base)).toBe('active');
    expect(unavailableReason({ ...base, active: false })).toBe('promo_inactive');
    expect(unavailableReason({ ...base, expiresAt: new Date(Date.now() - 1000) })).toBe('promo_expired');
    expect(unavailableReason({ ...base, maxUses: 2, uses: 2 })).toBe('promo_exhausted');
  });
});

/**
 * Интеграционные тесты на настоящем Postgres: атомарность и конкурентность не проверить моками.
 * Запуск: TEST_DATABASE_URL=postgresql://... npx jest admin-promo.service (БД с применёнными миграциями).
 */
const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;

d('AdminPromoService (БД)', () => {
  let pool: Pool;
  let prisma: PrismaClient;
  let svc: AdminPromoService;
  let n = 0;
  const tag = Date.now().toString(36);

  const user = () => {
    n++;
    return prisma.user.create({ data: { email: `p${tag}${n}@t.io`, username: `p${tag}${n}`, password: 'x' } });
  };
  const promo = (over: Record<string, unknown> = {}) => {
    n++;
    return svc.create('admin-1', { code: `T${tag}${n}`.toUpperCase(), rewardType: 'rubies', amount: 25, ...over });
  };
  const rubies = async (id: string) => (await prisma.flockProfile.findUnique({ where: { userId: id } }))?.rubies ?? 0;
  const emeralds = async (id: string) => (await prisma.flockProfile.findUnique({ where: { userId: id } }))?.emeralds ?? 0;
  const code = (p: { code: string }) => p.code;
  const fails = async (p: Promise<unknown>) => p.then(() => null, (e: { message: string; getStatus?: () => number }) => e.message);

  beforeAll(() => {
    pool = new Pool({ connectionString: url });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    svc = new AdminPromoService(prisma as never, new FlockRubiesService(prisma as never));
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

  it('полный цикл: создание -> активация -> баланс вырос, запись в журнале и в списке активаций', async () => {
    const p = await promo();
    const u = await user();
    const res = await svc.redeem(u.id, ` ${code(p).toLowerCase()} `);
    expect(res).toMatchObject({ rewardType: 'rubies', amount: 25, rubies: 25 });
    expect(await rubies(u.id)).toBe(25);
    const tx = await prisma.rubyTransaction.findMany({ where: { userId: u.id } });
    expect(tx).toHaveLength(1);
    expect(tx[0].note).toBe(`promo:${p.code}`);
    const list = await svc.redemptions(p.id, 1, 20);
    expect(list.total).toBe(1);
    expect(list.items[0]).toMatchObject({ userId: u.id, handle: u.username });
    expect((await svc.totals()).activations).toBeGreaterThanOrEqual(1);
  });

  it('смарагди нараховуються на смарагдовий баланс', async () => {
    const p = await promo({ rewardType: 'emeralds', amount: 3 });
    const u = await user();
    expect(await svc.redeem(u.id, p.code)).toMatchObject({ rewardType: 'emeralds', emeralds: 3 });
    expect(await emeralds(u.id)).toBe(3);
    expect(await rubies(u.id)).toBe(0);
  });

  it('повторная активация тем же игроком отклоняется и не платит второй раз', async () => {
    const p = await promo();
    const u = await user();
    await svc.redeem(u.id, p.code);
    expect(await fails(svc.redeem(u.id, p.code))).toBe('promo_already_used');
    expect(await rubies(u.id)).toBe(25);
    expect((await prisma.promoCode.findUniqueOrThrow({ where: { id: p.id } })).uses).toBe(1);
  });

  it('20 параллельных запросов одного игрока: награда ровно один раз', async () => {
    const p = await promo();
    const u = await user();
    const results = await Promise.allSettled(Array.from({ length: 20 }, () => svc.redeem(u.id, p.code)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await rubies(u.id)).toBe(25);
    expect((await prisma.promoCode.findUniqueOrThrow({ where: { id: p.id } })).uses).toBe(1);
    expect(await prisma.rubyTransaction.count({ where: { userId: u.id } })).toBe(1);
  });

  it('лимит 3 активации при 12 параллельных игроках: ровно 3 получили награду, остальные - «лимит исчерпан»', async () => {
    const p = await promo({ maxUses: 3 });
    const users = await Promise.all(Array.from({ length: 12 }, () => user()));
    const results = await Promise.allSettled(users.map((u) => svc.redeem(u.id, p.code)));
    const ok = results.filter((r) => r.status === 'fulfilled');
    expect(ok).toHaveLength(3);
    const reasons = results.filter((r) => r.status === 'rejected').map((r) => (r as PromiseRejectedResult).reason.message);
    expect(new Set(reasons)).toEqual(new Set(['promo_exhausted']));
    expect((await prisma.promoCode.findUniqueOrThrow({ where: { id: p.id } })).uses).toBe(3);
    expect(await prisma.promoRedemption.count({ where: { promoId: p.id } })).toBe(3);
    const paid = (await Promise.all(users.map((u) => rubies(u.id)))).filter((v) => v === 25);
    expect(paid).toHaveLength(3);
    expect((await Promise.all(users.map((u) => rubies(u.id)))).reduce((a, b) => a + b, 0)).toBe(75);
  });

  it('понятные причины отказа: не найден, отключён, истёк', async () => {
    const u = await user();
    expect(await fails(svc.redeem(u.id, 'NOPE-NOPE-1'))).toBe('promo_not_found');
    const off = await promo({ active: false });
    expect(await fails(svc.redeem(u.id, off.code))).toBe('promo_inactive');
    const old = await promo();
    await prisma.promoCode.update({ where: { id: old.id }, data: { expiresAt: new Date(Date.now() - 60_000) } });
    expect(await fails(svc.redeem(u.id, old.code))).toBe('promo_expired');
    expect(await rubies(u.id)).toBe(0);
    expect(await prisma.promoRedemption.count({ where: { userId: u.id } })).toBe(0);
  });

  it('сбой начисления откатывает активацию целиком (потолок смарагдов)', async () => {
    const p = await promo({ rewardType: 'emeralds', amount: 50 });
    const u = await user();
    await prisma.flockProfile.create({ data: { userId: u.id, emeralds: 190 } });
    expect(await fails(svc.redeem(u.id, p.code))).not.toBeNull();
    expect(await prisma.promoRedemption.count({ where: { promoId: p.id } })).toBe(0);
    expect((await prisma.promoCode.findUniqueOrThrow({ where: { id: p.id } })).uses).toBe(0);
    expect(await emeralds(u.id)).toBe(190);
  });

  it('код с активациями удалить нельзя, а список показывает итоги', async () => {
    const p = await promo();
    const u = await user();
    await svc.redeem(u.id, p.code);
    expect(await fails(svc.remove(p.id))).toBe('promo_used');
    const list = await svc.list({ page: 1, pageSize: 5 });
    expect(list.totals.rubies).toBeGreaterThanOrEqual(25);
  });
});
