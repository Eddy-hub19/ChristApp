import { KingdomRoom } from './kingdom.room';
import { seasonFlags, parseSeason, winterBit, WINTER_FEATURES } from './kingdom.season';
import { BRANCH_SLOTS, SLED_BASES, TREE, TREE_COSTS, TREE_DONE, TREE_LADDER, VALLEY_HOME } from './kingdom.winter';

const ALL = WINTER_FEATURES.reduce((m, f) => m | winterBit(f), 0);

function setup() {
  const r = new KingdomRoom(1, () => 0.5, 'coop');
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 0);
  r.setOnline('a', true);
  r.setOnline('b', true);
  r.setSeason(ALL);
  return r;
}
const at = (r: KingdomRoom, i: number, x: number, y: number) => {
  r.players[i].x = x;
  r.players[i].y = y;
};
const act = (r: KingdomRoom, op: string, arg?: number, uid = 'a') => r.winterAct(uid, op, arg);

/** Стоим на платформе с полным рюкзаком, пока не построится `parts` частей. */
function buildTree(r: KingdomRoom, parts = TREE_LADDER) {
  for (let stage = r.winter.tree.stage; stage < parts; stage++) {
    at(r, 0, TREE.x, TREE.y + 100);
    r.players[0].carry = Object.entries(TREE_COSTS[stage]).flatMap(([c, n]) => Array<string>(n).fill(c));
    for (let i = 0; i < 100 && r.winter.tree.stage === stage; i++) r.step(100);
  }
  expect(r.winter.tree.stage).toBe(parts);
}

describe('зимний сезон', () => {
  it('расписание и выключатель', () => {
    const s = parseSeason({ enabled: true, startsAt: '2026-12-01T00:00:00Z', endsAt: '2027-01-15T00:00:00Z', features: { valley: false } });
    expect(seasonFlags(s, Date.parse('2026-11-30T00:00:00Z'))).toBe(0);
    expect(seasonFlags(s, Date.parse('2026-12-31T00:00:00Z'))).toBe(ALL & ~winterBit('valley'));
    expect(seasonFlags(s, Date.parse('2027-02-01T00:00:00Z'))).toBe(0);
    expect(seasonFlags({ ...s, enabled: false }, Date.parse('2026-12-31T00:00:00Z'))).toBe(0);
  });

  it('ёлка строится с платформы и украшается по желанию', () => {
    const r = setup();
    r.setOnline('b', false);
    buildTree(r);
    BRANCH_SLOTS.forEach((_, level) => {
      at(r, 0, TREE.x, TREE.y + 100);
      expect(act(r, 'take', 3)).toBe('ok');
      at(r, 0, TREE.ladder[0], TREE.ladder[1]);
      for (let i = 0; i < level; i++) expect(act(r, 'climb', 1)).toBe('ok');
      expect(act(r, 'put', 0)).toBe('ok');
      for (let i = 0; i < level; i++) expect(act(r, 'climb', -1)).toBe('ok');
    });
    buildTree(r, TREE_DONE);
  });

  it('выключение сезона не теряет прогресс и возвращает игрока из долины', () => {
    const r = setup();
    buildTree(r);
    at(r, 0, -600, 1200);
    r.setSeason(0);
    expect([r.players[0].x, r.players[0].y]).toEqual([...VALLEY_HOME]);
    const back = KingdomRoom.restore(r.serialize(), () => 0.5);
    expect(back.winter.tree.stage).toBe(TREE_LADDER);
  });

  it('сани не занимаются дважды и освобождаются при отключении', () => {
    const r = setup();
    const [x, y] = SLED_BASES[0];
    at(r, 0, x, y);
    at(r, 1, x, y);
    expect(act(r, 'sled', 0)).toBe('ok');
    expect(act(r, 'sled', 0, 'b')).toBe('busy');
    expect(act(r, 'haul')).toBe('ok');
    for (let i = 0; i < 80; i++) r.step(50);
    expect(act(r, 'go')).toBe('ok');
    r.step(50);
    r.setOnline('a', false);
    at(r, 1, x, y);
    expect(act(r, 'sled', 0, 'b')).toBe('ok');
  });

  it('спуск с горы заканчивается рекордом', () => {
    const r = setup();
    const [x, y] = SLED_BASES[0];
    at(r, 0, x, y);
    act(r, 'sled', 0);
    act(r, 'haul');
    for (let i = 0; i < 80; i++) r.step(50);
    act(r, 'go');
    for (let i = 0; i < 1200 && !r.winter.records['a']; i++) r.step(50);
    expect(r.winter.records['a']).toBeGreaterThan(1000);
    expect(r.winter.holds(0)).toBe(false);
  });
});
