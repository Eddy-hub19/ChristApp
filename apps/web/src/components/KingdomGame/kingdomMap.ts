/**
 * Дзеркало серверних `kingdom.config.ts` + `kingdom.map.ts` (apps/backend/src/kingdom). Карта детермінована за seed: сервер шле лише
 * seed і зміни. Змінюєте формули - міняйте обидва файли, золотий хеш у тестах (тут і на сервері) і `MAP_VERSION`.
 */
export const MAP_VERSION = 1;
export const WORLD = 1600;
export const SPAWN = { x: 800, y: 820 } as const;
export const PLAYER_SPEED = 120;
export const PLAYER_RADIUS = 18;
/** Отступ от края острова (зеркало player.border на сервере): дальше стоит забор. */
export const PLAYER_BORDER = 46;
export const SOLID_R = 64;
export const TREE_RES = 5;
export const ROCK_RES = 6;

export type ResCode = "w" | "s" | "f" | "i";
export type BuildingType = "house" | "storage";

export interface SiteDef {
  id: number;
  type: BuildingType;
  x: number;
  y: number;
  cost: Partial<Record<ResCode, number>>;
  chapter: number;
}

export const SITES: readonly SiteDef[] = [
  { id: 0, type: "house", x: 690, y: 760, cost: { w: 8 }, chapter: 1 },
  { id: 1, type: "storage", x: 900, y: 880, cost: { w: 6, s: 4 }, chapter: 2 },
];

export const WOLF_SPAWNS: readonly { x: number; y: number }[] = [
  { x: 120, y: 120 },
  { x: 1480, y: 140 },
  { x: 140, y: 1480 },
  { x: 1480, y: 1480 },
];

export type NodeKind = "tree" | "rock";
export interface MapNode {
  kind: NodeKind;
  x: number;
  y: number;
}
export interface GameMap {
  seed: number;
  nodes: MapNode[];
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MARGIN = 90;
const TREES = 44;
const ROCKS = 14;

function far(x: number, y: number, nodes: MapNode[], minNode: number): boolean {
  if (Math.hypot(x - SPAWN.x, y - SPAWN.y) < 130) return false;
  for (const s of SITES) if (Math.hypot(x - s.x, y - s.y) < 120) return false;
  for (const w of WOLF_SPAWNS) if (Math.hypot(x - w.x, y - w.y) < 110) return false;
  for (const n of nodes) if (Math.hypot(x - n.x, y - n.y) < minNode) return false;
  return true;
}

export function generateMap(seed: number): GameMap {
  const r = rng(seed ^ 0x9e3779b9);
  const nodes: MapNode[] = [];
  const place = (kind: NodeKind, count: number, centers: { x: number; y: number }[], spread: number, minGap: number) => {
    let guard = 0;
    while (count > 0 && guard++ < 4000) {
      const c = centers[Math.floor(r() * centers.length)];
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * spread;
      const x = Math.round(c.x + Math.cos(a) * d);
      const y = Math.round(c.y + Math.sin(a) * d);
      if (x < MARGIN || y < MARGIN || x > WORLD - MARGIN || y > WORLD - MARGIN) continue;
      if (!far(x, y, nodes, minGap)) continue;
      nodes.push({ kind, x, y });
      count--;
    }
  };
  const centers = (n: number, minR: number, maxR: number) => {
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const d = minR + r() * (maxR - minR);
      out.push({ x: SPAWN.x + Math.cos(a) * d, y: SPAWN.y + Math.sin(a) * d });
    }
    return out;
  };
  place("tree", TREES, centers(6, 230, 560), 150, 46);
  place("rock", ROCKS, centers(3, 330, 600), 90, 52);
  return { seed, nodes };
}

export function mapHash(m: GameMap): number {
  let h = 2166136261;
  for (const n of m.nodes) {
    for (const v of [n.kind === "tree" ? 1 : 2, n.x, n.y]) {
      h = Math.imul(h ^ (v & 0xffff), 16777619) >>> 0;
    }
  }
  return h >>> 0;
}

export function nodeMax(kind: NodeKind): number {
  return kind === "tree" ? TREE_RES : ROCK_RES;
}

/** Ізометрія: світ (x, y) -> екран (до зуму й камери). */
export const ISO_X = 0.8;
export const ISO_Y = 0.4;
export const toIso = (x: number, y: number) => ({ sx: (x - y) * ISO_X, sy: (x + y) * ISO_Y });
/** Екранний напрямок (джойстик) -> світовий кут для сервера. */
export function screenToWorldAngle(dx: number, dy: number): number {
  const a = dx / ISO_X;
  const b = dy / ISO_Y;
  return Math.atan2((b - a) / 2, (a + b) / 2);
}
