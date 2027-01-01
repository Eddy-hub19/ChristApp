import { FIRS } from './kingdom.firs';
/**
 * Зимний сезон в комнате королевства: большая ёлка, лестница, Снежная долина, сани, лыжи, снеговики, снежки и украшения.
 * Координаты и размеры повторяет клиент (winter/config.ts). Прогресс (`PersistedWinter`) переживает выключение сезона.
 * По сети идут только изменения состояния; снежинки, следы и огоньки клиент рисует сам.
 */
import { DECOR_ITEM, inFair } from './kingdom.fair';
import { Festive, type FestiveRoomHost, type FestiveSaved } from './kingdom.festive';
import { winterBit, type WinterFeature } from './kingdom.season';

export const VALLEY = {
  rect: { x0: -4200, y0: -100, x1: -200, y1: 1700 },
  bridge: { x0: -260, y0: 784, x1: 80, y1: 856 },
} as const;
export const MOUNTAIN = { x: -1420, y: 300, r: 900, h: 260 } as const;
/** Спуск: от вершины к подножию. */
export const TRACK_POINTS: readonly (readonly [number, number])[] = [
  [-1420, 320], [-1230, 320], [-1090, 470], [-1150, 700], [-1010, 870], [-790, 880], [-650, 1040], [-560, 1150],
];
export const SLED = { half: 55, slope: 240, drag: 0.5, brake: 340, max: 460, steer: 190, drift: 0.16, haulMs: 3500, reach: 90 } as const;
export const SLED_BASES: readonly (readonly [number, number])[] = [[-520, 1180], [-460, 1250]];
export const SKI = { speed: 1.3, grip: 3, glide: 1.1, brake: 4.5, slope: 420, max: 2 } as const;
/** Холмы западного леса: [x, y, радиус, высота]. Все западнее -1560: старый рельеф не меняется. */
export const HILLS: readonly (readonly [number, number, number, number])[] = [
  [-2500, 330, 640, 180], [-3620, 300, 660, 300], [-3150, 1330, 520, 120], [-2250, 1420, 380, 70], [-3900, 950, 340, 110],
];
/** Лыжные трассы: зелёная, синяя, красная. Старты рядом, финиш общий. */
export const SKI_ROUTES: readonly (readonly (readonly [number, number])[])[] = [
  [[-1700, 760], [-1980, 690], [-2260, 790], [-2330, 1040], [-2120, 1180], [-1880, 1110], [-1640, 1210]],
  [[-1700, 880], [-2050, 860], [-2320, 620], [-2720, 470], [-3080, 620], [-3160, 900], [-2820, 1050], [-2960, 1330], [-2720, 1540], [-2300, 1450], [-2000, 1350], [-1640, 1210]],
  [[-1700, 1000], [-1980, 930], [-2080, 560], [-2150, 180], [-2600, 40], [-3000, 250], [-3380, 90], [-3850, 60], [-4090, 420], [-3760, 560], [-3420, 640], [-3760, 780], [-4100, 960], [-3930, 1260], [-4070, 1560], [-3600, 1620], [-3350, 1420], [-3000, 1600], [-2500, 1620], [-2080, 1580], [-1860, 1380], [-1640, 1210]],
];
export const SKI_GATE = { start: 48, check: 190, finish: 90, step: 450, countMs: 3000, maxMs: 300_000, raceReach: 130 } as const;
/** Куда возвращается игрок, когда долина закрывается. */
export const VALLEY_HOME = [90, 820] as const;

export const TREE = { x: 1090, y: 1000, reach: 180, ladder: [1166, 986] as const, ladderReach: 80 } as const;
/** Праздничная площадь вокруг ели: центр города между складом, рынком и ратушей, свободный во всех королевствах. */
export const PLAZA_R = 135;
export const inPlaza = (x: number, y: number, pad = 0) => Math.hypot(x - TREE.x, y - TREE.y) < PLAZA_R + pad;
/**
 * Ресурсы каждой части ели по порядку: основание, низ и верх ствола, три яруса веток, верхушка, лестница, украшения, звезда.
 * `stage` - сколько частей уже построено.
 */
export const TREE_COSTS: readonly Readonly<Record<string, number>>[] = [
  { s: 20, w: 10 }, { w: 8 }, { w: 8 }, { w: 8 }, { w: 6 }, { w: 6 }, { w: 4 }, { w: 30, i: 6 }, { w: 15, s: 10, i: 8, f: 6 }, { i: 4, f: 4 },
];
export const BRANCH_SLOTS = [6, 5, 4] as const;
export const TREE_DONE = TREE_COSTS.length;
/** Сколько частей должно стоять, чтобы были нижние ветви, лестница и всё убранство. */
export const TREE_BRANCHES = 4;
export const TREE_LADDER = 8;
export const TREE_TRIMMED = 9;
/** Верхняя ступень лестницы: под самой звездой. */
export const LADDER_TOP = 4;
/** Сдача ресурсов с платформы: порция за раз, пауза между порциями и пауза на достройку части. */
export const FEED = { chunk: 5, everyMs: 350, buildMs: 1400 } as const;
export const ORNAMENTS = 24; // 4 формы по 6 цветов
export const DECOR_COST = [4, 2, 6, 3, 3] as const; // гирлянда, венок, ёлочка, подарки, фонарь: дерево
export const DECOR_MAX = 60;
export const SNOWMEN_MAX = 12;
export const SNOWMAN_PARTS = 6;
export const SNOW_MAX = 5;
/** Сколько один строитель тратит на следующую часть снеговика; вдвоём - вдвое быстрее. */
export const PART_MS = 1400;
/** Дальность броска, ширина попадания и помощь прицелу (радианы). */
export const THROW = { range: 340, width: 46, aim: 0.35, cooldownMs: 900 } as const;

export type HeldKind = 0 | 1; // пусто, игрушка

export interface Tree {
  /** Версия набора этапов: без неё это старое сохранение. */
  v: 2;
  stage: number;
  have: Record<string, number>;
  orn: number[][];
  litAt: number;
}

export interface PersistedWinter extends FestiveSaved {
  tree?: Omit<Tree, 'v'> & { v?: number };
  decor?: number[][];
  /** Тронутые ели: [номер, осталось ударов, мс до отрастания]. */
  firs?: number[][];
  men?: number[][];
  rec?: Record<string, number>;
  /** Рекорды лыжных трасс: `трасса:uid` -> мс. */
  ski?: Record<string, number>;
  next?: number;
}

export interface WinterPlayer {
  uid: string;
  x: number;
  y: number;
  ang: number;
  pw: number;
  online: boolean;
  speedMul: number;
  /** Свободны ли руки и ноги: на земле, не в лодке, не у штурвала, не на ковре. */
  free: boolean;
}

export interface WinterHost extends FestiveRoomHost {
  time: () => number;
  wallNow: () => number;
  player: (slot: number) => WinterPlayer | undefined;
  count: () => number;
  move: (slot: number, x: number, y: number) => void;
  emit: (...e: (string | number)[]) => void;
  dirty: () => void;
  /** Сколько ресурса лежит в рюкзаке. */
  carried: (slot: number, code: string) => number;
  /** Забрать из рюкзака (не из склада). */
  unload: (slot: number, code: string, n: number) => void;
  spend: (slot: number, cost: [string, number][]) => boolean;
  /** Можно ли поставить украшение (не дорога, не здание, не ресурс, не сюжетный объект). */
  spotOk: (x: number, y: number) => boolean;
  /** Можно ли слепить здесь снеговика: не в здании, не на воде, дороге или стройке. */
  manSpotOk: (x: number, y: number) => boolean;
  walkChanged: () => void;
}

interface Status {
  level: number;
  held: HeldKind;
  variant: number;
  ski: boolean;
  vx: number;
  vy: number;
  snow: number;
  snowAt: number;
  ballAt: number;
  /** Держит снежок, готовый к броску. */
  hold: boolean;
  /** Какой снеговик лепит (0 - никакой) и откуда: отошёл - работа остановилась. */
  build: number;
  bx: number;
  by: number;
  /** Заезд по трассе: номер, следующие ворота, время старта (в гонке - чуть в будущем). */
  run: { route: number; next: number; at: number } | null;
  /** В каких стартовых воротах стоит (-1 - ни в каких). */
  gate: number;
}

interface Sled {
  rider: number;
  /** 0 у подножия, 1 поднимается, 2 на вершине, 3 спуск. */
  phase: 0 | 1 | 2 | 3;
  s: number;
  u: number;
  v: number;
  at: number;
}

export type WinterResult = 'ok' | 'bad' | 'far' | 'poor' | 'closed' | 'busy' | 'cap' | 'held' | 'cooldown' | 'spot';

// ---------------------------------------------------------------- трасса и высота

/** Сглаженная ломаная (Catmull-Rom) с длиной от начала. */
function spline(P: readonly (readonly [number, number])[]) {
  const out: { x: number; y: number; s: number }[] = [];
  let s = 0;
  for (let i = 0; i + 1 < P.length; i++) {
    const [p0, p1, p2, p3] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
    for (let k = i ? 1 : 0; k <= 12; k++) {
      const t = k / 12;
      const at = (c: 0 | 1) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t);
      const x = at(0);
      const y = at(1);
      const last = out[out.length - 1];
      if (last) s += Math.hypot(x - last.x, y - last.y);
      out.push({ x, y, s });
    }
  }
  return out;
}

/** Спуск на санях, считается один раз. */
const TRACK = spline(TRACK_POINTS);
export const TRACK_LENGTH = TRACK[TRACK.length - 1].s;

/** Ворота трассы по порядку: старт, промежуточные через равные отрезки, финиш. */
export const SKI_GATES: readonly (readonly (readonly [number, number])[])[] = SKI_ROUTES.map((route) => {
  const line = spline(route);
  const end = line[line.length - 1];
  const out: [number, number][] = [[line[0].x, line[0].y]];
  let mark = SKI_GATE.step as number;
  for (const p of line) {
    if (p.s < mark || end.s - p.s < SKI_GATE.step / 2) continue;
    out.push([Math.round(p.x), Math.round(p.y)]);
    mark += SKI_GATE.step;
  }
  out.push([end.x, end.y]);
  return out;
});

/** Точка трассы на расстоянии `s` и единичное направление вниз. */
export function trackAt(s: number): { x: number; y: number; dx: number; dy: number } {
  const c = Math.max(0, Math.min(TRACK_LENGTH, s));
  let i = 1;
  while (i < TRACK.length - 1 && TRACK[i].s < c) i++;
  const a = TRACK[i - 1];
  const b = TRACK[i];
  const len = b.s - a.s || 1;
  const k = (c - a.s) / len;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len };
}

export const inValley = (x: number, y: number) => x < -180 && x >= VALLEY.rect.x0 - 40 && y >= VALLEY.rect.y0 - 40 && y <= VALLEY.rect.y1 + 40;

export function heightAt(x: number, y: number): number {
  if (!inValley(x, y)) return 0;
  const k = 1 - Math.hypot(x - MOUNTAIN.x, y - MOUNTAIN.y) / MOUNTAIN.r;
  let h = k > 0 ? MOUNTAIN.h * Math.pow(k, 1.3) : 0;
  for (const [hx, hy, r, top] of HILLS) {
    const u = 1 - ((x - hx) ** 2 + (y - hy) ** 2) / (r * r);
    if (u > 0) h += top * u * u;
  }
  return h;
}

const near = (p: { x: number; y: number }, x: number, y: number, r: number) => Math.hypot(p.x - x, p.y - y) <= r;
const emptyTree = (): Tree => ({ v: 2, stage: 0, have: {}, orn: [], litAt: 0 });

/**
 * Старые этапы (0 основание, 1 ель, 2 лестница, 3 игрушки, 4..9 украшение, 10 готово) -> части.
 * Построенное и сданное остаётся: дерево на ель раскладывается по стволу и веткам.
 */
function migrateTree(t: NonNullable<PersistedWinter['tree']>): Tree {
  const old = Math.max(0, t.stage | 0);
  const out: Tree = { v: 2, stage: t.v === 2 ? Math.min(TREE_DONE, old) : [0, 1, 7, TREE_LADDER, 9, 9, 9, 9, 9, 9, TREE_DONE][Math.min(10, old)], have: { ...t.have }, orn: (t.orn ?? []).map((o) => [...o]), litAt: t.litAt || 0 };
  if (t.v === 2) return out;
  if (old === 1) {
    let wood = t.have?.w ?? 0;
    while (out.stage < 7 && wood >= TREE_COSTS[out.stage].w) wood -= TREE_COSTS[out.stage++].w;
    out.have = wood > 0 ? { w: wood } : {};
  } else if (old >= 4) out.have = {};
  return out;
}
/** Радиус ствола ели на единицу размера: сквозь стоящую ель не пройти. */
export const FIR_TRUNK = 13;

export class Winter {
  flags = 0;
  tree = emptyTree();
  decor: number[][] = [];
  men: number[][] = [];
  records: Record<string, number> = {};
  /** Тронутые топором ели: сколько ударов осталось и когда отрастёт. Целых в списке нет. */
  private firs = new Map<number, { left: number; at: number }>();
  skiRecords: Record<string, number> = {};
  private next = 1;
  /** Когда слот сдаст следующую порцию и когда стройка примет новые ресурсы. */
  private feedAt: number[] = [];
  private buildAt = 0;
  /** Накопленное время работы над снеговиком, по его id. */
  private work = new Map<number, number>();
  private status = new Map<string, Status>();
  private sleds: Sled[] = SLED_BASES.map(() => ({ rider: -1, phase: 0, s: 0, u: 0, v: 0, at: 0 }));

  /** Ярмарка, сани и сияние. */
  readonly festive: Festive;

  constructor(private readonly host: WinterHost) {
    this.festive = new Festive({
      open: () => host.open(),
      clock: () => host.clock(),
      seed: () => host.seed(),
      sleighClear: (x, y) => host.sleighClear(x, y),
      carry: (slot, cargo, put, room) => host.carry(slot, cargo, put, room),
      time: () => host.time(),
      count: () => host.count(),
      player: (slot) => host.player(slot),
      move: (slot, x, y) => host.move(slot, x, y),
      spend: (slot, cost) => host.spend(slot, cost),
      emit: (...e) => host.emit(...e),
      dirty: () => host.dirty(),
      on: (f) => this.on(f),
      changed: (save) => this.changed(save),
      snowmen: () => this.men,
      busy: (slot) => this.sledOf(slot) >= 0 || this.st(host.player(slot)!.uid).level > 0,
      calm: (slot) => {
        const s = this.st(host.player(slot)!.uid);
        s.ski = s.hold = false;
        s.build = 0;
        s.run = null;
      },
    });
  }

  load(saved: PersistedWinter | undefined) {
    if (!saved) return;
    if (saved.tree) this.tree = migrateTree(saved.tree);
    this.decor = (saved.decor ?? []).map((d) => [...d]);
    this.men = (saved.men ?? []).map((d) => [...d]).filter((m) => m[3] > 0);
    this.records = { ...saved.rec };
    this.skiRecords = { ...saved.ski };
    for (const [i, left, ms] of saved.firs ?? []) if (FIRS[i]) this.firs.set(i, { left: Math.max(0, left | 0), at: this.host.time() + Math.max(1, ms) });
    this.festive.load(saved);
    // то, что стояло там, где теперь ярмарка, отодвигаем от прилавков
    for (const [list, i] of [[this.decor, 2], [this.men, 1]] as const)
      for (const q of list) if (inFair(q[i], q[i + 1])) [q[i], q[i + 1]] = [q[i] + 60, q[i + 1] + 60];
    // украшения и снеговики, оказавшиеся на площади, отодвигаются за её край
    for (const [list, i] of [[this.decor, 2], [this.men, 1]] as const)
      for (const q of list) {
        if (!inPlaza(q[i], q[i + 1], 5)) continue;
        const a = Math.atan2(q[i + 1] - TREE.y, q[i] - TREE.x);
        q[i] = Math.round(TREE.x + Math.cos(a) * (PLAZA_R + 15));
        q[i + 1] = Math.round(TREE.y + Math.sin(a) * (PLAZA_R + 15));
      }
    this.next = saved.next ?? 1 + Math.max(0, ...this.decor.map((d) => d[0]), ...this.men.map((d) => d[0]));
  }

  serialize(): PersistedWinter | undefined {
    const t = this.tree;
    const used = t.stage > 0 || Object.keys(t.have).length > 0;
    const festive = this.festive.serialize();
    if (!used && !this.firs.size && !this.decor.length && !this.men.length && !Object.keys(this.records).length && !Object.keys(this.skiRecords).length && !Object.keys(festive).length) return undefined;
    return {
      tree: used ? { v: t.v, stage: t.stage, have: { ...t.have }, orn: t.orn.map((o) => [...o]), litAt: t.litAt } : undefined,
      decor: this.decor.length ? this.decor.map((d) => [...d]) : undefined,
      men: this.men.length ? this.men.map((d) => [...d]) : undefined,
      rec: Object.keys(this.records).length ? { ...this.records } : undefined,
      ski: Object.keys(this.skiRecords).length ? { ...this.skiRecords } : undefined,
      firs: this.firs.size ? [...this.firs].map(([i, q]) => [i, q.left, Math.max(1, Math.round(q.at - this.host.time()))]) : undefined,
      next: this.next,
      ...festive,
    };
  }

  on(f: WinterFeature): boolean {
    return (this.flags & winterBit(f)) !== 0;
  }

  private st(uid: string): Status {
    let s = this.status.get(uid);
    if (!s) this.status.set(uid, (s = { level: 0, held: 0, variant: 0, ski: false, vx: 0, vy: 0, snow: 0, snowAt: -1e9, ballAt: -1e9, hold: false, build: 0, bx: 0, by: 0, run: null, gate: -1 }));
    return s;
  }

  view() {
    const players = Array.from({ length: this.host.count() }, (_, i) => {
      const p = this.host.player(i)!;
      const s = this.st(p.uid);
      const run = s.run;
      return [
        s.level, s.held, s.variant, s.ski ? 1 : 0, s.snow, this.records[p.uid] ?? 0, s.hold ? 1 : 0, s.build,
        run ? run.route + 1 : 0, run ? Math.round(this.host.time() - run.at) : 0, run?.next ?? 0,
        ...SKI_ROUTES.map((_, r) => this.skiRecords[`${r}:${p.uid}`] ?? 0),
      ];
    });
    return { f: this.flags, x: [...this.firs].map(([i, q]) => [i, q.left]), t: this.tree, d: this.decor, m: this.men, s: this.sleds.map((q) => [q.rider, q.phase, q.phase === 3 ? Math.round(this.host.time() - q.at) : 0]), p: players, ...this.festive.view() };
  }

  private changed(save = true) {
    if (save) this.host.dirty();
    this.host.emit('Xa', JSON.stringify(this.view()));
  }

  /** Настройки сезона сменились: всё, что стало недоступно, безопасно завершается. */
  apply(flags: number) {
    if (flags === this.flags) return;
    const wasValley = this.on('valley');
    this.flags = flags;
    for (let i = 0; i < this.host.count(); i++) {
      const p = this.host.player(i)!;
      const s = this.st(p.uid);
      if (!this.on('tree')) {
        s.level = 0;
        s.held = 0;
      }
      if (!this.on('rides')) s.ski = false;
      if (!this.on('rides') || !this.on('valley')) s.run = null;
      if (!this.on('snowmen')) {
        s.snow = 0;
        s.hold = false;
        s.build = 0;
      }
    }
    for (let i = 0; i < this.sleds.length; i++) if (!this.on('rides') || !this.on('valley')) this.release(i);
    this.festive.apply();
    this.host.walkChanged();
    if (wasValley && !this.on('valley')) for (let i = 0; i < this.host.count(); i++) {
      const p = this.host.player(i)!;
      if (inValley(p.x, p.y)) this.host.move(i, VALLEY_HOME[0], VALLEY_HOME[1]);
    }
    this.changed(false);
  }

  private sledOf(slot: number) {
    return this.sleds.findIndex((q) => q.rider === slot);
  }

  /** Овечка на лестнице или в санях: обычное движение и нападения на неё не действуют. */
  holds(slot: number): boolean {
    const p = this.host.player(slot);
    return !!p && (this.st(p.uid).level > 0 || this.sledOf(slot) >= 0 || this.festive.sleigh.rider === slot);
  }

  skiing(slot: number): boolean {
    const p = this.host.player(slot);
    return !!p && this.st(p.uid).ski;
  }

  /** Сани освобождаются и возвращаются к подножию; ездок сходит рядом. */
  private release(i: number) {
    const q = this.sleds[i];
    const slot = q.rider;
    if (slot < 0) return;
    q.rider = -1;
    q.phase = 0;
    q.v = q.u = q.s = 0;
    const [x, y] = SLED_BASES[i];
    this.host.move(slot, x + 46, y);
  }

  onOffline(slot: number) {
    const p = this.host.player(slot);
    if (!p) return;
    const s = this.st(p.uid);
    const i = this.sledOf(slot);
    if (i >= 0) this.release(i);
    this.festive.onOffline(slot);
    if (s.level || s.held || s.ski || s.hold || s.build || i >= 0) {
      s.hold = false;
      s.build = 0;
      s.level = 0;
      s.held = 0;
      s.ski = false;
      s.run = null;
      s.vx = s.vy = 0;
      this.changed(false);
    }
  }

  /** Лыжи: разгон, накат и уклон горы. Возвращает новую точку до проверки границ. */
  skiStep(slot: number, speed: number, dt: number): [number, number] {
    const p = this.host.player(slot)!;
    const s = this.st(p.uid);
    const sec = dt / 1000;
    // перед стартом гонки лыжи стоят
    if (s.run && this.host.time() < s.run.at) {
      s.vx = s.vy = 0;
      return [p.x, p.y];
    }
    const top = speed * SKI.speed;
    // ввод против хода - торможение «плугом»
    const braking = p.pw > 0 && Math.cos(p.ang) * s.vx + Math.sin(p.ang) * s.vy < -0.3 * Math.hypot(s.vx, s.vy);
    const k = Math.min(1, sec * (braking ? SKI.brake : p.pw > 0 ? SKI.grip : SKI.glide));
    s.vx += (Math.cos(p.ang) * top * p.pw - s.vx) * k;
    s.vy += (Math.sin(p.ang) * top * p.pw - s.vy) * k;
    if (inValley(p.x, p.y)) {
      s.vx -= ((heightAt(p.x + 8, p.y) - heightAt(p.x - 8, p.y)) / 16) * SKI.slope * sec;
      s.vy -= ((heightAt(p.x, p.y + 8) - heightAt(p.x, p.y - 8)) / 16) * SKI.slope * sec;
    }
    const v = Math.hypot(s.vx, s.vy);
    if (v > speed * SKI.max) {
      s.vx *= (speed * SKI.max) / v;
      s.vy *= (speed * SKI.max) / v;
    } else if (v < 6 && !p.pw) s.vx = s.vy = 0;
    return [p.x + s.vx * sec, p.y + s.vy * sec];
  }

  /** Лепка идёт сама, пока строитель стоит рядом; части добавляются по одной. */
  private build(dt: number) {
    const crews = new Map<number, Status[]>();
    let stopped = false;
    for (let i = 0; i < this.host.count(); i++) {
      const p = this.host.player(i)!;
      const s = this.st(p.uid);
      if (!s.build) continue;
      const man = this.men.find((m) => m[0] === s.build);
      if (!man || man[3] >= SNOWMAN_PARTS || !p.online || !p.free || this.holds(i) || Math.hypot(p.x - s.bx, p.y - s.by) > 40) {
        s.build = 0;
        stopped = true;
        continue;
      }
      const crew = crews.get(man[0]);
      if (crew) crew.push(s);
      else crews.set(man[0], [s]);
    }
    let grown = false;
    for (const [id, crew] of crews) {
      const man = this.men.find((m) => m[0] === id)!;
      const ms = (this.work.get(id) ?? 0) + dt * crew.length;
      if (ms < PART_MS) {
        this.work.set(id, ms);
        continue;
      }
      this.work.delete(id);
      man[3]++;
      grown = true;
      if (man[3] >= SNOWMAN_PARTS) for (const s of crew) s.build = 0;
    }
    // брошенный до первого кома снеговик не остаётся пустым местом
    if (stopped) this.men = this.men.filter((m) => m[3] > 0 || crews.has(m[0]));
    if (grown || stopped) this.changed(grown);
  }

  /** Лыжные заезды: старт в воротах, ворота по порядку (между ними езжай как хочешь), финиш и рекорд. */
  private runs() {
    if (!this.on('valley') || !this.on('rides')) return;
    for (let i = 0; i < this.host.count(); i++) {
      const p = this.host.player(i)!;
      const s = this.st(p.uid);
      if (!s.ski || !p.online) continue;
      const gate = SKI_GATES.findIndex((g) => near(p, g[0][0], g[0][1], SKI_GATE.start));
      const entered = gate >= 0 && gate !== s.gate;
      s.gate = gate;
      const now = this.host.time();
      if (entered && !(s.run && now < s.run.at)) {
        s.run = { route: gate, next: 1, at: now };
        this.changed(false);
        continue;
      }
      const run = s.run;
      if (!run || now < run.at) continue;
      if (now - run.at > SKI_GATE.maxMs) {
        s.run = null;
        this.changed(false);
        continue;
      }
      const gates = SKI_GATES[run.route];
      const last = run.next === gates.length - 1;
      const [x, y] = gates[run.next];
      if (!near(p, x, y, last ? SKI_GATE.finish : SKI_GATE.check)) continue;
      if (!last) {
        run.next++;
        this.changed(false);
        continue;
      }
      const ms = Math.round(now - run.at);
      const key = `${run.route}:${p.uid}`;
      if (!this.skiRecords[key] || ms < this.skiRecords[key]) this.skiRecords[key] = ms;
      this.host.emit('Xf', i, run.route, ms, this.skiRecords[key]);
      s.run = null;
      this.changed();
    }
  }

  /** Гонка с напарником: оба на лыжах у одного старта, общий отсчёт. */
  private race(slot: number, route: number): WinterResult {
    const gate = SKI_GATES[route]?.[0];
    if (!gate || !this.on('valley') || !this.on('rides')) return 'bad';
    const crew: Status[] = [];
    for (let i = 0; i < this.host.count(); i++) {
      const p = this.host.player(i)!;
      const s = this.st(p.uid);
      const ready = p.online && s.ski && near(p, gate[0], gate[1], SKI_GATE.raceReach);
      if (ready) crew.push(s);
      else if (i === slot) return 'far';
    }
    if (crew.length < 2) return 'far';
    const at = this.host.time() + SKI_GATE.countMs;
    for (const s of crew) {
      s.run = { route, next: 1, at };
      s.gate = route;
      s.vx = s.vy = 0;
    }
    this.changed(false);
    return 'ok';
  }

  /** Овечка на платформе сама отдаёт из рюкзака то, чего не хватает текущей части. */
  private feed() {
    const t = this.tree;
    const now = this.host.time();
    if (!this.on('tree') || now < this.buildAt) return;
    for (let i = 0; i < this.host.count() && t.stage < TREE_DONE; i++) {
      const p = this.host.player(i)!;
      if (!p.online || !p.free || this.holds(i) || now < (this.feedAt[i] ?? 0) || !near(p, TREE.x, TREE.y, PLAZA_R)) continue;
      const cost = Object.entries(TREE_COSTS[t.stage]);
      for (const [code, need] of cost) {
        const n = Math.min(FEED.chunk, need - (t.have[code] ?? 0), this.host.carried(i, code));
        if (n <= 0) continue;
        this.host.unload(i, code, n);
        t.have[code] = (t.have[code] ?? 0) + n;
        this.feedAt[i] = now + FEED.everyMs;
        this.host.emit('Xt', i, code, n);
        const built = cost.every(([c, m]) => (t.have[c] ?? 0) >= m);
        if (built) this.advance(i);
        this.changed();
        if (built) return;
        break;
      }
    }
  }

  /** Ближайшая стоящая ель в пределах удара топором; -1 - рядом нет. */
  firNear(x: number, y: number, range: number): number {
    let best = -1;
    let bestD = range;
    for (let i = 0; i < FIRS.length; i++) {
      const [fx, fy, size] = FIRS[i];
      if (Math.abs(fx - x) > range + 40 || Math.abs(fy - y) > range + 40 || this.firs.get(i)?.left === 0) continue;
      const d = Math.hypot(fx - x, fy - y) - (FIR_TRUNK * size) / 100;
      if (d < bestD) [bestD, best] = [d, i];
    }
    return best;
  }

  /** Удар по ели: запас и срок отрастания те же, что у деревьев королевства. */
  chop(slot: number, i: number, hits: number, regrowMs: number) {
    const q = this.firs.get(i) ?? { left: hits, at: 0 };
    q.left = Math.max(0, q.left - 1);
    q.at = this.host.time() + regrowMs;
    this.firs.set(i, q);
    this.host.emit('Xi', slot, i, q.left);
    this.changed();
  }

  /** Вытолкнуть точку из стволов стоящих елей. */
  firPush(x: number, y: number): [number, number] {
    for (let i = 0; i < FIRS.length; i++) {
      const [fx, fy, size] = FIRS[i];
      const r = (FIR_TRUNK * size) / 100;
      if (Math.abs(fx - x) >= r || Math.abs(fy - y) >= r || this.firs.get(i)?.left === 0) continue;
      const d = Math.hypot(x - fx, y - fy) || 1;
      if (d < r) [x, y] = [fx + ((x - fx) / d) * r, fy + ((y - fy) / d) * r];
    }
    return [x, y];
  }

  private regrow() {
    let grown = false;
    for (const [i, q] of this.firs) {
      if (this.host.time() < q.at) continue;
      this.firs.delete(i);
      grown = true;
    }
    if (grown) this.changed();
  }

  step(dt: number) {
    this.regrow();
    this.feed();
    this.build(dt);
    this.runs();
    this.festive.step(dt);
    for (let i = 0; i < this.sleds.length; i++) {
      const q = this.sleds[i];
      if (q.rider < 0) continue;
      const p = this.host.player(q.rider);
      if (!p || !p.online) {
        this.release(i);
        this.changed(false);
        continue;
      }
      const sec = dt / 1000;
      if (q.phase === 1) {
        const k = Math.min(1, (this.host.time() - q.at) / SLED.haulMs);
        q.s = TRACK_LENGTH * (1 - k);
        if (k >= 1) {
          q.phase = 2;
          this.changed(false);
        }
      } else if (q.phase === 3) {
        const a = trackAt(q.s);
        const b = trackAt(q.s + 40);
        // ввод раскладывается вдоль трассы (назад - тормоз) и поперёк неё (руль)
        const ix = Math.cos(p.ang) * p.pw;
        const iy = Math.sin(p.ang) * p.pw;
        const along = ix * a.dx + iy * a.dy;
        const side = -ix * a.dy + iy * a.dx;
        q.v += (SLED.slope - SLED.drag * q.v - (along < -0.4 ? SLED.brake : 0)) * sec;
        q.v = Math.max(0, Math.min(SLED.max, q.v));
        const turn = a.dx * b.dy - a.dy * b.dx; // куда заворачивает трасса
        q.u += (side * SLED.steer - turn * q.v * SLED.drift * 6) * sec;
        if (Math.abs(q.u) > SLED.half) {
          q.u = Math.sign(q.u) * SLED.half;
          q.v *= Math.pow(0.55, sec); // задел сугроб
        }
        q.s += q.v * sec;
        if (q.s >= TRACK_LENGTH) {
          const ms = Math.round(this.host.time() - q.at);
          const best = this.records[p.uid];
          if (!best || ms < best) this.records[p.uid] = ms;
          this.host.emit('Xe', q.rider, ms, this.records[p.uid]);
          this.release(i);
          this.changed();
          continue;
        }
      }
      if (q.phase === 0) continue;
      const at = trackAt(q.s);
      this.host.move(q.rider, at.x - at.dy * q.u, at.y + at.dx * q.u);
      p.ang = Math.atan2(at.dy, at.dx);
    }
  }

  // ---------------------------------------------------------------- действия

  act(slot: number, op: unknown, arg?: unknown): WinterResult {
    const p = this.host.player(slot);
    if (!p || !p.online || typeof op !== 'string') return 'bad';
    const n = typeof arg === 'number' && Number.isInteger(arg) ? arg : -1;
    switch (op) {
      case 'take': return this.take(p, n);
      case 'put': return this.put(p, n);
      case 'drop': return this.drop(p);
      case 'climb': return this.climb(slot, p, n);
      case 'hand': return this.hand(slot, p);
      case 'ski': return this.ski(slot, p);
      case 'race': return this.race(slot, n);
      case 'sled': case 'haul': case 'go': case 'off': return this.sled(slot, p, op, n);
      case 'snow': return this.snow(slot, p);
      case 'ball': return this.ball(slot, p, arg);
      case 'hold': return this.holdBall(slot, p, n);
      case 'man': return this.snowman(slot, p, n);
      case 'deco': return this.decorate(slot, p, n);
      case 'undeco': return this.undecorate(p);
      case 'buy': case 'gift': case 'dress': case 'sleigh': return this.festive.act(slot, op, arg);
      default: return 'bad';
    }
  }

  private advance(slot: number) {
    const t = this.tree;
    t.stage++;
    t.have = {};
    this.buildAt = this.host.time() + FEED.buildMs;
    this.host.emit('Xd', t.stage);
    if (t.stage < TREE_DONE) return;
    t.litAt = this.host.wallNow();
    this.host.emit('Xc', slot);
  }

  /** Игрушки - по желанию: вешаются на построенные ветви, пока ель не убрана целиком. */
  private take(p: WinterPlayer, variant: number): WinterResult {
    const t = this.tree;
    const s = this.st(p.uid);
    if (!this.on('tree') || !p.free || s.level > 0 || t.stage < TREE_BRANCHES || t.stage >= TREE_TRIMMED) return 'bad';
    if (!near(p, TREE.x, TREE.y, TREE.reach)) return 'far';
    if (s.held) return 'held';
    s.held = 1;
    s.hold = false;
    s.variant = Math.max(0, Math.min(ORNAMENTS - 1, variant));
    this.changed(false);
    return 'ok';
  }

  private put(p: WinterPlayer, place: number): WinterResult {
    const t = this.tree;
    const s = this.st(p.uid);
    if (!this.on('tree') || !s.held) return 'bad';
    if (!s.level && !near(p, TREE.x, TREE.y, TREE.reach)) return 'far';
    const level = s.level;
    if (level > 2 || t.stage < TREE_BRANCHES + level || t.stage >= TREE_TRIMMED) return 'closed';
    if (place < 0 || place >= BRANCH_SLOTS[level]) return 'bad';
    if (t.orn.some((o) => o[0] === level && o[1] === place)) return 'busy';
    t.orn.push([level, place, s.variant]);
    s.held = 0;
    this.changed();
    return 'ok';
  }

  private drop(p: WinterPlayer): WinterResult {
    const s = this.st(p.uid);
    if (!s.held) return 'bad';
    s.held = 0;
    this.changed(false);
    return 'ok';
  }

  private climb(slot: number, p: WinterPlayer, dir: number): WinterResult {
    const s = this.st(p.uid);
    if (dir !== 1 && dir !== -1) return 'bad';
    if (!this.on('tree') || this.tree.stage < TREE_LADDER) return 'closed';
    if (!s.level) {
      if (dir < 0 || !p.free || s.ski || this.sledOf(slot) >= 0 || this.festive.sleigh.involved(slot)) return 'bad';
      if (!near(p, TREE.ladder[0], TREE.ladder[1], TREE.ladderReach)) return 'far';
    }
    const level = s.level + dir;
    if (level < 0 || level > LADDER_TOP) return 'bad';
    s.level = level;
    s.hold = false;
    this.host.move(slot, TREE.ladder[0], TREE.ladder[1]);
    this.changed(false);
    return 'ok';
  }

  /** Снизу передать украшение напарнику на лестнице. */
  private hand(slot: number, p: WinterPlayer): WinterResult {
    const s = this.st(p.uid);
    if (!s.held || s.level) return 'bad';
    if (!near(p, TREE.ladder[0], TREE.ladder[1], TREE.ladderReach * 1.6)) return 'far';
    for (let i = 0; i < this.host.count(); i++) {
      const q = this.host.player(i)!;
      const other = this.st(q.uid);
      if (i === slot || !q.online || !other.level || other.held) continue;
      other.held = s.held;
      other.variant = s.variant;
      s.held = 0;
      this.changed(false);
      return 'ok';
    }
    return 'bad';
  }

  private ski(slot: number, p: WinterPlayer): WinterResult {
    const s = this.st(p.uid);
    if (!s.ski && (!this.on('rides') || !p.free || s.level || this.sledOf(slot) >= 0 || this.festive.sleigh.involved(slot))) return 'bad';
    s.ski = !s.ski;
    s.vx = s.vy = 0;
    s.run = null;
    s.gate = -1;
    this.changed(false);
    return 'ok';
  }

  private sled(slot: number, p: WinterPlayer, op: string, id: number): WinterResult {
    const mine = this.sledOf(slot);
    if (op === 'sled') {
      const s = this.st(p.uid);
      const q = this.sleds[id];
      if (!q || !this.on('rides') || !this.on('valley') || mine >= 0 || !p.free || s.level || this.festive.sleigh.involved(slot)) return 'bad';
      if (q.rider >= 0) return 'busy';
      const [x, y] = SLED_BASES[id];
      if (!near(p, x, y, SLED.reach)) return 'far';
      s.ski = false;
      s.run = null;
      s.held = 0;
      s.hold = false;
      q.rider = slot;
      q.phase = 0;
      this.host.move(slot, x, y);
    } else if (mine < 0) return 'bad';
    else if (op === 'off') this.release(mine);
    else {
      const q = this.sleds[mine];
      if (op === 'haul' && q.phase === 0) {
        q.phase = 1;
        q.at = this.host.time();
        q.s = TRACK_LENGTH;
      } else if (op === 'go' && q.phase === 2) {
        q.phase = 3;
        q.at = this.host.time();
        q.s = q.u = 0;
        q.v = 60;
      } else return 'bad';
    }
    this.changed(false);
    return 'ok';
  }

  private snow(slot: number, p: WinterPlayer): WinterResult {
    const s = this.st(p.uid);
    if (!this.on('snowmen') || !p.free || this.holds(slot)) return 'bad';
    if (s.snow >= SNOW_MAX) return 'cap';
    if (this.host.time() - s.snowAt < 600) return 'cooldown';
    s.snowAt = this.host.time();
    s.snow++;
    s.build = 0;
    this.host.emit('Xs', slot);
    this.changed(false);
    return 'ok';
  }

  /** Взять снежок в копытца (1) или убрать (0). */
  private holdBall(slot: number, p: WinterPlayer, on: number): WinterResult {
    const s = this.st(p.uid);
    if (on !== 1) {
      if (!s.hold) return 'ok';
      s.hold = false;
    } else {
      if (!this.on('snowmen') || !s.snow || !p.free || this.holds(slot) || s.held) return 'bad';
      s.hold = true;
      s.build = 0;
    }
    this.changed(false);
    return 'ok';
  }

  /**
   * Бросок в сторону `arg` (радианы * 1000). Летит по прямой; в напарника - если он на линии или рядом с ней.
   * Только веселье: ни урона, ни остановки.
   */
  private ball(slot: number, p: WinterPlayer, arg: unknown): WinterResult {
    const s = this.st(p.uid);
    if (!this.on('snowmen') || !s.hold || !s.snow || !p.free) return 'bad';
    if (this.host.time() - s.ballAt < THROW.cooldownMs) return 'cooldown';
    const ang = typeof arg === 'number' && Number.isFinite(arg) && Math.abs(arg) <= 7000 ? arg / 1000 : p.ang;
    let target = -1;
    let x = p.x + Math.cos(ang) * THROW.range;
    let y = p.y + Math.sin(ang) * THROW.range;
    let best: number = THROW.range;
    for (let i = 0; i < this.host.count(); i++) {
      const q = this.host.player(i)!;
      if (i === slot || !q.online) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      const off = Math.atan2(Math.sin(Math.atan2(q.y - p.y, q.x - p.x) - ang), Math.cos(Math.atan2(q.y - p.y, q.x - p.x) - ang));
      const onLine = Math.cos(off) > 0 && Math.abs(Math.sin(off) * d) < THROW.width;
      if (d > best || !(onLine || Math.abs(off) < THROW.aim)) continue;
      best = d;
      target = i;
      x = q.x;
      y = q.y;
    }
    s.ballAt = this.host.time();
    s.snow--;
    if (!s.snow) s.hold = false;
    this.host.emit('Xb', slot, Math.round(p.x), Math.round(p.y), Math.round(x), Math.round(y), target);
    this.changed(false);
    return 'ok';
  }

  private ahead(p: WinterPlayer, d: number): [number, number] {
    return [Math.round(p.x + Math.cos(p.ang) * d), Math.round(p.y + Math.sin(p.ang) * d)];
  }

  private placeOk(x: number, y: number, gap: number, man = false): boolean {
    if (near({ x, y }, TREE.x, TREE.y, TREE.reach - 40)) return false;
    if ([...this.decor.map((d) => [d[2], d[3]]), ...this.men.map((m) => [m[1], m[2]])].some(([dx, dy]) => Math.hypot(dx - x, dy - y) < gap)) return false;
    if (inValley(x, y)) return !SLED_BASES.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 90) && !TRACK.some((q) => Math.hypot(q.x - x, q.y - y) < SLED.half + 30);
    return man ? this.host.manSpotOk(x, y) : this.host.spotOk(x, y);
  }

  /** `man`: взяться за недостроенного снеговика рядом (вместе - быстрее) или начать нового перед собой. Снежки не тратятся. */
  private snowman(slot: number, p: WinterPlayer, variant: number): WinterResult {
    const s = this.st(p.uid);
    if (!this.on('snowmen') || !p.free || this.holds(slot)) return 'bad';
    if (s.build) return 'ok';
    let man = this.men.find((m) => m[3] < SNOWMAN_PARTS && near(p, m[1], m[2], 120));
    if (!man) {
      if (this.men.length >= SNOWMEN_MAX) return 'cap';
      const [x, y] = this.ahead(p, 70);
      if (!this.placeOk(x, y, 60, true)) return 'spot';
      man = [this.next++, x, y, 0, variant >= 0 && variant < 4 ? variant : 0];
      this.men.push(man);
    }
    s.build = man[0];
    s.hold = false;
    s.bx = p.x;
    s.by = p.y;
    this.changed(false);
    return 'ok';
  }

  private decorate(slot: number, p: WinterPlayer, type: number): WinterResult {
    const item = DECOR_ITEM[type];
    // купленное на ярмарке ставится без дерева; игрушка и звезда бывают только оттуда
    const owned = item !== undefined && this.on('fair') && this.festive.has(p.uid, item) > 0;
    if (!this.on('decor') || !p.free || this.holds(slot) || type < 0 || (type >= DECOR_COST.length && !owned)) return 'bad';
    if (this.decor.length >= DECOR_MAX) return 'cap';
    const [x, y] = this.ahead(p, 80);
    if (!this.placeOk(x, y, 56)) return 'closed';
    if (owned) this.festive.add(p.uid, item, -1);
    else if (!this.host.spend(slot, [['w', DECOR_COST[type]]])) return 'poor';
    this.decor.push([this.next++, type, x, y]);
    this.changed();
    return 'ok';
  }

  private undecorate(p: WinterPlayer): WinterResult {
    if (!this.on('decor') && !this.on('snowmen')) return 'bad';
    const list: { from: number[][]; i: number; d: number }[] = [];
    if (this.on('decor')) this.decor.forEach((q, i) => list.push({ from: this.decor, i, d: Math.hypot(q[2] - p.x, q[3] - p.y) }));
    if (this.on('snowmen')) this.men.forEach((q, i) => list.push({ from: this.men, i, d: Math.hypot(q[1] - p.x, q[2] - p.y) }));
    const best = list.sort((a, b) => a.d - b.d)[0];
    if (!best || best.d > 110) return 'far';
    const [gone] = best.from.splice(best.i, 1);
    // вещи, которые бывают только с ярмарки, возвращаются в котомку
    if (best.from === this.decor && gone[1] >= DECOR_COST.length) this.festive.add(p.uid, DECOR_ITEM[gone[1]], 1);
    this.changed();
    return 'ok';
  }
}
