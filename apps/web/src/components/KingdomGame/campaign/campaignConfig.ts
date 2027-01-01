/**
 * Конфигурация живой карты кампании. Мир карты - настоящий мир игры (острова, мосты, площадки зданий, сюжетные места из kingdomMap),
 * а не картинка: игровые координаты переводятся в изометрию игры (toIso), единица карты = 1 экранная единица игры до зума.
 *
 * Как добавить главу (31+): допишите запись в CHAPTER_PLACES (территория берётся из игры, координаты - место главы в мире),
 * при необходимости море между островами в SEA_LINKS. Дорога строится сама (мосты, обход зданий), камера берёт `cam` из записи.
 * Остальной код менять не нужно: компонент и рендер работают с этими данными.
 */
import { FOREST_TRAIL, INTERIORS, SITES, TERRITORIES, toIso, type Rect as GameRect } from "../kingdomMap";
import { ANCIENT_ROAD } from "../kingdomAncient";
import { HEN_ROADS } from "../kingdomHenLayout";
import { MOUNTAIN_TRAIL } from "../kingdomMountain";
import { landSpot, visibleLands } from "./campaignLands";
import { VALLEY } from "../winter/config";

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
export type G = readonly [number, number];

/** Игровые координаты -> координаты карты (изометрия игры). */
export const iso = (gx: number, gy: number): Pt => {
  const p = toIso(gx, gy);
  return { x: p.sx, y: p.sy };
};

/** Сюжетные противники: у каждого есть модель в игре. */
export type BossKind = "wolfLeader" | "alpha" | "bear" | "foxKing" | "caveBear" | "ancientGuard" | "guardian";

/** Подземные сцены (отдельные изометрические локации; номера = INTERIORS игры). */
export type SceneId = "mine" | "temple";
export const SCENE_INTERIOR: Record<SceneId, number> = { mine: 0, temple: 1 };

export interface ChapterPlace {
  chapter: number;
  /** Точка главы на карте (игровые координаты): рядом с её зданием или местом сюжета. */
  at: G;
  /** Точка на воде (лодка): не принадлежит острову. */
  water?: boolean;
  /** Остров, к которому относится глава (его туман рассеивается с этой главой). Нужен для точек на воде; иначе вычисляется по координатам. */
  territory?: number;
  /** Камера при выборе: центр кадра (по умолчанию точка главы) и масштаб (по умолчанию DETAIL_ZOOM). */
  cam?: { focus?: G; zoom?: number };
  /** Сюжетный противник и место сражения. Показывается на текущей и пройденной главе; у закрытой скрыт. */
  boss?: { kind: BossKind; at: G; scene?: SceneId };
  /** Подземная сцена, куда ведёт эта глава (вход - в игровом мире рядом с точкой). */
  scene?: SceneId;
  /** Путевые точки дороги к этой главе внутри острова (после входа на остров или от точки прошлой главы): настоящие тропы игры. */
  via?: readonly G[];
}

const p = (chapter: number, at: G, extra: Partial<ChapterPlace> = {}): ChapterPlace => ({ chapter, at, ...extra });

/**
 * Места всех глав. Координаты - игровые (kingdomMap.SITES, CLUES, LAIRS, FORT, FOREST, MOUNTAIN, HEN, ANCIENT):
 * точка стоит чуть впереди здания/места, чтобы значок не закрывал крышу.
 */
export const CHAPTER_PLACES: readonly ChapterPlace[] = [
  p(1, [760, 850], { cam: { focus: [740, 790] } }),
  p(2, [2050, 590], { cam: { focus: [2020, 560] } }),
  p(3, [810, 2110], { cam: { focus: [810, 2040] } }),
  p(4, [1900, 1350], { cam: { focus: [1960, 1300] } }),
  p(5, [1000, 780], { cam: { focus: [830, 880], zoom: 0.8 } }),
  p(6, [740, 610], { cam: { focus: [860, 600], zoom: 0.95 }, boss: { kind: "wolfLeader", at: [940, 650] } }),
  p(7, [2060, 2040], { cam: { zoom: 0.9 } }),
  p(8, [400, 935], { cam: { focus: [520, 860], zoom: 0.85 } }),
  p(9, [1170, 880], { cam: { focus: [1180, 830] } }),
  p(10, [2130, 1350], { cam: { focus: [2040, 1300] } }),
  p(11, [340, 370], { cam: { focus: [310, 320], zoom: 1.0 } }),
  p(12, [1050, 545], { cam: { focus: [1060, 500] } }),
  p(13, [2820, 600], { cam: { focus: [2820, 560], zoom: 0.95 } }),
  p(14, [640, 1150], { cam: { focus: [760, 960], zoom: 0.8 } }),
  p(15, [2850, 1290], { cam: { focus: [2930, 1280], zoom: 0.9 }, boss: { kind: "alpha", at: [3000, 1280] } }),
  p(16, [1200, 1260], { cam: { focus: [1000, 1100], zoom: 0.75 } }),
  p(17, [1270, 1535], { cam: { focus: [1320, 1580] } }),
  p(18, [1365, 1990], { water: true, territory: 0, cam: { focus: [1400, 2200], zoom: 0.55 } }),
  p(19, [1560, 2860], { cam: { focus: [1540, 2900], zoom: 0.8 } }),
  p(20, [1630, 2980], { cam: { focus: [1580, 2960], zoom: 0.95 } }),
  p(21, [1500, 2520], { water: true, territory: 7, cam: { focus: [1500, 2640], zoom: 0.7 } }),
  p(22, [1535, 1285], { cam: { focus: [1280, 1230], zoom: 0.8 } }),
  p(23, [1540, 3900], { cam: { focus: [1540, 3930], zoom: 1.0 }, boss: { kind: "bear", at: [1540, 3990] }, via: FOREST_TRAIL.slice(1, 4) }),
  p(24, [1550, 4390], { cam: { focus: [1550, 4480], zoom: 0.8 } }),
  p(25, [1550, 4590], { cam: { focus: [1550, 4660], zoom: 0.95 }, boss: { kind: "foxKing", at: [1550, 4670] }, via: [[1550, 4520]] }),
  p(26, [900, 1270], { cam: { focus: [860, 1180], zoom: 0.95 } }),
  p(27, [2810, 1905], { via: MOUNTAIN_TRAIL.slice(0, 6), cam: { focus: [2810, 1860], zoom: 1.0 }, scene: "mine", boss: { kind: "caveBear", at: [6200, 540], scene: "mine" } }),
  p(28, [3930, 1650], { via: HEN_ROADS[0].slice(0, 5), cam: { focus: [3930, 1580], zoom: 0.8 } }),
  p(29, [4700, 1690], { via: ANCIENT_ROAD.slice(0, 4), cam: { focus: [4740, 1640], zoom: 0.8 }, boss: { kind: "ancientGuard", at: [4680, 1730] } }),
  p(30, [4830, 1530], { via: ANCIENT_ROAD.slice(4, 7), cam: { focus: [4830, 1450], zoom: 1.0 }, scene: "temple", boss: { kind: "guardian", at: [8790, 1075], scene: "temple" } }),
];

/** Места глав новых блоков: регистрируются, когда ленивый модуль блока загружен (сервер открыл блок). */
const EXTRA_PLACES = new Map<number, ChapterPlace>();
const EXTRA_NODES = new Map<number, MapNode>();
export const placeOf = (chapter: number): ChapterPlace | undefined => CHAPTER_PLACES[chapter - 1] ?? EXTRA_PLACES.get(chapter);
/** Подписчики на изменение мест (кэши маршрутов сбрасываются). */
const placeListeners: (() => void)[] = [];
export const onPlacesChange = (fn: () => void) => void placeListeners.push(fn);
export function registerPlaces(list: readonly ChapterPlace[]) {
  for (const pl of list) {
    if (pl.chapter <= CHAPTER_PLACES.length) continue; // блок 1 - в бандле, не переопределяется
    // главы на островах-зонах стоят на самом острове (campaignLands), а не на точке в море из модуля блока
    const spot = landSpot(pl.chapter);
    EXTRA_PLACES.set(pl.chapter, spot ? { ...pl, at: spot, cam: { focus: spot, zoom: 0.75 } } : pl);
    EXTRA_NODES.delete(pl.chapter);
  }
  for (const fn of placeListeners) fn();
}

export interface MapNode {
  chapter: number;
  territory: number;
  gx: number;
  gy: number;
  x: number;
  y: number;
  water: boolean;
}

/** Остров, в чьих границах лежит игровая точка (-1 - вода). */
export function territoryAtG(gx: number, gy: number): number {
  for (const t of TERRITORIES) {
    const r = t.rect;
    if (gx >= r.x0 && gx <= r.x1 && gy >= r.y0 && gy <= r.y1) return t.id;
  }
  return -1;
}

export const MAP_NODES: readonly MapNode[] = CHAPTER_PLACES.map((pl) => {
  const [gx, gy] = pl.at;
  const terr = pl.territory ?? territoryAtG(gx, gy);
  return { chapter: pl.chapter, territory: terr, gx, gy, water: !!pl.water, ...iso(gx, gy) };
});

export const nodeOf = (chapter: number): MapNode | undefined => {
  const base = MAP_NODES[chapter - 1];
  if (base) return base;
  const hit = EXTRA_NODES.get(chapter);
  if (hit) return hit;
  const pl = EXTRA_PLACES.get(chapter);
  if (!pl) return undefined;
  const [gx, gy] = pl.at;
  const n: MapNode = { chapter, territory: pl.territory ?? territoryAtG(gx, gy), gx, gy, water: !!pl.water, ...iso(gx, gy) };
  EXTRA_NODES.set(chapter, n);
  return n;
};

/** Масштаб «рассмотреть территорию» по умолчанию. */
export const DETAIL_ZOOM = 1.1;

/** Центр кадра и масштаб при выборе главы (индивидуальная композиция камеры). */
export function cameraOf(chapter: number): { focus: Pt; zoom: number } {
  const pl = placeOf(chapter);
  const n = nodeOf(chapter);
  const f = pl?.cam?.focus;
  return { focus: f ? iso(f[0], f[1]) : n ? { x: n.x, y: n.y } : { x: 0, y: 0 }, zoom: pl?.cam?.zoom ?? DETAIL_ZOOM };
}

/** Куда смотреть, чтобы видеть главу (точка главы на карте). */
export const focusOf = (chapter: number): Pt => {
  const n = nodeOf(Math.min(Math.max(1, chapter), MAP_NODES.length));
  return n ? { x: n.x, y: n.y } : { x: 0, y: 0 };
};

// ------------------------------------------------------------------------------------------------ море и мосты

/** Морской переход между островами без моста: путевые точки по воде от причала до причала (игровые координаты). */
export interface SeaLink {
  a: number;
  b: number;
  /** От острова `a` к острову `b`: первая точка - причал `a`, последняя - причал `b`. */
  pts: readonly G[];
}
export const SEA_LINKS: readonly SeaLink[] = [
  // дом -> лисий остров: вниз по реке от причала базового острова (PIER -> FOX_PIER)
  { a: 0, b: 7, pts: [[1330, 1790], [1360, 1980], [1430, 2260], [1490, 2480], [1500, 2614]] },
  // лисий остров -> горный: на восток между фруктовым и лисьим к южному причалу горы (LANDINGS id 10)
  { a: 7, b: 10, pts: [[1500, 2614], [1700, 2560], [2050, 2540], [2450, 2500], [2820, 2424]] },
  // гора -> курочки: вокруг гор на восток, к западному причалу острова курочек (LANDINGS id 11)
  { a: 10, b: 11, pts: [[2820, 2424], [3150, 2480], [3330, 2280], [3320, 1900], [3356, 1680]] },
  // курочки -> древний остров: вокруг острова курочек с юга, к западному причалу древнего (LANDINGS id 12)
  { a: 11, b: 12, pts: [[3356, 1680], [3330, 2060], [3800, 2200], [4300, 2150], [4356, 1680]] },
];

/** Мостовой переход между островами: подход, центр моста, подход (игровые координаты). Строится из TERRITORIES игры. */
export interface Crossing {
  from: number;
  to: number;
  pts: readonly [G, G, G];
}
export const BRIDGE_CROSSINGS: readonly Crossing[] = TERRITORIES.filter((t) => t.bridge).map((t) => {
  const b = t.bridge!;
  const r = b.rect;
  const cx = (r.x0 + r.x1) / 2;
  const cy = (r.y0 + r.y1) / 2;
  const reach = 90;
  const A = TERRITORIES[b.from].rect;
  const dir: [number, number] = b.axis === "x" ? [Math.sign(t.rect.x0 + t.rect.x1 - (A.x0 + A.x1)) || 1, 0] : [0, Math.sign(t.rect.y0 + t.rect.y1 - (A.y0 + A.y1)) || 1];
  const half = b.axis === "x" ? (r.x1 - r.x0) / 2 : (r.y1 - r.y0) / 2;
  const back: G = [cx - dir[0] * (half + reach), cy - dir[1] * (half + reach)];
  const front: G = [cx + dir[0] * (half + reach), cy + dir[1] * (half + reach)];
  return { from: b.from, to: t.id, pts: [back, [cx, cy], front] as const };
});

// ------------------------------------------------------------------------------------------------ границы мира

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
      const q = iso(gx, gy);
      x0 = Math.min(x0, q.x);
      x1 = Math.max(x1, q.x);
      y0 = Math.min(y0, q.y);
      y1 = Math.max(y1, q.y);
    }
  }
  return { x0, y0, x1, y1 };
};

/** Рамка всей карты: все территории игры плюс полоса океана. */
export const WORLD_BOUNDS: Rect = (() => {
  const b = isoBounds(TERRITORIES.map((t) => t.rect));
  return { x0: b.x0 - 300, x1: b.x1 + 300, y0: b.y0 - 260, y1: b.y1 + 320 };
})();

/** Зимняя долина лежит западнее и выше всех территорий; запас сверху - под гору и лес. */
const VALLEY_BOUNDS: Rect = (() => {
  const b = isoBounds([VALLEY.rect]);
  return { x0: b.x0 - 300, x1: b.x1 + 300, y0: b.y0 - 420, y1: b.y1 + 320 };
})();

/** Рамка карты для этой кампании: домашние территории, открытые ей острова и (зимой) долина. */
export function worldBounds(end: number, valley = false): Rect {
  const b = { ...WORLD_BOUNDS };
  if (valley) {
    b.x0 = Math.min(b.x0, VALLEY_BOUNDS.x0);
    b.x1 = Math.max(b.x1, VALLEY_BOUNDS.x1);
    b.y0 = Math.min(b.y0, VALLEY_BOUNDS.y0);
    b.y1 = Math.max(b.y1, VALLEY_BOUNDS.y1);
  }
  for (const l of visibleLands(end)) {
    b.x0 = Math.min(b.x0, l.box.x0 - 200);
    b.x1 = Math.max(b.x1, l.box.x1 + 200);
    b.y0 = Math.min(b.y0, l.box.y0 - 200);
    b.y1 = Math.max(b.y1, l.box.y1 + 240);
  }
  return b;
}

/** Рамка подземной сцены: проходимые участки зоны плюс поле вокруг. */
export function sceneBounds(scene: SceneId): Rect {
  const def = INTERIORS[SCENE_INTERIOR[scene]];
  const rects: GameRect[] = [];
  for (const s of def.sections) for (const r of s.walk) rects.push(r);
  const b = isoBounds(rects);
  return { x0: b.x0 - 180, x1: b.x1 + 180, y0: b.y0 - 200, y1: b.y1 + 220 };
}

/** Здания: все площадки игры (карта показывает их по реальному прогрессу). */
export const MAP_SITES = SITES;
