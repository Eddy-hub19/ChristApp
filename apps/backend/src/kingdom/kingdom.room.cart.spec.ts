import { CART, KINGDOM, SITES, SOLID_RADIUS, type KingdomMode } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';
import { cartPace } from './kingdom.map';

const MILL = 2;
const STORE = 1;
const DT = 1000 / KINGDOM.tickHz;

function setup(mode: KingdomMode = 'coop') {
  const initial = new KingdomRoom(42, () => 0.3, mode).serialize();
  const room = KingdomRoom.restore({
    ...initial,
    chapter: 4,
    sites: [
      { id: MILL, built: true, level: 2, have: {} },
      { id: STORE, built: true, level: 1, have: {} },
    ],
    store: { w: CART.cost.w, i: CART.cost.i },
  });
  room.addPlayer('a', 'A', 0);
  room.setOnline('a', true);
  const player = room.players[0];
  Object.assign(player, { x: SITES[MILL].x - 80, y: SITES[MILL].y });
  return room;
}

describe('Kingdom handcart', () => {
  it.each(['solo', 'coop'] as const)('requires a level two sawmill, charges the fixed cost once (%s)', (mode) => {
    const room = setup(mode);
    room.sites[MILL].level = 1;
    expect(room.use('a', MILL, 'C')).toBe('locked');
    expect(room.store).toEqual(CART.cost);
    room.sites[MILL].level = 2;
    expect(room.use('a', MILL, 'C')).toBe('ok');
    expect(room.store).toEqual({});
    expect(room.use('a', MILL, 'C')).toBe('cap');
    expect(room.welcome('a').cart?.cargo).toBe('');
  });

  it('uses the pusher’s joystick, swaps roles, and stops on disconnect until the passenger takes over', () => {
    const room = setup();
    expect(room.use('a', MILL, 'C')).toBe('ok');
    const cart = room.cart!;
    room.addPlayer('b', 'B', 0);
    room.setOnline('b', true);
    const [a, b] = room.players;
    Object.assign(b, { x: cart.x, y: cart.y });
    expect(room.cartAct('a', 'seat')).toBe('ok');
    expect(room.cartAct('b', 'seat')).toBe('ok');
    expect([a.cart, b.cart]).toEqual([1, 2]);

    const start = cart.x;
    room.setInput('a', Math.PI, 1);
    room.setInput('b', Math.PI / 2, 1);
    room.step(DT);
    expect(cart.x).toBeCloseTo(start - cartPace(0, KINGDOM.player.speed * CART.speedMul, DT / 1000)[0]);
    expect([b.x, b.y]).toEqual([cart.x, cart.y]);
    b.carry.push('r');
    b.hp = 6;
    expect(room.eat('b', 'r')).toBe('ok');
    expect(room.chat('b', 'Hello')).toBe('ok');
    expect(room.emote('b', 0)).toBe('ok');
    const wolf = (room as any).addWolf(b.x + 20, b.y, room.time, false);
    const hp = wolf.hp;
    room.swing('b');
    expect(wolf.hp).toBeLessThan(hp);

    expect(room.cartAct('a', 'swap')).toBe('ok');
    expect([a.cart, b.cart]).toEqual([2, 1]);
    room.setInput('b', Math.PI, 1);
    room.setOnline('b', false);
    const stopped = cart.x;
    room.step(DT);
    expect(cart.x).toBe(stopped);
    expect([a.cart, b.cart]).toEqual([2, 0]);
    expect(room.cartAct('a', 'drive')).toBe('ok');
    room.setInput('a', Math.PI, 1);
    room.step(DT);
    expect(cart.x).toBeLessThan(stopped);
    expect(room.cartAct('a', 'seat')).toBe('ok');
    expect(a.cart).toBe(0);
  });

  it('stops at buildings, water and a bridge to a closed territory', () => {
    const room = setup('solo');
    expect(room.use('a', MILL, 'C')).toBe('ok');
    expect(room.cartAct('a', 'seat')).toBe('ok');
    const cart = room.cart!;
    room.setInput('a', 0, 1);
    room.step(DT);
    expect(cart.x).toBeLessThanOrEqual(SITES[MILL].x - SOLID_RADIUS.sawmill - CART.radius);

    Object.assign(cart, { x: 1810, y: 540 });
    room.setInput('a', Math.PI, 1);
    room.step(DT);
    expect(cart.x).toBeLessThan(1810);

    Object.assign(cart, { x: 1130, y: 1550 });
    room.setInput('a', Math.PI / 2, 1);
    room.step(DT);
    expect(cart.y).toBe(1550);

    Object.assign(cart, { x: 2000, y: 1530 });
    // с разгоном телеге нужно несколько тиков, чтобы доехать до преграды и встать
    for (let i = 0; i < 100; i++) {
      room.setInput('a', Math.PI / 2, 1);
      room.step(DT);
    }
    expect(cart.y).toBeLessThan(1540);
  });

  it('moves cargo between the backpack and warehouse without overfilling either container, and saves the remainder', () => {
    const room = setup('solo');
    expect(room.use('a', MILL, 'C')).toBe('ok');
    const cart = room.cart!;
    const player = room.players[0];
    player.carry = ['w', 'w'];
    expect(room.cartAct('a', 'pack')).toBe('ok');
    expect(player.carry).toEqual([]);
    expect(room.use('a', STORE, 'c-')).toBe('far');

    Object.assign(cart, { x: SITES[STORE].x + 120, y: SITES[STORE].y });
    Object.assign(player, { x: cart.x, y: cart.y });
    room.store = { s: 40 };
    expect(room.use('a', STORE, 'c+', 's')).toBe('ok');
    expect(cart.cargo).toHaveLength(30);
    expect(room.store.s).toBe(12);
    expect(room.use('a', STORE, 'c+', 's')).toBe('cap');
    room.store.w = room.storeCap() - room.store.s - 1;
    expect(room.use('a', STORE, 'c-')).toBe('ok');
    expect(room.storeTotal()).toBe(room.storeCap());
    expect(room.use('a', STORE, 'c-')).toBe('cap');
    expect(cart.cargo).toHaveLength(29);
    const restored = KingdomRoom.restore(JSON.parse(JSON.stringify(room.serialize())));
    expect(restored.cart).toEqual(cart);
    expect(restored.welcome('a').cart?.cargo).toHaveLength(29);
  });
});
