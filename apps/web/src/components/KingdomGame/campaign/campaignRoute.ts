/**
 * Маршрут между главами. Строится из данных игры, а не рисуется вручную:
 *  - по мостам и морским переходам (BRIDGE_CROSSINGS, SEA_LINKS из конфигурации) от острова к острову;
 *  - внутри острова дорога проходит через настоящие тропы (`via`) и огибает здания (площадки SITES и крупные сооружения);
 *  - между морскими территориями - маршрут лодки по воде, а не дорога поверх воды.
 * Чистая математика без DOM; результат кэшируется и покрыт тестами. Для новых глав ничего менять не нужно: достаточно записи в CHAPTER_PLACES.
 */
import { LANDINGS, PIER, FOX_PIER, SITES, SOLID_RADIUS, TERRITORIES, landingGeom } from "../kingdomMap";
import type { Arc } from "./campaignArcs";
import { landOfChapter, landSpot } from "./campaignLands";
import { BRIDGE_CROSSINGS, CHAPTER_PLACES, SEA_LINKS, iso, onPlacesChange, placeOf, type G, type Pt } from "./campaignConfig";

export type PartKind = "land" | "sea";

export interface RoutePart {
  kind: PartKind;
  /** Точки в координатах карты (изометрия). */
  pts: Pt[];
  /** Те же точки в игровых координатах. */
  g: G[];
  len: number;
}
export interface RouteSegment {
  id: string;
  /** Глава, из которой выходит отрезок: он золотой, когда эта глава пройдена. */
  from: number;
  to: number;
  parts: RoutePart[];
  len: number;
}

const dist = (a: G | Pt, b: G | Pt) => {
  const ax = Array.isArray(a) ? a[0] : (a as Pt).x;
  const ay = Array.isArray(a) ? a[1] : (a as Pt).y;
  const bx = Array.isArray(b) ? b[0] : (b as Pt).x;
  const by = Array.isArray(b) ? b[1] : (b as Pt).y;
  return Math.hypot(ax - bx, ay - by);
};

/** Расстояние от дороги до препятствия (запас сверх радиуса здания). */
export const ROAD_MARGIN = 20;

interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Препятствия дороги внутри островов: все площадки игры и крупные сооружения (не площадки). */
export const OBSTACLES: readonly Circle[] = [
  ...SITES.map((s) => ({ x: s.x, y: s.y, r: (SOLID_RADIUS[s.type] ?? 60) + ROAD_MARGIN })),
  // замок курочек и храм древнего острова (их кусочки рисует игра)
  { x: 4060, y: 1460, r: 110 },
  { x: 4830, y: 1370, r: 120 },
  // шахта на горном острове (рама входа)
  { x: 2810, y: 1838, r: 70 },
];

// ------------------------------------------------------------------------------------------------ геометрия

type Poly = G[];

/** Уплотняет ломаную: шаг не больше `step` (игровые единицы). */
function densify(pts: readonly G[], step: number): Poly {
  const out: Poly = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const n = Math.max(1, Math.ceil(dist(a, b) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * Точка внутри круга уходит на его край в сторону, куда она и так смещена от центра; если дорога идёт почти через центр
 * (здание ровно на оси), уходим вбок от направления дороги, а не вдоль неё: иначе дорога прошла бы сквозь здание.
 */
function pushOut(pts: readonly G[], i: number, o: Circle): [number, number] {
  const dx = pts[i][0] - o.x;
  const dy = pts[i][1] - o.y;
  const d = Math.hypot(dx, dy);
  const a = pts[Math.max(0, i - 1)];
  const b = pts[Math.min(pts.length - 1, i + 1)];
  const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = -(b[1] - a[1]) / tl;
  const ny = (b[0] - a[0]) / tl;
  const side = dx * nx + dy * ny; // на какой стороне от дороги центр препятствия
  if (Math.abs(side) < o.r * 0.6) {
    const sg = side < 0 ? -1 : 1;
    // боковое смещение: точка на краю круга по нормали пути
    return [o.x + nx * sg * o.r, o.y + ny * sg * o.r];
  }
  const k = d < 1e-6 ? 1 : o.r / d;
  return d < 1e-6 ? [o.x + o.r, o.y] : [o.x + dx * k, o.y + dy * k];
}

/** Выталкивает точки из круглых препятствий; концы ломаной остаются на месте. Несколько проходов со сглаживанием. */
export function avoid(poly: Poly, obstacles: readonly Circle[], keepEnds = 1): Poly {
  let pts = poly.map((p) => [p[0], p[1]] as [number, number]);
  for (let pass = 0; pass < 6; pass++) {
    for (let i = keepEnds; i < pts.length - keepEnds; i++) {
      for (const o of obstacles) {
        const dx = pts[i][0] - o.x;
        const dy = pts[i][1] - o.y;
        const d = Math.hypot(dx, dy);
        if (d < o.r) pts[i] = pushOut(pts, i, o);
      }
    }
    // лёгкое сглаживание, чтобы изгиб был плавным
    const next = pts.map((p) => [p[0], p[1]] as [number, number]);
    for (let i = keepEnds; i < pts.length - keepEnds; i++) {
      next[i] = [(pts[i - 1][0] + 2 * pts[i][0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * pts[i][1] + pts[i + 1][1]) / 4];
    }
    pts = next;
  }
  // последний проход без сглаживания: гарантия отсутствия пересечений
  for (let i = keepEnds; i < pts.length - keepEnds; i++) {
    for (const o of obstacles) {
      const dx = pts[i][0] - o.x;
      const dy = pts[i][1] - o.y;
      const d = Math.hypot(dx, dy);
      if (d < o.r) pts[i] = pushOut(pts, i, o);
    }
  }
  return pts;
}

/** Catmull-Rom по игровым точкам: плавная дорога без ломаных углов. */
export function smooth(pts: readonly G[], stepsPerSeg = 4): Poly {
  if (pts.length < 3) return pts.map((p) => [p[0], p[1]] as G);
  const out: Poly = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[i];
    const c = pts[i + 1];
    const d = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (k: 0 | 1) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const toPart = (kind: PartKind, g: readonly G[]): RoutePart => {
  const pts = g.map((q) => iso(q[0], q[1]));
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return { kind, pts, g: g.map((q) => [q[0], q[1]] as G), len };
};

/** Дорога по суше: уплотнить, обойти здания, сгладить. */
function landRoad(waypoints: readonly G[]): Poly {
  const dense = densify(waypoints, 36);
  const free = avoid(dense, OBSTACLES);
  return smooth(free, 3);
}

// ------------------------------------------------------------------------------------------------ граф островов

/** Корень причала на острове (откуда начинается морской переход): настил уходит в воду. */
function portRoot(territory: number): G | null {
  if (territory === PIER.territory) return [PIER.x, PIER.shore];
  if (territory === FOX_PIER.territory) return [FOX_PIER.x, FOX_PIER.shore];
  const l = LANDINGS.find((x) => x.territory === territory);
  if (!l) return null;
  const g = landingGeom(l);
  // внутрь острова от кончика мостков
  return [g.tip.x - g.dir[0] * 120, g.tip.y - g.dir[1] * 120];
}

interface Edge {
  to: string;
  w: number;
  kind: PartKind;
  /** Путевые точки ребра в направлении от этой вершины. */
  pts: readonly G[];
}
type Graph = Map<string, Edge[]>;

const isl = (t: number) => `i${t}`;
const water = (ch: number) => `w${ch}`;

function nearestOnPoly(pts: readonly G[], q: G): { idx: number; pt: G; d: number } {
  let best = { idx: 0, pt: pts[0], d: Infinity };
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const pt: G = [a[0] + dx * t, a[1] + dy * t];
    const d = dist(pt, q);
    if (d < best.d) best = { idx: i, pt, d };
  }
  return best;
}

let graphCache: Graph | null = null;
function graph(): Graph {
  if (graphCache) return graphCache;
  const g: Graph = new Map();
  const add = (a: string, b: string, w: number, kind: PartKind, pts: readonly G[]) => {
    if (!g.has(a)) g.set(a, []);
    if (!g.has(b)) g.set(b, []);
    g.get(a)!.push({ to: b, w, kind, pts });
    g.get(b)!.push({ to: a, w, kind, pts: [...pts].reverse() });
  };
  for (const c of BRIDGE_CROSSINGS) add(isl(c.from), isl(c.to), 1, "land", c.pts);
  // морские ссылки; точки главы на воде делят ссылку на две части
  const waters = CHAPTER_PLACES.filter((p) => p.water);
  for (const l of SEA_LINKS) {
    const on = waters
      .map((p) => ({ p, hit: nearestOnPoly(l.pts, p.at) }))
      .filter((x) => x.hit.d < 140)
      .sort((x, y) => x.hit.idx + 0 - (y.hit.idx + 0) || dist(l.pts[x.hit.idx], x.hit.pt) - dist(l.pts[y.hit.idx], y.hit.pt));
    let prev = isl(l.a);
    let prevPts: G[] = [l.pts[0]];
    let from = 0;
    for (const o of on) {
      const nodePt: G = [o.p.at[0], o.p.at[1]];
      const seg: G[] = [...prevPts, ...l.pts.slice(from + 1, o.hit.idx + 1), nodePt];
      add(prev, water(o.p.chapter), 4, "sea", seg);
      prev = water(o.p.chapter);
      prevPts = [nodePt];
      from = o.hit.idx;
    }
    add(prev, isl(l.b), 4, "sea", [...prevPts, ...l.pts.slice(from + 1)]);
  }
  graphCache = g;
  return g;
}

function shortest(from: string, to: string): { v: string; e: Edge | null }[] {
  const g = graph();
  const distTo = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, { v: string; e: Edge }>();
  const open = new Set<string>([from]);
  while (open.size) {
    let u = "";
    let best = Infinity;
    for (const v of open) {
      if ((distTo.get(v) ?? Infinity) < best) {
        best = distTo.get(v)!;
        u = v;
      }
    }
    open.delete(u);
    if (u === to) break;
    for (const e of g.get(u) ?? []) {
      const nd = best + e.w;
      if (nd < (distTo.get(e.to) ?? Infinity)) {
        distTo.set(e.to, nd);
        prev.set(e.to, { v: u, e });
        open.add(e.to);
      }
    }
  }
  if (!distTo.has(to)) return [];
  const path: { v: string; e: Edge | null }[] = [];
  for (let v = to; v !== from; ) {
    const p = prev.get(v)!;
    path.unshift({ v, e: p.e });
    v = p.v;
  }
  path.unshift({ v: from, e: null });
  return path;
}

/** Вершина графа для главы: остров или точка на воде. */
const vertexOf = (chapter: number): string => {
  const pl = placeOf(chapter)!;
  if (pl.water) return water(chapter);
  const n = pl;
  const t = TERRITORIES.find((x) => n.at[0] >= x.rect.x0 && n.at[0] <= x.rect.x1 && n.at[1] >= x.rect.y0 && n.at[1] <= x.rect.y1);
  return isl(t ? t.id : 0);
};

// ------------------------------------------------------------------------------------------------ сегменты

/** Выход из бухты корабелов через ворота горизонта в открытое море. */
export const BAY_EXIT: readonly G[] = [[-420, 2900], [-620, 3000]];

/** Путь между островами-зонами: внутри острова - тропа по участкам, между островами - морской маршрут дугой. */
function landRoute(a: number, b: number): RoutePart {
  const A = placeOf(a)!;
  const B = placeOf(b)!;
  const la = landOfChapter(a);
  const lb = landOfChapter(b);
  if (la && la === lb) {
    const way: G[] = [];
    for (let c = a; c <= b; c++) way.push(landSpot(c)!);
    return toPart("land", smooth(way, 4));
  }
  const from: G[] = !la && TERRITORIES[13] && A.at[0] < TERRITORIES[13].rect.x1 ? [A.at, ...BAY_EXIT] : [A.at];
  const s = from[from.length - 1];
  const dx = B.at[0] - s[0];
  const dy = B.at[1] - s[1];
  const mid: G = [s[0] + dx / 2 - dy * 0.12, s[1] + dy / 2 + dx * 0.12];
  return toPart("sea", smooth([...from, mid, B.at], 8));
}

/** Маршрут от главы `a` к главе `b` (b = a + 1). */
export function routeBetween(a: number, b: number): RouteSegment {
  if (landOfChapter(a) || landOfChapter(b)) {
    const part = landRoute(a, b);
    return { id: `${a}-${b}`, from: a, to: b, parts: [part], len: part.len };
  }
  const A = placeOf(a)!;
  const B = placeOf(b)!;
  const va = vertexOf(a);
  const vb = vertexOf(b);
  const parts: RoutePart[] = [];
  /** Путевые точки текущего сухопутного участка. */
  let land: G[] = [A.at];
  const flushLand = (endAt?: G) => {
    if (endAt) land.push(endAt);
    if (land.length > 1) parts.push(toPart("land", landRoad(land)));
    land = [];
  };
  if (va === vb) {
    if (B.via) land.push(...B.via);
    flushLand(B.at);
  } else {
    const path = shortest(va, vb);
    for (let i = 1; i < path.length; i++) {
      const e = path[i].e!;
      const here = path[i - 1].v;
      if (e.kind === "sea") {
        // на сушу: до корня причала, затем морской участок целиком
        const island = here.startsWith("i") ? Number(here.slice(1)) : -1;
        if (island >= 0) {
          const root = portRoot(island);
          if (root) land.push(root);
          flushLand();
        } else land = [];
        parts.push(toPart("sea", smooth(e.pts, 3)));
        const nextIsland = path[i].v.startsWith("i") ? Number(path[i].v.slice(1)) : -1;
        land = nextIsland >= 0 ? [portRoot(nextIsland) ?? e.pts[e.pts.length - 1]] : [e.pts[e.pts.length - 1]];
      } else {
        land.push(...e.pts);
      }
    }
    if (B.via && vb.startsWith("i")) land.push(...B.via);
    if (vb.startsWith("w")) land = [];
    else flushLand(B.at);
  }
  const len = parts.reduce((n, p) => n + p.len, 0);
  return { id: `${a}-${b}`, from: a, to: b, parts, len };
}

let routeCache: RouteSegment[] | null = null;
/** Все отрезки маршрута 1->2, 2->3, ... */
export function routeSegments(): readonly RouteSegment[] {
  if (!routeCache) {
    routeCache = [];
    for (let c = 1; c < CHAPTER_PLACES.length; c++) routeCache.push(routeBetween(c, c + 1));
  }
  return routeCache;
}

let arcCache: { key: string; segs: RouteSegment[] } | null = null;
onPlacesChange(() => {
  arcCache = null;
});
/**
 * Маршрут для показа на карте: одна дорога на каждый переход между соседними большими главами (от места одной до места следующей).
 * Золотой он становится, когда большая глава, из которой выходит, пройдена (`from` = её последняя подглава).
 * Игровой мир, расчёт мест без деревьев и движение овечки идут по `routeSegments` (подглава за подглавой) и не меняются.
 */
export function arcRouteSegments(arcs: readonly Arc[]): readonly RouteSegment[] {
  // дороги строятся только между доступными большими главами, у которых известны места (блок мог ещё не загрузиться)
  const usable = arcs.filter((a) => !!placeOf(a.anchor));
  const key = usable.map((a) => a.n).join(",");
  if (arcCache?.key === key) return arcCache.segs;
  const segs: RouteSegment[] = [];
  for (let i = 0; i + 1 < usable.length; i++) {
    const a = usable[i];
    const seg = routeBetween(a.anchor, usable[i + 1].anchor);
    segs.push({ ...seg, id: `arc-${a.n}`, from: a.to });
  }
  arcCache = { key, segs };
  return segs;
}

/** Точка на отрезке по доле длины (для движения овечек вдоль дороги). */
export function pointAlong(seg: RouteSegment, frac: number): Pt {
  let left = Math.min(1, Math.max(0, frac)) * seg.len;
  for (const part of seg.parts) {
    if (left <= part.len) {
      for (let i = 1; i < part.pts.length; i++) {
        const d = Math.hypot(part.pts[i].x - part.pts[i - 1].x, part.pts[i].y - part.pts[i - 1].y);
        if (left <= d) {
          const t = d ? left / d : 0;
          return { x: part.pts[i - 1].x + (part.pts[i].x - part.pts[i - 1].x) * t, y: part.pts[i - 1].y + (part.pts[i].y - part.pts[i - 1].y) * t };
        }
        left -= d;
      }
    }
    left -= part.len;
  }
  const last = seg.parts[seg.parts.length - 1];
  return last ? last.pts[last.pts.length - 1] : { x: 0, y: 0 };
}
