import { BOSS, KINGDOM, STORAGE_BASE_MAX_LEVEL, SITES, TERRITORIES, upgradeCost, type ResType } from './kingdom.config';
import { LEGACY_NODE_COUNT, generateMap, territoryAt } from './kingdom.map';
import { KingdomRoom, villagersOf } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const CODE: Record<ResType, string> = { wood: 'w', stone: 's', food: 'f', iron: 'i' };
const run = (r: KingdomRoom, ms: number, calm = true) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    if (calm) r.wolves = r.wolves.filter((w) => w.boss);
  }
};
function setup(rand = () => 0.1) {
  const r = new KingdomRoom(4242, rand);
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  return r;
}
const setCh = (r: KingdomRoom, n: number) => (r as any).setChapter(n);
/** Кладе в рюкзак A потрібні ресурси й ставить біля майданчика. */
function feed(r: KingdomRoom, id: number, cost: [ResType, number][]) {
  const p = r.players[0];
  p.carry = cost.flatMap(([t, n]) => Array(n).fill(CODE[t]));
  p.x = SITES[id].x;
  p.y = SITES[id].y + 40;
  p.stunUntil = 0;
}
function build(r: KingdomRoom, id: number) {
  feed(r, id, Object.entries(SITES[id].cost) as [ResType, number][]);
  run(r, 20_000);
  expect(r.sites[id].built).toBe(true);
}

describe('глави 2-6', () => {
  it('каскад: усі глави проходяться, кожна дає сигнал, в кінці кампанія пройдена', () => {
    const r = setup();
    const chapters: number[] = [];
    const collect = () => r.drainSignals().forEach((s) => s.kind === 'chapter' && chapters.push(s.chapter));
    for (const id of [0, 1, 2, 3]) build(r, id);
    collect();
    expect(r.chapter).toBe(3);
    build(r, 4);
    build(r, 5);
    expect(r.chapter).toBe(3); // ще треба 10 їжі
    r.stats.f = 10;
    run(r, 200);
    collect();
    expect(r.chapter).toBe(4);
    expect(r.stats.f).toBe(0); // лічильники глави скинуті
    build(r, 6);
    r.stats.i = 8;
    run(r, 200);
    collect();
    expect(r.chapter).toBe(5);
    build(r, 7);
    build(r, 8);
    r.stats.kills = 6;
    run(r, 200);
    collect();
    expect(r.chapter).toBe(6);
    build(r, 9);
    expect(r.chapter).toBe(6);
    run(r, 300, false);
    const boss = r.wolves.find((w) => w.boss)!;
    expect(boss.hp).toBe(BOSS.hp);
    expect(r.wolves.length).toBeLessThanOrEqual(KINGDOM.wolf.hardMax);
    boss.hp = 1;
    boss.x = r.players[0].x;
    boss.y = r.players[0].y;
    r.players[1].x = r.players[0].x;
    r.players[1].y = r.players[0].y;
    run(r, 3000, false);
    collect();
    expect(r.chapter).toBe(7);
    expect(chapters).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...r.done].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(r.rewardees[6]).toEqual(['a', 'b']);
    run(r, 5000);
    expect(r.drainSignals().filter((s) => s.kind === 'chapter')).toEqual([]);
    // вожак не з'являється вдруге
    run(r, 3000, false);
    expect(r.wolves.some((w) => w.boss)).toBe(false);
  });

  it('межі: з острова не вийти, міст відкривається лише з главою, нові острови доступні потім', () => {
    const r = setup();
    const p = r.players[0];
    p.x = 1500;
    p.y = 540;
    r.setInput('a', 0, 1);
    for (let i = 0; i < 60; i++) {
      r.setInput('a', 0, 1);
      run(r, 100);
    }
    expect(p.x).toBeLessThanOrEqual(1600 - KINGDOM.player.border);
    setCh(r, 2);
    for (let i = 0; i < 60; i++) {
      r.setInput('a', 0, 1);
      run(r, 100);
    }
    expect(territoryAt(p.x, p.y)).toBe(1);
    expect(p.x).toBeGreaterThan(1760);
    // до глави 3 на південний острів не потрапити
    p.x = 760;
    p.y = 1500;
    for (let i = 0; i < 40; i++) {
      r.setInput('a', Math.PI / 2, 1);
      run(r, 100);
    }
    expect(p.y).toBeLessThanOrEqual(1600 - KINGDOM.player.border);
  });

  it('вузли закритої території недоступні, руда - лише з кузнею', () => {
    const r = setup();
    const p = r.players[0];
    const n1 = r.map.nodes.findIndex((n) => n.t === 1);
    p.x = r.map.nodes[n1].x;
    p.y = r.map.nodes[n1].y;
    // поза відкритою областю гравця притягує назад, вузол територій 1 не добувається
    run(r, 3000);
    expect(r.res[n1]).toBe(KINGDOM.node.treeRes);
    setCh(r, 4);
    const ore = r.map.nodes.findIndex((n) => n.kind === 'ore');
    p.x = r.map.nodes[ore].x;
    p.y = r.map.nodes[ore].y;
    run(r, 3000);
    expect(r.res[ore]).toBe(KINGDOM.node.oreRes); // кузні нема
    r.sites[6] = { have: {}, built: true, level: 1, stock: 0 };
    run(r, 3000);
    expect(r.res[ore]).toBeLessThan(KINGDOM.node.oreRes);
    expect(r.stats.i).toBeGreaterThan(0);
  });

  it('покращення: 3 рівні, місткість рюкзака, швидкість кузні', () => {
    const r = setup();
    setCh(r, 6);
    r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
    expect(r.capacity()).toBe(16);
    const p = r.players[0];
    p.x = SITES[1].x;
    p.y = SITES[1].y + 40;
    for (let lvl = 2; lvl <= STORAGE_BASE_MAX_LEVEL; lvl++) {
      expect(r.use('a', 1, 'g')).toBe('poor'); // зі складу, а не з рюкзака
      for (const [t, n] of upgradeCost(SITES[1], lvl)) r.store[CODE[t]] = (r.store[CODE[t]] ?? 0) + n;
      expect(r.use('a', 1, 'g')).toBe('ok');
      expect(r.sites[1].level).toBe(lvl);
    }
    expect(r.capacity()).toBe(12 + 4 * 3);
    expect(r.drainSignals().filter((s) => s.kind === 'built')).toHaveLength(4);
    expect(r.use('a', 1, 'g')).toBe('bad'); // максимум (склад - 5 уровней, рюкзак растёт только до 3)
    // авто-здача покращення зі складу в рюкзаку більше не діє
    feed(r, 1, [['wood', 5]]);
    run(r, 2000);
    expect(r.players[0].carry).toHaveLength(5);
    r.sites[6] = { have: {}, built: true, level: 3, stock: 0 };
    expect(r.gatherMs()).toBeCloseTo(KINGDOM.player.gatherMs * 0.8 * 0.88 * 0.88, 5);
    expect(r.damage()).toBe(1); // шкода - від рівня меча, не від кузні
    r.tools[0] = 2;
    expect(r.damage()).toBe(3);
  });

  it('виробництво: лісопилка накопичує, овечка забирає; швидше з жителями', () => {
    const r = setup();
    setCh(r, 2); // покращення лісопилки ще закрите: забране дерево лишається в рюкзаку
    r.sites[2] = { have: {}, built: true, level: 1, stock: 0 };
    r.players[0].x = 1900;
    r.players[0].y = 400;
    r.players[1].x = 1900;
    r.players[1].y = 420;
    run(r, 40_000);
    expect(r.sites[2].stock).toBeGreaterThan(0);
    expect(r.sites[2].stock).toBeLessThanOrEqual(8);
    const st = r.sites[2].stock;
    r.players[0].x = SITES[2].x;
    r.players[0].y = SITES[2].y + 80;
    r.players[0].carry = [];
    run(r, 2000);
    expect(st).toBeGreaterThan(0);
    expect(r.players[0].carry.length).toBeGreaterThan(0);
    expect(r.players[0].carry.every((c) => c === 'w')).toBe(true);
    expect(villagersOf(r.sites)).toBe(0);
    r.sites[0] = { have: {}, built: true, level: 2, stock: 0 };
    expect(villagersOf(r.sites)).toBe(3);
    for (const id of [3]) r.sites[id] = { have: {}, built: true, level: 3, stock: 0 };
    r.sites[9] = { have: {}, built: true, level: 1, stock: 0 };
    expect(villagersOf(r.sites)).toBe(3 + 4 + 2);
  });

  it('вежа стріляє по вовку в радіусі й може вбити', () => {
    const r = setup();
    setCh(r, 5);
    r.sites[7] = { have: {}, built: true, level: 3, stock: 0 };
    r.players[0].x = 1500;
    r.players[0].y = 1500;
    r.players[1].x = 1500;
    r.players[1].y = 1480;
    (r as any).addWolf(SITES[7].x + 100, SITES[7].y, 0, false);
    r.setOnline('a', false);
    r.setOnline('b', false);
    r.players[0].online = true; // тік потрібен лише для симуляції
    const w = r.wolves[0];
    w.bitesAt = 1e12;
    r.step(DT);
    expect(w.hp).toBe(1); // hp 4, шкода 3 на 3-му рівні
    run(r, 2000, false);
    expect(r.stats.kills).toBe(1);
  });

  it('ворогів не більше hardMax навіть при хвилях і вожаку', () => {
    const r = setup();
    setCh(r, 6);
    r.sites[9] = { have: {}, built: true, level: 1, stock: 0 };
    for (const p of r.players) p.stunUntil = 1e12;
    for (let t = 0; t < 5 * 60_000; t += DT) {
      r.step(DT);
      expect(r.wolves.length).toBeLessThanOrEqual(KINGDOM.wolf.hardMax);
    }
  });

  it('міграція збереження MVP: глава 2, лише дім і склад - все читається, вузли 0..57 ті самі', () => {
    const mvp = {
      v: 1 as const,
      seed: 4242,
      chapter: 2,
      done: [1],
      rewardees: { 1: ['a', 'b'] },
      nodes: [[3, 2, 0]] as [number, number, number][],
      sites: [
        { id: 0, have: {}, built: true },
        { id: 1, have: { wood: 2 }, built: false },
      ],
      players: [{ uid: 'a', name: 'A', skin: 0, x: 800, y: 820, carry: ['w', 's'] }],
    };
    const r = KingdomRoom.restore(mvp);
    expect(r.chapter).toBe(2);
    expect(r.sites[0]).toMatchObject({ built: true, level: 1, stock: 0 });
    expect(r.sites[1].have).toEqual({ wood: 2 });
    expect(r.sites[2].built).toBe(false);
    expect(r.res[3]).toBe(2);
    expect(r.stats.kills).toBe(0);
    expect(r.players[0].carry).toEqual(['w', 's']);
    expect(generateMap(4242).nodes.slice(0, LEGACY_NODE_COUNT).every((n) => n.t === 0)).toBe(true);
    const back = JSON.parse(JSON.stringify(r.serialize()));
    expect(KingdomRoom.restore(back).sites.map((s) => s.level)).toEqual(r.sites.map((s) => s.level));
    expect(TERRITORIES.length).toBeGreaterThanOrEqual(12);
  });
});
