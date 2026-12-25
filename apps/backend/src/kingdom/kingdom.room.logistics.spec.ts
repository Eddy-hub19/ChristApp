import { CART, CART_LEVELS, CART_TAKE_LEVEL, CHEST, KINGDOM, NAV, SITES, SOLID_RADIUS, type KingdomMode } from './kingdom.config';
import { KingdomRoom } from './kingdom.room';

const MILL = 2;
const STORE = 1;
const FORGE = 6;
const DT = 1000 / KINGDOM.tickHz;

function setup(mode: KingdomMode = 'coop', store: Record<string, number> = {}) {
  const initial = new KingdomRoom(42, () => 0.3, mode).serialize();
  const room = KingdomRoom.restore({
    ...initial,
    chapter: 4,
    sites: [
      { id: MILL, built: true, level: 2, have: {} },
      { id: STORE, built: true, level: 1, have: {} },
      { id: FORGE, built: true, level: 1, have: {} },
    ],
    store: { w: 500, i: 200, s: 50, ...store },
  });
  room.addPlayer('a', 'A', 0);
  room.setOnline('a', true);
  if (mode === 'coop') {
    room.addPlayer('b', 'B', 0);
    room.setOnline('b', true);
  }
  Object.assign(room.players[0], { x: SITES[MILL].x - 80, y: SITES[MILL].y });
  expect(room.use('a', MILL, 'C')).toBe('ok');
  return room;
}

/** Телега у кузницы, игрок(и) рядом с ней. */
function toForge(room: KingdomRoom) {
  const cart = room.cart!;
  Object.assign(cart, { x: SITES[FORGE].x + 120, y: SITES[FORGE].y });
  for (const p of room.players) Object.assign(p, { x: cart.x + 10, y: cart.y });
  return cart;
}

describe('Kingdom handcart levels', () => {
  it('starts at level one with the old capacity and old saves without a level load as level one', () => {
    const room = setup('solo');
    expect(room.welcome('a').cart?.lv).toBe(1);
    const saved = JSON.parse(JSON.stringify(room.serialize()));
    delete saved.cart.level;
    const old = KingdomRoom.restore(saved);
    expect(old.welcome('a').cart?.lv).toBe(1);
    expect(old.cart!.cargo).toEqual([]);
  });

  it('upgrades one level at a time at the forge for the fixed cost, never skipping or exceeding level four', () => {
    const room = setup('solo');
    const cart = toForge(room);
    const before = { ...room.store };
    for (let level = 2; level <= 4; level++) {
      const cost = CART_LEVELS[level - 1].cost;
      expect(room.use('a', FORGE, 'U')).toBe('ok');
      expect(cart.level).toBe(level);
      before.w -= cost.w;
      before.i -= cost.i;
      expect(room.store.w).toBe(before.w);
      expect(room.store.i).toBe(before.i);
    }
    expect(room.use('a', FORGE, 'U')).toBe('cap');
    expect(cart.level).toBe(4);
    expect(room.welcome('a').cart?.lv).toBe(4);
    expect(CART_LEVELS.map((l) => l.cap)).toEqual([30, 45, 60, 90]);
  });

  it('rejects the upgrade when resources are missing or the cart or player is not by the forge, without charging', () => {
    const room = setup('solo', {});
    room.store = { w: 29, i: 10 };
    toForge(room);
    expect(room.use('a', FORGE, 'U')).toBe('poor');
    expect(room.store).toEqual({ w: 29, i: 10 });
    room.store = { w: 30, i: 9 };
    expect(room.use('a', FORGE, 'U')).toBe('poor');
    room.store = { w: 30, i: 10 };
    Object.assign(room.players[0], { x: room.cart!.x + CART.boardRange + 40 });
    expect(room.use('a', FORGE, 'U')).toBe('far');
    Object.assign(room.players[0], { x: room.cart!.x + 10 });
    Object.assign(room.cart!, { x: SITES[FORGE].x + CART.storeRange + 80 });
    expect(room.use('a', FORGE, 'U')).toBe('far');
    expect(room.cart!.level).toBe(1);
    expect(room.store).toEqual({ w: 30, i: 10 });
  });

  it('refuses a stale or skipping upgrade request', () => {
    const room = setup('solo');
    const cart = toForge(room);
    expect(room.use('a', FORGE, 'U', 3)).toBe('none');
    expect(room.use('a', FORGE, 'U', 1)).toBe('none');
    expect(cart.level).toBe(1);
    expect(room.use('a', FORGE, 'U', 2)).toBe('ok');
    expect(room.use('a', FORGE, 'U', 2)).toBe('none');
    expect(cart.level).toBe(2);
  });

  it('keeps cargo, position and riders through an upgrade and persists the level', () => {
    const room = setup();
    const cart = toForge(room);
    room.players[0].carry = ['w', 'w', 's'];
    expect(room.cartAct('a', 'pack')).toBe('ok');
    expect(room.cartAct('a', 'seat')).toBe('ok');
    room.players[1].x = cart.x;
    room.players[1].y = cart.y;
    expect(room.cartAct('b', 'seat')).toBe('ok');
    const pose = [cart.x, cart.y, cart.ang];
    expect(room.use('a', FORGE, 'U')).toBe('ok');
    expect([cart.x, cart.y, cart.ang]).toEqual(pose);
    expect(cart.cargo.sort()).toEqual(['s', 'w', 'w']);
    expect([room.players[0].cart, room.players[1].cart]).toEqual([1, 2]);
    const restored = KingdomRoom.restore(JSON.parse(JSON.stringify(room.serialize())));
    expect(restored.cart!.level).toBe(2);
    expect(restored.cart!.cargo.sort()).toEqual(['s', 'w', 'w']);
  });

  it('applies the capacity of the level to loading from the backpack and the warehouse', () => {
    const room = setup('solo', { s: 200 });
    const cart = toForge(room);
    Object.assign(cart, { x: SITES[STORE].x + 120, y: SITES[STORE].y });
    Object.assign(room.players[0], { x: cart.x, y: cart.y });
    expect(room.use('a', STORE, 'c+', 's')).toBe('ok');
    expect(cart.cargo).toHaveLength(30);
    expect(room.use('a', STORE, 'c+', 's')).toBe('cap');
    cart.level = 2;
    expect(room.use('a', STORE, 'c+', 's')).toBe('ok');
    expect(cart.cargo).toHaveLength(45);
    cart.level = 4;
    expect(room.use('a', STORE, 'c+', 's', 20)).toBe('ok');
    expect(cart.cargo).toHaveLength(65);
    expect(room.store.s).toBe(200 - 65);
    expect(room.use('a', STORE, 'c+', 's')).toBe('ok');
    expect(cart.cargo).toHaveLength(90);
  });

  it('moves a chosen amount between the warehouse and the cart', () => {
    const room = setup('solo');
    const cart = room.cart!;
    Object.assign(cart, { x: SITES[STORE].x + 120, y: SITES[STORE].y, cargo: ['w', 'w', 'w', 's', 's'] });
    Object.assign(room.players[0], { x: cart.x, y: cart.y });
    room.store = { w: 0 };
    expect(room.use('a', STORE, 'c-', 'w', 2)).toBe('ok');
    expect(cart.cargo.sort()).toEqual(['s', 's', 'w']);
    expect(room.store.w).toBe(2);
    expect(room.use('a', STORE, 'c-', 's')).toBe('ok');
    expect(cart.cargo).toEqual(['w']);
    expect(room.use('a', STORE, 'c-', 'i')).toBe('none');
    expect(room.use('a', STORE, 'c-', 'w', -1)).toBe('bad');
    expect(room.use('a', STORE, 'c-')).toBe('ok');
    expect(cart.cargo).toEqual([]);
  });
});

describe('Kingdom handcart: taking cargo into the backpack needs level two', () => {
  it('is refused by the server on level one and works for both players from level two', () => {
    const room = setup();
    const cart = toForge(room);
    cart.cargo = ['w', 'w', 's', 'i'];
    const [a, b] = room.players;
    expect(CART_TAKE_LEVEL).toBe(2);
    expect(room.cartAct('a', ['take', 'w', 1])).toBe('lvl');
    expect(room.cartAct('b', ['take', '*'])).toBe('lvl');
    expect(cart.cargo).toHaveLength(4);
    expect(a.carry).toEqual([]);
    // загрузка и выгрузка на склад на 1-м уровне работают
    a.carry = ['f'];
    expect(room.cartAct('a', ['put', 'f'])).toBe('ok');
    expect(cart.cargo).toContain('f');

    cart.level = 2;
    expect(room.cartAct('a', ['take', 'w', 1])).toBe('ok');
    expect(a.carry).toEqual(['w']);
    expect(room.cartAct('b', ['take', 's'])).toBe('ok');
    expect(b.carry).toEqual(['s']);
    expect(room.cartAct('b', ['take', '*'])).toBe('ok');
    expect(cart.cargo).toEqual([]);
    expect(b.carry.sort()).toEqual(['f', 'i', 's', 'w']);
    expect(room.cartAct('a', ['take', 'w'])).toBe('none');
  });

  it('respects free space in the backpack and the cart and rejects bad arguments', () => {
    const room = setup('solo');
    const cart = toForge(room);
    cart.level = 2;
    const a = room.players[0];
    const space = room.capacity();
    cart.cargo = Array.from({ length: 40 }, () => 'w');
    a.carry = Array.from({ length: space - 3 }, () => 's');
    expect(room.cartAct('a', ['take', '*'])).toBe('ok');
    expect(a.carry).toHaveLength(space);
    expect(cart.cargo).toHaveLength(37);
    expect(room.cartAct('a', ['take', '*'])).toBe('cap');
    a.carry = Array.from({ length: space }, () => 'w');
    cart.cargo = Array.from({ length: 43 }, () => 'w');
    expect(room.cartAct('a', 'pack')).toBe('ok');
    expect(cart.cargo).toHaveLength(45);
    expect(room.cartAct('a', ['put', '*'])).toBe('cap');
    expect(room.cartAct('a', ['put', 'zzz'])).toBe('bad');
    expect(room.cartAct('a', ['take', 'w', 1.5])).toBe('bad');
    expect(room.cartAct('a', ['grab', 'w'])).toBe('bad');
  });

  it('is not allowed from afar', () => {
    const room = setup('solo');
    const cart = toForge(room);
    cart.level = 3;
    cart.cargo = ['w'];
    Object.assign(room.players[0], { x: cart.x + CART.boardRange + 50 });
    expect(room.cartAct('a', ['take', 'w'])).toBe('far');
  });
});

/** Игрок с полным доступом рядом с лесопилкой. */
function chestRoom(mode: KingdomMode = 'coop') {
  const room = setup(mode);
  room.store = { w: 500, i: 200 };
  return room;
}

describe('Kingdom portable chests', () => {
  it('crafts a chest at the sawmill for the fixed cost, up to four per kingdom', () => {
    const room = chestRoom();
    for (let n = 1; n <= CHEST.max; n++) {
      expect(room.use('a', MILL, 'K')).toBe('ok');
      expect(room.chests).toHaveLength(n);
    }
    expect(room.store).toEqual({ w: 500 - 4 * CHEST.cost.w, i: 200 - 4 * CHEST.cost.i });
    expect(room.use('a', MILL, 'K')).toBe('cap');
    expect(room.use('a', MILL, 'K')).toBe('cap');
    expect(room.chests).toHaveLength(4);
    expect(new Set(room.chests.map((c) => c.id)).size).toBe(4);
    const welcome = room.welcome('a');
    expect(welcome.chests).toHaveLength(4);
    expect(welcome.chests![0][3]).toBe(-1);
    // каждый сундук стоит на допустимой земле
    for (const c of room.chests) expect(room.chestClear(c.x, c.y, c)).toBe(true);
  });

  it('needs the resources, the sawmill and unlocked iron, and does not charge on failure', () => {
    const room = chestRoom();
    room.store = { w: 11, i: 3 };
    expect(room.use('a', MILL, 'K')).toBe('poor');
    room.store = { w: 12, i: 2 };
    expect(room.use('a', MILL, 'K')).toBe('poor');
    expect(room.store).toEqual({ w: 12, i: 2 });
    room.store = { w: 12, i: 3 };
    room.chapter = 3;
    expect(room.use('a', MILL, 'K')).toBe('locked');
    room.chapter = 4;
    Object.assign(room.players[0], { x: SITES[MILL].x + 900 });
    expect(room.use('a', MILL, 'K')).toBe('far');
    expect(room.chests).toHaveLength(0);
    expect(room.store).toEqual({ w: 12, i: 3 });
  });

  function chestNear(room: KingdomRoom) {
    expect(room.use('a', MILL, 'K')).toBe('ok');
    const chest = room.chests[0];
    for (const p of room.players) Object.assign(p, { x: chest.x + 20, y: chest.y });
    return chest;
  }

  it('picks up, carries and places a chest keeping its contents; only one player can lift it', () => {
    const room = chestRoom();
    const chest = chestNear(room);
    const [a, b] = room.players;
    a.carry = ['w', 's'];
    expect(room.chestAct('a', ['put', chest.id, '*'])).toBe('ok');
    expect(chest.cargo.sort()).toEqual(['s', 'w']);
    expect(room.chestAct('a', ['pick', chest.id])).toBe('ok');
    expect(room.chestAct('b', ['pick', chest.id])).toBe('held');
    expect(a.chest).toBe(chest.id);
    expect(b.chest).toBe(0);
    expect(room.chestAct('a', ['pick', chest.id])).toBe('carry');
    // пока несут, класть и брать нельзя
    b.carry = ['f'];
    expect(room.chestAct('b', ['put', chest.id, 'f'])).toBe('held');
    expect(room.chestAct('a', ['take', chest.id, 'w'])).toBe('held');
    Object.assign(a, { x: chest.x + 300, y: chest.y, ang: 0 });
    expect(room.chestAct('a', ['place'])).toBe('ok');
    expect(a.chest).toBe(0);
    expect(chest.by).toBeNull();
    expect(chest.cargo.sort()).toEqual(['s', 'w']);
    expect(Math.hypot(chest.x - (a.x + CHEST.placeDist), chest.y - a.y)).toBeLessThan(80);
    expect(room.chestAct('a', ['place'])).toBe('bad');
  });

  it('two players cannot duplicate resources or overfill a chest at the same time', () => {
    const room = chestRoom();
    const chest = chestNear(room);
    const [a, b] = room.players;
    chest.cargo = Array.from({ length: CHEST.cap - 4 }, () => 'w');
    a.carry = ['s', 's', 's'];
    b.carry = ['s', 's', 's'];
    expect(room.chestAct('a', ['put', chest.id, 's'])).toBe('ok');
    expect(room.chestAct('b', ['put', chest.id, 's'])).toBe('ok');
    expect(chest.cargo).toHaveLength(CHEST.cap - 4 + 4);
    expect(a.carry.length + b.carry.length).toBe(2);
    expect(room.chestAct('b', ['put', chest.id, 's'])).toBe('cap');
    expect(chest.cargo).toHaveLength(CHEST.cap);
    // обмен: A кладёт, B забирает то же самое, без дублей
    chest.cargo = ['i', 'i'];
    a.carry = [];
    b.carry = [];
    expect(room.chestAct('a', ['take', chest.id, 'i', 1])).toBe('ok');
    expect(room.chestAct('b', ['take', chest.id, 'i', 1])).toBe('ok');
    expect(room.chestAct('b', ['take', chest.id, 'i', 1])).toBe('none');
    expect(a.carry.concat(b.carry)).toEqual(['i', 'i']);
    expect(chest.cargo).toEqual([]);
    // забрать нельзя больше места в рюкзаке
    chest.cargo = Array.from({ length: 20 }, () => 'w');
    a.carry = Array.from({ length: room.capacity() - 2 }, () => 's');
    expect(room.chestAct('a', ['take', chest.id, '*'])).toBe('ok');
    expect(a.carry).toHaveLength(room.capacity());
    expect(chest.cargo).toHaveLength(18);
    expect(room.chestAct('a', ['take', chest.id, '*'])).toBe('cap');
  });

  it('works only within reach and with valid arguments', () => {
    const room = chestRoom('solo');
    const chest = chestNear(room);
    const a = room.players[0];
    a.carry = ['w'];
    expect(room.chestAct('a', ['put', 999, 'w'])).toBe('bad');
    expect(room.chestAct('a', ['put', chest.id, 'nope'])).toBe('bad');
    expect(room.chestAct('a', ['put', chest.id, 'w', -2])).toBe('bad');
    expect(room.chestAct('a', 'pick')).toBe('bad');
    a.x += CHEST.reach + 50;
    expect(room.chestAct('a', ['put', chest.id, 'w'])).toBe('far');
    expect(room.chestAct('a', ['pick', chest.id])).toBe('far');
    expect(chest.cargo).toEqual([]);
  });

  it('blocks mining, fighting, wings, the cart and a second chest while carrying', () => {
    const room = chestRoom();
    room.store = { w: 500, i: 200 };
    expect(room.use('a', MILL, 'K')).toBe('ok');
    expect(room.use('a', MILL, 'K')).toBe('ok');
    const [c1, c2] = room.chests;
    const [a] = room.players;
    Object.assign(a, { x: c1.x, y: c1.y, canUseWings: true, gear: 2 });
    Object.assign(c2, { x: c1.x + 60, y: c1.y });
    expect(room.chestAct('a', ['pick', c1.id])).toBe('ok');
    expect(room.chestAct('a', ['pick', c2.id])).toBe('carry');
    expect(room.gatherNow('a')).toBe('carry');
    expect(room.swing('a')).toBe('carry');
    expect(room.setWings('a', true)).toBe('carry');
    expect(room.takeoff('a')).toBe('carry');
    expect(room.fishAct('a')).toBe('carry');
    expect(room.setGuard('a', true)).toBe('carry');
    const cart = room.cart!;
    Object.assign(cart, { x: a.x + 20, y: a.y });
    expect(room.cartAct('a', 'seat')).toBe('carry');
    expect(a.cart).toBe(0);
    // обычные действия разрешены: ресурсы телеги и чат
    expect(room.chat('a', 'hi')).toBe('ok');
    expect(room.chestAct('a', ['place'])).toBe('ok');
    expect(room.cartAct('a', 'seat')).toBe('ok');
    // а в телеге сундук не поднять
    expect(room.chestAct('a', ['pick', c1.id])).toBe('bad');
  });

  it('does not place a chest in water, closed territory, buildings or on another chest', () => {
    const room = chestRoom('solo');
    expect(room.use('a', MILL, 'K')).toBe('ok');
    const chest = room.chests[0];
    const a = room.players[0];
    Object.assign(a, { x: chest.x, y: chest.y });
    expect(room.chestAct('a', ['pick', chest.id])).toBe('ok');
    const water = NAV[0];
    for (const [x, y] of [[(water.x0 + water.x1) / 2, (water.y0 + water.y1) / 2]]) expect(room.chestClear(x, y)).toBe(false);
    // вплотную к зданию
    expect(room.chestClear(SITES[STORE].x, SITES[STORE].y)).toBe(false);
    expect(room.chestClear(SITES[MILL].x + SOLID_RADIUS.sawmill, SITES[MILL].y)).toBe(false);
    // игрок стоит там, где вокруг нет места: ставить некуда
    Object.assign(a, { x: SITES[STORE].x, y: SITES[STORE].y });
    expect(room.chestAct('a', ['place'])).toBe('spot');
    expect(a.chest).toBe(chest.id);
    expect(chest.by).toBe('a');
    // закрытая территория
    expect(room.chestClear(2000, 2900)).toBe(false);
  });

  it('puts the chest back on safe land when the carrier dies, disconnects, leaves or is at sea', () => {
    const room = chestRoom();
    room.store = { w: 900, i: 300 };
    for (let i = 0; i < 3; i++) expect(room.use('a', MILL, 'K')).toBe('ok');
    const [a, b] = room.players;
    const [c1, c2, c3] = room.chests;
    c1.cargo = ['w', 'w'];
    c2.cargo = ['s'];
    c3.cargo = ['i'];
    Object.assign(a, { x: c1.x, y: c1.y });
    Object.assign(b, { x: c2.x, y: c2.y });
    expect(room.chestAct('a', ['pick', c1.id])).toBe('ok');
    expect(room.chestAct('b', ['pick', c2.id])).toBe('ok');
    // отключение
    room.setOnline('a', false);
    expect(a.chest).toBe(0);
    expect(c1.by).toBeNull();
    expect(room.chestClear(c1.x, c1.y, c1)).toBe(true);
    expect(c1.cargo).toEqual(['w', 'w']);
    // смерть
    b.hp = 0;
    (room as any).dropChest(b);
    expect(c2.by).toBeNull();
    expect(c2.cargo).toEqual(['s']);
    // отключение в воде посреди плавания: сундук оказывается на суше
    room.setOnline('a', true);
    Object.assign(a, { x: c3.x, y: c3.y });
    expect(room.chestAct('a', ['pick', c3.id])).toBe('ok');
    const sea = NAV[0];
    Object.assign(a, { x: (sea.x0 + sea.x1) / 2, y: (sea.y0 + sea.y1) / 2, boat: 1 });
    room.setOnline('a', false);
    expect(c3.by).toBeNull();
    expect(room.chestClear(c3.x, c3.y, c3)).toBe(true);
    expect(c3.cargo).toEqual(['i']);
    // выход из королевства
    room.setOnline('a', true);
    a.boat = 0;
    Object.assign(a, { x: c3.x, y: c3.y });
    expect(room.chestAct('a', ['pick', c3.id])).toBe('ok');
    expect(room.removePlayer('a')).toBe(true);
    expect(c3.by).toBeNull();
    expect(room.chests.map((c) => c.id)).toEqual([c1.id, c2.id, c3.id]);
  });

  it('drops the chest when a wolf or a fox kills the carrier', () => {
    const room = chestRoom('solo');
    expect(room.use('a', MILL, 'K')).toBe('ok');
    const chest = room.chests[0];
    const a = room.players[0];
    chest.cargo = ['w', 'w', 'w'];
    Object.assign(a, { x: chest.x, y: chest.y });
    expect(room.chestAct('a', ['pick', chest.id])).toBe('ok');
    a.hp = 1;
    const wolf = (room as any).addWolf(a.x + 10, a.y, room.time, false);
    (room as any).bite(wolf, a, room.time + 1000, 50);
    expect(a.deadUntil).toBeGreaterThan(0);
    expect(a.chest).toBe(0);
    expect(chest.by).toBeNull();
    expect(chest.cargo).toEqual(['w', 'w', 'w']);
    expect(room.chestClear(chest.x, chest.y, chest)).toBe(true);
    // лиса
    Object.assign(a, { deadUntil: 0, hp: 1 });
    Object.assign(a, { x: chest.x, y: chest.y });
    expect(room.chestAct('a', ['pick', chest.id])).toBe('ok');
    (room as any).hurtPlayer(a, 99, room.time + 2000, a.x + 5, a.y);
    expect(a.chest).toBe(0);
    expect(chest.by).toBeNull();
  });

  it('can be carried onto a boat and keeps its owner and contents', () => {
    const room = chestRoom('solo');
    expect(room.use('a', MILL, 'K')).toBe('ok');
    const chest = room.chests[0];
    const a = room.players[0];
    chest.cargo = ['w'];
    Object.assign(a, { x: chest.x, y: chest.y });
    expect(room.chestAct('a', ['pick', chest.id])).toBe('ok');
    a.boat = 1;
    expect(chest.by).toBe('a');
    // на лодке нельзя ни ставить, ни класть
    expect(room.chestAct('a', ['place'])).toBe('bad');
    expect(room.welcome('a').chests![0][3]).toBe(0);
  });

  it('saves chests with ids and contents, loads old saves and never reuses ids', () => {
    const room = chestRoom();
    for (let i = 0; i < 2; i++) expect(room.use('a', MILL, 'K')).toBe('ok');
    const [c1, c2] = room.chests;
    c1.cargo = ['w', 'i'];
    c2.cargo = ['s'];
    Object.assign(room.players[0], { x: c2.x, y: c2.y });
    expect(room.chestAct('a', ['pick', c2.id])).toBe('ok');
    const saved = JSON.parse(JSON.stringify(room.serialize()));
    expect(saved.chests).toHaveLength(2);
    const back = KingdomRoom.restore(saved);
    expect(back.chests.map((c) => c.id)).toEqual([c1.id, c2.id]);
    expect(back.chests[0].cargo).toEqual(['w', 'i']);
    expect(back.chests[1].cargo).toEqual(['s']);
    expect(back.chests.every((c) => c.by === null && back.chestClear(c.x, c.y, c))).toBe(true);
    expect(back.nextChestId).toBeGreaterThan(c2.id);
    back.addPlayer('a', 'A', 0);
    back.setOnline('a', true);
    back.store = { w: 100, i: 50 };
    Object.assign(back.players[0], { x: SITES[MILL].x - 80, y: SITES[MILL].y });
    expect(back.use('a', MILL, 'K')).toBe('ok');
    expect(back.chests[2].id).toBe(c2.id + 1);
    // старое сохранение без сундуков
    delete saved.chests;
    delete saved.nextChest;
    const old = KingdomRoom.restore(saved);
    expect(old.chests).toEqual([]);
    expect(old.welcome('a').chests).toEqual([]);
  });

  it('emits chest events for pick, place and contents changes', () => {
    const room = chestRoom('solo');
    expect(room.use('a', MILL, 'K')).toBe('ok');
    const chest = room.chests[0];
    Object.assign(room.players[0], { x: chest.x, y: chest.y });
    room.players[0].carry = ['w'];
    (room as any).events.length = 0;
    expect(room.chestAct('a', ['put', chest.id, 'w'])).toBe('ok');
    expect(room.chestAct('a', ['pick', chest.id])).toBe('ok');
    const events = (room as any).events.filter((e: unknown[]) => e[0] === 'Cs');
    expect(events).toHaveLength(2);
    expect(events[0].slice(4)).toEqual([-1, 'w', 1]);
    expect(events[1].slice(4)).toEqual([0, 'w', 1]);
    room.step(DT);
  });
});
