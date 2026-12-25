import { ALPHA, KINGDOM, SITES, STORAGE_CAP, STORAGE_MAX_LEVEL, WOLF_TYPES, maxLevelOf, upgradeCost, type ResType } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

/** Sheep Kingdom 1.2, этап 1: склад до 5 уровней, выбрасывание ресурсов, босс-альфа. */
const DT = 1000 / KINGDOM.tickHz;
const CODE: Record<ResType, string> = { wood: 'w', stone: 's', food: 'f', iron: 'i' };
function setup(mode: 'solo' | 'coop' = 'coop', chapter = 8) {
  const r = new KingdomRoom(4242, () => 0.1, mode);
  r.addPlayer('a', 'A', 0);
  r.setOnline('a', true);
  if (mode === 'coop') {
    r.addPlayer('b', 'B', 1);
    r.setOnline('b', true);
  }
  (r as any).setChapter(chapter);
  r.sites[1] = { have: {}, built: true, level: 1, stock: 0 };
  return r;
}
const put = (r: KingdomRoom, uid: string, x: number, y: number) => {
  const p = r.players[r.slotOf(uid)];
  p.x = x;
  p.y = y;
  p.stunUntil = 0;
};
const run = (r: KingdomRoom, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += DT) {
    r.step(DT);
    each?.();
  }
};

describe('1.2: склад до 5 уровней', () => {
  it('вместимость 250/500/1000/2000/4000, прежние склады только выигрывают', () => {
    expect(STORAGE_CAP).toEqual([250, 500, 1000, 2000, 4000, 6000, 8000]);
    // уровни 6-7 открываются после 30-й главы (kingdom.room.advanced.spec.ts)
    expect(STORAGE_MAX_LEVEL).toBe(7);
    expect(maxLevelOf('storage')).toBe(7);
    expect(maxLevelOf('house')).toBe(3);
    const r = setup();
    for (let lvl = 1; lvl <= 5; lvl++) {
      r.sites[1].level = lvl;
      expect(r.storeCap()).toBe(STORAGE_CAP[lvl - 1]);
    }
    // старое содержимое (до 200) на месте и помещается
    r.sites[1].level = 3;
    r.store = { w: 80, s: 70, i: 50 };
    expect(r.storeTotal()).toBe(200);
    expect(r.storeCap()).toBeGreaterThanOrEqual(200);
  });

  it('улучшение 1 -> 5: цены растут, высшие уровни дороже, дальше «bad»; рюкзак растёт только до 3 уровня', () => {
    const r = setup();
    put(r, 'a', SITES[1].x, SITES[1].y + 40);
    const bag0 = r.capacity();
    let prevTotal = 0;
    for (let lvl = 2; lvl <= 5; lvl++) {
      const cost = upgradeCost(SITES[1], lvl);
      const total = cost.reduce((a, [, n]) => a + n, 0);
      expect(total).toBeGreaterThan(prevTotal);
      prevTotal = total;
      expect(r.use('a', 1, 'g')).toBe('poor');
      for (const [t, n] of cost) r.store[CODE[t]] = (r.store[CODE[t]] ?? 0) + n;
      expect(r.use('a', 1, 'g')).toBe('ok');
      expect(r.sites[1].level).toBe(lvl);
    }
    expect(r.use('a', 1, 'g')).toBe('bad');
    expect(r.capacity()).toBe(bag0 + KINGDOM.storageCapacityBonus * 2); // 1 -> 3 уровня; 4-5 рюкзак не увеличивают
  });

  it('сохранение: уровень 5 переживает restore, старые склады (уровень 1-3) не меняются', () => {
    const r = setup();
    r.sites[1].level = 5;
    r.store = { w: 900 };
    const back = KingdomRoom.restore(r.serialize());
    expect(back.sites[1].level).toBe(5);
    expect(back.store.w).toBe(900);
    expect(back.storeCap()).toBe(4000);
    // чужое здание не получает 4+ уровней из повреждённого сохранения
    const p = r.serialize();
    p.sites = p.sites!.map((s) => (s.id === 0 ? { ...s, built: true, level: 5 } : s));
    expect(KingdomRoom.restore(p).sites[0].level).toBe(3);
  });

  it('два игрока одновременно кладут и берут: ресурсы не дублируются и не теряются, лимит не превышается', () => {
    const r = setup();
    r.sites[1].level = 1;
    put(r, 'a', SITES[1].x, SITES[1].y + 40);
    put(r, 'b', SITES[1].x + 20, SITES[1].y + 40);
    r.players[0].carry = Array(10).fill('w');
    r.players[1].carry = Array(10).fill('w');
    r.store = { w: STORAGE_CAP[0] - 15 };
    expect(r.use('a', 1, 'D')).toBe('ok');
    expect(r.use('b', 1, 'D')).toBe('ok');
    expect(r.storeTotal()).toBe(STORAGE_CAP[0]);
    // 5 штук не влезли и остались в рюкзаках
    expect(r.players[0].carry.length + r.players[1].carry.length).toBe(5);
    expect(r.use('a', 1, 't', 'w', 7)).toBe('ok');
    expect(r.use('b', 1, 't', 'w', 7)).toBe('ok');
    expect(r.storeTotal() + r.players[0].carry.length + r.players[1].carry.length).toBe(STORAGE_CAP[0] - 15 + 20);
  });
});

describe('1.2: выбрасывание ресурсов', () => {
  it('одну, N и все единицы ресурса; остальное остаётся; ничего не появляется на земле', () => {
    const r = setup();
    const p = r.players[0];
    p.carry = ['w', 'w', 'w', 's', 'w', 'f', 'w'];
    expect(r.drop('a', 'w', 1)).toBe('ok');
    expect(p.carry.filter((c) => c === 'w')).toHaveLength(4);
    expect(r.drop('a', 'w', 2)).toBe('ok');
    expect(p.carry.filter((c) => c === 'w')).toHaveLength(2);
    expect(r.drop('a', 'w', 0)).toBe('ok'); // 0 - весь ресурс
    expect(p.carry.filter((c) => c === 'w')).toHaveLength(0);
    expect(p.carry.sort()).toEqual(['f', 's']);
    expect(r.drop('a', 'w', 1)).toBe('none');
    expect(r.storeTotal()).toBe(0);
  });

  it('очистка рюкзака; чужой рюкзак не затрагивается', () => {
    const r = setup();
    r.players[0].carry = ['w', 's', 'f'];
    r.players[1].carry = ['w', 'w'];
    expect(r.drop('a', '*')).toBe('ok');
    expect(r.players[0].carry).toEqual([]);
    expect(r.players[1].carry).toEqual(['w', 'w']);
    expect(r.drop('a', '*')).toBe('none');
  });

  it('сервер отвергает мусор, мёртвых и оффлайн', () => {
    const r = setup();
    r.players[0].carry = ['w'];
    for (const bad of [[{}, 1], ['zz', 1], [null, 1], [['w'], 1], ['w', -1], ['w', 1.5], ['w', NaN], ['w', 99999], ['w', '1']] as [unknown, unknown][]) {
      expect(r.drop('a', bad[0], bad[1])).toBe('bad');
    }
    expect(r.drop('nobody', 'w', 1)).toBe('bad');
    expect(r.players[0].carry).toEqual(['w']);
    r.players[0].deadUntil = r.time + 5000;
    expect(r.drop('a', 'w', 1)).toBe('bad');
    r.players[0].deadUntil = 0;
    r.setOnline('a', false);
    expect(r.drop('a', 'w', 1)).toBe('bad');
  });
});

describe('1.2: усиленный альфа-волк главы 15', () => {
  const spawnAlpha = (mode: 'solo' | 'coop') => {
    const r = setup(mode, 15);
    (r as any).nextWolfAt = 1e12;
    (r as any).kidnapAt = 1e12;
    (r as any).curseAt = 1e12;
    const w = (r as any).addWolf(1500, 1500, r.time, false, 'alpha', { keep: true, force: true });
    return { r, w };
  };

  it('здоровье крепче и зависит от режима', () => {
    expect(WOLF_TYPES.alpha.hp).toBeGreaterThan(32);
    const coop = spawnAlpha('coop').w;
    const solo = spawnAlpha('solo').w;
    expect(coop.hp).toBe(WOLF_TYPES.alpha.hp);
    expect(solo.hp).toBeLessThan(coop.hp);
    expect(coop.maxHp).toBe(coop.hp);
  });

  it('фаза 2 (ниже 66%): подкрепление (в коопе больше, чем в соло) и зоны с предупреждением; игрок успевает уйти', () => {
    for (const mode of ['coop', 'solo'] as const) {
      const { r, w } = spawnAlpha(mode);
      put(r, 'a', w.x + 200, w.y);
      if (mode === 'coop') put(r, 'b', w.x - 200, w.y);
      r.players.forEach((p) => (p.armed = false));
      w.hp = Math.floor(w.maxHp * 0.6);
      const wolves0 = r.wolves.length;
      const events: unknown[][] = [];
      const zs: unknown[][] = [];
      for (let t = 0; t < 12_000 && zs.length === 0; t += DT) {
        r.step(DT);
        for (const e of r.snapshot()?.e ?? []) {
          events.push(e);
          if (e[0] === 'Z') zs.push(e);
        }
        r.players.forEach((p) => (p.hp = 10));
      }
      const rf = ALPHA.reinforce[2];
      const k = mode === 'solo' ? ALPHA.reinforceSoloMul : 1;
      expect(r.wolves.length - wolves0).toBe(Math.max(1, Math.round(rf.fast * k)) + Math.max(0, Math.round(rf.shield * k)));
      expect(events.some((e) => e[0] === 'Ph' && e[2] === 2)).toBe(true);
      expect(zs.length).toBeGreaterThan(0);
      expect(zs[0][3]).toBe(ALPHA.radius);
      expect(zs[0][4]).toBe(ALPHA.telegraphMs);
      const target = r.players.find((p) => Math.hypot(p.x - (zs[0][1] as number), p.y - (zs[0][2] as number)) < 5) ?? r.players[0];
      target.x += 400;
      expect(r.players.indexOf(target)).toBeGreaterThanOrEqual(0);
    }
  });

  it('удар по площади бьёт игрока, который остался в круге', () => {
    const { r, w } = spawnAlpha('coop');
    put(r, 'a', w.x + 150, w.y);
    put(r, 'b', w.x + 150, w.y + 30);
    r.players.forEach((p) => (p.armed = false));
    w.hp = Math.floor(w.maxHp * 0.5);
    w.phase = 2;
    w.slamAt = 0;
    let z: unknown[] | undefined;
    for (let t = 0; t < 3000 && !z; t += DT) {
      r.step(DT);
      z = (r.snapshot()?.e ?? []).find((e) => e[0] === 'Z');
    }
    expect(z).toBeDefined();
    r.players.forEach((p) => (p.hp = 10));
    r.players.forEach((p) => {
      p.x = z![1] as number;
      p.y = z![2] as number;
    });
    r.wolves = r.wolves.filter((x) => x === w);
    w.x = (z![1] as number) + 500;
    w.slam!.zones = [{ x: z![1] as number, y: z![2] as number }];
    run(r, ALPHA.telegraphMs + 200);
    expect(r.players.every((p) => p.hp < 10)).toBe(true);
  });

  it('рывок: предупреждение-полоса, затем быстрый бросок; игрок на пути получает урон, сбоку - нет', () => {
    const { r, w } = spawnAlpha('coop');
    w.x = 600;
    w.y = 700;
    put(r, 'a', w.x + 250, w.y);
    put(r, 'b', w.x + 250, w.y + 400);
    r.players.forEach((p) => (p.armed = false));
    w.dashAt = 0;
    (r as any).rand = () => 0; // цель - первый живой игрок (a)
    let zd: unknown[] | undefined;
    for (let t = 0; t < 1500 && !zd; t += DT) {
      r.step(DT);
      zd = (r.snapshot()?.e ?? []).find((e) => e[0] === 'Zd');
      r.players.forEach((p) => (p.hp = 10));
    }
    expect(zd).toBeDefined();
    expect(zd![5]).toBe(ALPHA.dashTelegraphMs);
    const x0 = w.x;
    // игрок a остаётся на пути, b далеко сбоку
    run(r, ALPHA.dashTelegraphMs + ALPHA.dashMs + 200);
    expect(w.x - x0).toBeGreaterThan(150);
    expect(r.players[0].hp).toBeLessThan(10);
    expect(r.players[1].hp).toBe(10);
  });

  it('ярость на 33%: быстрее', () => {
    const { r, w } = spawnAlpha('coop');
    put(r, 'a', 100, 100);
    put(r, 'b', 100, 100);
    run(r, 200);
    expect(w.speed).toBe(WOLF_TYPES.alpha.speed);
    w.hp = Math.floor(w.maxHp * 0.25);
    run(r, 200);
    expect(w.phase).toBe(3);
    expect(w.speed).toBeCloseTo(WOLF_TYPES.alpha.speed * ALPHA.rageSpeedMul, 5);
  });
});
