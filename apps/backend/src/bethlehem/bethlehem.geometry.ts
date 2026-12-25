/**
 * Геометрия сцены «Вифлеем» (зеркало apps/web/src/components/Bethlehem/bethlehemScene.ts: GROUND, blobR, inHolyZone).
 * Сервер проверяет место каждого дара сам; луг растёт вместе с числом даров (`extentFor`).
 */
export const GROUND = { cx: 120, cy: 100, rx: 300, ry: 240 };
export const ITEM_KINDS = ['gold', 'frankincense', 'myrrh', 'gift', 'candle', 'lantern', 'flowers', 'wreath', 'star', 'basket', 'lamb', 'heart', 'cross', 'bible', 'dove', 'fish', 'bell', 'bread', 'angel', 'harp'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
/** Минимальное расстояние между дарами (ед. мира). */
export const MIN_GAP = 40;
export const MAX_PER_USER = 3;
export const NOTE_MAX = 140;

export function blobR(a: number): number {
  return 1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a + 2) + 0.03 * Math.sin(9 * a + 0.5);
}
export function onGround(x: number, y: number, extent: number, k = 0.86): boolean {
  const dx = (x - GROUND.cx) / (GROUND.rx * extent);
  const dy = (y - GROUND.cy) / (GROUND.ry * extent);
  return Math.hypot(dx, dy) < blobR(Math.atan2(dy, dx)) * k;
}
/** Хлев и святое семейство: сюда дары ставить нельзя. */
export function inHolyZone(x: number, y: number): boolean {
  return x > -28 && x < 262 && y > -50 && y < 178;
}
export function canPlace(x: number, y: number, extent: number): boolean {
  return Number.isFinite(x) && Number.isFinite(y) && onGround(x, y, extent) && !inHolyZone(x, y);
}
/** Размер луга по числу даров (шаг 0.02, чтобы клиент мог кэшировать декор). */
export function extentFor(count: number): number {
  const e = 0.72 + 0.5 * (1 - Math.exp(-Math.max(0, count) / 400));
  return Math.round(e * 50) / 50;
}
