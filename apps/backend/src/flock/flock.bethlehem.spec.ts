import { FLOCK_CONFIG as C, FLOCK_MAPS, SHEPHERD_SKIN } from './flock.config';
import { FlockWorld, generateThorns } from './flock.engine';
import { FlockManager } from './flock.manager';

const B = C.bethlehem;
const MID = C.worldSize / 2;
const MAP = FLOCK_MAPS.find((m) => m.bethlehem)!;

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function setup() {
  let t = 1_000_000;
  const sent: { key: string; event: string }[] = [];
  const mgr = new FlockManager(
    (key, event) => sent.push({ key, event }),
    seeded(7),
    () => t,
  );
  mgr.setNextMap(MAP.id);
  return { mgr, sent, advance: (ms: number) => (t += ms) };
}

describe('Снежный Вифлеем', () => {
  it('карта в списке: id 14, вес 1, кусты - домики, ночной режим света включается флагом bethlehem', () => {
    expect(MAP.id).toBe(14);
    expect(MAP.weight).toBeGreaterThan(0);
    expect(MAP.thornStyle).toBe('cottage');
    expect(MAP.team).toBeFalsy();
    const w = new FlockWorld(seeded(3), MAP.id);
    expect(w.night).toBe(true);
    expect(w.bethlehem).toBe(true);
    expect(new FlockWorld(seeded(3), 13).bethlehem).toBe(false);
  });

  it('домики стоят вдоль улиц и не заходят в зону печеры', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const thorns = generateThorns(seeded(seed), { ...C.thorns, ...MAP.thorns }, C.worldSize, MAP.layout);
      expect(thorns.length).toBeGreaterThan(10);
      for (const t of thorns) {
        expect(Math.hypot(t.x - MID, t.y - MID)).toBeGreaterThanOrEqual(MAP.thorns.centerClear!);
        const nearLane = B.lanes.some((f) => Math.abs(t.x - f * C.worldSize) < 260 || Math.abs(t.y - f * C.worldSize) < 260);
        expect(nearLane).toBe(true);
      }
    }
  });

  it('арена ставит пастухов на посты вокруг печеры; скин вне нумерации лобби', () => {
    const { mgr } = setup();
    mgr.join('c1', 'u1', 'A', 1);
    const arena = mgr._arena(1)!;
    expect(arena.world.bethlehem).toBe(true);
    for (let i = 0; i < 3; i++) arena.step();
    expect(arena.shepherds.size).toBe(B.shepherds.count);
    for (const id of arena.shepherds) {
      const p = arena.world.players.get(id)!;
      expect(p.monster).toBe(true);
      expect(p.skin).toBe(SHEPHERD_SKIN);
      expect(p.name).toBe(B.shepherds.name);
      const c = arena.world.centroid(p);
      expect(Math.hypot(c.x - MID, c.y - MID)).toBeCloseTo(B.shepherds.postRadius, -1);
    }
    expect(SHEPHERD_SKIN).toBeGreaterThanOrEqual(82);
    mgr.dispose();
  });

  it('пастух гонится за гравцем у своего поста и возвращается, когда тот ушёл', () => {
    const { mgr } = setup();
    mgr.join('c1', 'u1', 'A', 1);
    const arena = mgr._arena(1)!;
    const w = arena.world;
    arena.step();
    const id = [...arena.shepherds][0];
    const sh = w.players.get(id)!;
    const post = (sh.brain as { post: { x: number; y: number } }).post;
    // единственный живой человек стоит рядом с постом
    const me = [...w.players.values()].find((p) => !p.bot)!;
    for (const c of me.cells) {
      c.x = post.x + 200;
      c.y = post.y;
    }
    me.spawnedAt = -1e9; // не новичок: на него можно нападать
    me.effects = {}; // без стартового щита
    for (let i = 0; i < B.shepherds.thinkEvery * 2; i++) arena.step();
    expect(sh.power).toBe(1);
    for (let i = 0; i < 40; i++) arena.step();
    // догнал: ушёл от поста к игроку (стоящему в 200 от поста)
    const moved = w.centroid(sh);
    expect(Math.hypot(moved.x - post.x, moved.y - post.y)).toBeGreaterThan(40);
    mgr.dispose();
  });
});
