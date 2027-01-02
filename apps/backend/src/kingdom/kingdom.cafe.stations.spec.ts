import { Cafe, CAFE, DISHES } from './kingdom.cafe';
import { CAFE_LAYOUT } from './kingdom.cafe.layout';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { interiorAt } from './kingdom.interior';
import { KingdomRoom } from './kingdom.room';
import { WARREN_ZONE } from './kingdom.warren';
import { BERTH_X, BERTH_Y, type ShipNav } from './kingdom.sail';
import { CafeKitchen, RECIPES, STATION_MS, SUPPLY, SUPPLY_CODES } from './kingdom.cafe.stations';

const at = (k: CafeKitchen, [x, y]: readonly [number, number]) => Object.assign(k.inside.get(0)!, { x, y });

function setup() {
  const cafe = new Cafe();
  const k = new CafeKitchen();
  k.enter(0);
  return { cafe, k };
}

/** Сходить к грядке и отнести на склад. */
function fetch(cafe: Cafe, k: CafeKitchen, code: (typeof SUPPLY_CODES)[number], now: number) {
  at(k, CAFE_LAYOUT.supply[code]);
  expect(k.command(cafe, 0, 'gather', now, true)).toBe('ok');
  at(k, CAFE_LAYOUT.stations.pantry);
  expect(k.command(cafe, 0, 'store', now, true)).toBe('ok');
}

const wait = (cafe: Cafe, k: CafeKitchen, ms: number) => {
  for (let t = 0; t < ms; t += 100) k.step(cafe, 100);
};

describe('кафе: станции', () => {
  it('в одиночку: стройка из штабелей, блюдо по шагам, подача гостю и уборка', () => {
    const { cafe, k } = setup();
    let now = 0;
    for (const code of ['wood', 'stone'] as const) for (let i = 0; i * SUPPLY.build < 60; i++) fetch(cafe, k, code, (now += SUPPLY.regrowMs));
    at(k, CAFE_LAYOUT.tray);
    for (let i = 0; i < CAFE.stages.length; i++) expect(k.command(cafe, 0, 'build', now, true)).toBe('ok');
    expect(cafe.opened).toBe(true);
    // яблочный пирог: доска, потом печь
    const pie = DISHES.findIndex((d) => d.key === 'applePie');
    at(k, CAFE_LAYOUT.stations.board);
    expect(k.command(cafe, 0, `cook:${pie}`, now, true)).toBe('poor');
    fetch(cafe, k, 'flour', (now += SUPPLY.regrowMs));
    fetch(cafe, k, 'apple', (now += SUPPLY.regrowMs));
    at(k, CAFE_LAYOUT.stations.board);
    expect(k.command(cafe, 0, `cook:${pie}`, now, true)).toBe('ok');
    wait(cafe, k, STATION_MS.hand);
    expect(k.hands.get(0)).toMatchObject({ k: 2, i: pie });
    at(k, CAFE_LAYOUT.stations.oven);
    expect(k.command(cafe, 0, 'put', now, true)).toBe('ok');
    wait(cafe, k, STATION_MS.cook);
    expect(cafe.ready[pie]).toBe(0);
    expect(k.command(cafe, 0, 'collect', now, true)).toBe('ok');
    expect(cafe.ready[pie]).toBe(1);
    expect(cafe.have('flour')).toBe(SUPPLY.food - 1);
    // гость заказал пирог
    cafe.guests.push({ id: 1, table: 0, dish: pie, st: 1, until: now + 60_000, tip: 0 });
    at(k, CAFE_LAYOUT.tray);
    expect(k.command(cafe, 0, `tray:${pie}`, now, true)).toBe('ok');
    at(k, CAFE_LAYOUT.tables[0]);
    expect(k.command(cafe, 0, 'serve', now, true)).toBe('ok');
    cafe.step(now + CAFE.eatMs + 1, true, true);
    expect(cafe.coins).toBeGreaterThan(0);
    expect(k.command(cafe, 0, 'clean', now, true)).toBe('ok');
  });

  it('отошёл от доски - работа брошена без потерь; забытое в печи сгорает и станция освобождается', () => {
    const { cafe, k } = setup();
    cafe.stage = CAFE.stages.length;
    cafe.add('water', 2);
    cafe.add('greens', 2);
    at(k, CAFE_LAYOUT.stations.board);
    expect(k.command(cafe, 0, 'cook:0', 0, true)).toBe('poor');
    at(k, CAFE_LAYOUT.stations.kettle);
    expect(k.command(cafe, 0, 'cook:2', 0, true)).toBe('ok');
    wait(cafe, k, STATION_MS.cook + STATION_MS.burn + 200);
    expect(cafe.have('water')).toBe(1);
    expect(cafe.ready[2]).toBe(0);
    expect(k.command(cafe, 0, 'collect', 0, true)).toBe('ok');
    expect(k.jobs.size).toBe(0);
    cafe.add('carrot', 1);
    cafe.add('cabbage', 1);
    at(k, CAFE_LAYOUT.stations.board);
    expect(k.command(cafe, 0, 'cook:0', 0, true)).toBe('ok');
    at(k, CAFE_LAYOUT.tray);
    wait(cafe, k, STATION_MS.hand);
    expect(k.jobs.size).toBe(0);
    expect(cafe.have('carrot')).toBe(1);
  });

  it('у каждого блюда есть шаги, а до всех станций, раздачи и столов можно дойти', () => {
    expect(RECIPES.length).toBe(DISHES.length);
    const k = new CafeKitchen();
    const seen = new Set<string>();
    const q: [number, number][] = [[...CAFE_LAYOUT.inside] as [number, number]];
    for (const [x, y] of q) {
      for (const [nx, ny] of [[x + 10, y], [x - 10, y], [x, y + 10], [x, y - 10]] as const) {
        if (seen.has(`${nx},${ny}`) || !k.walkable(nx, ny)) continue;
        seen.add(`${nx},${ny}`);
        q.push([nx, ny]);
      }
    }
    const targets = [...Object.values(CAFE_LAYOUT.stations), ...CAFE_LAYOUT.tables, CAFE_LAYOUT.tray, ...Object.values(CAFE_LAYOUT.supply)];
    for (const [x, y] of targets) expect([x, y, q.some(([a, b]) => Math.hypot(a - x, b - y) <= CAFE_LAYOUT.reach)]).toEqual([x, y, true]);
  });
});

describe('кафе в комнате', () => {
  const T0 = 1_700_000_000_000;
  const start = (chapter: number) => {
    const base = new KingdomRoom(7, () => 0.1, 'solo');
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    r.step(50);
    return r;
  };

  it('вход из норы, ходьба не выбрасывает наружу, выход обратно', () => {
    const r = start(59);
    Object.assign(r.players[0], { x: CAFE_LAYOUT.door[0], y: CAFE_LAYOUT.door[1] });
    expect(r.zoneAct('a', 'cafe', 'enter')).toBe('ok');
    r.setInput('a', -Math.PI / 2, 1);
    r.step(50);
    expect(r.players[0].x).toBeGreaterThanOrEqual(CAFE_LAYOUT.origin.x);
    expect(r.exView()!.cr![0]).toBe(1);
    Object.assign(r.kitchen.inside.get(0)!, { x: CAFE_LAYOUT.inside[0], y: CAFE_LAYOUT.inside[1] });
    expect(r.zoneAct('a', 'cafe', 'leave')).toBe('ok');
    expect(interiorAt(r.players[0].x, r.players[0].y)).toBe(WARREN_ZONE);
    // без корабля домой не уплыть
    expect(r.zoneAct('a', 'cafe', 'sail')).toBe('locked');
  });

  it('соло после главы 60: купить, отплыть из норы, дойти до причала, выйти из гавани - путь на юг', () => {
    const r = start(61);
    r.ship.stage = 9;
    r.ship.launch = 2;
    r.ship.wrecked = true;
    Object.assign(r.players[0], { x: CAFE_LAYOUT.door[0], y: CAFE_LAYOUT.door[1] });
    r.step(50);
    // с разбитым кораблём после главы 60 из норы никуда не переносит
    expect(interiorAt(r.players[0].x, r.players[0].y)).toBe(WARREN_ZONE);
    r.cafe.coins = CAFE.shipPrice;
    expect(r.buyCafeShip()).toBe(true);
    for (let i = 0; i < 20; i++) r.step(50);
    expect([r.south, interiorAt(r.players[0].x, r.players[0].y)]).toEqual([0, WARREN_ZONE]);
    expect(r.zoneAct('a', 'cafe', 'sail')).toBe('ok');
    r.step(50);
    expect([r.players[0].deck, r.south]).toEqual([true, 0]);
    const nav = (r as unknown as { nav: ShipNav }).nav;
    Object.assign(nav, { x: BERTH_X, y: BERTH_Y + 200, h: -Math.PI / 2, anchorWant: false, anchorK: 0 });
    expect(nav.dock()).toBe('ok');
    for (let i = 0; i < 2000 && !nav.atBerth(); i++) r.step(50);
    expect([nav.atBerth(), r.south]).toEqual([true, 1]);
    nav.setGangway(false);
    for (let i = 0; i < 100; i++) r.step(50);
    expect(nav.castOff()).toBe('ok');
    for (let i = 0; i < 2000 && r.south !== 2; i++) r.step(50);
    r.step(50);
    expect(r.south).toBe(2);
    expect(interiorAt(r.players[0].x, r.players[0].y)).toBe(6);
  });

  it('глава 61 ещё не опубликована: никуда не переносит; от причала своим кораблём можно вернуться к кафе и обратно', () => {
    const closed = { ...PRODUCTION_CAMPAIGN, blocks: PRODUCTION_CAMPAIGN.blocks.filter((b) => b.last <= 60) };
    const base = new KingdomRoom(7, () => 0.1, 'solo');
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter: 61 }, () => 0.1, { registry: closed, now: () => T0 });
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    r.ship.stage = 9;
    r.ship.launch = 2;
    r.ship.wrecked = true;
    r.cafe.coins = CAFE.shipPrice;
    expect(r.buyCafeShip()).toBe(true);
    const nav = (r as unknown as { nav: ShipNav }).nav;
    Object.assign(nav, { x: BERTH_X, y: BERTH_Y, moored: true });
    const p = r.players[0];
    p.deck = true;
    p.lv = 0;
    p.lu = 200;
    r.step(50);
    expect([r.campaignEnd, r.south, interiorAt(p.x, p.y)]).toEqual([60, 0, -1]);
    expect(r.zoneAct('a', 'cafe', 'visit')).toBe('ok');
    r.step(50);
    expect(interiorAt(p.x, p.y)).toBe(WARREN_ZONE);
    // перезапуск сервера, пока овечка в кафе: она остаётся в Варрене
    Object.assign(p, { x: CAFE_LAYOUT.door[0], y: CAFE_LAYOUT.door[1] });
    expect(r.zoneAct('a', 'cafe', 'enter')).toBe('ok');
    r.step(50);
    const again = KingdomRoom.restore(JSON.parse(JSON.stringify(r.serialize())), () => 0.1, { registry: closed, now: () => T0 });
    again.addPlayer('a', 'A', 0);
    again.setOnline('a', true);
    again.step(50);
    expect(interiorAt(again.players[0].x, again.players[0].y)).toBe(WARREN_ZONE);
    expect(again.zoneAct('a', 'cafe', 'sail')).toBe('ok');
    again.step(50);
    expect(interiorAt(again.players[0].x, again.players[0].y)).toBe(-1);
  });

  it('вдвоём: на палубе оба - в Варрен уходят оба; кто на берегу, не мешает второму', () => {
    for (const both of [true, false]) {
      const base = new KingdomRoom(7, () => 0.1, 'coop');
      base.addPlayer('a', 'A', 0);
      const r = KingdomRoom.restore({ ...base.serialize(), chapter: 61, mode: 'coop' }, () => 0.1, { registry: { ...PRODUCTION_CAMPAIGN, blocks: PRODUCTION_CAMPAIGN.blocks.filter((b) => b.last <= 60) }, now: () => T0 });
      ['a', 'b'].forEach((u, i) => {
        r.addPlayer(u, u, i);
        r.setOnline(u, true);
      });
      r.ship.stage = 9;
      r.ship.launch = 2;
      Object.assign((r as unknown as { nav: ShipNav }).nav, { x: BERTH_X, y: BERTH_Y, moored: true });
      r.players.forEach((p, i) => {
        p.deck = both || i === 0;
        p.lv = i ? -36 : 36;
        p.lu = 200;
      });
      r.step(50);
      expect(r.zoneAct('a', 'cafe', 'visit')).toBe('ok');
      r.step(50);
      expect(r.players.map((p) => interiorAt(p.x, p.y) === WARREN_ZONE)).toEqual([true, both]);
    }
  });
});
