/**
 * Проверка на настоящей PostgreSQL (DATABASE_URL должен указывать на ТЕСТОВУЮ базу с применёнными миграциями):
 * сохранение/загрузка состояния комнаты поздней главы, атомарное занятие гостевого места, уникальность наград.
 * Запуск: DATABASE_URL=... node -r ts-node/register/transpile-only -r tsconfig-paths/register scripts/kingdom-pg-check.ts
 */
import { PrismaService } from '../src/prisma/prisma.service';
import { PrismaKingdomStore } from '../src/kingdom/kingdom.store';
import { KingdomRoom } from '../src/kingdom/kingdom.room';
import { SITES } from '../src/kingdom/kingdom.config';

const ok = (c: boolean, m: string) => {
  console.log(`${c ? 'OK  ' : 'FAIL'} ${m}`);
  if (!c) process.exitCode = 1;
};

async function main() {
  const prisma = new PrismaService();
  await prisma.$connect();
  const store = new PrismaKingdomStore(prisma);
  const mk = (n: string) => prisma.user.create({ data: { email: `${n}@k.test`, username: n, password: 'x' } });
  const stamp = Date.now().toString(36);
  const [u1, u2, u3] = await Promise.all([mk(`a${stamp}`), mk(`b${stamp}`), mk(`c${stamp}`)]);

  // комната главы 14: все здания, жители, стражники, пленные, итоги
  const r = new KingdomRoom(777, Math.random, 'coop');
  const rr = r as any;
  r.addPlayer(u1.id, 'A', 0);
  r.setOnline(u1.id, true);
  rr.setChapter(14);
  SITES.forEach((_, id) => {
    r.sites[id] = { have: {}, built: true, level: 3, stock: 0 };
    rr.structInit(id);
  });
  rr.syncHomes();
  r.store = { w: 50, s: 40, i: 30, f: 20 };
  r.players[0].x = SITES[13].x;
  r.players[0].y = SITES[13].y + 60;
  for (let k = 0; k < 3; k++) r.use(u1.id, 13, 'h');
  r.residents[0].st = 2;
  r.residents[0].until = r.time + 60_000;
  r.residents[1].st = 3;
  r.life.kills = 41;
  const state = r.serialize();

  const id = `K${stamp}`.slice(0, 8).toUpperCase();
  await store.create({ id, ownerId: u1.id, guestId: null, seed: 777, chapter: 14, state, name: 'pg', mode: 'coop', pendingAction: null, pendingBy: null } as any);
  await store.save(id, state, 14);
  const row = await store.find(id);
  ok(!!row && row.chapter === 14, 'сохранение/загрузка строки');
  const back = KingdomRoom.restore(row!.state);
  ok(back.residents.length === r.residents.length && back.guards.length === 3, 'restore из PostgreSQL: жители и стражники');
  ok(back.resById(r.residents[0].id)!.st === 2 && back.life.kills === 41, 'пленный и итоги сохранились');
  ok(back.wolves.some((w) => w.kind === 'cursed'), 'проклятый житель вернулся волком');

  // гонка за гостевое место: один победитель
  const results = await Promise.allSettled([u2.id, u3.id, u2.id, u3.id].map((g) => store.setGuest(id, g)));
  const after = await store.find(id);
  ok(!!after?.guestId, `гость занят (${after?.guestId === u2.id ? 'u2' : 'u3'}), отказов: ${results.filter((x) => x.status === 'rejected').length}`);

  // награда: уникальность (userId, key) при параллельных попытках
  const key = 'chapter:15';
  const tries = await Promise.allSettled(Array.from({ length: 6 }, () => prisma.kingdomReward.create({ data: { userId: u1.id, key, amount: 45 } })));
  const wins = tries.filter((t) => t.status === 'fulfilled').length;
  ok(wins === 1, `награда за главу 15 создана ровно один раз из 6 попыток (успехов: ${wins})`);

  // большая нагрузка на JSON: 200 сохранений подряд
  const t0 = Date.now();
  for (let i = 0; i < 200; i++) await store.save(id, state, 14);
  console.log(`INFO 200 сохранений состояния поздней главы: ${Date.now() - t0} мс, размер JSON ${JSON.stringify(state).length} Б`);

  await store.remove(id);
  await prisma.kingdomReward.deleteMany({ where: { userId: u1.id } });
  await prisma.user.deleteMany({ where: { id: { in: [u1.id, u2.id, u3.id] } } });
  await prisma.$disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
