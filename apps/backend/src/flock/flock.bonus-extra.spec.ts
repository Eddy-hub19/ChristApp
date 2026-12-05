import { FLOCK_CONFIG } from './flock.config';
import { FlockWorld, type Player } from './flock.engine';
import { BONUS_CODE } from './protocol';

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const C = FLOCK_CONFIG;

describe('Бонусы «Сердце», «Подарок», «Леденец»', () => {
  const setup = () => {
    const w = new FlockWorld(seeded(5), 0);
    for (const m of w.foodChunks) m.clear();
    w.foodById.clear();
    w.thorns.length = 0;
    return w;
  };
  const player = (w: FlockWorld, x: number, y: number, mass: number): Player => {
    const p = w.addPlayer({ name: `p${w.players.size}`, skin: 0 });
    p.power = 0;
    p.spawnedAt = -1e9;
    p.effects = {};
    const c = p.cells[0];
    c.mergeAt = 0;
    c.mass = mass;
    c.x = x;
    c.y = y;
    p.total = mass;
    return p;
  };
  const eat = (w: FlockWorld, a: Player, b: Player) => (w as unknown as { eatCell(a: Player, ac: unknown, b: Player, bc: unknown): void }).eatCell(a, a.cells[0], b, b.cells[0]);

  it('коды протокола добавлены в конец: heart, gift, candy', () => {
    const n = BONUS_CODE.length;
    expect(BONUS_CODE.slice(n - 3)).toEqual(['heart', 'gift', 'candy']);
  });

  it('«Сердце»: съеденный оживает на месте с половиной массы, сердце расходуется', () => {
    const w = setup();
    const a = player(w, 1000, 1000, 800);
    const b = player(w, 1000, 1000, 400);
    b.effects.heart = w.now + 1e6;
    eat(w, a, b);
    expect(b.alive).toBe(true);
    expect(b.cells.length).toBe(1);
    expect(b.cells[0].mass).toBeCloseTo(400 * C.heart.reviveMassFraction, 3);
    expect(b.cells[0].x).toBeCloseTo(1000, 3);
    expect(b.effects.heart).toBeUndefined();
    expect(w.reviveEvents).toContain(b.id);
    // второй раз - смерть
    eat(w, a, b);
    expect(b.alive).toBe(false);
  });

  it('без «Сердца» съеденный умирает', () => {
    const w = setup();
    const a = player(w, 1000, 1000, 800);
    const b = player(w, 1000, 1000, 400);
    eat(w, a, b);
    expect(b.alive).toBe(false);
  });

  it('«Подарок» даёт эффект из пула или мгновенный бонус', () => {
    const w = setup();
    const p = player(w, 1000, 1000, 300);
    for (let i = 0; i < 40; i++) w.applyBonus(p, p.cells[0], 'gift');
    expect((C.gift.pool as readonly string[]).includes('gift')).toBe(false);
    expect(Object.keys(p.effects).every((k) => (C.gift.pool as readonly string[]).includes(k))).toBe(true);
  });

  it('«Леденец»: падает count леденцов, каждый даёт mass, всего count × mass', () => {
    const w = setup();
    const p = player(w, 1500, 1500, 300);
    w.applyBonus(p, p.cells[0], 'candy');
    const L = C.lollipop;
    expect(w.stars.length).toBe(L.count);
    expect(w.stars.every((s) => s.kind === 1 && s.mass === L.mass)).toBe(true);
    expect(w.starsSnapshot().every((s) => s.k === 1)).toBe(true);
    // двигаем клетку к каждому леденцу и ждём приземления
    const before = p.cells[0].mass;
    for (const s of [...w.stars]) {
      w.now += L.fallMs + L.count * L.staggerMs;
      p.cells[0].x = s.x;
      p.cells[0].y = s.y;
      p.cells[0].mergeAt = 0;
      w.tick(0.05);
    }
    expect(w.stars.length).toBe(0);
    expect(p.cells[0].mass - before).toBeGreaterThanOrEqual(L.count * L.mass - 1);
    expect(L.count * L.mass).toBe(400);
  });
});
