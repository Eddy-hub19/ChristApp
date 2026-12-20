/**
 * Конфигурация живой карты кампании. Мир карты - это настоящий мир игры (острова, мосты, площадки зданий из kingdomMap),
 * а не картинка: координаты игры переводятся в изометрию (toIso), единица карты = 1 экранная единица игры до зума.
 *
 * Как добавить главу: допишите узел в MAP_NODES (его остров и площадки уже есть в игре), путевые точки дороги к нему в
 * MAP_SEGMENTS, поднимите lastMapChapter и добавьте территорию в MAP_TERRITORIES. Остальной код менять не нужно.
 */
import { SITES, TERRITORIES, toIso, type Rect as GameRect, type SiteDef } from "../kingdomMap";

export interface Pt {
  x: number;
  y: number;
}
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Игровые координаты -> координаты карты (изометрия игры). */
export const iso = (gx: number, gy: number): Pt => {
  const p = toIso(gx, gy);
  return { x: p.sx, y: p.sy };
};

/** Последняя глава, чья территория готова. Дальше дорога уходит за край готовой карты. */
export const lastMapChapter = 2;

/** Острова, которые попадают в рамку карты. Раскрываются (когда игрок дошёл) только те, чья глава уже готова; остальные остаются под туманом. */
export const MAP_TERRITORIES: readonly number[] = [0, 1, 2, 3];
export const isMapped = (territory: number) => (TERRITORIES[territory]?.chapter ?? Infinity) <= lastMapChapter;

/** Здания, которые карта рисует: площадки глав готовой части карты. */
export const mapSites = (): SiteDef[] => SITES.filter((s) => s.chapter <= lastMapChapter && MAP_TERRITORIES.includes(s.territory));

export interface MapNode {
  chapter: number;
  territory: number;
  /** Игровые координаты точки. */
  gx: number;
  gy: number;
  /** Координаты на карте. */
  x: number;
  y: number;
}
const node = (chapter: number, territory: number, gx: number, gy: number): MapNode => ({ chapter, territory, gx, gy, ...iso(gx, gy) });

/** Сюжетные точки: чуть впереди (ближе к зрителю) здания главы, чтобы значок не закрывал крышу. */
export const MAP_NODES: readonly MapNode[] = [node(1, 0, 760, 850), node(2, 1, 2050, 590)];

export const nodeOf = (chapter: number): MapNode | undefined => MAP_NODES.find((n) => n.chapter === chapter);

/** Конец готового маршрута: дорога уходит по мосту на юг (остров главы 4 ещё под туманом). */
export const FRONTIER_G = { x: 2000, y: 905 } as const;
export const FRONTIER: Pt = iso(FRONTIER_G.x, FRONTIER_G.y);

export interface MapSegment {
  id: string;
  /** Глава, из которой выходит отрезок: он золотой, когда эта глава пройдена. */
  from: number;
  /** Путевые точки в игровых координатах (проходят между площадками, по мосту). */
  g: readonly Pt[];
  toFrontier: boolean;
}

export const MAP_SEGMENTS: readonly MapSegment[] = [
  {
    id: "1-2",
    from: 1,
    toFrontier: false,
    g: [
      { x: 760, y: 850 },
      { x: 800, y: 760 },
      { x: 910, y: 700 },
      { x: 960, y: 620 },
      { x: 1080, y: 580 },
      { x: 1220, y: 560 },
      { x: 1380, y: 545 },
      { x: 1560, y: 540 },
      { x: 1680, y: 540 },
      { x: 1790, y: 545 },
      { x: 1900, y: 570 },
      { x: 2050, y: 590 },
    ],
  },
  {
    id: "2-end",
    from: 2,
    toFrontier: true,
    g: [
      { x: 2050, y: 590 },
      { x: 2020, y: 680 },
      { x: 2000, y: 770 },
      { x: 2000, y: 840 },
      { x: FRONTIER_G.x, y: FRONTIER_G.y },
    ],
  },
];

/** Сглаживание Catmull-Rom: точки дороги в координатах карты, плотные настолько, чтобы рисовать обычной ломаной. */
export function smoothRoad(g: readonly Pt[], steps = 8): Pt[] {
  const p = g.map((q) => iso(q.x, q.y));
  if (p.length < 3) return p;
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[i];
    const c = p[i + 1];
    const d = p[Math.min(p.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * b.x + (-a.x + c.x) * t + (2 * a.x - 5 * b.x + 4 * c.x - d.x) * t2 + (-a.x + 3 * b.x - 3 * c.x + d.x) * t3),
        y: 0.5 * (2 * b.y + (-a.y + c.y) * t + (2 * a.y - 5 * b.y + 4 * c.y - d.y) * t2 + (-a.y + 3 * b.y - 3 * c.y + d.y) * t3),
      });
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

const polyCache = new Map<string, Pt[]>();
export const roadPoly = (seg: MapSegment): Pt[] => {
  let v = polyCache.get(seg.id);
  if (!v) polyCache.set(seg.id, (v = smoothRoad(seg.g)));
  return v;
};

/** Игровая точка близко к дороге (для чистки декора вдоль неё): считается по путевым точкам игры. */
export function nearRoadG(gx: number, gy: number, r: number): boolean {
  for (const seg of MAP_SEGMENTS) {
    for (let i = 0; i + 1 < seg.g.length; i++) {
      const a = seg.g[i];
      const b = seg.g[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((gx - a.x) * dx + (gy - a.y) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(gx - (a.x + dx * t), gy - (a.y + dy * t)) < r) return true;
    }
  }
  return false;
}

const isoBounds = (rects: readonly GameRect[]): Rect => {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const r of rects) {
    for (const [gx, gy] of [
      [r.x0, r.y0],
      [r.x1, r.y0],
      [r.x1, r.y1],
      [r.x0, r.y1],
    ]) {
      const p = iso(gx, gy);
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
  }
  return { x0, y0, x1, y1 };
};

/** Рамка карты: готовые и ближайшие острова плюс полоса океана. */
export const WORLD_BOUNDS: Rect = (() => {
  const b = isoBounds(MAP_TERRITORIES.map((id) => TERRITORIES[id].rect));
  return { x0: b.x0 - 260, x1: b.x1 + 260, y0: b.y0 - 240, y1: b.y1 + 300 };
})();

/** Куда смотреть, если текущая глава за пределами готовой карты: середина между последней точкой и концом маршрута. */
export const ROUTE_END: Pt = (() => {
  const last = MAP_NODES[MAP_NODES.length - 1];
  return { x: (last.x + FRONTIER.x) / 2, y: (last.y + FRONTIER.y) / 2 };
})();

export const focusOf = (chapter: number): Pt => (chapter <= lastMapChapter ? (nodeOf(chapter) ?? ROUTE_END) : ROUTE_END);

/** Масштаб «рассмотреть территорию»: здания видны крупно. */
export const DETAIL_ZOOM = 1.15;
