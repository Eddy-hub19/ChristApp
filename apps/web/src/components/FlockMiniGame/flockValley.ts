/** «Рождественская история»: физика льда и препятствий (зеркало backend/src/flock/flock.valley.ts). Графика - flockValleyArt.ts. */

export const VALLEY_MAP_ID = 16;

const OB = { tree: 0, houseBig: 1, waterfall: 2, rock: 3, fire: 4, sled: 5, snowman: 6, houseMid: 7, houseSmall: 8, cave: 9, tent: 10, sign: 11, gifts: 12 } as const;

export interface ValleyCfg {
  cx: number;
  cy: number;
  islandR: number;
  lakeR: number;
  bridgeHalf: number;
  edge: number;
  snowRate: number;
  iceAccel: number;
  iceBrake: number;
  pushCap: number;
  pushK: number;
  obstacles: [number, number, number, number][];
  forest: { x: number; y: number; r: number };
}

export interface GlideBody {
  x: number;
  y: number;
  gx?: number;
  gy?: number;
}

// ---------- физика (формулы сервера) ----------

/** Внешний берег озера в направлении `a`: четыре лепестка по сторонам света. */
export function valleyShoreR(v: Pick<ValleyCfg, "lakeR">, a: number): number {
  return v.lakeR * (0.86 + 0.14 * Math.cos(4 * a));
}

export function valleyIciness(v: ValleyCfg, x: number, y: number): number {
  const dx = x - v.cx;
  const dy = y - v.cy;
  const d = Math.hypot(dx, dy);
  const ring = Math.min(d - v.islandR, valleyShoreR(v, Math.atan2(dy, dx)) - d);
  // мосты идут по диагоналям, там же озеро уже всего
  const bridge = Math.min(Math.abs(dx - dy), Math.abs(dx + dy)) * Math.SQRT1_2 - v.bridgeHalf;
  return Math.max(0, Math.min(1, Math.min(ring, bridge) / v.edge));
}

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
