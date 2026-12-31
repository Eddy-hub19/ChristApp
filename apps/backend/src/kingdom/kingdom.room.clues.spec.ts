import { CLUES } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

describe('улики после перезапуска сервера', () => {
  it('сохраняются все, включая последнюю (глава 29)', () => {
    const r = new KingdomRoom(777, () => 0.1, 'solo');
    r.addPlayer('a', 'A', 0);
    r.clues = CLUES.reduce((mask, c) => mask | (1 << c.id), 0);
    expect(KingdomRoom.restore(r.serialize()).clues).toBe(r.clues);
  });
});
