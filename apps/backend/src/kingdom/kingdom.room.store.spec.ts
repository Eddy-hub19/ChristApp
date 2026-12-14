import { KINGDOM, SITES, STORAGE_CAP, TOOLS, scaled, towerRange, upgradeCost } from './kingdom.config';
import { KingdomRoom, type PersistedRoom } from './kingdom.room';

const DT = 1000 / KINGDOM.tickHz;
const setCh = (r: KingdomRoom, n: number) => (r as any).setChapter(n);
const built = (r: KingdomRoom, id: number, level = 1) => (r.sites[id] = { have: {}, built: true, level, stock: 0 });
const near = (r: KingdomRoom, uid: string, id: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = SITES[id].x;
  p.y = SITES[id].y + 60;
  p.stunUntil = 0;
};
function setup(mode: 'solo' | 'coop' = 'coop', chapter = 7) {
  const r = new KingdomRoom(4242, () => 0.1, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  setCh(r, chapter);
  built(r, 1);
  near(r, 'a', 1);
  return r;
}
const calm = (r: KingdomRoom, ms: number) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    r.wolves = [];
  }
};
const events = (r: KingdomRoom) => r.snapshot()?.e ?? [];

describe('склад', () => {
  it('положити все / обраний ресурс / забрати n / заповнити рюкзак', () => {
    const r = setup();
    const p = r.players[0];
    p.carry = ['w', 'w', 's', 'f'];
    expect(r.use('a', 1, 'd', 'w')).toBe('ok');
    expect(r.store).toEqual({ w: 2 });
    expect(p.carry).toEqual(['s', 'f']);
    expect(r.use('a', 1, 'D')).toBe('ok');
    expect(r.store).toEqual({ w: 2, s: 1, f: 1 });
    expect(p.carry).toEqual([]);
    expect(r.use('a', 1, 'D')).toBe('none');
    expect(r.use('a', 1, 't', 'w', 1)).toBe('ok');
    expect(p.carry).toEqual(['w']);
    expect(r.store.w).toBe(1);
    expect(r.use('a', 1, 'f', 's')).toBe('ok');
    expect(p.carry.filter((c) => c === 's')).toHaveLength(1);
    expect(r.store.s).toBeUndefined();
  });

  it('взяти більше, ніж є/вміщається: обмежується запасом і місткістю; події G', () => {
    const r = setup();
    const p = r.players[0];
    r.store.w = 50;
    r.snapshot();
    expect(r.use('a', 1, 't', 'w', 999)).toBe('ok');
    expect(p.carry).toHaveLength(r.capacity());
    expect(r.store.w).toBe(50 - r.capacity());
    expect(r.use('a', 1, 'f', 'w')).toBe('cap');
    expect(events(r)).toContainEqual(['G', 'w', 50 - r.capacity()]);
    expect(r.use('a', 1, 't', 's', 1)).toBe('none');
    expect(r.use('a', 1, 't', 'w', 0)).toBe('bad');
    expect(r.use('a', 1, 't', 'w', Number.NaN)).toBe('bad');
    expect(r.use('a', 1, 't', 'zz', 1)).toBe('bad');
  });

  it('місткість складу обмежена й росте з рівнем', () => {
    const r = setup();
    expect(r.storeCap()).toBe(STORAGE_CAP[0]);
    r.store.w = STORAGE_CAP[0] - 1;
    r.players[0].carry = ['w', 'w', 'w'];
    expect(r.use('a', 1, 'D')).toBe('ok');
    expect(r.storeTotal()).toBe(STORAGE_CAP[0]);
    expect(r.players[0].carry).toEqual(['w', 'w']);
    expect(r.use('a', 1, 'D')).toBe('cap');
    built(r, 1, 3);
    expect(r.storeCap()).toBe(STORAGE_CAP[2]);
    expect(r.use('a', 1, 'D')).toBe('ok');
  });

  it('два гравці одночасно: загальна кількість зберігається, без дублювання', () => {
    const r = setup();
    near(r, 'b', 1);
    r.store.w = 5;
    const a = r.players[0];
    const b = r.players[1];
    expect(r.use('a', 1, 't', 'w', 4)).toBe('ok');
    expect(r.use('b', 1, 't', 'w', 4)).toBe('ok');
    expect(a.carry.length + b.carry.length).toBe(5);
    expect(r.store.w).toBeUndefined();
    expect(r.use('a', 1, 't', 'w', 1)).toBe('none');
    // і назад
    expect(r.use('a', 1, 'D')).toBe('ok');
    expect(r.use('b', 1, 'D')).toBe('ok');
    expect(r.store.w).toBe(5);
  });

  it('без авто-вивантаження: прохід біля складу нічого не кладе', () => {
    const r = setup();
    r.players[0].carry = ['w', 's'];
    calm(r, 3000);
    expect(r.players[0].carry).toEqual(['w', 's']);
    expect(r.store).toEqual({});
  });

  it('далеко / не збудовано / не той тип / не відкритий ресурс / мертва', () => {
    const r = setup('coop', 3);
    r.players[0].carry = ['w'];
    r.players[0].x = SITES[1].x + 400;
    expect(r.use('a', 1, 'D')).toBe('far');
    near(r, 'a', 1);
    r.sites[1] = { have: {}, built: false, level: 0, stock: 0 };
    expect(r.use('a', 1, 'D')).toBe('locked');
    built(r, 1);
    expect(r.use('a', 0, 'D')).toBe('locked'); // дім не збудовано
    expect(r.use('a', 99, 'D')).toBe('bad');
    expect(r.use('a', '1', 'D')).toBe('bad');
    expect(r.use('a', 1, 'x')).toBe('bad');
    expect(r.use('a', 1, 'd', 'a')).toBe('bad'); // яблуко відкрите з 7 глави
    r.store.a = 3;
    expect(r.use('a', 1, 't', 'a', 1)).toBe('locked');
    r.players[0].deadUntil = 1;
    expect(r.use('a', 1, 'D')).toBe('bad');
  });

  it('склад зберігається й читається; невідомі коди відкидаються', () => {
    const r = setup();
    r.store = { w: 3, c: 2 };
    const ser = r.serialize();
    expect(ser.store).toEqual({ w: 3, c: 2 });
    const r2 = KingdomRoom.restore({ ...ser, store: { w: 4, zz: 9, s: -1 } });
    expect(r2.store).toEqual({ w: 4 });
    const w = r.welcome('a') as { store: Record<string, number>; storeCap: number; tools: number[]; cap: number };
    expect(w.store).toEqual({ w: 3, c: 2 });
    expect(w.storeCap).toBe(STORAGE_CAP[0]);
    expect(w.tools).toEqual([0, 0, 0, 0]);
  });
});

describe('покращення будівлі зі складу', () => {
  it('платить зі складу, умова глава > глава будівлі, соло дешевше', () => {
    for (const mode of ['coop', 'solo'] as const) {
      const r = setup(mode, 7);
      const price = upgradeCost(SITES[1], 2).map(([t, n]) => [t[0], scaled(n, mode === 'solo')] as [string, number]);
      expect(r.use('a', 1, 'g')).toBe('poor');
      for (const [c, n] of price) r.store[c] = n + 1;
      r.snapshot();
      expect(r.use('a', 1, 'g')).toBe('ok');
      expect(r.sites[1].level).toBe(2);
      for (const [c] of price) expect(r.store[c]).toBe(1);
      expect(events(r)).toContainEqual(['U', 1, 2]);
    }
    const r = setup('coop', 2);
    r.store = { w: 99, s: 99 };
    expect(r.use('a', 1, 'g')).toBe('locked'); // глава не пройшла майданчик
  });

  it('місткість рюкзака: подія M при покращенні складу', () => {
    const r = setup();
    r.store = { w: 99, s: 99 };
    r.snapshot();
    r.use('a', 1, 'g');
    expect(events(r)).toContainEqual(['M', 16 + 4]);
  });

  it('старе збереження: накопичений have збудованої будівлі йде у склад', () => {
    const r = setup();
    const ser = r.serialize();
    ser.store = undefined;
    ser.sites = ser.sites.map((s) => (s.id === 1 ? { ...s, have: { wood: 3, stone: 2 } } : s));
    const r2 = KingdomRoom.restore(ser);
    expect(r2.store).toEqual({ w: 3, s: 2 });
    expect(r2.sites[1].have).toEqual({});
    expect(KingdomRoom.restore(r2.serialize()).store).toEqual({ w: 3, s: 2 });
  });
});

describe('інструменти (кузня)', () => {
  const forgeRoom = (mode: 'solo' | 'coop' = 'coop') => {
    const r = setup(mode, 7);
    built(r, 6);
    near(r, 'a', 6);
    return r;
  };
  it('потрібна кузня, поруч, оплата зі складу, 3 рівні, далі bad', () => {
    const r = setup();
    near(r, 'a', 6);
    expect(r.use('a', 6, 'k', 1)).toBe('locked');
    built(r, 6);
    near(r, 'a', 6);
    expect(r.use('a', 6, 'k', 1)).toBe('poor');
    r.store = { w: 999 - 40, s: 40 };
    r.snapshot();
    expect(r.use('a', 6, 'k', 1)).toBe('ok');
    expect(r.tools[1]).toBe(1);
    expect(r.store).toEqual({ w: 999 - 40 - 8, s: 38 });
    expect(events(r)).toContainEqual(['K', 1, 1]);
    r.store = { w: 999, s: 999, i: 999 };
    expect(r.use('a', 6, 'k', 1)).toBe('ok');
    expect(r.use('a', 6, 'k', 1)).toBe('ok');
    expect(r.use('a', 6, 'k', 1)).toBe('bad');
    expect(r.use('a', 6, 'k', 4)).toBe('bad');
    expect(r.use('a', 6, 'k', 'x')).toBe('bad');
    expect(r.use('a', 6, 'k', 1.5)).toBe('bad');
    near(r, 'a', 1);
    expect(r.use('a', 1, 'k', 0)).toBe('bad'); // не кузня
    r.players[0].x = SITES[6].x + 500;
    expect(r.use('a', 6, 'k', 0)).toBe('far');
  });

  it('соло: ціна через scaled', () => {
    const r = forgeRoom('solo');
    const c = TOOLS.cost[0][0];
    r.store = { s: scaled(c.s!, true), i: scaled(c.i!, true) };
    expect(r.use('a', 6, 'k', 0)).toBe('ok');
    expect(r.store).toEqual({});
  });

  it('ефекти: сокира/кирка прискорюють добування, сумка +4 до рюкзака, меч +1 шкоди', () => {
    const r = forgeRoom();
    const base = r.gatherMs('tree');
    const cap = r.capacity();
    r.tools = [2, 3, 1, 3];
    expect(r.gatherMs('tree')).toBeCloseTo(base * (1 - 0.36), 5);
    expect(r.gatherMs('rock')).toBeCloseTo(r.gatherMs() * 0.88, 5);
    expect(r.gatherMs('bush')).toBeCloseTo(r.gatherMs(), 5);
    expect(r.capacity()).toBe(cap + 12);
    expect(r.damage()).toBe(KINGDOM.player.attackDamage + 2);
    r.snapshot();
    r.tools = [0, 0, 0, 2];
    r.store = { w: 999, s: 999, f: 999, i: 999 };
    r.use('a', 6, 'k', 3);
    expect(events(r)).toContainEqual(['M', cap + 12]);
  });

  it('інструменти зберігаються; старе збереження без tools: меч з кузні', () => {
    const r = forgeRoom();
    r.tools = [1, 2, 3, 0];
    expect(KingdomRoom.restore(r.serialize()).tools).toEqual([1, 2, 3, 0]);
    const old = r.serialize();
    delete (old as Partial<PersistedRoom>).tools;
    built(r, 6, 3);
    const old3 = { ...r.serialize() } as Partial<PersistedRoom>;
    delete old3.tools;
    expect(KingdomRoom.restore(old).tools).toEqual([1, 0, 0, 0]);
    expect(KingdomRoom.restore(old3 as PersistedRoom).damage()).toBe(3); // як раніше: кузня 3 рівня = +2
    const none = new KingdomRoom(1).serialize();
    delete (none as Partial<PersistedRoom>).tools;
    expect(KingdomRoom.restore(none).tools).toEqual([0, 0, 0, 0]);
  });
});

describe('дім і вежа', () => {
  it('відпочинок лікує, перезарядка 20 с на гравця, не лікує повне здоров’я', () => {
    const r = setup();
    built(r, 0);
    near(r, 'a', 0);
    near(r, 'b', 0);
    expect(r.use('a', 0, 'r')).toBe('bad'); // повне hp
    r.players[0].hp = 3;
    r.players[1].hp = 2;
    r.snapshot();
    // отдых лечит только за еду со склада
    expect(r.use('a', 0, 'r')).toBe('poor');
    r.store = { a: 50 };
    expect(r.use('a', 0, 'r')).toBe('ok');
    expect(r.store.a).toBe(50 - 4); // 7 половинок = 4 яблока
    expect(r.players[0].hp).toBe(KINGDOM.player.maxHp);
    expect(events(r)).toContainEqual(['H', 0, KINGDOM.player.maxHp]);
    r.players[0].hp = 1;
    expect(r.use('a', 0, 'r')).toBe('cooldown');
    expect(r.use('b', 0, 'r')).toBe('ok'); // кулдаун окремий
    calm(r, 20_500);
    r.players[0].hp = 1;
    r.players[0].hurtAt = r.time;
    near(r, 'a', 0);
    expect(r.use('a', 0, 'r')).toBe('ok');
    near(r, 'a', 1);
    r.players[0].hp = 1;
    r.players[0].restAt = 0;
    expect(r.use('a', 1, 'r')).toBe('bad'); // не дім
  });

  it('вежа: дальність росте з рівнем', () => {
    expect(towerRange(1)).toBe(280);
    expect(towerRange(3)).toBe(340);
    const r = setup();
    built(r, 7, 3);
    r.players[0].x = 1500;
    r.players[0].y = 1500;
    const add = (x: number, y: number) => (r as any).addWolf(x, y, r.time, false);
    const w = add(SITES[7].x + 320, SITES[7].y); // за межею рівня 1, у межі рівня 3
    w.bitesAt = 1e12;
    r.step(DT);
    expect(w.hp).toBeLessThan(KINGDOM.wolf.hp);
    const r2 = setup();
    built(r2, 7, 1);
    r2.players[0].x = 1500;
    r2.players[0].y = 1500;
    const w2 = (r2 as any).addWolf(SITES[7].x + 320, SITES[7].y, r2.time, false);
    w2.bitesAt = 1e12;
    r2.step(DT);
    expect(w2.hp).toBe(KINGDOM.wolf.hp);
  });
});

describe('меч', () => {
  const add = (r: KingdomRoom, x: number, y: number) => (r as any).addWolf(x, y, r.time, false) as { id: number; hp: number; boss: boolean; speed: number };
  const place = (r: KingdomRoom) => {
    const a = r.players[0];
    a.x = 300;
    a.y = 300;
    a.ang = 0;
    a.stunUntil = 0;
    return a;
  };

  it('урон = 1 + рівень меча, подія a містить dmg, влучає по всіх у секторі', () => {
    for (const mode of ['coop', 'solo'] as const) {
      const r = setup(mode, 6);
      const a = place(r);
      r.tools[0] = 2;
      const w1 = add(r, a.x + 60, a.y - 20);
      const w2 = add(r, a.x + 60, a.y + 20);
      const w3 = add(r, a.x + 70, a.y + 2);
      const far = add(r, a.x + 200, a.y);
      for (const w of [w1, w2, w3, far]) w.hp = 10;
      r.snapshot();
      r.swing('a');
      for (const w of [w1, w2, w3]) expect(w.hp).toBe(7);
      expect(far.hp).toBe(10);
      const hits = events(r).filter((e) => e[0] === 'a');
      expect(hits).toHaveLength(3);
      expect(hits[0]).toEqual(['a', 0, w1.id, 7, 3]);
    }
  });

  it('перезарядка swingMs; з нею автоудар поділяє таймер; поза радіусом не б’є', () => {
    const r = setup('coop', 6);
    const a = place(r);
    const w = add(r, a.x + 60, a.y);
    w.hp = 20;
    r.swing('a');
    r.swing('a');
    expect(w.hp).toBe(19);
    r.time += KINGDOM.player.swingMs + 1;
    r.swing('a');
    expect(w.hp).toBe(18);
    const w2 = add(r, a.x + KINGDOM.player.swingRange + 40, a.y);
    r.time += 1000;
    r.swing('a');
    expect(w2.hp).toBe(KINGDOM.wolf.hp);
  });

  it('клієнт не може задати урон: gateway шле лише z; room.swing/use ігнорують чужі поля', () => {
    const r = setup('coop', 6);
    const a = place(r);
    const w = add(r, a.x + 40, a.y);
    w.hp = 10;
    (r.swing as (uid: string, ...x: unknown[]) => void)('a', 999, 'dmg');
    expect(w.hp).toBe(9);
    expect(r.use('a', 6, 'k', 0, 999)).toBe('locked');
    expect(r.tools[0]).toBe(0);
    expect(r.damage()).toBe(1);
  });
});
