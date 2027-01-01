import { CAFE, Cafe, DISHES } from './kingdom.cafe';

const open = () => {
  const c = new Cafe();
  c.add('wood', 60);
  c.add('stone', 40);
  expect([c.build(), c.build(), c.build(), c.build()]).toEqual([true, true, true, false]);
  return c;
};
const feed = (c: Cafe) => {
  for (const code of ['carrot', 'cabbage', 'greens', 'mushroom', 'flour', 'water', 'apple', 'berry'] as const) c.add(code, 99);
};

describe('кафе: состояние и экономика', () => {
  it('гость приходит, получает блюдо и платит ровно один раз; стол убирается', () => {
    const c = open();
    feed(c);
    c.step(0, false, true, () => 0);
    const g = c.guests[0];
    expect(c.serve(g.id, 0, true)).toBe(false);
    c.step(CAFE.walkMs, false, true);
    expect(c.serve(g.id, CAFE.walkMs, true)).toBe(false); // ещё не приготовлено
    expect(c.cook(0)).toBe(true);
    expect(c.serve(g.id, CAFE.walkMs, true)).toBe(true);
    c.step(CAFE.walkMs + CAFE.eatMs, false, true);
    c.step(CAFE.walkMs + CAFE.eatMs + 1, false, true);
    expect([c.coins, c.served]).toEqual([DISHES[0].price + CAFE.tipMax, 1]);
    expect(c.clean(g.id)).toBe(true);
    expect(c.clean(g.id)).toBe(false);
  });

  it('ночью гостей нет, не дождавшийся уходит без штрафа', () => {
    const c = open();
    c.step(0, true, false);
    expect(c.guests).toHaveLength(0);
    c.step(0, false, false);
    c.step(CAFE.walkMs, false, false);
    c.step(CAFE.walkMs + CAFE.coop.patienceMs, true, false);
    expect([c.guests.length, c.coins]).toEqual([0, 0]);
  });

  it('новые блюда открываются по числу гостей, корабль покупается один раз, всё переживает сохранение', () => {
    const c = open();
    feed(c);
    expect(c.cook(9)).toBe(false);
    c.served = 30;
    expect(c.unlocked()).toBe(DISHES.length);
    c.coins = CAFE.shipPrice * 2;
    expect([c.buyShip(), c.buyShip()]).toEqual([true, false]);
    c.step(1000, false, false);
    const back = Cafe.restore(c.serialize(1000));
    expect([back.stage, back.coins, back.served, back.bought, back.guests.length]).toEqual([3, CAFE.shipPrice, 30, true, 1]);
    expect(back.guests[0].until).toBe(CAFE.walkMs);
  });
});
