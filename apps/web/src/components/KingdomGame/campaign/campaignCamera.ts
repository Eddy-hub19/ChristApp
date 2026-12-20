/** Чистая математика камеры карты: экранная точка = мировая · z + (x, y). Без DOM, покрыта тестами. */
import type { Pt, Rect } from "./campaignConfig";

export interface Camera {
  x: number;
  y: number;
  z: number;
}
export interface View {
  w: number;
  h: number;
}

export const MAX_ZOOM = 1.6;
/** Разрешённый «выход» за край мира в экранных пикселях: туман за картой не обрезается резко. */
export const EDGE_PAD = 16;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Масштаб, при котором мир целиком помещается в окно. */
export const fitZoom = (view: View, b: Rect) => Math.min(view.w / (b.x1 - b.x0), view.h / (b.y1 - b.y0));

/**
 * Минимальный масштаб: вся рамка мира целиком в окне (мир - острова в океане, свободные края занимает вода).
 * Мир шире, чем выше, поэтому на телефоне вода остаётся сверху и снизу.
 */
export const minZoomFor = (view: View, b: Rect) => Math.min(0.9, fitZoom(view, b) * 0.94);

/** Стартовый масштаб «глобальной карты»: маршрут крупнее, чем весь мир, но острова ещё целиком. */
export const startZoomFor = (view: View, b: Rect) => Math.min(0.7, Math.max(minZoomFor(view, b), fitZoom(view, b) * 2));

export function clampCamera(c: Camera, view: View, b: Rect, minZ = minZoomFor(view, b), maxZ = MAX_ZOOM): Camera {
  const z = clamp(c.z, minZ, maxZ);
  const sw = (b.x1 - b.x0) * z;
  const sh = (b.y1 - b.y0) * z;
  const axis = (pos: number, size: number, viewSize: number, w0: number) => {
    if (size <= viewSize) return (viewSize - size) / 2 - w0 * z;
    return clamp(pos, viewSize - (w0 * z + size) - EDGE_PAD, -w0 * z + EDGE_PAD);
  };
  return { x: axis(c.x, sw, view.w, b.x0), y: axis(c.y, sh, view.h, b.y0), z };
}

/** Масштаб вокруг экранной точки: мировая точка под пальцем остаётся на месте. */
export function zoomAt(c: Camera, nextZ: number, px: number, py: number): Camera {
  const wx = (px - c.x) / c.z;
  const wy = (py - c.y) / c.z;
  return { x: px - wx * nextZ, y: py - wy * nextZ, z: nextZ };
}

export const centerOn = (view: View, wx: number, wy: number, z: number, yFrac = 0.5): Camera => ({ x: view.w / 2 - wx * z, y: view.h * yFrac - wy * z, z });

export const toScreen = (c: Camera, p: Pt): Pt => ({ x: p.x * c.z + c.x, y: p.y * c.z + c.y });
export const toWorldPt = (c: Camera, sx: number, sy: number): Pt => ({ x: (sx - c.x) / c.z, y: (sy - c.y) / c.z });

/** Видимая часть мира с запасом margin (в экранных пикселях). */
export function visibleRect(c: Camera, view: View, margin = 0): Rect {
  return { x0: (-margin - c.x) / c.z, y0: (-margin - c.y) / c.z, x1: (view.w + margin - c.x) / c.z, y1: (view.h + margin - c.y) / c.z };
}

export const rectsOverlap = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** Плавный переход: масштаб интерполируется в логарифмической шкале, чтобы зум шёл равномерно. */
export function lerpCamera(a: Camera, b: Camera, t: number): Camera {
  const z = Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * t);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z };
}
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Модуль точек касания для жеста щипка. */
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Ограниченный кэш тайлов: недавно показанные остаются смонтированными (быстрый возврат), но не больше cap; видимые не вытесняются. */
export function lruTouch(prev: readonly string[], visible: readonly string[], cap: number): string[] {
  const keep = [...visible, ...prev.filter((id) => !visible.includes(id))];
  return keep.slice(0, Math.max(cap, visible.length));
}
