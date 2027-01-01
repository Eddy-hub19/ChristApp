/**
 * Глава 13 «Под корнями»: головоломки Варрена (подглавы 51-52).
 * Брама (51): рычаг держит пружину, пока в гнёзда ставят три шестерни по подсказке на створке (большая, малая, средняя), затем ворот.
 * Вдвоём один держит рычаг, другой ставит; в одиночку рычаг стопорится деревянным клином. Рычаг и гнёзда дальше друг от друга, чем руки.
 * Лабиринт (52): своя карта в `MAZE.origin`; три части карты в разных тупиках, цветные грибы открывают двери своего цвета, выход - с тремя частями.
 * Тупиков без выхода нет: двери, раз открытые, не закрываются, из лабиринта всегда можно выйти назад.
 */
import { Trials, type PersistedTrials } from './kingdom.warren.trials';

export const WARREN_ZONE = 5;
/** Точки зоны, которые отмечают головоломки, а не осмотр. */
export const WARREN_POINTS: readonly number[] = [0, 3, 4, 5, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 23];

export const GATE = {
  lever: [15380, 625] as const,
  socket: [15090, 680] as const,
  wedge: [15200, 845] as const,
  /** Где лежат шестерни: 0 малая, 1 средняя, 2 большая. */
  gears: [[15060, 830], [15250, 615], [15370, 845]] as const,
  /** Порядок установки из надписи на створке. */
  order: [2, 0, 1] as const,
  reach: 45,
  socketReach: 70,
} as const;

export const MAZE = {
  origin: { x: 22000, y: 0 },
  cell: 80,
  radius: 14,
  /** `#` стена, `S` вход, `E` выход, `1..3` части карты, `r g b` грибы, `R G B` двери их цвета. */
  map: [
    '###############',
    '#S#g2..G..#...#',
    '#.###.###.#.#.#',
    '#...#.#b3...#.#',
    '###.#.#######.#',
    '#r#.#...#...#.#',
    '#1#.###.#.#.#B#',
    '#...#...#.#...#',
    '#.###.###.#####',
    '#...R.#......E#',
    '###############',
  ] as readonly string[],
  /** Куда выходят: у точки «карта» (вход) и у точки «дверь» (выход). */
  back: [15430, 770] as const,
  out: [15650, 780] as const,
} as const;

const COLORS = 'rgb';

export interface PersistedWarren {
  g?: number;
  w?: number;
  p?: number;
  s?: number;
  /** В лабиринте уже сворачивали не туда. */
  x?: number;
  /** Головоломки 54-58 (kingdom.warren.trials.ts). */
  t?: PersistedTrials;
}

export type WarrenOp = 'gear' | 'drop' | 'wedge' | 'lever' | 'install' | 'crank' | 'enter' | 'leave';
export const WARREN_OPS: readonly WarrenOp[] = ['gear', 'drop', 'wedge', 'lever', 'install', 'crank', 'enter', 'leave'];
export type WarrenResult = 'ok' | 'bad' | 'far' | 'busy' | 'locked';

/** Что сделано этим действием или шагом: комната отмечает точки и переносит игроков. */
export type WarrenEvent = { k: 'point'; id: 0 | 3 | 4 | 5 } | { k: 'ach'; id: 'mazeMaster' } | { k: 'move'; slot: number; x: number; y: number; inside: boolean };

interface Hands {
  gear: number;
  wedge: boolean;
  lever: boolean;
}

const near = (x: number, y: number, p: readonly [number, number], r: number = GATE.reach) => Math.hypot(x - p[0], y - p[1]) <= r;

export const mazeTile = (x: number, y: number) => MAZE.map[Math.floor(y / MAZE.cell)]?.[Math.floor(x / MAZE.cell)] ?? '#';

export function mazeCell(tile: string): [number, number] {
  const row = MAZE.map.findIndex((r) => r.includes(tile));
  return [(MAZE.map[row].indexOf(tile) + 0.5) * MAZE.cell, (row + 0.5) * MAZE.cell];
}

export class Warren {
  installed = 0;
  wedged = false;
  pieces = 0;
  switches = 0;
  private readonly hands = new Map<number, Hands>();
  trials = new Trials();
  /** Кто в лабиринте: локальные координаты. Не сохраняется: после перезапуска все снова у входа. */
  /** Свернули не туда: «Мастер лабиринтов» в этой попытке уже не получить. */
  strayed = false;
  /** Что каждая овечка подобрала сама (символы клеток). */
  private readonly own = new Map<number, string>();
  readonly maze = new Map<number, { x: number; y: number }>();

  static restore(s?: PersistedWarren): Warren {
    const w = new Warren();
    const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
    w.installed = int(s?.g, 3);
    w.wedged = s?.w === 1;
    w.pieces = int(s?.p, 7);
    w.switches = int(s?.s, 7);
    w.strayed = s?.x === 1;
    w.trials = Trials.restore(s?.t);
    return w;
  }

  serialize(): PersistedWarren | undefined {
    const t = this.trials.serialize();
    if (!this.installed && !this.wedged && !this.pieces && !this.switches && !this.strayed && !t) return undefined;
    return { g: this.installed || undefined, w: this.wedged ? 1 : undefined, p: this.pieces || undefined, s: this.switches || undefined, x: this.strayed ? 1 : undefined, t };
  }

  private of(slot: number): Hands {
    let h = this.hands.get(slot);
    if (!h) this.hands.set(slot, (h = { gear: -1, wedge: false, lever: false }));
    return h;
  }

  leverHeld(): boolean {
    return this.wedged || [...this.hands.values()].some((h) => h.lever);
  }

  /** Вышел из игры: вещи возвращаются на места. */
  drop(slot: number) {
    this.hands.delete(slot);
    this.maze.delete(slot);
    this.trials.drop(slot);
  }

  /** Отошёл от рычага - отпустил. */
  walk(slot: number, x: number, y: number) {
    const h = this.hands.get(slot);
    if (h?.lever && !near(x, y, GATE.lever)) {
      h.lever = false;
      return true;
    }
    return false;
  }

  /**
   * Действие у ворот и у входа в лабиринт. `(x, y)` - мировые координаты игрока; `gateOpen`/`mazeDone` - точки уже отмечены.
   */
  command(slot: number, op: WarrenOp, x: number, y: number, gateOpen: boolean, mazeDone: boolean, mapPoint: readonly [number, number, number]): { r: WarrenResult; events: WarrenEvent[] } {
    const done = (r: WarrenResult, events: WarrenEvent[] = []) => ({ r, events });
    if (op === 'leave') {
      if (!this.maze.delete(slot)) return done('bad');
      return done('ok', [{ k: 'move', slot, x: MAZE.back[0], y: MAZE.back[1], inside: false }]);
    }
    if (this.maze.has(slot)) return done('busy');
    if (op === 'enter') {
      if (mazeDone) return done('bad');
      if (Math.hypot(x - mapPoint[0], y - mapPoint[1]) > mapPoint[2]) return done('far');
      const [sx, sy] = mazeCell('S');
      // ничего ещё не собрано - это новая попытка пройти без ошибок
      if (!this.pieces && !this.switches) this.strayed = false;
      this.own.delete(slot);
      this.maze.set(slot, { x: sx, y: sy });
      this.hands.delete(slot);
      return done('ok', [{ k: 'move', slot, x: MAZE.origin.x + sx, y: MAZE.origin.y + sy, inside: true }]);
    }
    if (gateOpen) return done('bad');
    const h = this.of(slot);
    const full = h.gear >= 0 || h.wedge;
    if (op === 'drop') {
      if (!full) return done('bad');
      h.gear = -1;
      h.wedge = false;
      return done('ok');
    }
    if (op === 'gear') {
      if (full || h.lever) return done('busy');
      const carried = [...this.hands.values()].map((o) => o.gear);
      const placed: readonly number[] = GATE.order.slice(0, this.installed);
      const id = GATE.gears.findIndex((g, i) => near(x, y, g) && !carried.includes(i) && !placed.includes(i));
      if (id < 0) return done('far');
      h.gear = id;
      return done('ok');
    }
    if (op === 'wedge') {
      if (full || h.lever) return done('busy');
      if (this.wedged || [...this.hands.values()].some((o) => o.wedge)) return done('bad');
      if (!near(x, y, GATE.wedge)) return done('far');
      h.wedge = true;
      return done('ok');
    }
    if (op === 'lever') {
      if (h.lever) {
        h.lever = false;
        return done('ok');
      }
      if (this.wedged) return done('bad');
      if (!near(x, y, GATE.lever)) return done('far');
      if (h.gear >= 0) return done('busy');
      if (h.wedge) {
        h.wedge = false;
        this.wedged = true;
      } else if (this.leverHeld()) return done('busy');
      else h.lever = true;
      return done('ok');
    }
    if (!near(x, y, GATE.socket, GATE.socketReach)) return done('far');
    if (op === 'install') {
      if (h.gear < 0) return done('bad');
      // без рычага пружина не даёт поставить шестерню
      if (!this.leverHeld()) return done('locked');
      if (GATE.order[this.installed] !== h.gear) return done('bad');
      h.gear = -1;
      this.installed++;
      return done('ok');
    }
    if (this.installed < 3) return done('locked');
    for (const o of this.hands.values()) o.lever = false;
    return done('ok', [{ k: 'point', id: 0 }]);
  }

  private open(x: number, y: number): boolean {
    const m = MAZE.radius;
    return ([[-m, -m], [m, -m], [-m, m], [m, m]] as const).every(([dx, dy]) => {
      const t = mazeTile(x + dx, y + dy);
      if (t === '#') return false;
      const door = COLORS.toUpperCase().indexOf(t);
      return door < 0 || !!(this.switches & (1 << door));
    });
  }

  /**
   * Верный ли поворот из клетки `from` в соседнюю `to`: за ней (назад не возвращаясь, через открытые двери) есть то,
   * чего эта овечка сама ещё не брала, или выход, когда карта собрана. Подобранное напарником ошибкой не делает.
   */
  private leadsSomewhere(slot: number, from: readonly [number, number], to: readonly [number, number]): boolean {
    const mine = this.own.get(slot) ?? '';
    const seen = new Set([from.join(), to.join()]);
    const queue = [to];
    for (const [cx, cy] of queue) {
      const t = MAZE.map[cy][cx];
      if ('123rgb'.includes(t) ? !mine.includes(t) && !this.taken(t) : t === 'E' && this.pieces === 7) return true;
      // взятое напарником, пока эта овечка шла, тоже цель: она могла этого не видеть
      if ('123rgb'.includes(t) && !mine.includes(t) && this.maze.size > 1) return true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next: [number, number] = [cx + dx, cy + dy];
        const n = MAZE.map[next[1]]?.[next[0]] ?? '#';
        const door = 'RGB'.indexOf(n);
        if (n === '#' || (door >= 0 && !(this.switches & (1 << door))) || seen.has(next.join())) continue;
        seen.add(next.join());
        queue.push(next);
      }
    }
    return false;
  }

  private taken(t: string): boolean {
    const piece = '123'.indexOf(t);
    return piece >= 0 ? !!(this.pieces & (1 << piece)) : !!(this.switches & (1 << COLORS.indexOf(t)));
  }

  /** Шаг по лабиринту: стены и закрытые двери, подбор частей, грибы, выход. */
  step(slot: number, ang: number, dist: number): WarrenEvent[] {
    const c = this.maze.get(slot);
    const out: WarrenEvent[] = [];
    if (!c || dist <= 0) return out;
    const cell = (): [number, number] => [Math.floor(c.x / MAZE.cell), Math.floor(c.y / MAZE.cell)];
    const from = cell();
    const nx = c.x + Math.cos(ang) * dist;
    const ny = c.y + Math.sin(ang) * dist;
    if (this.open(nx, c.y)) c.x = nx;
    if (this.open(c.x, ny)) c.y = ny;
    const to = cell();
    if (!this.strayed && (to[0] !== from[0] || to[1] !== from[1]) && !this.leadsSomewhere(slot, from, to)) this.strayed = true;
    const t = mazeTile(c.x, c.y);
    if ('123rgb'.includes(t) && !this.taken(t)) this.own.set(slot, (this.own.get(slot) ?? '') + t);
    const piece = '123'.indexOf(t);
    if (piece >= 0 && !(this.pieces & (1 << piece))) {
      this.pieces |= 1 << piece;
      if (this.pieces === 7) out.push({ k: 'point', id: 3 });
    }
    const color = COLORS.indexOf(t);
    if (color >= 0 && !(this.switches & (1 << color))) {
      this.switches |= 1 << color;
      if (this.switches === 7) out.push({ k: 'point', id: 4 });
    }
    if (t === 'E' && this.pieces === 7) {
      out.push({ k: 'point', id: 5 });
      if (!this.strayed) out.push({ k: 'ach', id: 'mazeMaster' });
      for (const s of [...this.maze.keys()]) {
        this.maze.delete(s);
        out.push({ k: 'move', slot: s, x: MAZE.out[0], y: MAZE.out[1], inside: false });
      }
    }
    return out;
  }

  /** [шестерён стоит, клин на рычаге, рычаг держат, части карты (маска), грибы (маска), в лабиринте (маска слотов), (слот, в руках: 1..3 шестерня, 4 клин)...]. */
  row(): number[] {
    const inside = [...this.maze.keys()].reduce((m, s) => m | (1 << s), 0);
    const out = [this.installed, this.wedged ? 1 : 0, this.leverHeld() ? 1 : 0, this.pieces, this.switches, inside];
    for (const [slot, h] of this.hands) if (h.gear >= 0 || h.wedge) out.push(slot, h.wedge ? 4 : h.gear + 1);
    return out;
  }
}
