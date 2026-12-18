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
    room['fallFromTempleBridge'](a, 6652, 1075, room.time);
    at(room, 'a', { x: 6750, y: 1051 });
    expect(room['fallFromTempleBridge'](a, 6750, 1049, room.time)).toBe(true);
    expect([a.x, a.y]).toEqual([6650, 1075]);
    expect(a.hp).toBe(10 - TEMPLE.trapDmg - TEMPLE.fallDmg);
  });
});
