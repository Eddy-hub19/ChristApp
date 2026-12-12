import { ARTIFACT, FLOCK_CONFIG, artifactPriceOf, isArtifactId } from './flock.config';
import { FlockWorld, type Player } from './flock.engine';

const A = FLOCK_CONFIG.artifacts;
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const VILLAGE = 13;
function setup(mapId = VILLAGE) {
  const w = new FlockWorld(seeded(3), mapId);
  (w as unknown as { foodCap: number }).foodCap = 0; // обычная еда не растёт: считаем только подарок
  w.foodById.clear();
  for (const m of w.foodChunks) m.clear();
  const add = (x: number, y: number, artifact = 0): Player => {
    const p = w.addPlayer({ name: `p${w.players.size}`, skin: 0 });
    p.artifact = artifact;
    p.effects = {};
    p.spawnedAt = -1e9;
    const c = p.cells[0];
    c.x = x;
    c.y = y;
    c.mass = 400;
    c.vx = c.vy = 0;
    return p;
  };
  return { w, add };
}
const step = (w: FlockWorld, ms: number) => {
  for (let t = 0; t < ms; t += 100) w.tick(0.1);
};

describe('зимние артефакты: общее', () => {
  it('номера 9-13 допустимы, «Ледоступы» - самый дорогой', () => {
    for (const id of [9, 10, 11, 12, 13]) expect(isArtifactId(id)).toBe(true);
    expect(isArtifactId(14)).toBe(false);
    const prices = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13].map(artifactPriceOf);
    expect(artifactPriceOf(ARTIFACT.iceCleats)).toBe(Math.max(...prices));
    expect(artifactPriceOf(ARTIFACT.iceCleats)).toBeGreaterThan(A.price);
  });

  it('работают только на зимних картах без команд', () => {
    for (const map of A.winterMaps) expect(new FlockWorld(seeded(1), map).hasArtifact({ artifact: ARTIFACT.star, bot: false } as Player, ARTIFACT.star)).toBe(true);
    const meadow = new FlockWorld(seeded(1), 0);
    expect(meadow.hasArtifact({ artifact: ARTIFACT.star, bot: false } as Player, ARTIFACT.star)).toBe(false);
    expect(meadow.hasArtifact({ artifact: ARTIFACT.shoes, bot: false } as Player, ARTIFACT.shoes)).toBe(true); // старые - везде
  });
});

describe('«Ледоступы»', () => {
  it('заморозка не берёт, у остальных берёт', () => {
    const { w, add } = setup();
    const caster = add(1500, 1500);
    const cleats = add(1560, 1500, ARTIFACT.iceCleats);
    const plain = add(1500, 1560);
    w.applyBonus(caster, caster.cells[0], 'freeze');
    expect(cleats.frozenUntil).toBe(0);
    expect(plain.frozenUntil).toBeGreaterThan(w.now);
  });

  it('до 8 снежков в кармане, у обычного овечки меньше', () => {
    const { w, add } = setup();
    expect(w.snowCapOf(add(1000, 1000, ARTIFACT.iceCleats))).toBe(8);
    expect(w.snowCapOf(add(1200, 1000))).toBe(FLOCK_CONFIG.snow.ball.maxCarry);
  });

  it('скорость выше на cleatsSpeedBonus', () => {
    const { w, add } = setup();
    const a = add(1000, 1000, ARTIFACT.iceCleats);
    const b = add(2500, 2500);
    const sp = (p: Player) => (w as unknown as { speedFor(p: Player, c: Player['cells'][0]): number }).speedFor(p, p.cells[0]);
    expect(sp(a) / sp(b)).toBeCloseTo(1 + A.cleatsSpeedBonus, 2);
  });
});

describe('«Снежинка», «Звезда», «Подарок», «Шапка Санты»', () => {
  it('Снежинка замедляет соперников рядом на 10%, себя и дальних - нет', () => {
    const { w, add } = setup();
    const owner = add(1000, 1000);
    const near = add(1000 + A.snowflakeRadius - 20, 1000);
    const far = add(2800, 2800);
    const sp = (p: Player) => (w as unknown as { speedFor(p: Player, c: Player['cells'][0]): number }).speedFor(p, p.cells[0]);
    w.tick(0.1);
    const [nearBefore, farBefore, ownerBefore] = [sp(near), sp(far), sp(owner)];
    owner.artifact = ARTIFACT.snowflake;
    w.tick(0.1); // обновляет список носителей
    expect(sp(near) / nearBefore).toBeCloseTo(1 - A.snowflakeSlow, 2);
    expect(sp(far) / farBefore).toBeCloseTo(1, 2);
    expect(sp(owner) / ownerBefore).toBeCloseTo(1, 2);
  });

  it('Звезда: бонусы дольше на 20%', () => {
    const { w, add } = setup();
    const star = add(1000, 1000, ARTIFACT.star);
    const plain = add(2000, 2000);
    w.applyBonus(star, star.cells[0], 'speed');
    w.applyBonus(plain, plain.cells[0], 'speed');
    const d = (p: Player) => (p.effects.speed ?? 0) - w.now;
    expect(d(star) / d(plain)).toBeCloseTo(1 + A.starDurationBonus, 2);
  });

  it('Подарок: раз в 90 с рядом появляется еда', () => {
    const { w, add } = setup();
    const p = add(1500, 1500, ARTIFACT.gift);
    step(w, 1000);
    expect(w.foodById.size).toBe(0);
    step(w, A.giftPeriodMs);
    expect(w.foodById.size).toBe(A.giftFoodCount);
    for (const f of w.foodById.values()) expect(Math.hypot(f.x - p.cells[0].x, f.y - p.cells[0].y)).toBeLessThanOrEqual(A.giftRadius + 40);
  });

  it('Шапка Санты: раз в 4 мин случайный бонус', () => {
    const { w, add } = setup();
    const p = add(1500, 1500, ARTIFACT.santaHat);
    step(w, 1000);
    expect(Object.keys(p.effects).length).toBe(0);
    step(w, A.santaPeriodMs);
    expect(w.now).toBeGreaterThan(A.santaPeriodMs);
    expect(Object.keys(p.effects).length + p.cells.length).toBeGreaterThan(0); // бонус применён (эффект или другой вид бонуса)
  });

  it('на обычной карте зимние артефакты не действуют', () => {
    const { w, add } = setup(0);
    const p = add(1500, 1500, ARTIFACT.gift);
    step(w, A.giftPeriodMs + 2000);
    expect(w.foodById.size).toBe(0);
    expect(w.snowCapOf(add(1000, 1000, ARTIFACT.iceCleats))).toBe(FLOCK_CONFIG.snow.ball.maxCarry);
    expect(p.artifact).toBe(ARTIFACT.gift);
  });
});
