import { FOX_ISLE, GARDEN, GARDEN_SITE, MUSH, SITES } from './kingdom.config';
import type { MapNode } from './kingdom.map';

/** Чистые функции этапа 3В: клиент считает их так же (зеркало в kingdomMap.ts), на сервере и клиенте результат совпадает. */

/** Места грибов в лесу: каждое N-е дерево основного острова, гриб растёт рядом с ним. */
export function mushroomSpots(nodes: readonly MapNode[]): { x: number; y: number }[] {
  const trees = nodes.filter((n) => n.kind === 'tree' && n.t === 0 && !n.cleared);
  if (trees.length === 0) return [];
  const step = Math.max(1, Math.floor(trees.length / MUSH.count));
  const out: { x: number; y: number }[] = [];
  for (let j = 0; j < MUSH.count; j++) {
    const t = trees[(j * step + 3) % trees.length];
    out.push({ x: Math.round(t.x + 34 + (j % 3) * 9), y: Math.round(t.y + 32 + (j % 2) * 6) });
  }
  return out;
}

/** Грядка i: сетка `cols` в ряд вокруг площадки огорода. */
export function bedPos(i: number): { x: number; y: number } {
  const g = SITES[GARDEN_SITE];
  const col = i % GARDEN.cols;
  const row = Math.floor(i / GARDEN.cols);
  return { x: g.x - 90 + col * 60, y: g.y + 70 + row * 44 };
}

/** Место пленницы в зоне содержания (cell 1 рынок, 2 клетки, 3 крепость): детерминированно от id. */
export function captivePos(id: number, cell: number): { x: number; y: number } {
  const c = cell === 1 ? FOX_ISLE.zones[0] : cell === 2 ? FOX_ISLE.zones[1] : FOX_ISLE.fortress;
  const a = (id * 2.399963) % (Math.PI * 2);
  const r = 22 + ((id * 37) % 40);
  return { x: Math.round(c.x + Math.cos(a) * r), y: Math.round(c.y + Math.sin(a) * r * 0.7) };
}

/** Где ждёт перевозки освобождённая овечка (безопасная зона у причала). */
export function waitPos(id: number): { x: number; y: number } {
  const a = (id * 2.399963) % (Math.PI * 2);
  const r = 18 + ((id * 29) % 50);
  return { x: Math.round(FOX_ISLE.safe.x + Math.cos(a) * r), y: Math.round(FOX_ISLE.safe.y + 14 + Math.sin(a) * r * 0.5) };
}

/** Сколько мс «мокрого» времени уже прошло у посаженной грядки: стадия 0 пусто, 1 семена, 2 росток, 3 растёт, 4 созрело. */
export function bedStage(crop: number, grown: number): number {
  if (!crop) return 0;
  const need = GARDEN.growMs[crop];
  const k = grown / need;
  return k >= 1 ? 4 : k >= 0.5 ? 3 : k >= 0.15 ? 2 : 1;
}
