import { INTERIORS } from './kingdom.config';
import { interiorAt } from './kingdom.interior';
import { PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { KingdomRoom } from './kingdom.room';
import { RACE } from './kingdom.warren.trials';
import { GATE, MAZE, mazeCell, Warren, WARREN_ZONE, type WarrenOp } from './kingdom.warren';

const DT = 50;
const map = INTERIORS[WARREN_ZONE].points[3];
const mapPoint = [map.x, map.y, map.r + 30] as const;

const cmd = (w: Warren, slot: number, op: WarrenOp, at: readonly number[]) => w.command(slot, op, at[0], at[1], false, false, mapPoint);

/** Обход лабиринта в ширину по клеткам при нынешних грибах: достижимые символы и путь до цели. */
function route(w: Warren, from: [number, number], tile: string): [number, number][] | null {
  const key = (c: [number, number]) => c.join();
  const cellOf = (x: number, y: number): [number, number] => [Math.floor(x / MAZE.cell), Math.floor(y / MAZE.cell)];
  const start = cellOf(...from);
  const prev = new Map<string, [number, number] | null>([[key(start), null]]);
  const queue = [start];
  for (const c of queue) {
    if (MAZE.map[c[1]][c[0]] === tile) {
      const path = [c];
      while (prev.get(key(path[0]))) path.unshift(prev.get(key(path[0]))!);
      return path.map(([x, y]) => [(x + 0.5) * MAZE.cell, (y + 0.5) * MAZE.cell]);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n: [number, number] = [c[0] + dx, c[1] + dy];
      const t = MAZE.map[n[1]]?.[n[0]] ?? '#';
      const door = 'RGB'.indexOf(t);
      if (t === '#' || prev.has(key(n)) || (door >= 0 && !(w.switches & (1 << door)))) continue;
      prev.set(key(n), c);
      queue.push(n);
    }
  }
  return null;
}

/** Пройти пешком до символа; `false` - пути сейчас нет. */
function walk(w: Warren, slot: number, tile: string): boolean {
  const c = w.maze.get(slot)!;
  const path = route(w, [c.x, c.y], tile);
  if (!path) return false;
  for (const [x, y] of path.slice(1)) {
    for (let i = 0; i < 100 && w.maze.has(slot) && Math.hypot(x - c.x, y - c.y) > 2; i++) w.step(slot, Math.atan2(y - c.y, x - c.x), Math.min(8, Math.hypot(x - c.x, y - c.y)));
  }
  return true;
}

describe('брама Варрена', () => {
  const place = (w: Warren, slot: number, id: number) => {
    expect(cmd(w, slot, 'gear', GATE.gears[id]).r).toBe('ok');
    return cmd(w, slot, 'install', GATE.socket).r;
  };

  it('в одиночку: без клина пружина не даёт, с клином - по порядку из надписи, затем ворот', () => {
    const w = new Warren();
    expect(place(w, 0, 2)).toBe('locked');
    cmd(w, 0, 'drop', GATE.socket);
    expect(cmd(w, 0, 'wedge', GATE.wedge).r).toBe('ok');
    expect(cmd(w, 0, 'lever', GATE.lever).r).toBe('ok');
    expect(w.wedged).toBe(true);
    expect(place(w, 0, 0)).toBe('bad');
    cmd(w, 0, 'drop', GATE.socket);
    expect(cmd(w, 0, 'crank', GATE.socket).r).toBe('locked');
    for (const id of GATE.order) expect(place(w, 0, id)).toBe('ok');
    expect(cmd(w, 0, 'crank', GATE.socket).events).toEqual([{ k: 'point', id: 0 }]);
  });

  it('вдвоём: один держит рычаг, другой ставит; отошёл - отпустил; оба сразу не дотянутся', () => {
    const w = new Warren();
    expect(Math.hypot(GATE.lever[0] - GATE.socket[0], GATE.lever[1] - GATE.socket[1])).toBeGreaterThan(GATE.reach + GATE.socketReach);
    expect(cmd(w, 0, 'lever', GATE.lever).r).toBe('ok');
    expect(place(w, 1, 2)).toBe('ok');
    expect(w.walk(0, GATE.lever[0] - 100, GATE.lever[1])).toBe(true);
    expect(place(w, 1, 0)).toBe('locked');
    // вышедший из игры возвращает шестерню на место
    w.drop(1);
    expect(cmd(w, 0, 'gear', GATE.gears[0]).r).toBe('ok');
    expect(Warren.restore(w.serialize()).installed).toBe(1);
  });
});

describe('лабиринт Варрена', () => {
  it('двери открываются только своим грибом по порядку, выход - только с тремя частями карты', () => {
    const w = new Warren();
    expect(cmd(w, 0, 'enter', mapPoint).r).toBe('ok');
    expect(route(w, mazeCell('S'), 'E')).toBeNull();
    expect(route(w, mazeCell('S'), 'g')).toBeNull();
    expect(walk(w, 0, 'r')).toBe(true);
    expect(w.switches & 1).toBe(1);
    expect(walk(w, 0, 'g')).toBe(true);
    expect(walk(w, 0, 'b')).toBe(true);
    // выход без частей карты не выпускает
    expect(walk(w, 0, 'E')).toBe(true);
    expect(w.maze.has(0)).toBe(w.pieces !== 7);
    for (const t of ['1', '2', '3']) if (w.maze.has(0)) expect(walk(w, 0, t)).toBe(true);
    if (w.maze.has(0)) walk(w, 0, 'E');
    expect(w.pieces).toBe(7);
    expect(w.maze.size).toBe(0);
  });
});

describe('«Мастер лабиринтов»', () => {
  /** Идти к ближайшему из ещё не взятого, пока не выйдем. */
  const clean = (w: Warren, slot: number) => {
    const c = w.maze.get(slot);
    if (!c) return;
    const left = ['r', 'g', 'b', '1', '2', '3'].filter((t) => ('rgb'.includes(t) ? !(w.switches & (1 << 'rgb'.indexOf(t))) : !(w.pieces & (1 << '123'.indexOf(t)))));
    if (w.pieces === 7 && route(w, [c.x, c.y], 'E')) return void walk(w, slot, 'E');
    const paths = left.flatMap((t) => {
      const p = route(w, [c.x, c.y], t);
      return p ? [{ t, n: p.length }] : [];
    });
    walk(w, slot, paths.sort((a, b) => a.n - b.n)[0].t);
  };
  const run = (slots: number[]) => {
    const w = new Warren();
    for (const slot of slots) expect(cmd(w, slot, 'enter', mapPoint).r).toBe('ok');
    const events: unknown[] = [];
    const step = w.step.bind(w);
    w.step = (...args) => {
      const out = step(...args);
      events.push(...out);
      return out;
    };
    for (let i = 0; i < 20 && w.maze.size; i++) clean(w, slots[i % slots.length]);
    expect(w.maze.size).toBe(0);
    return { w, events };
  };

  it('без единого лишнего поворота проходится в одиночку и вдвоём', () => {
    for (const slots of [[0], [0, 1]]) {
      const { w, events } = run(slots);
      expect(w.strayed).toBe(false);
      expect(events).toContainEqual({ k: 'ach', id: 'mazeMaster' });
    }
  });

  it('поворот туда, где брать нечего, отнимает награду и переживает перезапуск; пока ничего не собрано - можно заново', () => {
    const w = new Warren();
    cmd(w, 0, 'enter', mapPoint);
    walk(w, 0, 'r');
    expect(w.strayed).toBe(false);
    // обратно ко входу: там ничего нет
    expect(walk(w, 0, 'S')).toBe(true);
    expect(w.strayed).toBe(true);
    expect(Warren.restore(w.serialize()).strayed).toBe(true);
    const fresh = new Warren();
    fresh.strayed = true;
    cmd(fresh, 0, 'enter', mapPoint);
    expect(fresh.strayed).toBe(false);
  });
});

describe('Варрен в комнате', () => {
  const T0 = 1_700_000_000_000;
  const start = () => {
    const base = new KingdomRoom(7, () => 0.1, 'solo');
    base.addPlayer('a', 'A', 0);
    const r = KingdomRoom.restore({ ...base.serialize(), chapter: 52 }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
    r.addPlayer('a', 'A', 0);
    r.setOnline('a', true);
    r.step(DT);
    r.zones[WARREN_ZONE] = [3, 7];
    return r;
  };

  it('на трассе клиенту уходит каждая смена плотов, даже если игрок стоит', () => {
    const r = start();
    r.zones[WARREN_ZONE][0] = 31;
    Object.assign(r.players[0], { x: RACE.enter[0], y: RACE.enter[1] });
    expect(r.zoneAct('a', 'warren', 'race')).toBe('ok');
    const seen: number[] = [];
    const h = r as unknown as { exDirty: boolean };
    for (let i = 0; i < (RACE.platformMs * 4) / DT; i++) {
      h.exDirty = false;
      r.step(DT);
      const up = r.exView()!.wq![9];
      if (h.exDirty) seen.push(up);
    }
    expect(seen.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });

  it('осмотром не пройти; в лабиринте игрока не выбрасывает в нору; выход отмечает точки и открывает дверь', () => {
    const r = start();
    Object.assign(r.players[0], { x: map.x, y: map.y });
    expect(r.zoneAct('a', 'inspect', 3)).toBe('locked');
    expect(r.zoneAct('a', 'warren', 'enter')).toBe('ok');
    r.step(DT);
    expect(r.players[0].x).toBeGreaterThanOrEqual(MAZE.origin.x);
    expect(r.exView()!.wp![5]).toBe(1);
    r.warren.switches = 7;
    r.warren.pieces = 7;
    const [ex, ey] = mazeCell('E');
    Object.assign(r.warren.maze.get(0)!, { x: ex - 40, y: ey });
    r.setInput('a', 0, 1);
    for (let i = 0; i < 20; i++) r.step(DT);
    expect(r.warren.maze.size).toBe(0);
    expect(interiorAt(r.players[0].x, r.players[0].y)).toBe(WARREN_ZONE);
    expect(r.zones[WARREN_ZONE][1] & (1 << 5)).toBeTruthy();
    expect(r.zoneOpen(WARREN_ZONE, 2)).toBe(true);
  });
});
