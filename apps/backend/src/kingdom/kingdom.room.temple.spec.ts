import { INTERIORS, KINGDOM, TEMPLE, TEMPLE_GUARDS, TEMPLE_ZONE, templeGuardCount } from './kingdom.config';
import { insideRects } from './kingdom.map';
import { KingdomRoom, type CaveMob } from './kingdom.room';

const def = INTERIORS[TEMPLE_ZONE];
const tick = 1000 / KINGDOM.tickHz;

function start(mode: 'solo' | 'coop') {
  const room = new KingdomRoom(4242, () => 0.3, mode);
  room.addPlayer('a', 'A', 0);
  room.setOnline('a', true);
  if (mode === 'coop') {
    room.addPlayer('b', 'B', 1);
    room.setOnline('b', true);
  }
  room['setChapter'](30);
  return room;
}

function at(room: KingdomRoom, uid: string, pos: { x: number; y: number }) {
  const p = room.players[room.slotOf(uid)];
  Object.assign(p, { x: pos.x, y: pos.y, pw: 0 });
  return p;
}

function inspect(room: KingdomRoom, id: number, uid = 'a') {
  at(room, uid, def.points[id]);
  return room.zoneAct(uid, 'inspect', id);
}

function enter(room: KingdomRoom, uid = 'a') {
  room.anc.f = 3;
  at(room, uid, def.entrance);
  expect(room.zoneAct(uid, 'enter', def.id)).toBe('ok');
}

function advanceToGuards(room: KingdomRoom) {
  enter(room);
  expect(inspect(room, 2)).toBe('ok');
  expect(room.zoneOpen(def.id, 1)).toBe(false);
  for (const i of [0, 1, 3, 4, 5, 10]) expect(inspect(room, i)).toBe('ok');
  at(room, 'a', { x: 7250, y: 1075 });
  room.step(tick);
  expect(room.zoneOpen(def.id, 3)).toBe(true);
  at(room, 'a', TEMPLE_GUARDS.spots[0]);
  room.step(tick);
}

function defeatGuard(room: KingdomRoom, guard: CaveMob) {
  room['hitCave'](guard, guard.hp, 0, room.time);
}

describe('Chapter 30 underground temple', () => {
  it.each(['solo', 'coop'] as const)('opens in sequence, keeps checkpoints and persists in %s', (mode) => {
    const room = start(mode);
    at(room, 'a', def.entrance);
    expect(room.zoneAct('a', 'enter', def.id)).toBe('locked');
    room.anc.f = 3;
    at(room, 'a', def.spawn);
    expect(room.zoneAct('a', 'enter', def.id)).toBe('bad');
    const a = at(room, 'a', def.entrance);
    a.flyUntil = 100;
    expect(room.zoneAct('a', 'enter', def.id)).toBe('locked');
    a.flyUntil = 0;

    advanceToGuards(room);
    expect(room.cave).toHaveLength(templeGuardCount(mode === 'solo'));
    expect(inspect(room, 12)).toBe('locked');
    for (const guard of room.cave) defeatGuard(room, guard);
    room.step(tick);
    expect(inspect(room, 12)).toBe('ok');
    expect(inspect(room, 18)).toBe('ok');

    room['hurtPlayer'](a, 10, room.time, a.x, a.y);
    room.step(KINGDOM.player.respawnMs + tick);
    expect(a.x).toBeCloseTo(def.sections[5].checkpoint.x - 24);
    const restored = KingdomRoom.restore(JSON.parse(JSON.stringify(room.serialize())));
    expect(restored.zones[def.id]).toEqual(room.zones[def.id]);
    expect(restored.chapter).toBe(30);
    expect(restored.players[0].x).toBeCloseTo(a.x);
  });

  it('lets a partner leave independently and preserves a chest when storage is full', () => {
    const room = start('coop');
    enter(room, 'a');
    enter(room, 'b');
    for (const i of [0, 1, 2]) expect(inspect(room, i, i % 2 === 0 ? 'b' : 'a')).toBe('ok');
    expect(inspect(room, 5)).toBe('locked');
    const chest = def.points[8];
    expect(insideRects(6270, 930, room['walk'])).toBe(false);
    expect(inspect(room, 7, 'b')).toBe('ok');
    expect(insideRects(6270, 930, room['walk'])).toBe(true);
    const a = at(room, 'a', chest);
    a.carry = Array<string>(room.capacity()).fill('s');
    room.store.s = room.storeCap();
    expect(room.zoneAct('a', 'inspect', 8)).toBe('cap');
    a.carry = [];
    expect(room.zoneAct('a', 'inspect', 8)).toBe('ok');
    expect(room.zoneAct('a', 'inspect', 8)).toBe('ok');
    expect(a.carry).toEqual(['K', 'c', 'c']);
    at(room, 'b', def.exit);
    expect(room.zoneAct('b', 'exit')).toBe('ok');
    expect(room.zoneOf(room.players[1])).toBe(-1);
    expect(room.zoneOf(a)).toBe(def.id);
  });

  it('warns before spikes, ticks damage once, and returns a falling player to safe ground', () => {
    const room = start('solo');
    enter(room);
    for (const i of [0, 1, 2, 3, 4, 5]) expect(inspect(room, i)).toBe('ok');
    const a = at(room, 'a', { x: 6610, y: 1032 });
    room.step(2500);
    expect(a.hp).toBe(10);
    room.step(900);
    expect(a.hp).toBe(10 - TEMPLE.trapDmg);
    room.step(tick);
    expect(a.hp).toBe(10 - TEMPLE.trapDmg);
    at(room, 'a', { x: 6650, y: 1075 });
    a.invulnUntil = 0; // окно после шипов прошло
    room['fallFromTempleBridge'](a, 6652, 1075, room.time);
    at(room, 'a', { x: 6750, y: 1051 });
    expect(room['fallFromTempleBridge'](a, 6750, 1049, room.time)).toBe(true);
    expect([a.x, a.y]).toEqual([6650, 1075]);
    expect(a.hp).toBe(10 - TEMPLE.trapDmg - TEMPLE.fallDmg);
  });
});

describe('Ancient Guardian and campaign completion', () => {
  function arena(mode: 'solo' | 'coop') {
    const room = start(mode);
    advanceToGuards(room);
    for (const guard of room.cave) defeatGuard(room, guard);
    room.step(tick);
    expect(inspect(room, 12)).toBe('ok');
    expect(inspect(room, 23)).toBe('ok');
    expect(inspect(room, 18)).toBe('ok');
    at(room, 'a', { x: 8690, y: 1075 });
    room.step(tick);
    expect(room.beast?.type).toBe(3);
    return room;
  }

  it.each(['solo', 'coop'] as const)('requires all wards and keeps all final rewards through restart in %s', (mode) => {
    const room = arena(mode);
    const boss = room.beast!;
    const a = room.players[0];
    const partner = mode === 'coop' ? 'b' : 'a';
    expect(boss.maxHp).toBe(mode === 'solo' ? 228 : 350);
    expect(boss.phase).toBe(1);

    at(room, 'a', { x: boss.x - 65, y: boss.y });
    a.ang = 0;
    expect(room.swing('a')).toBe('ok');
    expect(boss.hp).toBeLessThan(boss.maxHp);
    room['hitBeast'](boss, boss.maxHp, 0);
    expect(boss.phase).toBe(2);
    const shielded = boss.hp;
    expect(room.cave.filter((m) => m.slot === -3)).toHaveLength(mode === 'solo' ? 2 : 3);
    room['hitBeast'](boss, 60, 0);
    expect(boss.hp).toBe(shielded);
    expect(inspect(room, 19, partner)).toBe('ok');
    expect(inspect(room, 19, partner)).toBe('ok');
    expect(inspect(room, 20)).toBe('ok');
    room['hitBeast'](boss, 60, 0);
    expect(boss.hp).toBe(shielded);
    expect(inspect(room, 21, partner)).toBe('ok');
    room['hitBeast'](boss, 350, 0);
    expect(boss.phase).toBe(3);
    expect(boss.hp).toBe(Math.floor(boss.maxHp * 0.35));
    expect(inspect(room, 22)).toBe('locked');

    room['hitBeast'](boss, 350, 0);
    expect(room.beast).toBeNull();
    expect(room.cave.filter((m) => m.slot === -3)).toHaveLength(0);
    const storage = room.sites[1];
    storage.built = true;
    storage.level = 2;
    const capacity = room.storeCap();
    room.store.w = capacity;
    expect(inspect(room, 22)).toBe('ok');
    expect(inspect(room, 22, partner)).toBe('ok');
    room.step(tick);
    expect(room.chapter).toBe(31);
    expect(room.rewardees[30]).toEqual(mode === 'solo' ? ['a'] : ['a', 'b']);
    expect(room.hasStory(13)).toBe(true);
    expect(room.storeTotal()).toBe(capacity);
    expect(room.serialize().templeReserve).toEqual({ B: 50, i: 150, s: 200 });

    const restored = KingdomRoom.restore(JSON.parse(JSON.stringify(room.serialize())));
    restored.setOnline('a', true);
    expect(restored.welcome('a').tq).toBe(400);
    expect(restored.welcome('a').beasts & 8).toBe(8);
    delete restored.store.w;
    restored.step(tick);
    expect(restored.store.B).toBe(50);
    expect(restored.store.i).toBe(150);
    expect(restored.store.s).toBe(200);
    expect(restored.serialize().templeReserve).toBeUndefined();
    expect(inspect(restored, 22)).toBe('ok');
    restored.step(tick);
    expect(restored.storeTotal()).toBe(400);
    expect(restored.drainSignals().filter((s) => s.kind === 'chapter')).toHaveLength(0);
  });

  it('reconnects mid-warning, dodges a marked impact and resets after a full wipe', () => {
    const room = arena('coop');
    const boss = room.beast!;
    const a = room.players[0];
    const b = room.players[1];
    room['hitBeast'](boss, 350, 0);
    for (const id of [19, 20, 21]) expect(inspect(room, id)).toBe('ok');
    room['hitBeast'](boss, 350, 0);
    room['cancelBeast'](boss);
    at(room, 'a', { x: 8530, y: 1045 });
    at(room, 'b', { x: 8850, y: 1125 });
    expect(room['chooseGuardianAttack'](boss, [a, b], room.time, 0, 100)).toBe(true);
    expect(boss.atk?.kind).toBe('rocks');
    room.setOnline('a', false);
    room.setOnline('a', true);
    expect(room.welcome('a').guardianFx?.filter((e) => e[0] === 'Tl')).toHaveLength(2);
    expect(room.welcome('a').bs?.[6]).toBe(3);
    at(room, 'a', { x: 8460, y: 1190 });
    const until = boss.atk!.goAt;
    room['stepGuardianAttack'](boss, [a, b], tick, until - 1);
    expect(b.hp).toBe(10);
    room['stepGuardianAttack'](boss, [a, b], tick, until);
    expect(a.hp).toBe(10);
    expect(b.hp).toBe(7);

    for (const p of [a, b]) {
      p.invulnUntil = 0;
      room['hurtPlayer'](p, 20, room.time, p.x, p.y);
    }
    room.step(tick);
    expect(room.beast).toBeNull();
    expect(room.cave.filter((m) => m.slot === -3)).toHaveLength(0);
    while (a.deadUntil > 0) room.step(tick);
    expect(a.x).toBe(def.sections[5].checkpoint.x - 24);
    at(room, 'a', { x: 8690, y: 1075 });
    room.step(tick);
    expect(room.beast).toMatchObject({ hp: 350, phase: 1 });
  });
});
