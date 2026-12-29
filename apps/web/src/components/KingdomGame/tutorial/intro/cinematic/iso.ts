/** Общая «камера» заставки: ортогональная проекция под углом, освещение, шум и холсты. */

/** Сжатие глубины земли и высоты на экране (угол камеры около 38°). */
export const KY = 0.62;
export const KZ = 0.8;
export const TAU = Math.PI * 2;

export type V3 = readonly [number, number, number];
export type RGB = readonly [number, number, number];

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const norm = ([x, y, z]: V3): V3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
/** Солнце: слева, чуть спереди, высоко. */
export const SUN = norm([-0.55, 0.3, 0.78]);
/** Направление на зрителя (точки вдоль него проецируются в одну). */
export const VIEW = norm([0, KZ, KY]);

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function normalOf(a: V3, b: V3, c: V3): V3 {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  return norm([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]);
}

/** Цвет грани с тёплым светом и прохладной тенью. */
export function shade(color: RGB, n: V3, extra = 1): string {
  const d = Math.max(0, dot(n, SUN));
  const k = (0.6 + 0.55 * d) * extra;
  return `rgb(${Math.min(255, color[0] * k + 14 * d) | 0},${Math.min(255, color[1] * k + 7 * d) | 0},${Math.min(255, color[2] * k + 14 * (1 - d)) | 0})`;
}

export function polygon(c: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[]) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
}

export function makeCanvas(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  return { cv, g: cv.getContext("2d")! };
}

export function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Гладкий шум 0..1. */
export function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return mix(mix(hash(xi, yi), hash(xi + 1, yi), sx), mix(hash(xi, yi + 1), hash(xi + 1, yi + 1), sx), sy);
}

export const fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.13 + 7, y * 2.13 + 3) * 0.3 + noise(x * 4.7 + 19, y * 4.7 + 11) * 0.15;

/** Мягкое круглое пятно: для свечения, дымки и облаков. */
export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
