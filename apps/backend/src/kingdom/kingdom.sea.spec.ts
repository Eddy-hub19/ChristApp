import { BAY, SEA, TERRITORIES, SHIPYARD_SITE, SHIPSTORE_SITE, BIGPIER_SITE } from './kingdom.config';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { ShipNav, BERTH_X, BERTH_Y, BERTH_H, angDiff } from './kingdom.sail';
import { KingdomRoom } from './kingdom.room';

const T0 = Date.parse('2030-01-01T00:00:00Z');
const opts = { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true };
type P = { x: number; y: number };

function sailingRoom() {
  const base = new KingdomRoom(7, () => 0.1, 'solo');
  base.addPlayer('a', 'A', 0);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter: 41, mode: 'solo' }, () => 0.1, opts);
  for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
  return r;
}
const navOf = (r: KingdomRoom) => (r as unknown as { nav: ShipNav }).nav;

/** Широкий проход: корпус помещается на любом из восьми курсов. */
const roomy = (nav: ShipNav, p: P) => [0, 1, 2, 3, 4, 5, 6, 7].every((i) => nav.hullClear(p.x, p.y, (i * Math.PI) / 4));
const CELL = 80;
function route(nav: ShipNav, from: P, to: P): P[] | null {
  const key = (i: number, j: number) => `${i},${j}`;
  const goal = [Math.round(to.x / CELL), Math.round(to.y / CELL)];
  const start = [Math.round(from.x / CELL), Math.round(from.y / CELL)];
  const prev = new Map<string, number[] | null>([[key(start[0], start[1]), null]]);
  const queue = [start];
  for (let q = 0; q < queue.length; q += 1) {
    const [i, j] = queue[q];
    if (i === goal[0] && j === goal[1]) {
      const out: P[] = [];
      for (let c: number[] | null = queue[q]; c; c = prev.get(key(c[0], c[1]))!) out.unshift({ x: c[0] * CELL, y: c[1] * CELL });
      return out;
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [i + di, j + dj];
      if (prev.has(key(n[0], n[1])) || !roomy(nav, { x: n[0] * CELL, y: n[1] * CELL })) continue;
      prev.set(key(n[0], n[1]), queue[q]);
      queue.push(n);
    }
  }
  return null;
}

/** Настоящий ход: паруса и штурвал, цель - точка маршрута впереди. */
function sail(nav: ShipNav, path: P[]) {
  let at = 0;
  for (let t = 0; t < 8000 && at < path.length; t += 1) {
    while (at < path.length && Math.hypot(path[at].x - nav.x, path[at].y - nav.y) < 150) at += 1;
    if (at >= path.length) break;
    const off = angDiff(Math.atan2(path[at].y - nav.y, path[at].x - nav.x), nav.h);
    nav.setSail(Math.abs(off) < 0.5 || nav.v < 14);
    nav.setRudder(off * 3);
    nav.step(100);
  }
  return Math.hypot(path[path.length - 1].x - nav.x, path[path.length - 1].y - nav.y);
}

describe('открытое море', () => {
  it('из бухты можно дойти до всех краёв мира и вернуться к причалу', () => {
    const nav = navOf(sailingRoom());
    const berth = { x: BERTH_X, y: BERTH_Y + 80 };
    const west = { x: SEA.x0 + 320, y: 2160 };
    const north = { x: -400, y: SEA.y0 + 320 };
    const northEast = { x: 3840, y: SEA.y0 + 320 };
    const southEast = { x: 3840, y: SEA.y1 - 320 };
    const south = { x: -240, y: SEA.y1 - 320 };
    for (const goal of [west, north, northEast, southEast, south]) expect(route(nav, berth, goal)).not.toBeNull();
  });

  it('под парусом: вокруг архипелага к западу, северу и югу, и обратно к причалу', () => {
    const nav = navOf(sailingRoom());
    expect(nav.setGangway(false)).toBe('ok');
    for (let i = 0; i < 40; i += 1) nav.step(100);
    expect(nav.castOff()).toBe('ok');
    // сначала прямо от причала на юг: у самого пирса сетке маршрута тесно
    expect(sail(nav, [{ x: -240, y: 3600 }])).toBeLessThan(200);
    const stops: P[] = [
      { x: -2400, y: 3600 },
      { x: -2400, y: -560 },
      { x: 2000, y: -560 },
      { x: -1600, y: 1200 },
      { x: 400, y: 5600 },
      { x: 2880, y: 4000 },
      { x: -240, y: 3120 },
    ];
    for (const stop of stops) {
      const path = route(nav, nav, stop);
      expect([stop, !!path]).toEqual([stop, true]);
      expect([stop, sail(nav, path!) < 200]).toEqual([stop, true]);
    }
  });

  it('суша, мосты и причалы остаются препятствиями, за краем мира хода нет', () => {
    const nav = navOf(sailingRoom());
    for (const t of TERRITORIES) expect(nav.hullClear((t.rect.x0 + t.rect.x1) / 2, (t.rect.y0 + t.rect.y1) / 2, 0)).toBe(false);
    expect(nav.hullClear(BAY.pier.x, (BAY.pier.y0 + BAY.pier.y1) / 2, BERTH_H)).toBe(false);
    for (const t of TERRITORIES) if (t.bridge) expect(nav.hullClear((t.bridge.rect.x0 + t.bridge.rect.x1) / 2, (t.bridge.rect.y0 + t.bridge.rect.y1) / 2, 0)).toBe(false);
    expect(nav.hullClear(SEA.x0 + 100, 2000, 0)).toBe(false);
    expect(nav.hullClear(0, SEA.y1 - 100, BERTH_H)).toBe(false);
  });

  it('сохранение с кораблём далеко в море грузится на месте, без возврата к причалу и без нового королевства', () => {
    const saved = sailingRoom().serialize();
    const far = { ...saved, ship: { ...saved.ship!, l: 2, s: 8, n: { x: -2400, y: 4800, h: 0.4, m: 0, s: 0, a: 1, g: 0 } } };
    const nav = navOf(KingdomRoom.restore(far as typeof saved, () => 0.1, opts));
    expect([nav.moored, nav.x, nav.y]).toEqual([false, -2400, 4800]);
  });
});
