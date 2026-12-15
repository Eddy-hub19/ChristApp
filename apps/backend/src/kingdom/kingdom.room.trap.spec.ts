import { KINGDOM, NEEDS, TRAP, TERRITORIES, WOLF_TYPES } from './kingdom.config';
import { KingdomRoom, RES_FOX, RES_OK, RES_WOUNDED } from './kingdom.room';

/** 1.2, этап 3А: «Великая ловушка» главы 15. */
const DT = 1000 / KINGDOM.tickHz;
const T6 = TERRITORIES[6];
function setup(mode: 'solo' | 'coop' = 'coop', residents = 4) {
  const r = new KingdomRoom(4242, () => 0.1, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(15);
  for (const id of [0, 1, 10]) {
    r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
    (r as any).structInit(id);
  }
  (r as any).syncHomes();
  r.residents.length = 0;
  for (let i = 0; i < residents; i++) {
    const res = (r as any).mkResident(false, i % 2 === 0 ? 0 : 10, 0);
    res.id = i + 1;
    r.residents.push(res);
  }
  r.clockBase = 12 * 30_000;
  (r as any).nextWolfAt = 1e12;
  (r as any).kidnapAt = 1e12;
  (r as any).curseAt = 1e12;
  (r as any).popAt = 1e12;
  r.stats.cfree = 3;
  return r;
}
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
  p.armed = false;
  p.hp = 10;
};
const run = (r: KingdomRoom, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    each?.();
  }
};
const kinds = (r: KingdomRoom) => r.wolves.reduce<Record<string, number>>((m, w) => ((m[w.kind] = (m[w.kind] ?? 0) + 1), m), {});
const enter = (r: KingdomRoom) => {
  put(r, 'a', TRAP.triggerX + 30, 1280);
  if (r.players[1]) put(r, 'b', TRAP.triggerX + 10, 1320);
  run(r, DT * 2);
};

describe('1.2: Великая ловушка', () => {
  it('на проклятой земле: сзади быстрые, впереди альфа, за ним щитовики; сюжет запущен один раз', () => {
    const r = setup();
    run(r, 300);
    expect(r.wolves.some((w) => w.trap)).toBe(false);
    enter(r);
    const k = kinds(r);
    expect(k.alpha).toBe(1);
    expect(k.fast).toBe(TRAP.fast);
    expect(k.shield).toBe(TRAP.shields);
    const alpha = r.wolves.find((w) => w.kind === 'alpha')!;
    for (const w of r.wolves.filter((x) => x.kind === 'fast')) expect(w.x).toBeLessThan(TRAP.triggerX);
    for (const w of r.wolves.filter((x) => x.kind === 'shield')) expect(w.x).toBeGreaterThanOrEqual(alpha.x);
    expect(alpha.maxHp).toBe(WOLF_TYPES.alpha.hp);
    expect(r.story15).toBe(2);
    run(r, 1000);
    expect(r.wolves.filter((w) => w.kind === 'alpha').length).toBe(1);
  });

  it('соло: меньше волков и здоровье альфы ниже', () => {
    const r = setup('solo');
    enter(r);
    const k = kinds(r);
    expect(k.fast).toBe(TRAP.fastSolo);
    expect(k.shield).toBe(TRAP.shieldsSolo);
    expect(r.wolves.find((w) => w.kind === 'alpha')!.maxHp).toBeLessThan(WOLF_TYPES.alpha.hp);
  });

  it('щит блокирует удар спереди, но не сбоку и со спины', () => {
    const r = setup();
    const w = (r as any).addWolf(2900, 1300, r.time, false, 'shield', { keep: true, force: true });
    w.face = 0; // смотрит на восток
    const hp0 = w.hp;
    const swing = (x: number, y: number) => {
      put(r, 'a', x, y);
      r.players[0].armed = true;
      r.players[0].attackAt = 0;
      r.swing('a');
    };
    swing(w.x + 40, w.y); // спереди
    expect(w.hp).toBe(hp0);
    expect((r.snapshot()?.e ?? []).some((e) => e[0] === 'Bl')).toBe(true);
    swing(w.x - 40, w.y); // со спины
    expect(w.hp).toBeLessThan(hp0);
    const hp1 = w.hp;
    swing(w.x, w.y + 40); // сбоку
    expect(w.hp).toBeLessThan(hp1);
  });

  it('лисицы уносят жителей по одному со временем боя; характеристики сохраняются, потребности не тратятся', () => {
    const r = setup('coop', 3);
    r.residents[0].job = 1;
    r.residents[0].food = 61;
    r.residents[0].water = 42;
    r.residents[1].st = RES_WOUNDED;
    r.residents[1].hp = 1;
    r.residents[1].until = r.time + 1e9;
    const before = r.residents.map((x) => ({ id: x.id, kid: x.kid, home: x.home, hp: x.hp, job: x.job, food: x.food, water: x.water }));
    enter(r);
    const evs: unknown[][] = [];
    const take = () => evs.push(...(r.snapshot()?.e ?? []));
    run(r, TRAP.foxStartMs - 1500, take);
    expect(r.residents.every((x) => x.st !== RES_FOX)).toBe(true);
    run(r, 3000, take);
    expect(r.residents.filter((x) => x.st === RES_FOX).length).toBe(1);
    run(r, TRAP.foxEveryMs * 3, take);
    expect(r.residents.every((x) => x.st === RES_FOX)).toBe(true);
    expect(r.story15).toBe(3);
    expect(evs.filter((e) => e[0] === 'Fo').length).toBe(3);
    expect(evs.some((e) => e[0] === 'Fe')).toBe(true);
    // id, возраст, дом, здоровье и профессия сохранены
    const keep = (x: { id: number; kid: boolean; home: number; hp: number; job: number }) => ({ id: x.id, kid: x.kid, home: x.home, hp: x.hp, job: x.job });
    expect(r.residents.map(keep)).toEqual(before.map(keep));
    // потребности больше не меняются: увезённый не расходует запасы дома
    const frozen = r.residents.map((x) => [x.food, x.water]);
    r.store.f = 50;
    r.store.q = 50;
    run(r, NEEDS.everyMs * 6);
    expect(r.residents.map((x) => [x.food, x.water])).toEqual(frozen);
    expect(r.store.f).toBe(50);
    expect(r.store.q).toBe(50);
  });

  it('победа над альфой: налёт завершается сразу, ловушка снимается, глава 15 засчитывается один раз, открывается глава 16', () => {
    const r = setup('coop', 5);
    r.stats.cfree = 0;
    enter(r);
    run(r, 2000);
    expect(r.chapter).toBe(15);
    const alpha = r.wolves.find((w) => w.kind === 'alpha')!;
    alpha.hp = 0;
    (r as any).killWolf(alpha);
    expect(r.story15).toBe(3);
    expect(r.residents.every((x) => x.st === RES_FOX)).toBe(true);
    expect(r.wolves.some((w) => w.trap)).toBe(false);
    run(r, 500);
    expect(r.chapter).toBe(16);
    const sig = r.drainSignals().filter((s) => s.kind === 'chapter');
    expect(sig.filter((s) => (s as { chapter: number }).chapter === 15).length).toBe(1);
    run(r, 3000);
    expect(r.drainSignals().filter((s) => s.kind === 'chapter' && (s as { chapter: number }).chapter === 15).length).toBe(0);
  });

  it('глава 15 не может закончиться без налёта: пустое королевство и в этом случае', () => {
    const r = setup('coop', 3);
    r.stats.alpha = 1;
    run(r, 500);
    expect(r.chapter).toBe(16);
    expect(r.story15).toBe(3);
    expect(r.residents.every((x) => x.st === RES_FOX)).toBe(true);
  });

  it('поражение: игроки ушли с проклятой земли - бой сбрасывается, налёт идёт дальше, возвращение даёт ровно одну новую ловушку', () => {
    const r = setup('coop', 3);
    enter(r);
    run(r, 2000);
    const first = r.wolves.find((w) => w.kind === 'alpha')!;
    first.hp = Math.floor(first.maxHp * 0.4);
    put(r, 'a', 800, 800);
    put(r, 'b', 800, 800);
    run(r, TRAP.resetMs + 1500);
    expect(r.wolves.some((w) => w.trap)).toBe(false);
    expect(r.story15).toBe(2);
    run(r, TRAP.foxStartMs + TRAP.foxEveryMs * 4);
    expect(r.story15).toBe(3);
    expect(r.stats.alpha).toBe(0);
    enter(r);
    expect(kinds(r).alpha).toBe(1);
    expect(r.wolves.find((w) => w.kind === 'alpha')!.hp).toBe(WOLF_TYPES.alpha.hp);
    expect(r.chapter).toBe(15);
  });

  it('смерть обоих игроков тоже сбрасывает бой', () => {
    const r = setup('coop', 2);
    enter(r);
    for (const p of r.players) p.deadUntil = r.time + 1e9;
    run(r, TRAP.resetMs + 1500);
    expect(r.wolves.some((w) => w.trap)).toBe(false);
  });

  it('перезапуск сервера: налёт и жители сохраняются и достраиваются, бой пересоздаётся', () => {
    const r = setup('coop', 4);
    enter(r);
    run(r, TRAP.foxStartMs + TRAP.foxEveryMs * 1.5);
    const taken = r.residents.filter((x) => x.st === RES_FOX).map((x) => x.id);
    expect(taken.length).toBeGreaterThan(0);
    expect(taken.length).toBeLessThan(4);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    expect(saved.story15).toBe(2);
    const r2 = KingdomRoom.restore(saved, () => 0.1);
    r2.addPlayer('a', 'A', 0);
    r2.setOnline('a', true);
    expect(r2.residents.filter((x) => x.st === RES_FOX).map((x) => x.id)).toEqual(taken);
    expect(r2.residents.length).toBe(4);
    expect(r2.wolves.length).toBe(0);
    (r2 as any).popAt = 1e12;
    put(r2, 'a', 800, 800);
    run(r2, TRAP.foxEveryMs * 5);
    expect(r2.story15).toBe(3);
    expect(r2.residents.every((x) => x.st === RES_FOX)).toBe(true);
    const saved2 = JSON.parse(JSON.stringify(r2.serialize()));
    expect(saved2.story15).toBe(3);
    expect(saved2.residents.length).toBe(4);
    expect(new Set(saved2.residents.map((x: number[]) => x[0])).size).toBe(4);
  });

  it('королевство, уже прошедшее главу 15: вступление в новый сюжет без повторной награды и без потери жителей', () => {
    const r = setup('coop', 3);
    const old = JSON.parse(JSON.stringify(r.serialize()));
    old.chapter = 16;
    old.done = Array.from({ length: 15 }, (_, i) => i + 1);
    delete old.story15;
    const r2 = KingdomRoom.restore(old, () => 0.1);
    r2.addPlayer('a', 'A', 0);
    r2.setOnline('a', true);
    (r2 as any).popAt = 1e12;
    expect(r2.chapter).toBe(16);
    expect(r2.story15).toBe(2);
    run(r2, TRAP.introMs - 500);
    expect(r2.residents.some((x) => x.st === RES_FOX)).toBe(false);
    run(r2, TRAP.foxEveryMs * 5);
    expect(r2.residents.every((x) => x.st === RES_FOX)).toBe(true);
    expect(r2.story15).toBe(3);
    expect(r2.drainSignals().filter((s) => s.kind === 'chapter').length).toBe(0);
    expect(r2.chapter).toBe(16);
    // повторный запуск после завершения ничего не меняет
    const again = KingdomRoom.restore(JSON.parse(JSON.stringify(r2.serialize())), () => 0.1);
    expect(again.story15).toBe(3);
  });

  it('глава 16 выполнима в пустом королевстве (без жителей, еды и воды в рюкзаке)', () => {
    const r = setup('coop', 0);
    (r as any).setChapter(16);
    (r as any).story15 = 3;
    expect(r.residents.length).toBe(0);
    expect(T6.chapter).toBe(15);
  });

  it('welcome сообщает состояние сюжета для переподключения', () => {
    const r = setup('coop', 2);
    enter(r);
    const w = r.welcome('a') as unknown as { story: number };
    expect(w.story).toBe(2);
  });

  it('жители в живом состоянии не затронуты вне сюжета', () => {
    const r = setup('coop', 2);
    run(r, 3000);
    expect(r.residents.every((x) => x.st === RES_OK)).toBe(true);
  });
});
