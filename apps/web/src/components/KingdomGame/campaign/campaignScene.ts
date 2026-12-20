/**
 * Декор мира карты: деревья, камни, кусты, руды, фруктовые деревья берутся из настоящего генератора игры (world.map, тот же сид, что у
 * королевства), здания - из площадок игры. Вдоль дороги растительность расчищается (дорога идёт между деревьями), у первой главы остаются пни.
 * Чистые данные без DOM, покрыты тестами.
 */
import { SPAWN, type NodeKind } from "../kingdomMap";
import type { KingdomWorld } from "../kingdomWorld";
import { iso } from "./campaignConfig";
import { routeSegments } from "./campaignRoute";

export type PropKind = NodeKind | "stump";

export interface SceneProp {
  kind: PropKind;
  territory: number;
  gx: number;
  gy: number;
  /** Положение на карте и глубина (по ней рисуем сзади вперёд). */
  x: number;
  y: number;
  variant: number;
}

/** Стабильный числовой сид из кода комнаты (если настоящий сид сервера неизвестен). */
export function seedOf(key: string | undefined): number {
  let h = 2166136261;
  for (const ch of key ?? "kingdom") h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h >>> 0;
}

/** Расстояние от дороги, на котором не растут деревья и камни (игровые единицы). */
export const ROAD_CLEAR = 46;
const CELL = 90;

let grid: Map<number, [number, number][]> | null = null;
function roadGrid() {
  if (grid) return grid;
  grid = new Map();
  for (const seg of routeSegments()) {
    for (const part of seg.parts) {
      if (part.kind !== "land") continue;
      for (const [x, y] of part.g) {
        const k = Math.floor(x / CELL) * 100003 + Math.floor(y / CELL);
        const cell = grid.get(k);
        if (cell) cell.push([x, y]);
        else grid.set(k, [[x, y]]);
      }
    }
  }
  return grid;
}

/** Игровая точка ближе `r` к дороге. */
export function nearRoadG(gx: number, gy: number, r: number): boolean {
  const g = roadGrid();
  const cx = Math.floor(gx / CELL);
  const cy = Math.floor(gy / CELL);
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const cell = g.get((cx + i) * 100003 + (cy + j));
      if (!cell) continue;
      for (const [x, y] of cell) if (Math.hypot(gx - x, gy - y) < r) return true;
    }
  }
  return false;
}

export function buildProps(world: KingdomWorld, cur: number): SceneProp[] {
  const nodes = world.map.nodes;
  const out: SceneProp[] = [];
  // деревья у точки появления: после первой главы тут добывали древесину, остаются пни
  const wood: number[] = [];
  if (cur > 1) {
    nodes
      .map((n, i) => ({ n, i }))
      .filter(({ n }) => n.t === 0 && n.kind === "tree" && !n.cleared)
      .sort((a, b) => Math.hypot(a.n.x - SPAWN.x, a.n.y - SPAWN.y) - Math.hypot(b.n.x - SPAWN.x, b.n.y - SPAWN.y))
      .slice(0, 4)
      .forEach(({ i }) => wood.push(i));
  }
  const stumps = new Set(wood);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.cleared) continue;
    if (n.kind !== "bush" && nearRoadG(n.x, n.y, ROAD_CLEAR)) continue;
    const p = iso(n.x, n.y);
    out.push({ kind: stumps.has(i) ? "stump" : n.kind, territory: n.t, gx: n.x, gy: n.y, x: p.x, y: p.y, variant: (i * 2654435761) % 3 >>> 0 });
  }
  return out.sort((a, b) => a.y - b.y);
}
