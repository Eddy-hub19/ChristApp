import {
  CLUES, FOREST, FOX_BERTHS, FOX_PIER, BOAT_BERTHS, GARDEN_BED_POS, GARDEN_SITE, KINGDOM, LAIRS, LANDINGS, LEGACY_BED_POS, MINE_ENTRANCE, PIER, SECRET,
  SITES, SOLID_RADIUS, SPAWN, TEMPLE_ENTRANCE, TERRITORIES, TOWNHALL_CLEAR, TOWNHALL_SITE, WOLF_SPAWNS, nearSecretPath,
} from './kingdom.config';
import { FOREST_TRAIL, inWater, landingGeom, type MapNode, type NodeKind } from './kingdom.map';

/** Динамическое возрождение деревьев и камней: место выбирает только сервер, клиент получает готовые координаты. */
export const RESOURCES = {
  /** Виды, которые после добычи появляются в новом месте. Кусты и плодовые деревья не уничтожаются и стоят где стояли. */
  relocate: new Set<NodeKind>(['tree', 'rock', 'ore']),
  /** Минимум между узлами: тропинки между ними остаются. В густом лесу плотнее. */
  spacing: 56,
  forestSpacing: 48,
  edge: 70,
  /** Жёсткий предел случайных проб на один поиск. */
  attempts: 64,
  /** Не нашлось места - повторяем позже; после `tries` неудач узел отрастает на прежнем месте, чтобы ресурс не пропал. */
  retryMs: 5000,
  tries: 3,
  /** Не появляться на глазах: сначала ищем дальше `playerSoft` от игроков, потом хотя бы дальше `playerHard`. */
  playerSoft: 240,
  playerHard: 70,
  /** Рощи и россыпи: часть новых узлов растёт рядом с соседом своего вида, но не больше `groveMax` в куче. */
  groveChance: 0.4,
  groveFar: 130,
  groveMax: 4,
  /** Запас на острове: доля живых деревьев и камней (по главе нужен ресурс - `shareNeeded`), плюс по узлу за каждого напарника. */
  share: 0.5,
  shareNeeded: 0.65,
  checkMs: 2000,
  /** Когда запас ниже минимума, ближайшие по очереди узлы отрастают не позже чем через столько. */
  rushMs: 10_000,
} as const;

export interface Point {
  x: number;
  y: number;
}

const near = (x: number, y: number, q: Point, r: number) => Math.hypot(x - q.x, y - q.y) < r;

function segmentDist(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}

/** Проходы главного острова: от точки появления к мостам, причалу и мини-причалу. Здесь ничего не растёт. */
const LANES: readonly Point[] = [
  ...TERRITORIES.filter((t) => t.bridge?.from === 0).map((t) => {
    const R = TERRITORIES[0].rect;
    const b = t.bridge!.rect;
    return { x: Math.max(R.x0, Math.min(R.x1, (b.x0 + b.x1) / 2)), y: Math.max(R.y0, Math.min(R.y1, (b.y0 + b.y1) / 2)) };
  }),
  { x: PIER.x, y: PIER.shore },
  ...LANDINGS.filter((l) => l.territory === 0).map((l) => landingGeom(l).tip),
];
const LANE_HALF = 48;
/** Тропа от места появления к мостам главного острова. */
export const onRoad = (x: number, y: number) => LANES.some((l) => segmentDist(x, y, SPAWN.x, SPAWN.y, l.x, l.y) < LANE_HALF);

/** Радиус вокруг грядки: кроны и камни не должны закрывать посадки. */
const BED_CLEAR = 80;

export const onGarden = (x: number, y: number, r: number): boolean => GARDEN_BED_POS.some((b) => near(x, y, b, r)) || LEGACY_BED_POS.some((b) => near(x, y, b, 60));

/** Точка за зданием (выше него на экране): в изометрии предмет там выглядит лежащим на крыше. */
export function behindBuilding(x: number, y: number, counts: (id: number) => boolean = () => true): boolean {
  return SITES.some((s, id) => {
    if (!counts(id)) return false;
    const dx = x - s.x;
    const dy = y - s.y;
    const r = SOLID_RADIUS[s.type];
    return dx + dy < 0 && dx + dy > -r * 3.6 && Math.abs(dx - dy) < r * 1.4;
  });
}

/** Узел на исходном месте закрывает построенный огород или выглядит лежащим на крыше построенного здания: такой переносим. */
export const misplacedNode = (x: number, y: number, t: number, built: (id: number) => boolean): boolean =>
  (t === 0 && built(GARDEN_SITE) && onGarden(x, y, BED_CLEAR)) || behindBuilding(x, y, built);

/** Куда может упасть выпавший предмет: не на грядку и не в здание (или за ним). */
export function lootSpotOk(x: number, y: number): boolean {
  return !onGarden(x, y, 36) && !behindBuilding(x, y) && !SITES.some((s) => near(x, y, s, SOLID_RADIUS[s.type]));
}

/**
 * Подходит ли точка с точки зрения неподвижного мира территории `t`: берег, вода, мосты, причалы, проходы, здания (и будущие),
 * сюжетные места. Вещи игроков и живых персонажей проверяет комната. Не зависит от главы: выбранное место остаётся годным и дальше.
 */
export function fixedSpotOk(x: number, y: number, t: number): boolean {
  const T = TERRITORIES[t];
  const edge = Math.max(RESOURCES.edge, (T.inset ?? KINGDOM.player.border) + 20);
  const R = T.rect;
  if (x < R.x0 + edge || x > R.x1 - edge || y < R.y0 + edge || y > R.y1 - edge) return false;
  if (inWater(Number.MAX_SAFE_INTEGER, x, y)) return false;
  for (const o of TERRITORIES) {
    if (!o.bridge) continue;
    const b = o.bridge.rect;
    if (x > b.x0 - 100 && x < b.x1 + 100 && y > b.y0 - 100 && y < b.y1 + 100) return false;
  }
  for (const pr of [PIER, FOX_PIER]) {
    if (Math.abs(x - pr.x) < pr.half + 60 && y > pr.y0 - 80 && y < pr.y1 + 80) return false;
  }
  for (const L of LANDINGS) {
    const d = landingGeom(L).deck;
    if (x > d.x0 - 70 && x < d.x1 + 70 && y > d.y0 - 70 && y < d.y1 + 70) return false;
  }
  if ([...BOAT_BERTHS, ...FOX_BERTHS].some((b) => near(x, y, b, 90))) return false;
  if (t === 0) {
    if (near(x, y, SPAWN, 130) || WOLF_SPAWNS.some((w) => near(x, y, w, 110))) return false;
    if (LANES.some((l) => segmentDist(x, y, SPAWN.x, SPAWN.y, l.x, l.y) < LANE_HALF)) return false;
    if (onGarden(x, y, BED_CLEAR)) return false;
  }
  for (let i = 0; i < SITES.length; i++) {
    const s = SITES[i];
    if (near(x, y, s, i === TOWNHALL_SITE ? TOWNHALL_CLEAR : SOLID_RADIUS[s.type] + 46)) return false;
  }
  if (behindBuilding(x, y)) return false;
  if (LAIRS.some((L) => near(x, y, L, 170))) return false;
  if (CLUES.some((c) => near(x, y, c, 60))) return false;
  if (near(x, y, MINE_ENTRANCE, MINE_ENTRANCE.r + 50) || near(x, y, TEMPLE_ENTRANCE, TEMPLE_ENTRANCE.r + 50)) return false;
  if (near(x, y, SECRET.gate, SECRET.clear.gate) || nearSecretPath(x, y)) return false;
  if (near(x, y, SECRET.tree, SECRET.clear.object + 10) || near(x, y, SECRET.rock, SECRET.clear.object + 10)) return false;
  if (t === FOREST.territory) {
    if (near(x, y, FOREST.cave, 170)) return false;
    for (let i = 0; i + 1 < FOREST_TRAIL.length; i++) {
      const [ax, ay] = FOREST_TRAIL[i];
      const [bx, by] = FOREST_TRAIL[i + 1];
      if (segmentDist(x, y, ax, ay, bx, by) < 70) return false;
    }
  }
  return true;
}

/**
 * Новое место для узла `index` на его же территории или null, если за `attempts` проб ничего не нашлось.
 * Из нескольких годных точек берётся самая удалённая от своего вида (ресурсы расходятся по всей территории), либо точка в роще.
 */
export function findSpot(
  nodes: readonly MapNode[],
  index: number,
  rand: () => number,
  blocked: (x: number, y: number) => boolean,
): Point | null {
  const node = nodes[index];
  const R = TERRITORIES[node.t].rect;
  let gap: number = node.t === FOREST.territory ? RESOURCES.forestSpacing : RESOURCES.spacing;
  const others = nodes.filter((n, i) => i !== index && n.t === node.t && !n.cleared);
  const kin = others.filter((n) => n.kind === node.kind);
  const ok = (x: number, y: number) =>
    !(Math.round(x) === node.x && Math.round(y) === node.y) && fixedSpotOk(x, y, node.t) && !others.some((n) => near(x, y, n, gap)) && !blocked(x, y);
  const grove = kin.length > 0 && rand() < RESOURCES.groveChance;
  let best: Point | null = null;
  let bestD = -1;
  let found = 0;
  for (let a = 0; a < RESOURCES.attempts && found < 4; a++) {
    let x: number;
    let y: number;
    // на тесных островах под конец проб разрешаем стоять плотнее
    if (a === RESOURCES.attempts / 2 && !found) gap = RESOURCES.forestSpacing;
    // вторая половина проб всегда по всей территории: роща могла оказаться забитой
    if (grove && a < RESOURCES.attempts / 2) {
      const c = kin[Math.floor(rand() * kin.length)];
      const angle = rand() * Math.PI * 2;
      const d = gap + rand() * (RESOURCES.groveFar - gap);
      x = Math.round(c.x + Math.cos(angle) * d);
      y = Math.round(c.y + Math.sin(angle) * d);
      if (ok(x, y) && kin.filter((n) => near(x, y, n, RESOURCES.groveFar)).length < RESOURCES.groveMax) return { x, y };
      continue;
    }
    x = Math.round(R.x0 + rand() * (R.x1 - R.x0));
    y = Math.round(R.y0 + rand() * (R.y1 - R.y0));
    if (!ok(x, y)) continue;
    found++;
    const d = kin.reduce((m, n) => Math.min(m, Math.hypot(n.x - x, n.y - y)), Infinity);
    if (d > bestD) {
      bestD = d;
      best = { x, y };
    }
  }
  return best;
}
