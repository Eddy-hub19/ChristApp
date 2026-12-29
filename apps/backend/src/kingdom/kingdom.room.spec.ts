import { KINGDOM, SITES, SPAWN } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const run = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) r.step(DT);
};
/** Ставить овечку впритул до k-го дерева. */
function nearTree(r: KingdomRoom, uid: string, k = 0) {
  const trees = r.map.nodes.map((n, i) => ({ n, i })).filter((x) => x.n.kind === 'tree');
  const t = trees[k];
  const p = r.players[r.slotOf(uid)];
  p.x = t.n.x + 10;
  p.y = t.n.y;
  return t.i;
}
function setup(rand = () => 0.1) {
  const r = new KingdomRoom(4242, rand);
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  return r;
}

describe('KingdomRoom', () => {
  it('два слоти, третій гравець не заходить; повторний вхід - той самий слот', () => {
    const r = setup();
    expect(r.addPlayer('c', 'C', 0)).toBe(-1);
    expect(r.addPlayer('a', 'A2', 3)).toBe(0);
    expect(r.players[0].name).toBe('A2');
  });

  it('автододобування: дерево віддає по одиниці, рюкзак обмежений місткістю', () => {
    const r = setup();
    const i = nearTree(r, 'a');
    run(r, 5000);
    expect(r.players[0].carry.length).toBeGreaterThanOrEqual(KINGDOM.node.treeRes); // сусіднє дерево в радіусі теж добувається
    expect(r.players[0].carry.every((c) => c === 'w')).toBe(true);
    expect(r.res[i]).toBe(0);
    for (let k = 1; k < 6; k++) {
      nearTree(r, 'a', k);
      run(r, 4000);
    }
    expect(r.players[0].carry.length).toBe(KINGDOM.player.capacity);
  });

  it('спільне добування: двоє швидше спустошують одне дерево', () => {
    const solo = setup();
    const si = nearTree(solo, 'a');
    run(solo, 1000);
    const duo = setup();
    const i = nearTree(duo, 'a');
    nearTree(duo, 'b');
    run(duo, 1000);
    expect(duo.res[i]).toBeLessThan(solo.res[si]);
  });

  it('дерево відновлюється через regen', () => {
    const r = setup();
    const i = nearTree(r, 'a');
    run(r, 4000);
    expect(r.res[i]).toBe(0);
    r.players[0].x = 5;
    r.players[0].y = 5; // відійшли
    run(r, KINGDOM.node.treeRegenMs + 1000);
    expect(r.res[i]).toBe(KINGDOM.node.treeRes);
  });

  it('здача й побудова дому: сигнали built і chapter, глава 2, ресурси списані', () => {
    const r = setup();
    const p = r.players[0];
    p.carry = Array(8).fill('w');
    p.x = SITES[0].x;
    p.y = SITES[0].y + 40;
    run(r, 3000);
    expect(r.sites[0].built).toBe(true);
    expect(p.carry.length).toBe(0);
    const sig = r.drainSignals();
    expect(sig).toContainEqual({ kind: 'built', siteId: 0 });
    expect(sig).toContainEqual({ kind: 'chapter', chapter: 1 });
    expect(r.chapter).toBe(2);
    run(r, 2000);
    expect(r.drainSignals()).toEqual([]);
  });

  it('майданчик не приймає чужий тип; склад закритий до глави 2 і дає місткість', () => {
    const r = setup();
    const p = r.players[0];
    p.carry = ['s', 's'];
    p.x = SITES[0].x;
    p.y = SITES[0].y;
    run(r, 1000);
    expect(p.carry.length).toBe(2); // дім камінь не бере
    p.x = SITES[1].x;
    p.y = SITES[1].y;
    run(r, 1000);
    expect(p.carry.length).toBe(2); // склад ще закритий (глава 1)
    r.chapter = 2;
    p.carry = [...'wwwwwwssss'];
    run(r, 4000);
    expect(r.sites[1].built).toBe(true);
    expect(r.capacity()).toBe(KINGDOM.player.capacity + KINGDOM.storageCapacityBonus);
  });

  it("вовк: з'являється, кусає (втрата ресурсів + оглушення), двоє вбивають його разом", () => {
    const r = setup(() => 0);
    const [a, b] = r.players;
    a.carry = Array(6).fill('w');
    a.x = b.x = 200;
    a.y = b.y = 200;
    run(r, KINGDOM.wolf.firstSpawnMs + 100);
    expect(r.wolves.length).toBeGreaterThanOrEqual(1);
    const w = r.wolves[0];
    const wid = w.id;
    w.x = a.x + 10;
    w.y = a.y;
    w.bitesAt = 0;
    a.attackAt = b.attackAt = r.time + 5000; // поки не б'ємо, щоб побачити укус
    const before = a.carry.length;
    r.step(DT);
    expect(a.carry.length).toBe(before - KINGDOM.player.biteLoss);
    expect(a.stunUntil).toBeGreaterThan(r.time);
    // обидві овечки поряд з вовком - він гине
    a.stunUntil = 0;
    a.attackAt = b.attackAt = 0;
    b.x = w.x;
    b.y = w.y;
    run(r, 3000);
    expect(r.wolves.some((x) => x.id === wid)).toBe(false);
  });

  it('меч: змах б\'є вовків у секторі (автонаведення), має перезарядку, ззаду не влучає', () => {
    const r = setup();
    const a = r.players[0];
    a.x = 300;
    a.y = 300;
    a.ang = 0;
    const add = (x: number, y: number) => (r as unknown as { addWolf(x: number, y: number, T: number, boss: boolean): { id: number; hp: number } }).addWolf(x, y, r.time, false);
    const front = add(a.x + 60, a.y);
    const behind = add(a.x - 60, a.y);
    const hp0 = front.hp;
    r.swing('a');
    expect(front.hp).toBe(hp0 - r.damage());
    expect(behind.hp).toBe(hp0); // позаду сектора - не влучає
    r.swing('a'); // перезарядка
    expect(front.hp).toBe(hp0 - r.damage());
  });

  it('меч можна убрать и достать: без меча не бьёт ни кнопкой, ни автоударом', () => {
    const r = setup();
    const a = r.players[0];
    a.x = 300;
    a.y = 300;
    const w = (r as unknown as { addWolf(x: number, y: number, T: number, boss: boolean): { hp: number } }).addWolf(a.x + 40, a.y, r.time, false);
    r.setArmed('a', false);
    expect(a.armed).toBe(false);
    r.swing('a');
    expect(w.hp).toBe(KINGDOM.wolf.hp);
    r.setArmed('a'); // переключатель
    expect(a.armed).toBe(true);
    r.swing('a');
    expect(w.hp).toBeLessThan(KINGDOM.wolf.hp);
  });

  it('здоров\'я: кожен укус забирає півсерця, на нулі смерть без ресурсів і оживання на точці появи', () => {
    const r = setup();
    const a = r.players[0];
    const max = KINGDOM.player.maxHp;
    expect(max).toBe(10); // 5 сердець по півсерця
    a.x = 300;
    a.y = 300;
    a.carry = Array(6).fill('w');
    a.armed = false; // не відбиваємось
    r.players[1].online = false;
    const wolf = (r as unknown as { addWolf(x: number, y: number, T: number, boss: boolean): { x: number; y: number; bitesAt: number } }).addWolf(a.x + 5, a.y, r.time, false);
    wolf.bitesAt = 0;
    r.step(DT);
    expect(a.hp).toBe(max - KINGDOM.player.biteDamage);
    for (let t = 0; t < 40_000 && a.deadUntil === 0; t += DT) {
      wolf.x = a.x + 5;
      wolf.y = a.y;
      r.step(DT);
    }
    expect(a.hp).toBe(0);
    expect(a.carry.length).toBe(0);
    expect(a.deadUntil).toBeGreaterThan(r.time);
    // мертву не кусають і вона не рухається
    const diedAt = r.time;
    r.setInput('a', 0, 1);
    for (let t = 0; t < KINGDOM.player.respawnMs - 200; t += DT) r.step(DT);
    expect(a.hp).toBe(0);
    for (let t = 0; t < 600; t += DT) r.step(DT);
    expect(r.time - diedAt).toBeGreaterThan(KINGDOM.player.respawnMs);
    expect(a.deadUntil).toBe(0);
    expect(a.hp).toBe(max);
    expect(a.carry.length).toBe(0);
    expect(Math.hypot(a.x - SPAWN.x, a.y - SPAWN.y)).toBeLessThan(60);
  });

  it('вовків ніколи не більше ліміту', () => {
    const r = setup();
    for (let t = 0; t < 10 * 60_000; t += DT) {
      for (const p of r.players) p.stunUntil = 1e12; // не відбиваються
      r.step(DT);
      expect(r.wolves.length).toBeLessThanOrEqual(KINGDOM.wolf.max);
    }
    expect(KINGDOM.wolf.max).toBeLessThanOrEqual(8);
  });

  it('вхід: сила й кут валідуються, швидкість не залежить від клієнта', () => {
    const r = setup();
    const p = r.players[0];
    p.x = 400;
    p.y = 400;
    r.setInput('a', 0, 99);
    expect(p.pw).toBe(1);
    r.setInput('a', Number.NaN, 1);
    expect(p.ang).toBe(0);
    run(r, 1000);
    expect(p.x - 400).toBeCloseTo(KINGDOM.player.speed, 0);
  });

  it('покинутий ввід (вкладку згорнули) зупиняє овечку через таймаут', () => {
    const r = setup();
    r.players[0].x = 400;
    r.players[0].y = 400;
    r.setInput('a', 0, 1);
    run(r, KINGDOM.player.inputTimeoutMs + 1000);
    const x = r.players[0].x;
    expect(x).toBeLessThan(400 + KINGDOM.player.speed * (KINGDOM.player.inputTimeoutMs / 1000 + 0.3));
    run(r, 2000);
    expect(r.players[0].x).toBe(x);
    // keepalive продовжує рух
    r.setInput('a', 0, 1);
    run(r, 500);
    expect(r.players[0].x).toBeGreaterThan(x);
  });

  it('межі світу', () => {
    const r = setup();
    r.players[0].x = 30;
    r.players[0].y = 30;
    r.setInput('a', Math.PI, 1);
    run(r, 3000);
    expect(r.players[0].x).toBe(KINGDOM.player.border);
    r.players[0].x = KINGDOM.world - 30;
    r.players[0].y = KINGDOM.world - 30;
    r.setInput('a', 0, 1);
    run(r, 2000);
    expect(r.players[0].x).toBe(KINGDOM.world - KINGDOM.player.border);
  });

  it('serialize/restore зберігає прогрес, не зберігає вовків і не роздуває JSON', () => {
    const r = setup();
    nearTree(r, 'a');
    run(r, 4000);
    r.players[1].carry = ['w', 's'];
    r.sites[0].have = { wood: 3 };
    const saved = JSON.parse(JSON.stringify(r.serialize()));
    const r2 = KingdomRoom.restore(saved);
    expect(r2.res).toEqual(r.res);
    expect(r2.sites[0].have).toEqual({ wood: 3 });
    expect(r2.players.map((p) => p.carry)).toEqual(r.players.map((p) => p.carry));
    expect(r2.wolves).toHaveLength(0);
    // ~0.4 КБ из этого - места добавочных деревьев и камней (`mv`)
    expect(JSON.stringify(saved).length).toBeLessThan(2800);
    run(r2, 500);
  });

  it('знімок: пропускається в спокої, є keepalive, події віддаються один раз', () => {
    const r = setup();
    r.step(DT);
    expect(r.snapshot()).not.toBeNull(); // перший (keepalive)
    r.step(DT);
    expect(r.snapshot()).toBeNull();
    r.setInput('a', 0, 1);
    r.step(DT);
    const s = r.snapshot()!;
    expect(s.p[0][4]).toBe(1);
    r.setInput('a', 0, 0);
    nearTree(r, 'b');
    r.step(DT);
    const s2 = r.snapshot()!;
    expect(s2.e?.some((e) => e[0] === 'h')).toBe(true);
    r.step(DT);
    expect((r.snapshot()?.e ?? []).filter((e) => e[0] !== 'S')).toHaveLength(0);
  });

  it('офлайн-гравець не рухається й не добуває', () => {
    const r = setup();
    nearTree(r, 'a');
    r.setOnline('a', false);
    run(r, 3000);
    expect(r.players[0].carry).toHaveLength(0);
  });
});
