import { LATE_REWARDS, PRODUCTION_CAMPAIGN, bigRangeOf, noBackpayOf } from './kingdom.campaign';
import { CHAPTER_REWARDS } from './economy/economy.defaults';
import { KingdomRoom } from './kingdom.room';

describe('переработка кампании: награды и большие главы', () => {
  it('старое сохранение не получает доплату за подглавы, пройденные до появления награды', () => {
    expect(noBackpayOf([1, 10, 15, 18], 0)).toEqual([10, 18]);
    expect(noBackpayOf([10, 18, 21], 1)).toEqual([]);
    for (const ch of Object.values(LATE_REWARDS).flat()) expect(CHAPTER_REWARDS[ch]).toBeGreaterThan(0);
  });

  it('список «без доплаты» переживает сохранение и восстановление; новая комната пуста', () => {
    const room = new KingdomRoom(1);
    expect(room.noBackpay.size).toBe(0);
    const saved = room.serialize();
    const old = KingdomRoom.restore({ ...saved, rv: undefined, done: [9, 10] });
    expect([...old.noBackpay]).toEqual([10]);
    expect([...KingdomRoom.restore(old.serialize()).noBackpay]).toEqual([10]);
  });

  it('большая глава блока 1 - только свои подглавы', () => {
    expect(bigRangeOf(PRODUCTION_CAMPAIGN, 17)).toEqual({ first: 16, last: 18 });
    expect(bigRangeOf(PRODUCTION_CAMPAIGN, 28)).toEqual({ first: 28, last: 28 });
    expect(bigRangeOf(PRODUCTION_CAMPAIGN, 30)).toEqual({ first: 29, last: 30 });
    expect(bigRangeOf(PRODUCTION_CAMPAIGN, 35)).toEqual({ first: 31, last: 40 });
  });
});
