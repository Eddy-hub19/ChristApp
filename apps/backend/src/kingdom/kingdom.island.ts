import { MOVED_SITE_SPOTS, FOX_ISLE, GARDEN, GARDEN_BED_POS, HERB, MUSH, SITES, SPAWN, TOWNHALL_CLEAR } from './kingdom.config';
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
    const x = Math.round(t.x + 34 + (j % 3) * 9);
    const y = Math.round(t.y + 32 + (j % 2) * 6);
    // гриб не растёт на грядках огорода (любого уровня): тогда он выходит с другой стороны дерева
    const onBed = (px: number, py: number) => GARDEN_BED_POS.some((b) => Math.hypot(b.x - px, b.y - py) < 44);
    out.push(onBed(x, y) ? { x: Math.round(t.x - 34 - (j % 3) * 9), y: Math.round(t.y - 32 - (j % 2) * 6) } : { x, y });
  }
  return out;
}

/**
 * Места лечебных трав на основном острове (детерминированно от узлов карты): у деревьев, на лугах и у берегов.
 * Трава не растёт у зданий, огорода, точки появления, грибов и других трав. Клиент считает так же (зеркало в kingdomMap.ts).
 */
export function herbSpots(nodes: readonly MapNode[]): { x: number; y: number }[] {
  const trees = nodes.filter((n) => n.kind === 'tree' && n.t === 0 && !n.cleared);
  const mush = mushroomSpots(nodes);
  const out: { x: number; y: number }[] = [];
  const ok = (x: number, y: number): boolean => {
    if (x < 80 || x > 1520 || y < 80 || y > 1520) return false;
    for (const s of SITES) if (s.type !== 'helperhouse' && s.territory === 0 && Math.hypot(s.x - x, s.y - y) < (s.type === 'townhall' ? TOWNHALL_CLEAR : 120)) return false;
    for (const s of MOVED_SITE_SPOTS) if (Math.hypot(s.x - x, s.y - y) < 120) return false;
    for (let i = 0; i < GARDEN.beds; i++) {
      const b = bedPos(i);
      if (Math.hypot(b.x - x, b.y - y) < 60) return false;
    }
    if (Math.hypot(SPAWN.x - x, SPAWN.y - y) < 130) return false;
    for (const m of mush) if (Math.hypot(m.x - x, m.y - y) < 50) return false;
    for (const o of out) if (Math.hypot(o.x - x, o.y - y) < 90) return false;
    for (const n of nodes) if (n.t === 0 && !n.cleared && Math.hypot(n.x - x, n.y - y) < 30) return false;
    // причал и мини-причалы на востоке и юге
    if (x > 1260 && y > 1480) return false;
    if (x > 1440 && ((y > 740 && y < 900) || (y > 1210 && y < 1370))) return false;
    return true;
  };
  const push = (x: number, y: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (out.length < HERB.count && ok(x, y)) out.push({ x, y });
  };
  const nearTrees = Math.ceil(HERB.count * 0.45);
  const meadow = Math.ceil(HERB.count * 0.3);
  if (trees.length > 0) {
    const step = Math.max(1, Math.floor(trees.length / nearTrees));
    for (let j = 0; j < nearTrees * 3 && out.length < nearTrees; j++) {
      const t = trees[(j * step + 7 + Math.floor(j / nearTrees)) % trees.length];
      push(t.x - 36 - (j % 3) * 6, t.y + 26 + (j % 2) * 8);
    }
  }
  for (let j = 0; j < meadow * 12 && out.length < nearTrees + meadow; j++) {
    push(180 + ((j * 379 + 91) % 1240), 180 + ((j * 613 + 47) % 1240));
  }
  // берега: полоса вдоль краёв острова, отступив от забора
  for (let j = 0; j < 80 && out.length < HERB.count; j++) {
    const along = 140 + ((j * 211) % 1320);
    const side = j % 4;
    if (side === 0) push(along, 96);
    else if (side === 1) push(along, 1500);
    else if (side === 2) push(96, along);
    else push(1500, along);
  }
  return out;
}

/** Грядка i: место из общей раскладки огорода (индекс не зависит от уровня). */
export function bedPos(i: number): { x: number; y: number } {
  return GARDEN_BED_POS[i];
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
