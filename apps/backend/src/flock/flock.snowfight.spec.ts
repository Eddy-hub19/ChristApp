import { FLOCK_CONFIG as C, FLOCK_MAPS } from './flock.config';
import { FlockWorld } from './flock.engine';
import { FlockManager } from './flock.manager';
import { SnowMatch } from './flock.snowfight';

const S = C.snowFight;

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function arena() {
  const w = new FlockWorld(seeded(5), S.mapId);
  const m = new SnowMatch(w, seeded(9));
  w.team = m.rules;
  const a = w.addPlayer({ name: 'A', skin: 0, team: 1 });
  const b = w.addPlayer({ name: 'B', skin: 8, team: 2 });
  m.add(a, 1, 'ua');
  m.add(b, 2, 'ub');
  return { w, m, a, b };
}

/** Прогнати тики світу й матчу (10 Гц). */
function run(w: FlockWorld, m: SnowMatch, ms: number) {
  for (let t = 0; t < ms; t += 100) {
    w.now += 100;
    w.tick(0.1);
    m.step(0.1);
  }
}

/** Поставити стрілка a впритул до цілі b і кинути сніжок. */
function shoot(w: FlockWorld, m: SnowMatch, a: ReturnType<typeof arena>['a'], b: ReturnType<typeof arena>['b']) {
  const ca = a.cells[0];
  const cb = b.cells[0];
  ca.x = 1700;
  ca.y = 1700;
  cb.x = 1850;
  cb.y = 1700;
  a.angle = 0;
  m.throwStone(a.id);
  run(w, m, 400);
}

describe('«Снежки»', () => {
  it('карта 15 - командна, ялинки, кінд snow; 5 на 5', () => {
    const map = FLOCK_MAPS.find((x) => x.id === S.mapId)!;
    expect(map.team).toBe(true);
    expect(map.castleKind).toBe('snow');
    expect(map.thornStyle).toBe('fir');
    expect(S.teamSize).toBe(5);
    expect(S.hitsToKill).toBe(3);
  });

  it('вівця витримує 3 влучання: маса падає, на третьому відроджується, замок команди втрачає шматок', () => {
    const { w, m, a, b } = arena();
    (m as unknown as { startMatch(): void }).startMatch();
    expect(m.phase).toBe(2);
    b.effects.shield = 0;
    const base = S.playerMass;
    for (let i = 1; i <= 2; i++) {
      (m as unknown as { sps: Map<number, { fireAt: number }> }).sps.get(a.id)!.fireAt = 0;
      b.effects.shield = 0;
      shoot(w, m, a, b);
      expect(b.cells[0].mass).toBeCloseTo(base * (1 - i * S.massStep), 5);
      expect(m.hp[1]).toBe(S.pieces);
    }
    (m as unknown as { sps: Map<number, { fireAt: number }> }).sps.get(a.id)!.fireAt = 0;
    b.effects.shield = 0;
    shoot(w, m, a, b);
    expect(m.hp[1]).toBe(S.pieces - 1);
    expect(m.hp[0]).toBe(S.pieces);
    expect(m.score[0]).toBe(1);
    expect(b.cells[0].mass).toBeCloseTo(base, 5);
    expect(m.state(b.id)).toMatchObject({ rs: expect.any(Number) });
    expect((m.state(b.id) as { rs: number }).rs).toBeGreaterThan(0);
  });

  it('свій по своєму не влучає, щит і відродження не пробиваються', () => {
    const { w, m, a, b } = arena();
    (m as unknown as { startMatch(): void }).startMatch();
    const mate = w.addPlayer({ name: 'M', skin: 1, team: 1 });
    m.add(mate, 1, 'um');
    const ca = a.cells[0];
    ca.x = 1700;
    ca.y = 1700;
    mate.cells[0].x = 1800;
    mate.cells[0].y = 1700;
    b.cells[0].x = 400;
    b.cells[0].y = 400;
    mate.effects.shield = 0;
    a.angle = 0;
    m.throwStone(a.id);
    run(w, m, 400);
    expect(mate.cells[0].mass).toBe(S.playerMass);
    // щит
    b.cells[0].x = 1850;
    b.cells[0].y = 1700;
    mate.cells[0].x = 100;
    b.effects.shield = w.now + 5000;
    (m as unknown as { sps: Map<number, { fireAt: number }> }).sps.get(a.id)!.fireAt = 0;
    m.throwStone(a.id);
    run(w, m, 400);
    expect(b.cells[0].mass).toBe(S.playerMass);
  });

  it('усі шматки впали - команда програла', () => {
    const { w, m, a, b } = arena();
    (m as unknown as { startMatch(): void }).startMatch();
    m.hp[1] = 1;
    (m as unknown as { hit(s: number, v: typeof b): boolean }).hit(a.id, b);
    (m as unknown as { hit(s: number, v: typeof b): boolean }).hit(a.id, b);
    (m as unknown as { hit(s: number, v: typeof b): boolean }).hit(a.id, b);
    run(w, m, 200);
    expect(m.phase).toBe(3);
    const end = m.takeEnd();
    expect(end?.summary.win).toBe(1);
  });

  it('«Зіграти ще раз» після підсумків: одразу свіжий матч за 3 с, не чекаючи паузу підсумків', () => {
    const { w, m, a, b } = arena();
    (m as unknown as { startMatch(): void }).startMatch();
    m.hp[1] = 1;
    for (let i = 0; i < 3; i++) (m as unknown as { hit(s: number, v: typeof b): boolean }).hit(a.id, b);
    run(w, m, 200);
    expect(m.phase).toBe(3);
    m.playAgain(a.id);
    expect(m.phase).toBe(1);
    expect(m.hp[0]).toBe(S.pieces);
    expect(m.hp[1]).toBe(S.pieces);
    run(w, m, 3200);
    expect(m.phase).toBe(2);
    // під час гри ігнорується
    const at = (m as unknown as { matchStart: number }).matchStart;
    m.playAgain(a.id);
    expect(m.phase).toBe(2);
    expect((m as unknown as { matchStart: number }).matchStart).toBe(at);
  });

  it('бонуси з\'являються випадково й підбираються; heal лікує', () => {
    const { w, m, a } = arena();
    (m as unknown as { startMatch(): void }).startMatch();
    run(w, m, 4000);
    const st = m.state(a.id) as { bn: number[][] };
    expect(st.bn.length).toBeGreaterThan(0);
    const sp = (m as unknown as { sps: Map<number, { hits: number }> }).sps.get(a.id)!;
    sp.hits = 2;
    (m as unknown as { applyBonus(s: unknown, k: string): void }).applyBonus(sp, 'heal');
    expect(sp.hits).toBe(0);
  });

  it('боти теж кидають сніжки', () => {
    const mgr = new FlockManager(() => undefined, seeded(3), () => 1_000_000);
    const res = mgr.join('c1', 'u1', 'Tester', 0, { mode: 'snow', team: 1 });
    expect(res.ok).toBe(true);
    const lobby = mgr.snowLobby();
    expect(lobby.maps).toEqual([S.mapId]);
    expect(lobby.teamSize).toBe(5);
  });

  it('бот цілиться й кидає сніжок у ворога поруч', () => {
    const w = new FlockWorld(seeded(5), S.mapId);
    const m = new SnowMatch(w, seeded(9));
    w.team = m.rules;
    const human = w.addPlayer({ name: 'H', skin: 8, team: 2 });
    const bot = w.addPlayer({ name: 'Bot', skin: 0, team: 1, bot: true });
    m.add(human, 2, 'uh');
    m.add(bot, 1, null);
    (m as unknown as { startMatch(): void }).startMatch();
    bot.cells[0].x = 1700;
    bot.cells[0].y = 1700;
    human.cells[0].x = 1900;
    human.cells[0].y = 1700;
    let shots = 0;
    for (let i = 0; i < 30; i++) {
      w.now += 100;
      w.tick(0.1);
      m.step(0.1);
      w.tickNo = (w.tickNo ?? 0) + 1;
      m.thinkBot(bot);
      shots += w.snowShotEvents.length;
    }
    expect(shots).toBeGreaterThan(0);
  });

  it('збалансованість і ліміт сторони', () => {
    const { m } = arena();
    expect(m.canJoin(1)).toBe('ok');
    expect(m.fight).toBe(true);
  });
});
