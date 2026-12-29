import { KINGDOM, SITES, TERRITORIES } from './kingdom.config';
import { planSpend, storeLinked } from './kingdom.funds';
import { KingdomRoom } from './kingdom.room';

function setup() {
  const r = new KingdomRoom(4242, () => 0.99);
  r.addPlayer('a', 'A', 0);
  r.addPlayer('b', 'B', 1);
  r.setOnline('a', true);
  r.setOnline('b', true);
  r.chapter = 6;
  const [a, b] = r.players;
  return { r, a, b };
}
const near = (p: { x: number; y: number }, id: number) => {
  p.x = SITES[id].x;
  p.y = SITES[id].y + 40;
};

describe('общий расчёт «рюкзак + склад»', () => {
  it('сначала рюкзак, остаток со склада; чужие предметы не трогаются', () => {
    const plan = planSpend([['w', 5], ['s', 1]], ['w', 'f', 'w', 's', 's'], { w: 10 });
    expect(plan).toEqual({ carry: ['f', 's'], store: [['w', 3]] });
  });

  it('нехватка: ничего не списывается; повторы кода в цене складываются', () => {
    expect(planSpend([['w', 2], ['w', 2]], ['w'], { w: 2 })).toBeNull();
    expect(planSpend([['w', 2], ['w', 2]], ['w'], { w: 3 })?.store).toEqual([['w', 3]]);
  });

  it('склад дотягивается по мостам от дома, на морские острова - нет', () => {
    expect(TERRITORIES.filter((t) => !storeLinked(t.id)).map((t) => t.id)).toEqual([7, 8, 9, 10, 11, 12]);
  });
});

describe('оплата в комнате', () => {
  it('стройка: донесённое учтено, рюкзак идёт первым, рюкзак напарника цел', () => {
    const { r, a, b } = setup();
    const id = 3; // дом: 12 дерева, 4 камня
    r.sites[id].have = { wood: 2 };
    a.carry = ['w', 'w', 'w', 'f'];
    b.carry = Array(10).fill('w');
    Object.assign(r.store, { w: 20, s: 10 });
    near(a, id);
    expect(r.use('a', id, 'H')).toBe('ok');
    expect(r.sites[id].built).toBe(true);
    expect(a.carry).toEqual(['f']);
    expect(b.carry).toHaveLength(10);
    expect([r.store.w, r.store.s]).toEqual([13, 6]);
  });

  it('не хватает: ни рюкзак, ни склад, ни стройка не меняются', () => {
    const { r, a } = setup();
    a.carry = ['w', 'w'];
    Object.assign(r.store, { w: 3 });
    near(a, 3);
    expect(r.use('a', 3, 'H')).toBe('poor');
    expect([a.carry, r.store.w, r.sites[3].built]).toEqual([['w', 'w'], 3, false]);
  });

  it('два игрока в одном тике: второй крафт не тратит уже потраченное', () => {
    const { r, a, b } = setup();
    Object.assign(r.store, { W: 8, i: 6 });
    expect((r as any).craft(a, 6)).toBe('ok');
    expect((r as any).craft(b, 6)).toBe('poor');
    expect(r.store.W ?? 0).toBe(0);
  });

  it('ковка берёт из рюкзака и добирает со склада', () => {
    const { r, a } = setup();
    a.carry = ['W', 'W', 'W', 'i'];
    Object.assign(r.store, { W: 6, i: 5 });
    expect((r as any).craft(a, 6)).toBe('ok');
    expect(a.carry).toEqual([]);
    expect([r.store.W, r.store.i ?? 0]).toEqual([1, 0]);
  });

  it('на морском острове склад недоступен, из рюкзака платить можно', () => {
    const { r, a } = setup();
    const t = TERRITORIES[11].rect;
    a.x = (t.x0 + t.x1) / 2;
    a.y = (t.y0 + t.y1) / 2;
    Object.assign(r.store, { w: 50 });
    expect((r as any).spend(a, [['w', 5]])).toBe(false);
    a.carry = Array(KINGDOM.player.capacity).fill('w');
    expect((r as any).spend(a, [['w', 4]])).toBe(true);
    expect([a.carry.length, r.store.w]).toEqual([KINGDOM.player.capacity - 4, 50]);
  });
});
