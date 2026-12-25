/**
 * Геометрия сцены «Вифлеем» (зеркало apps/web/src/components/Bethlehem/bethlehemScene.ts: GROUND, blobR, sceneBounds, canPlace).
 * Сервер проверяет место каждого дара сам; луг растёт вместе с числом даров (`extentFor`).
 */
export const GROUND = { cx: 120, cy: 100, rx: 300, ry: 240 };
export const ITEM_KINDS = ['gold', 'frankincense', 'myrrh', 'gift', 'candle', 'lantern', 'flowers', 'wreath', 'star', 'basket', 'lamb', 'heart', 'cross', 'bible', 'dove', 'fish', 'bell', 'bread', 'angel', 'harp'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
/** Минимальное расстояние между дарами (ед. мира). */
export const MIN_GAP = 16;
export const MAX_PER_USER = 3;
export const NOTE_MAX = 140;

export function blobR(a: number): number {
  return 1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a + 2) + 0.03 * Math.sin(9 * a + 0.5);
}
/** Рамка кадра в проекции (sx = x − y, sy = (x + y) / 2): остров, пастухи перед ним и звезда над яслями. */
function sceneBounds(extent: number) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = blobR(a) * 1.04;
    const x = GROUND.cx + Math.cos(a) * GROUND.rx * extent * r;
    const y = GROUND.cy + Math.sin(a) * GROUND.ry * extent * r;
    x0 = Math.min(x0, x - y);
    x1 = Math.max(x1, x - y);
    y0 = Math.min(y0, (x + y) / 2);
    y1 = Math.max(y1, (x + y) / 2 + 14);
  }
  return { x0, x1, y0: Math.min(y0, 122 - 345), y1: y1 + 56 };
}
/** Дар можно поставить в любую точку кадра: на траву, у яслей, на крышу хлева. */
export function canPlace(x: number, y: number, extent: number): boolean {
  const b = sceneBounds(extent);
  const sx = x - y, sy = (x + y) / 2;
  return sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1;
}
/** Размер луга по числу даров (шаг 0.02, чтобы клиент мог кэшировать декор). */
export function extentFor(count: number): number {
  const e = 0.82 + 0.5 * (1 - Math.exp(-Math.max(0, count) / 400));
  return Math.round(e * 50) / 50;
}
