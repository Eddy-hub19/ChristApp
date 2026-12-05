import { FLOCK_CONFIG, FLOCK_MAPS } from './flock.config';
import { FlockWorld, radiusOf, type Player } from './flock.engine';
import { SnowGrid, segmentCircleHit, snowFactor, snowIndex } from './flock.snow';

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Параметры снега с включёнными тропами: проверяем механику сетки (в игре тропы отключены: maxSlow и clearPerSec = 0). */
const S = { ...FLOCK_CONFIG.snow, maxSlow: 0.65, clearPerSec: 1.4 };
const W = FLOCK_CONFIG.worldSize;
const MAP = FLOCK_MAPS.find((m) => m.snow)!.id;

describe('Снежная деревня: сетка снега', () => {
  it('в списке карт есть «Снежная деревня» (id 13, вес 1, кусты - домики)', () => {
    const m = FLOCK_MAPS.find((x) => x.snow)!;
    expect(m.id).toBe(13);
    expect(m.weight).toBeGreaterThan(0);
    expect(m.thornStyle).toBe('cottage');
    expect(m.team).toBeFalsy();
  });

  it('снег везде глубокий; формула скорости: 1 на чистом, 1 - maxSlow на самом глубоком', () => {
    const g = new SnowGrid(W, S);
    expect(g.levelAt(10, 10)).toBe(S.levels);
    expect(g.factorAt(W / 2, W / 2)).toBeCloseTo(1 - S.maxSlow, 6);
    expect(snowFactor(0, S.levels, S.maxSlow)).toBe(1);
    expect(snowFactor(S.levels, S.levels, S.maxSlow)).toBeCloseTo(1 - S.maxSlow, 6);
    expect(snowFactor(3, S.levels, S.maxSlow)).toBeLessThan(1);
    expect(snowFactor(3, S.levels, S.maxSlow)).toBeGreaterThan(snowFactor(6, S.levels, S.maxSlow));
  });

  it('клетка пробивает тропу: снег убывает, скорость растёт; тропа не зарастает', () => {
    const g = new SnowGrid(W, S);
    const x = 1000;
    const y = 1000;
    const before = g.factorAt(x, y);
    for (let i = 0; i < 40; i++) g.clearAround(x, y, radiusOf(100), 0.1);
    expect(g.levelAt(x, y)).toBe(0);
    expect(g.factorAt(x, y)).toBeGreaterThan(before);
    expect(g.factorAt(x, y)).toBe(1);
    // сколько ни прошло времени без клеток - ячейка остаётся расчищенной
    for (let i = 0; i < 200; i++) g.clearAround(2500, 2500, radiusOf(100), 0.1);
    expect(g.levelAt(x, y)).toBe(0);
  });

  it('чем крупнее клетка, тем шире тропа', () => {
    const count = (mass: number) => {
      const g = new SnowGrid(W, S);
      for (let i = 0; i < 40; i++) g.clearAround(1700, 1700, radiusOf(mass), 0.1);
      return g.level.filter((l) => l === 0).length;
    };
    expect(count(2500)).toBeGreaterThan(count(24));
  });

  it('изменения копятся и уходят пачкой idx*8+уровень; повторно пусто; полная сетка - строка цифр', () => {
    const g = new SnowGrid(W, S);
    expect(g.hasDirty()).toBe(false);
    g.clearAround(1000, 1000, radiusOf(100), 1);
    expect(g.hasDirty()).toBe(true);
    const d = g.drain();
    expect(d.length).toBeGreaterThan(0);
    const idx = snowIndex(S.cell, g.n, 1000, 1000);
    const hit = d.find((v) => v >> 3 === idx)!;
    expect(hit & 7).toBe(g.level[idx]);
    expect(g.drain()).toEqual([]);
    const enc = g.encode();
    expect(enc).toHaveLength(g.n * g.n);
    expect(Number(enc[idx])).toBe(g.level[idx]);
  });

  it('вокруг домика снег расчищен, дальше мелкий, на открытом месте глубокий', () => {
    const g = new SnowGrid(W, S);
    g.carveCottage(1700, 1700, 100);
    expect(g.levelAt(1700, 1700)).toBe(0);
    expect(g.levelAt(1700 + 100 + 30, 1700)).toBe(0);
    expect(g.levelAt(1700 + 100 + S.cottageRing - 20, 1700)).toBeLessThanOrEqual(S.cottageRingLevel);
    expect(g.levelAt(100, 100)).toBe(S.levels);
    // подготовка до игры в пачку изменений не попадает
    expect(g.hasDirty()).toBe(false);
  });

  it('segmentCircleHit: попадание, промах и начало внутри круга', () => {
    expect(segmentCircleHit(0, 0, 100, 0, 50, 0, 10)).toBeCloseTo(0.4, 5);
    expect(segmentCircleHit(0, 0, 100, 0, 50, 30, 10)).toBeNull();
    expect(segmentCircleHit(50, 0, 100, 0, 50, 0, 10)).toBeNull();
    expect(segmentCircleHit(0, 0, 30, 0, 50, 0, 10)).toBeNull();
  });
});

describe('Снежная деревня: арена', () => {
  /** Мир карты без бонусов, еды, ботов и домиков; open() - точка в глубоком снегу. */
  const setup = () => {
    const w = new FlockWorld(seeded(7), MAP);
    for (const m of w.foodChunks) m.clear();
    w.foodById.clear();
    return w;
  };
  const player = (w: FlockWorld, x: number, y: number, mass = 400): Player => {
    const p = w.addPlayer({ name: `p${w.players.size}`, skin: 0 });
    p.power = 0;
    p.spawnedAt = -1e9;
    p.effects = {};
    const c = p.cells[0];
    c.mergeAt = 0;
    c.mass = mass;
    c.x = x;
    c.y = y;
    c.vx = c.vy = 0;
    return p;
  };
  /** Точка в глубоком снегу с запасом вокруг (3x3 ячейки глубокие), x >= from. */
  const deepSpot = (w: FlockWorld, fromX = 0, fromY = 0): [number, number] => {
    const g = w.snow!;
    for (let j = Math.ceil(fromY / S.cell) + 1; j < g.n - 1; j++)
      for (let i = Math.ceil(fromX / S.cell) + 1; i < g.n - 1; i++) {
        let ok = true;
        for (let dj = -1; dj <= 1 && ok; dj++) for (let di = -1; di <= 1; di++) if (g.level[(j + dj) * g.n + i + di] !== S.levels) ok = false;
        if (ok) return [(i + 0.5) * S.cell, (j + 0.5) * S.cell];
      }
    throw new Error('нет глубокого снега');
  };
  const speedOf = (w: FlockWorld, p: Player) => (w as unknown as { speedFor(p: Player, c: Player['cells'][0]): number }).speedFor(p, p.cells[0]);

  it('создаёт сетку, домики-кусты и полный запас снежков вне домиков', () => {
    const w = setup();
    expect(w.snow).not.toBeNull();
    expect(w.thorns.length).toBeGreaterThanOrEqual(FLOCK_MAPS.find((m) => m.snow)!.thorns.min! - 6);
    expect(w.snowItems.length).toBe(S.ball.fieldCap);
    for (const b of w.snowItems) for (const t of w.thorns) expect(Math.hypot(b.x - t.x, b.y - t.y)).toBeGreaterThan(radiusOf(t.mass));
    for (const t of w.thorns) expect(w.snow!.levelAt(t.x, t.y)).toBe(0);
    // и в деревне есть домики прямо в центре
    expect(w.thorns.some((t) => Math.hypot(t.x - W / 2, t.y - W / 2) < W * 0.18)).toBe(true);
  });

  it('другие карты снега не имеют', () => {
    expect(new FlockWorld(seeded(1), 0).snow).toBeNull();
    expect(new FlockWorld(seeded(1), 9).snow).toBeNull();
  });

  it('снег не тает под клеткой и не замедляет: тропы на карте отключены', () => {
    expect(FLOCK_CONFIG.snow.clearPerSec).toBe(0);
    expect(FLOCK_CONFIG.snow.maxSlow).toBe(0);
    const w = setup();
    w.thorns.length = 0;
    const [sx, sy] = deepSpot(w);
    const p = player(w, sx, sy, 200);
    p.power = 1;
    p.angle = 0;
    const before = w.snow!.level.slice();
    for (let i = 0; i < 100; i++) w.tick(0.1);
    expect(p.cells[0].x).toBeGreaterThan(sx + 60);
    expect(w.snow!.level).toEqual(before);
    expect(w.snow!.factorAt(sx, sy)).toBe(1);
  });

  it('клетка подбирает снежок касанием, карман не больше maxCarry; подобранный исчезает с земли', () => {
    const w = setup();
    w.thorns.length = 0;
    w.snowItems.length = 0;
    const p = player(w, 1500, 1500, 200);
    for (let i = 0; i < 5; i++) w.snowItems.push({ id: 100 + i, x: 1500 + i, y: 1500 });
    w.tick(0.1);
    expect(p.snowballs).toBe(S.ball.maxCarry);
    expect(w.snowItems.length).toBe(5 - S.ball.maxCarry);
    expect(w.snowCarryEvents.get(p.id)).toBe(S.ball.maxCarry);
    expect(w.snowItemDel.length).toBe(S.ball.maxCarry);
  });

  it('«Снеговик» (скин 81) носит в кармане на 3 снежка больше, остальные скины - обычный лимит', () => {
    const w = setup();
    w.thorns.length = 0;
    w.snowItems.length = 0;
    const p = player(w, 1500, 1500, 200);
    p.skin = 81;
    for (let i = 0; i < 9; i++) w.snowItems.push({ id: 100 + i, x: 1500 + i, y: 1500 });
    w.tick(0.1);
    expect(p.snowballs).toBe(S.ball.maxCarry + 3);
    expect(w.snowSnapshot(p.id)!.carry).toBe(S.ball.maxCarry + 3);

    const q = player(w, 2500, 2500, 200);
    q.skin = 0;
    for (let i = 0; i < 9; i++) w.snowItems.push({ id: 200 + i, x: 2500 + i, y: 2500 });
    w.tick(0.1);
    expect(q.snowballs).toBe(S.ball.maxCarry);
  });

  it('респавн по таймеру возвращает снежки до fieldCap', () => {
    const w = setup();
    w.thorns.length = 0;
    w.snowItems.length = 0;
    player(w, 100, 100, 50);
    for (let i = 0; i < 20 * (S.ball.fieldCap / 2 + 2) * (S.ball.respawnEveryMs / 1000); i++) w.tick(0.05);
    expect(w.snowItems.length).toBe(S.ball.fieldCap);
  });

  /** Метатель слева, цель справа на одной линии. */
  const duel = (targetMass = 200) => {
    const w = setup();
    w.thorns.length = 0;
    w.snowItems.length = 0;
    const a = player(w, 1000, 1700, 200);
    const b = player(w, 1400, 1700, targetMass);
    a.angle = 0;
    a.snowballs = 2;
    return { w, a, b };
  };
  const run = (w: FlockWorld, sec: number) => {
    for (let i = 0; i < sec * 20; i++) w.tick(0.05);
  };

  it('бросок попадает во врага: цель теряет damage массы, бросающий массу не получает', () => {
    const { w, a, b } = duel(200);
    const aMass = a.cells[0].mass;
    w.queueSnowball(a.id);
    run(w, 1);
    expect(b.cells[0].mass).toBeCloseTo(200 - Math.max(S.ball.damageMin, 200 * S.ball.damagePct), 3);
    expect(a.cells[0].mass).toBeCloseTo(aMass, 3);
    expect(a.snowballs).toBe(1);
    const hit = w.snowHitEvents.length ? w.snowHitEvents : [];
    void hit;
  });

  it('событие попадания: k=1, пострадавший pid и потерянная масса', () => {
    const { w, a, b } = duel(200);
    w.queueSnowball(a.id);
    const events: { k: number; pid: number; m: number }[] = [];
    for (let i = 0; i < 20; i++) {
      w.tick(0.05);
      events.push(...w.snowHitEvents);
    }
    const hit = events.find((e) => e.k === 1)!;
    expect(hit.pid).toBe(b.id);
    expect(hit.m).toBe(Math.max(S.ball.damageMin, 200 * S.ball.damagePct));
  });

  it('масса не падает ниже минимальной (startMass): остаток маленькой клетки сохраняется', () => {
    const { w, a, b } = duel(FLOCK_CONFIG.startMass + 10);
    w.queueSnowball(a.id);
    run(w, 1);
    expect(b.cells[0].mass).toBeCloseTo(FLOCK_CONFIG.startMass, 3);
  });

  it('автонаведение: цель в конусе вокруг курсора, снежок летит в неё', () => {
    const { w, a, b } = duel(200);
    a.angle = 0.3; // курсор чуть выше цели, цель в конусе
    w.queueSnowball(a.id);
    run(w, 1);
    expect(b.cells[0].mass).toBeCloseTo(200 - Math.max(S.ball.damageMin, 200 * S.ball.damagePct), 3);
  });

  it('вне конуса и дальности бросок идёт по курсору и не попадает', () => {
    const { w, a, b } = duel(200);
    a.angle = Math.PI; // курсор в другую сторону
    w.queueSnowball(a.id);
    run(w, 2);
    expect(b.cells[0].mass).toBe(200);
    expect(a.snowballs).toBe(1);
  });

  it('защита от спама: второй бросок раньше cooldownMs игнорируется, после паузы проходит', () => {
    const { w, a } = duel(200);
    a.snowballs = 3;
    w.queueSnowball(a.id);
    w.tick(0.05);
    w.queueSnowball(a.id);
    w.tick(0.05);
    expect(a.snowballs).toBe(2);
    run(w, S.ball.cooldownMs / 1000 + 0.2);
    w.queueSnowball(a.id);
    w.tick(0.05);
    expect(a.snowballs).toBe(1);
  });

  it('без снежков бросок ничего не делает', () => {
    const { w, a, b } = duel(200);
    a.snowballs = 0;
    w.queueSnowball(a.id);
    run(w, 1);
    expect(b.cells[0].mass).toBe(200);
    expect(a.snowballs).toBe(0);
  });

  it('домик между метателем и целью блокирует снежок', () => {
    const { w, a, b } = duel(200);
    w.thorns.push({ id: 900, x: 1200, y: 1700, mass: 400 });
    w.queueSnowball(a.id);
    const events: { k: number; m: number }[] = [];
    for (let i = 0; i < 40; i++) {
      w.tick(0.05);
      events.push(...w.snowHitEvents);
    }
    expect(b.cells[0].mass).toBe(200);
    expect(events.some((e) => e.k === 0 && e.m === 1)).toBe(true);
  });

  it('щит и призрак отражают снежок: масса цели не меняется, событие k=2', () => {
    const { w, a, b } = duel(200);
    b.effects = { shield: w.now + 60_000 };
    w.queueSnowball(a.id);
    const events: { k: number }[] = [];
    for (let i = 0; i < 20; i++) {
      w.tick(0.05);
      events.push(...w.snowHitEvents);
    }
    expect(b.cells[0].mass).toBe(200);
    expect(events.some((e) => e.k === 2)).toBe(true);
  });

  it('свои клетки не поражаются', () => {
    const w = setup();
    w.thorns.length = 0;
    w.snowItems.length = 0;
    const a = player(w, 1000, 1700, 200);
    const extra = { ...a.cells[0], id: 9999, x: 1300, y: 1700 };
    a.cells.push(extra);
    a.angle = 0;
    a.snowballs = 1;
    w.queueSnowball(a.id);
    run(w, 1);
    expect(extra.mass).toBe(200);
  });

  it('снежки приходят в welcome вместе с сеткой, у других карт поля нет', () => {
    const w = setup();
    const snap = w.snowSnapshot(1)!;
    expect(snap.n * snap.n).toBe(snap.d.length);
    expect(snap.balls.length).toBe(S.ball.fieldCap);
    expect(snap.carry).toBe(S.ball.maxCarry);
    expect(new FlockWorld(seeded(2), 0).snowSnapshot(1)).toBeUndefined();
  });

  it('урон пропорционален массе: большая овечка теряет больше, маленькая меньше', () => {
    const big = duel(1000);
    big.w.queueSnowball(big.a.id);
    run(big.w, 1);
    const small = duel(100);
    small.w.queueSnowball(small.a.id);
    run(small.w, 1);
    const lostBig = 1000 - big.b.cells[0].mass;
    const lostSmall = 100 - small.b.cells[0].mass;
    expect(lostBig).toBeGreaterThan(lostSmall);
    expect(Math.abs(lostBig - 1000 * S.ball.damagePct)).toBeLessThan(10);
  });
});
