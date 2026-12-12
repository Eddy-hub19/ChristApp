import { KINGDOM, SITES, SPAWN, WOLF_SPAWNS } from './kingdom.config';

/**
 * Детермінована карта за seed. ВАЖЛИВО: файл дзеркальний до `apps/web/src/components/KingdomGame/kingdomMap.ts`,
 * обидва мають однаковий золотий хеш у тестах. Лише цілі операції й `Math.imul`, жодного `Math.random`.
 */
export type NodeKind = 'tree' | 'rock';

export interface MapNode {
  kind: NodeKind;
  x: number;
  y: number;
}

export interface GameMap {
  seed: number;
  nodes: MapNode[];
}

/** mulberry32: маленький швидкий PRNG, однаковий результат на будь-якій платформі. */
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

/** Ліс - кущами навколо центрів-кластерів, каміння - ближче до країв. Порядок вузлів стабільний (індекс = id вузла). */
export function generateMap(seed: number): GameMap {
  const r = rng(seed ^ 0x9e3779b9);
  const W = KINGDOM.world;
  const nodes: MapNode[] = [];
  const place = (kind: NodeKind, count: number, centers: { x: number; y: number }[], spread: number, minGap: number) => {
    let guard = 0;
    while (count > 0 && guard++ < 4000) {
      const c = centers[Math.floor(r() * centers.length)];
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * spread;
      const x = Math.round(c.x + Math.cos(a) * d);
      const y = Math.round(c.y + Math.sin(a) * d);
      if (x < MARGIN || y < MARGIN || x > W - MARGIN || y > W - MARGIN) continue;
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
  place('tree', TREES, centers(6, 230, 560), 150, 46);
  place('rock', ROCKS, centers(3, 330, 600), 90, 52);
  return { seed, nodes };
}

/** Контрольна сума карти (для золотого тесту: сервер і клієнт повинні збігатись). */
export function mapHash(m: GameMap): number {
  let h = 2166136261;
  for (const n of m.nodes) {
    for (const v of [n.kind === 'tree' ? 1 : 2, n.x, n.y]) {
      h = Math.imul(h ^ (v & 0xffff), 16777619) >>> 0;
    }
  }
  return h >>> 0;
}
