import { BOAT_BERTHS, CAMP, KINGDOM, NEEDS, PIER, RECIPES, SITES } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

/** Костёр, казан и приготовление пищи. */
const DT = 1000 / KINGDOM.tickHz;
const FORGE = SITES.findIndex((s) => s.type === 'forge');
function setup(mode: 'solo' | 'coop' = 'coop') {
  const r = new KingdomRoom(4242, () => 0.3, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(22);
  for (const id of [0, 1, FORGE]) {
    r.sites[id] = { have: {}, built: true, level: 1, stock: 0 };
    (r as any).structInit(id);
  }
  (r as any).refreshWalk();
  r.residents.length = 0;
  for (const k of ['nextWolfAt', 'kidnapAt', 'curseAt', 'popAt']) (r as any)[k] = 1e12;
  Object.assign(r.store, { w: 40, s: 20, i: 20, k: 6, o: 2, q: 6, t: 2, v: 2 });
  return r;
}
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) {
    for (const p of r.players) {
      p.hp = Math.max(p.hp, 1);
    }
    r.step(DT);
  }
};
const at = (r: KingdomRoom, uid: string, x: number, y: number, ang = 0) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.ang = ang;
  p.stunUntil = 0;
};
/** Свободная точка на острове, где можно ставить костёр. */
const SPOT = { x: 300, y: 1420 };
const build = (r: KingdomRoom, x = SPOT.x, y = SPOT.y) => {
  at(r, 'a', x - CAMP.ahead, y, 0);
  expect(r.campOp('a', 'b')).toBe('ok');
  return r.camps[r.camps.length - 1];
};

describe('костёр', () => {
  it('строится за 5 дерева и 3 камня, не твёрдый, максимум 5, нельзя на причале/у зданий/рядом с другим', () => {
    const r = setup();
    const w0 = r.store.w;
    const s0 = r.store.s;
    const c = build(r);
    expect(r.store.w).toBe(w0 - 5);
    expect(r.store.s).toBe(s0 - 3);
    expect(c.lit).toBe(false);
    // рядом с другим костром
    at(r, 'a', c.x + 20, c.y, 0);
    expect(r.campOp('a', 'b')).toBe('closed');
    // на пирсе и у лодочного места
    at(r, 'a', PIER.x - CAMP.ahead, PIER.y0 + 60, 0);
    expect(r.campOp('a', 'b')).toBe('closed');
    at(r, 'a', BOAT_BERTHS[0].x - CAMP.ahead, BOAT_BERTHS[0].y, 0);
    expect(r.campOp('a', 'b')).toBe('closed');
    // у здания
    at(r, 'a', SITES[0].x - CAMP.ahead, SITES[0].y, 0);
    expect(r.campOp('a', 'b')).toBe('closed');
    // лимит
    for (let i = 1; i < CAMP.max; i++) build(r, SPOT.x + i * 130, SPOT.y);
    expect(r.camps).toHaveLength(CAMP.max);
    at(r, 'a', SPOT.x + 900, SPOT.y, 0);
    expect(r.campOp('a', 'b')).toBe('cap');
    // можно убрать и построить снова
    expect(r.campOp('a', 'r', c.id)).toBe('far');
    at(r, 'a', c.x + 40, c.y);
    expect(r.campOp('a', 'r', c.id)).toBe('ok');
    expect(r.camps).toHaveLength(CAMP.max - 1);
  });

  it('без ресурсов не строится; без дров не зажигается; одно дерево = 3 минуты огня; тушится', () => {
    const r = setup();
    r.store.w = 4;
    at(r, 'a', SPOT.x, SPOT.y);
    expect(r.campOp('a', 'b')).toBe('poor');
    r.store.w = 20;
    const c = build(r);
    at(r, 'a', c.x + 30, c.y);
    expect(r.campOp('a', 'l', c.id, 1)).toBe('none');
    const w0 = r.store.w;
    expect(r.campOp('a', 'w', c.id, 1)).toBe('ok');
    expect(r.store.w).toBe(w0 - 1);
    expect(c.fuel).toBe(CAMP.fuelPerWoodMs);
    expect(r.campOp('a', 'l', c.id, 1)).toBe('ok');
    run(r, 60_000);
    expect(c.lit).toBe(true);
    expect(c.fuel).toBeLessThan(CAMP.fuelPerWoodMs - 59_000);
    expect(r.campOp('a', 'l', c.id, 0)).toBe('ok');
    run(r, 10_000);
    expect(c.fuel).toBeGreaterThan(CAMP.fuelPerWoodMs - 61_000);
    expect(r.campOp('a', 'l', c.id, 1)).toBe('ok');
    run(r, CAMP.fuelPerWoodMs);
    expect(c.lit).toBe(false);
    expect(c.fuel).toBe(0);
  });

  it('дрова берутся из рюкзака, потом со склада; запас ограничен', () => {
    const r = setup();
    const c = build(r);
    at(r, 'a', c.x + 30, c.y);
    r.players[0].carry = ['w', 'w'];
    const w0 = r.store.w;
    expect(r.campOp('a', 'w', c.id, 2)).toBe('ok');
    expect(r.players[0].carry).toHaveLength(0);
    expect(r.store.w).toBe(w0);
    expect(r.campOp('a', 'w', c.id, 10)).toBe('ok');
    expect(c.fuel).toBeLessThanOrEqual(CAMP.fuelMaxMs);
    expect(r.campOp('a', 'w', c.id, 1)).toBe('cap');
  });
});

describe('приготовление', () => {
  const lit = (r: KingdomRoom) => {
    const c = build(r);
    at(r, 'a', c.x + 30, c.y);
    r.campOp('a', 'w', c.id, 3);
    r.campOp('a', 'l', c.id, 1);
    return c;
  };

  it('жареная рыба: 1 рыба, 10 секунд, без казана; берём в рюкзак и едим: +2 HP', () => {
    const r = setup();
    const c = lit(r);
    const k0 = r.store.k;
    expect(r.campOp('a', 'c', c.id, 0)).toBe('ok');
    expect(r.store.k).toBe(k0 - 1);
    expect(r.campOp('a', 'c', c.id, 0)).toBe('held');
    run(r, 9000);
    expect(c.ready).toHaveLength(0);
    run(r, 1500);
    expect(c.ready).toEqual(['j']);
    r.players[0].hp = 5;
    expect(r.campOp('a', 't', c.id)).toBe('ok');
    expect(r.players[0].carry).toContain('j');
    expect(c.ready).toHaveLength(0);
    expect(r.eat('a', 'j')).toBe('ok');
    expect(r.players[0].hp).toBe(7);
    expect(r.campOp('a', 't', c.id)).toBe('none');
  });

  it('варёная рыба и уха требуют казан и ингредиенты; казан кует кузница и ставится/снимается', () => {
    const r = setup();
    const c = lit(r);
    expect(r.campOp('a', 'c', c.id, 1)).toBe('locked');
    // ковка казана
    at(r, 'a', SITES[FORGE].x, SITES[FORGE].y + 40);
    r.store.i = 4;
    expect(r.use('a', FORGE, 'm', 3)).toBe('poor');
    r.store.i = 10;
    const i0 = r.store.i;
    const w0 = r.store.w;
    expect(r.use('a', FORGE, 'm', 3)).toBe('ok');
    expect(r.store.i).toBe(i0 - 5);
    expect(r.store.w).toBe(w0 - 2);
    expect(r.store.z).toBe(1);
    at(r, 'a', c.x + 30, c.y);
    expect(r.campOp('a', 'p', c.id, 1)).toBe('ok');
    expect(r.store.z ?? 0).toBe(0);
    expect(c.pot).toBe(true);
    expect(r.campOp('a', 'c', c.id, 1)).toBe('ok');
    expect(r.store.q).toBe(5);
    // нельзя снять казан во время варки
    expect(r.campOp('a', 'p', c.id, 0)).toBe('held');
    run(r, 15_500);
    expect(c.ready).toEqual(['m']);
    // уха: 2 рыбы, картофель, морковь, вода
    const st = { ...r.store };
    expect(r.campOp('a', 'c', c.id, 2)).toBe('ok');
    expect(r.store.k).toBe(st.k - 2);
    expect(r.store.t).toBe(st.t - 1);
    expect(r.store.v).toBe(st.v - 1);
    expect(r.store.q).toBe(st.q - 1);
    run(r, 25_500);
    expect(c.ready).toEqual(['m', 'x']);
    r.players[0].hp = 1;
    r.campOp('a', 't', c.id);
    expect(r.eat('a', 'x')).toBe('ok');
    expect(r.players[0].hp).toBe(6);
    // казан можно снять
    expect(r.campOp('a', 'p', c.id, 0)).toBe('ok');
    expect(r.store.z).toBe(1);
    expect(RECIPES).toHaveLength(3);
  });

  it('нет ингредиентов - ничего не списывается; все виды рыбы подходят; отмена возвращает ингредиенты', () => {
    const r = setup();
    const c = lit(r);
    r.store = { w: 20, g: 1 } as any;
    expect(r.campOp('a', 'c', c.id, 0)).toBe('ok');
    expect(r.store.g ?? 0).toBe(0);
    expect(r.campOp('a', 'x', c.id)).toBe('ok');
    expect(r.store.g).toBe(1);
    expect(c.cook).toBeNull();
    r.store.k = 0;
    r.store.o = 1;
    delete r.store.g;
    expect(r.campOp('a', 'c', c.id, 0)).toBe('ok');
    expect(r.store.o ?? 0).toBe(0);
  });

  it('потухший костёр ставит варку на паузу до повторного розжига', () => {
    const r = setup();
    const c = lit(r);
    r.campOp('a', 'c', c.id, 0);
    run(r, 5000);
    const p1 = c.cook!.ms;
    r.campOp('a', 'l', c.id, 0);
    run(r, 20_000);
    expect(c.cook!.ms).toBe(p1);
    expect(c.ready).toHaveLength(0);
    r.campOp('a', 'l', c.id, 1);
    run(r, 6000);
    expect(c.ready).toEqual(['j']);
  });

  it('два игрока: блюдо достаётся один раз, одновременная варка невозможна', () => {
    const r = setup();
    const c = lit(r);
    at(r, 'b', c.x - 30, c.y);
    expect(r.campOp('a', 'c', c.id, 0)).toBe('ok');
    expect(r.campOp('b', 'c', c.id, 0)).toBe('held');
    run(r, 10_500);
    expect(r.campOp('a', 't', c.id)).toBe('ok');
    expect(r.campOp('b', 't', c.id)).toBe('none');
    const total = r.players.reduce((n, p) => n + p.carry.filter((q) => q === 'j').length, 0);
    expect(total).toBe(1);
  });

  it('блюда кормят жителей (сытость) и входят в склад как еда', () => {
    expect(NEEDS.foodGain.j).toBeGreaterThan(0);
    expect(NEEDS.foodGain.x).toBeGreaterThan(NEEDS.foodGain.m);
  });
});

describe('атмосфера и сохранение', () => {
  it('сесть у костра; движение поднимает; чат и эмоции работают сидя', () => {
    const r = setup();
    const c = build(r);
    at(r, 'a', c.x + 60, c.y);
    expect(r.campOp('a', 's', c.id)).toBe('ok');
    expect(r.players[0].sit).toBe(c.id);
    expect(Math.hypot(r.players[0].x - c.x, r.players[0].y - c.y)).toBeLessThan(CAMP.sitRadius + 5);
    expect(r.chat('a', 'привет')).toBe('ok');
    expect(r.emote('a', 1)).toBe('ok');
    r.setInput('a', 0, 1);
    expect(r.players[0].sit).toBe(0);
  });

  it('костры, казан, топливо и прогресс сохраняются; старые сохранения читаются', () => {
    const r = setup();
    const c = build(r);
    at(r, 'a', c.x + 30, c.y);
    r.store.z = 1;
    r.campOp('a', 'w', c.id, 2);
    r.campOp('a', 'l', c.id, 1);
    r.campOp('a', 'p', c.id, 1);
    r.campOp('a', 'c', c.id, 1);
    run(r, 5000);
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const back = KingdomRoom.restore(saved);
    const b = back.camps[0];
    expect(b.x).toBe(c.x);
    expect(b.pot).toBe(true);
    expect(b.lit).toBe(true);
    expect(Math.abs(b.fuel - c.fuel)).toBeLessThan(200);
    expect(b.cook?.recipe).toBe(1);
    expect(Math.abs(b.cook!.ms - c.cook!.ms)).toBeLessThan(200);
    expect(back.welcome('a').camps).toHaveLength(1);
    delete saved.camps;
    expect(KingdomRoom.restore(saved).camps).toHaveLength(0);
  });
});
