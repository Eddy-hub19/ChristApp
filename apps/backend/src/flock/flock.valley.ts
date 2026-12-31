/**
 * Карта «Рождественская история»: фиксированная геометрия (остров с ёлкой, замёрзшее озеро, мосты, препятствия),
 * скольжение по льду и доступность карты из админки. Клиент получает геометрию в welcome.valley и считает
 * движение той же формулой (web: FlockMiniGame/flockValley.ts); сервер авторитетен.
 */

export const VALLEY_MAP_ID = 16;

/** Что рисовать на месте препятствия (клиент). */
export const VALLEY_OBSTACLE = { tree: 0, houseBig: 1, waterfall: 2, rock: 3, fire: 4, sled: 5, snowman: 6, houseMid: 7, houseSmall: 8, cave: 9, tent: 10, sign: 11, gifts: 12 } as const;

/** [x, y, радиус, вид] */
export type ValleyObstacle = readonly [number, number, number, number];

export interface ValleyCfg {
  cx: number;
  cy: number;
  /** Радиус центрального острова (снег) и внешний берег озера. */
  islandR: number;
  lakeR: number;
  /** Половина ширины четырёх мостов (по диагоналям через озеро). */
  bridgeHalf: number;
  /** Ширина плавного перехода снег ↔ лёд. */
  edge: number;
  /** Скорость «догоняния» желаемой скорости, 1/с: на снегу почти мгновенно, на льду разгон и торможение мягче. */
  snowRate: number;
  iceAccel: number;
  iceBrake: number;
  /** Крупная клетка заходит на препятствие краем: учитывается не больше pushCap радиуса, с долей pushK - застрять негде. */
  pushCap: number;
  pushK: number;
  obstacles: readonly ValleyObstacle[];
  /** Декор без столкновений: [x, y, вид (VALLEY_SCENERY), масштаб]. Рисует клиент, под ним не появляется еда. */
  scenery: readonly (readonly [number, number, number, number])[];
  /** Заснеженный лес: половина кустов-ёлок растёт здесь. */
  forest: { x: number; y: number; r: number };
}

export interface GlideBody {
  x: number;
  y: number;
  /** Текущая скорость скольжения (без импульсов деления). */
  gx?: number;
  gy?: number;
}

/** Внешний берег озера в направлении `a`: четыре лепестка по сторонам света. */
export function valleyShoreR(v: Pick<ValleyCfg, "lakeR">, a: number): number {
  return v.lakeR * (0.86 + 0.14 * Math.cos(4 * a));
}

/** 0 - снег или мост, 1 - открытый лёд; на кромке плавный переход. */
export function valleyIciness(v: ValleyCfg, x: number, y: number): number {
  const dx = x - v.cx;
  const dy = y - v.cy;
  const d = Math.hypot(dx, dy);
  const ring = Math.min(d - v.islandR, valleyShoreR(v, Math.atan2(dy, dx)) - d);
  // мосты идут по диагоналям, там же озеро уже всего
  const bridge = Math.min(Math.abs(dx - dy), Math.abs(dx + dy)) * Math.SQRT1_2 - v.bridgeHalf;
  return Math.max(0, Math.min(1, Math.min(ring, bridge) / v.edge));
}

/** Скорость клетки за этот тик: (tx, ty) - желаемая, на льду она набирается и гасится с инерцией. */
export function valleyGlide(v: ValleyCfg, c: GlideBody, tx: number, ty: number, dt: number): [number, number] {
  const ice = valleyIciness(v, c.x, c.y);
  const gx = c.gx ?? tx;
  const gy = c.gy ?? ty;
  const braking = Math.hypot(tx, ty) < Math.hypot(gx, gy) * 0.6;
  const rate = v.snowRate + ((braking ? v.iceBrake : v.iceAccel) - v.snowRate) * ice;
  const k = 1 - Math.exp(-rate * dt);
  c.gx = gx + (tx - gx) * k;
  c.gy = gy + (ty - gy) * k;
  return [c.gx, c.gy];
}

/** Выталкивает клетку из препятствий и гасит скорость «внутрь» (скольжение вдоль стены остаётся). */
export function valleyPushOut(v: ValleyCfg, c: GlideBody, radius: number): void {
  for (const [ox, oy, or] of v.obstacles) {
    const lim = or + Math.min(radius, v.pushCap) * v.pushK;
    const dx = c.x - ox;
    const dy = c.y - oy;
    const d = Math.hypot(dx, dy);
    if (d >= lim) continue;
    const nx = d > 0.001 ? dx / d : 1;
    const ny = d > 0.001 ? dy / d : 0;
    c.x = ox + nx * lim;
    c.y = oy + ny * lim;
    const into = (c.gx ?? 0) * nx + (c.gy ?? 0) * ny;
    if (into < 0) {
      c.gx = (c.gx ?? 0) - into * nx;
      c.gy = (c.gy ?? 0) - into * ny;
    }
  }
}

/** Точка занята препятствием (с запасом margin): там не появляются еда, бонусы, овечки и кусты. */
export function valleyBlocked(v: ValleyCfg, x: number, y: number, margin: number): boolean {
  return v.obstacles.some(([ox, oy, or]) => Math.hypot(x - ox, y - oy) < or + margin);
}

// ---------- что закрывает декор (там не кладём еду) ----------

/** Круг [dx, dy, r] картинки относительно точки объекта. Индекс - вид препятствия (VALLEY_OBSTACLE). */
const OBSTACLE_COVER: readonly (readonly [number, number, number])[] = [
  [0, -110, 250], [0, -80, 240], [0, -60, 290], [0, -30, 140], [0, -20, 130], [0, 0, 100], [0, -50, 90],
  [0, -60, 190], [0, -50, 160], [0, -50, 230], [0, -50, 190], [0, -50, 90], [0, -20, 120],
];

/** Виды декора: 0-2 ели, скала, фонарь, 5-7 забор, знамя, бочки, 10-11 брёвна, пень, кристалл, остролист, подарки. */
export const VALLEY_SCENERY: readonly (readonly [number, number, number])[] = [
  [0, -90, 110], [0, -70, 100], [0, -120, 125], [0, -20, 110], [0, -80, 60], [0, -30, 100], [0, -30, 100], [0, -30, 100],
  [0, -80, 75], [0, -20, 70], [0, 0, 70], [0, 0, 70], [0, 0, 45], [0, -40, 75], [0, 0, 55], [0, -20, 80],
];

/** Еда здесь окажется под крышей, кроной, перилами или в горах у края поля. */
export function valleyCovered(v: ValleyCfg, x: number, y: number, world: number): boolean {
  if (x < 130 || y < 130 || x > world - 130 || y > world - 130) return true;
  const under = (ox: number, oy: number, cover: readonly [number, number, number] | undefined, k: number) =>
    cover !== undefined && Math.hypot(x - ox - cover[0] * k, y - oy - cover[1] * k) < cover[2] * k + 20;
  if (v.obstacles.some(([ox, oy, , kind]) => under(ox, oy, OBSTACLE_COVER[kind], 1))) return true;
  if (v.scenery.some(([ox, oy, kind, k]) => under(ox, oy, VALLEY_SCENERY[kind], k))) return true;
  // полосы перил четырёх мостов
  const dx = x - v.cx;
  const dy = y - v.cy;
  const d = Math.hypot(dx, dy);
  const rail = Math.abs(Math.min(Math.abs(dx - dy), Math.abs(dx + dy)) * Math.SQRT1_2 - v.bridgeHalf);
  return rail < 40 && d > v.islandR - 70 && d < valleyShoreR(v, Math.PI / 4) + 80;
}

// ---------- доступность карты (админка, AppSetting `flockFrostValley`) ----------

export interface ValleySettings {
  enabled: boolean;
  /** Период доступности (ISO); null с обеих сторон - круглый год. */
  from: string | null;
  to: string | null;
}

export const VALLEY_DEFAULT_SETTINGS: ValleySettings = { enabled: true, from: null, to: null };

let settings: ValleySettings = { ...VALLEY_DEFAULT_SETTINGS };

const isoOrNull = (raw: unknown): string | null => {
  if (typeof raw !== 'string' || !raw) return null;
  const at = Date.parse(raw);
  return Number.isNaN(at) ? null : new Date(at).toISOString();
};

export function parseValleySettings(raw: unknown): ValleySettings {
  const v = (raw && typeof raw === 'object' ? raw : {}) as { enabled?: unknown; from?: unknown; to?: unknown };
  return { enabled: v.enabled !== false, from: isoOrNull(v.from), to: isoOrNull(v.to) };
}

export const valleySettings = (): ValleySettings => settings;
export const setValleySettings = (next: ValleySettings) => {
  settings = next;
};

export function valleyAvailable(atMs: number = Date.now()): boolean {
  if (!settings.enabled) return false;
  if (settings.from && atMs < Date.parse(settings.from)) return false;
  return !(settings.to && atMs > Date.parse(settings.to));
}
