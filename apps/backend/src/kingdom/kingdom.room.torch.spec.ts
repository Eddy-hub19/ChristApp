import { GEAR_BOW, SITES } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

const mill = SITES.findIndex(s => s.type === 'sawmill');

describe('portable torch', () => {
  it.each(['solo', 'coop'] as const)('crafts once at a built sawmill for the exact price in %s', mode => {
    const room = new KingdomRoom(41, () => 0.3, mode);
    room.addPlayer('a', 'A', 0);
    room.setOnline('a', true);
    const p = room.players[0];
    Object.assign(p, { x: SITES[mill].x + 55, y: SITES[mill].y });
    Object.assign(room.store, { w: 6, l: 0 });
    expect(room.use('a', mill, 'm', 4)).toBe('locked');
    Object.assign(room.sites[mill], { built: true, level: 1 });
    expect(room.use('a', mill, 'm', 4)).toBe('poor');
    room.store.l = 2;
    expect(room.use('a', mill, 'm', 4)).toBe('ok');
    expect(room.use('a', mill, 'm', 4)).toBe('bad');
    expect(room.store).toMatchObject({ w: 3, l: 1 });
    room.setTorch('a', true);
    expect(Number(room.snapshot()?.p[0][13]) & 2048).toBe(2048);
    p.gear |= GEAR_BOW;
    expect(room.setWeapon('a', 1)).toBe('ok');
    expect(Number(room.snapshot()?.p[0][13]) & 2048).toBe(0);
    const restored = KingdomRoom.restore(room.serialize(), () => 0.3);
    expect(restored.players[0].torch).toBe(true);
    restored.setOnline('a', true);
    restored.setTorch('a', false);
    expect(restored.players[0].torch).toBe(false);
  });
});
