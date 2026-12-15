import { EMOTES } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

describe('KingdomRoom emotions (1.2)', () => {
  const mk = () => {
    const r = new KingdomRoom(77, () => 0.1, 'solo');
    r.addPlayer('u1', 'A', 0);
    r.setOnline('u1', true);
    return r;
  };

  it('отправляет только номер эмоции и применяет лимит частоты', () => {
    const r = mk();
    expect(r.emote('u1', 3)).toBe('ok');
    expect(r.emote('u1', 4)).toBe('cooldown');
    const ev = r.snapshot()?.e ?? [];
    expect(ev).toContainEqual(['Em', 0, 3]);
    for (let i = 0; i < EMOTES.cooldownMs / 100 + 1; i++) r.step(100);
    expect(r.emote('u1', 4)).toBe('ok');
  });

  it('отклоняет неверные номера и чужих игроков', () => {
    const r = mk();
    for (const bad of [-1, EMOTES.count, 1.5, '3', null, undefined, NaN]) expect(r.emote('u1', bad as never)).toBe('bad');
    expect(r.emote('nobody', 1)).toBe('bad');
  });
});
