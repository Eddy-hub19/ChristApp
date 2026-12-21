import { CAMP, PIER, SITES } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

const mill = SITES.findIndex(s => s.type === 'sawmill');

function setup() {
  const room = new KingdomRoom(42, () => 0.3, 'coop');
  room.addPlayer('a', 'A', 0);
  room.addPlayer('b', 'B', 1);
  room.setOnline('a', true);
  room.setOnline('b', true);
  room.sites[mill].built = true;
  room.store.w = 20;
  return room;
}

function faceSpot(room: KingdomRoom, x: number, y: number) {
  Object.assign(room.players[0], { x: x - 76, y, ang: 0 });
}

function place(room: KingdomRoom) {
  // Use the real generated map and find an open patch for this seed.
  for (let y = 600; y < 1500; y += 45) {
    for (let x = 240; x < 1300; x += 45) {
      faceSpot(room, x, y);
      if (room.campOp('a', 'benchBuild', 0, 1) === 'ok') return room.benches.at(-1)!;
    }
  }
  throw Error('No free bench spot');
}

describe('wooden benches', () => {
  it('charges once, seats two players, frees seats and restores the layout without occupants', () => {
    const room = setup();
    const [id, x, y] = place(room);
    expect(room.store.w).toBe(15);
    expect(room.campOp('a', 'benchBuild', 0, 1)).toBe('closed');
    expect(room.store.w).toBe(15);
    Object.assign(room.players[1], { x: x - 50, y });
    room.players[0].hp = 5;
    expect(room.campOp('a', 'benchSit', id)).toBe('ok');
    expect(room.campOp('b', 'benchSit', id)).toBe('ok');
    expect(room.players.map(p => p.sit)).toEqual([-id, -id]);
    expect(new Set(room.players.map(p => p.y)).size).toBe(2);
    expect(room.players[0].hp).toBe(5);
    room.setInput('a', 0, 1);
    expect(room.players[0].sit).toBe(0);
    expect(room.campOp('a', 'benchRemove', id)).toBe('held');
    room.setOnline('b', false);
    expect(room.players[1].sit).toBe(0);
    const restored = KingdomRoom.restore(room.serialize());
    expect(restored.benches).toEqual(room.benches);
    expect(restored.players.map(p => p.sit)).toEqual([0, 0]);
    const wood = room.store.w;
    let moved = false;
    for (const [dx, dy] of [[30, 0], [0, 30], [30, 30], [60, 0], [0, 60]]) {
      faceSpot(room, x + dx, y + dy);
      if (room.campOp('a', 'benchMove', id, 3) === 'ok') {
        moved = true;
        break;
      }
    }
    expect(moved).toBe(true);
    expect(room.benches[0][3]).toBe(3);
    expect(room.store.w).toBe(wood);
    faceSpot(room, room.benches[0][1], room.benches[0][2]);
    expect(room.campOp('a', 'benchRemove', id)).toBe('ok');
    expect(room.benches).toHaveLength(0);
  });

  it('rejects placement on the pier, on buildings, over fires and with invalid rotation', () => {
    const room = setup();
    faceSpot(room, PIER.x, PIER.y1);
    expect(room.campOp('a', 'benchBuild', 0, 0)).toBe('closed');
    faceSpot(room, SITES[mill].x, SITES[mill].y);
    expect(room.campOp('a', 'benchBuild', 0, 0)).toBe('closed');
    expect(room.campOp('a', 'benchBuild', 0, NaN)).toBe('bad');
    const [id, x, y] = place(room);
    expect(room.campOp('a', 'benchRemove', id)).toBe('ok');
    Object.assign(room.players[0], { x: x - CAMP.ahead, y, ang: 0 });
    room.setOnline('b', false);
    room.store.s = 3;
    (room as unknown as { chapter: number }).chapter = 2;
    expect(room.campOp('a', 'b')).toBe('ok');
    faceSpot(room, x, y);
    expect(room.campOp('a', 'benchBuild', 0, 0)).toBe('closed');
  });
});
