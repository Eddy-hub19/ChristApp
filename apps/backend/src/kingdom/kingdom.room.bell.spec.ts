import { SITES, TOWNHALL_SITE } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

describe('town hall bell', () => {
  it('requires a nearby built hall and shares a 15 second cooldown', () => {
    const r = new KingdomRoom(55, () => 0.4, 'coop');
    const hall = SITES[TOWNHALL_SITE];
    for (const uid of ['a', 'b']) {
      const i = r.addPlayer(uid, uid, 0);
      r.setOnline(uid, true);
      Object.assign(r.players[i], { x: hall.x + 110, y: hall.y });
    }
    expect(r.use('a', TOWNHALL_SITE, 'bell')).toBe('locked');
    r.sites[TOWNHALL_SITE].built = true;
    r.players[0].x = hall.x + 1000;
    expect(r.use('a', TOWNHALL_SITE, 'bell')).toBe('far');
    r.players[0].x = hall.x + 110;
    expect(r.use('a', TOWNHALL_SITE, 'bell')).toBe('ok');
    expect(r.snapshot()?.e).toContainEqual(['Ql', 0, 0]);
    expect(r.use('b', TOWNHALL_SITE, 'bell')).toBe('cooldown');
    expect(r.serialize().bellLeft).toBe(15_000);
    for (let i = 0; i < 150; i++) r.step(100);
    expect(r.use('b', TOWNHALL_SITE, 'bell')).toBe('ok');
    expect(r.snapshot()?.e).toContainEqual(['Ql', 1, 15_000]);
  });
});
