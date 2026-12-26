import { KingdomRoom } from './kingdom.room';

const line = [8, 4, 2, 0, 1, 'wood', 3];

describe('реплика попугая напарнику', () => {
  function room() {
    const r = new KingdomRoom(7, () => 0.1, 'coop');
    r.addPlayer('a', 'A', 0);
    r.addPlayer('b', 'B', 1);
    r.setOnline('a', true);
    r.setOnline('b', true);
    return r;
  }

  it('без купленного попугая и с мусором в данных не рассылается; с ним - не чаще раза в 3 с', () => {
    const r = room();
    expect(r.parrot('a', line)).toBe('bad');
    r.setPerks('a', 0, 1, 0, false, true);
    for (const bad of [null, [1, 2], [99, 0, -1, 0, 0], [0, 0, -1, 0, 0, 'привет всем', 1]]) expect(r.parrot('a', bad)).toBe('bad');
    expect(r.parrot('a', line)).toBe('ok');
    expect(r.parrot('a', line)).toBe('cooldown');
    expect(r.parrot('b', line)).toBe('bad');
  });

  it('попугая можно снять и вернуть: без него нет реплик и бита в стойке, настройка переживает обновление перков', () => {
    const r = room();
    expect(r.setParrot('a', true)).toBe('locked');
    r.setPerks('a', 0, 1, 0, false, true);
    const bit = () => {
      const pl = (r as unknown as { players: unknown[]; stance(p: unknown): number });
      return pl.stance(pl.players[0]) & 16384;
    };
    expect(bit()).toBe(16384);
    expect(r.setParrot('a', 'x')).toBe('bad');
    expect(r.setParrot('a', false)).toBe('ok');
    expect(bit()).toBe(0);
    expect(r.parrot('a', line)).toBe('bad');
    r.setPerks('a', 0, 1, 0, false, true);
    expect(r.parrot('a', line)).toBe('bad');
    expect(r.setParrot('a', true)).toBe('ok');
    expect(r.parrot('a', line)).toBe('ok');
    expect(bit()).toBe(16384);
  });
});
