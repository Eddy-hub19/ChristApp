/**
 * Сцена карты: что стоит в мире. Чистые данные без DOM, чтобы покрыть тестами.
 * Деревья, камни, кусты и руды берутся из настоящего генератора карты игры (generateMap); здания - из площадок игры (SITES).
 * Сид у игры свой для каждого королевства, лобби его не знает, поэтому для вида берём стабильный сид из кода комнаты.
 */
import { generateMap, rng, type MapNode as GameNode, type NodeKind } from "../kingdomMap";
import { iso, MAP_TERRITORIES, nearRoadG, type Pt } from "./campaignConfig";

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

/** Стабильный числовой сид из кода комнаты. */
export function seedOf(key: string | undefined): number {
  let h = 2166136261;
  for (const ch of key ?? "kingdom") h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h >>> 0;
}

/** Расстояние от дороги, на котором не растут деревья и камни. */
export const ROAD_CLEAR = 62;

export function buildProps(seed: number, cur: number): SceneProp[] {
  const map = generateMap(seed);
  const r = rng(seed ^ 0x2545f491);
  const out: SceneProp[] = [];
  // дерево главы 1 ближе всего к точке появления: после первой главы тут добывали древесину, остаётся пень
  const wood = map.nodes.filter((n) => n.t === 0 && n.kind === "tree" && !n.cleared).sort((a, b) => Math.hypot(a.x - 800, a.y - 820) - Math.hypot(b.x - 800, b.y - 820)).slice(0, 4);
  const stumps = new Set<GameNode>(cur > 1 ? wood : []);
  for (const n of map.nodes) {
    if (!MAP_TERRITORIES.includes(n.t) || n.cleared) continue;
    if (n.kind !== "bush" && nearRoadG(n.x, n.y, ROAD_CLEAR)) continue;
    const p: Pt = iso(n.x, n.y);
    out.push({ kind: stumps.has(n) ? "stump" : n.kind, territory: n.t, gx: n.x, gy: n.y, x: p.x, y: p.y, variant: Math.floor(r() * 3) });
  }
  return out.sort((a, b) => a.y - b.y);
}
