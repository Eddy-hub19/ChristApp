/**
 * Конфигурация художественной карты сюжета («Главы»).
 *
 * Карта модульная: мир состоит из территорий-тайлов одинакового размера на сетке. Одна глава = одна территория = одна
 * сюжетная точка. Чтобы добавить главу, достаточно дописать одну запись в TERRITORIES (клетка сетки, точка, путь дороги
 * к следующей главе, файл тайла); мир, дорога, границы и связи вычисляются ниже. Дорога, номера, замки, овечки, туман и
 * состояния рисуются программно поверх картинок и в ассеты не встраиваются.
 *
 * Единицы: «мю» (mu) = 1 пиксель утверждённого мастер-холста (разрешение не увеличивалось). Все координаты - мировые:
 * (0, 0) - левый верхний угол мастера. Тайл (col, row) занимает [col·W, (col+1)·W] × [row·H, (row+1)·H].
 */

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

/** Размер тайла территории и перекрытие со всех сторон (bleed). Картинка тайла = (w + 2·bleed) × (h + 2·bleed). */
export const TILE = { w: 594, h: 442, bleed: 36 } as const;

/** Ассеты лежат в public/campaign-map/. Тайлы поставляются в родном разрешении мастера (1x). */
export const ASSET_ROOT = "/campaign-map";

export type TerrainTheme = "forest" | "settlement" | "farmland" | "valley" | "wolves" | "castle";

/** Дополнительный объект поверх тайла (для будущих глав: босс, событие). Мировые координаты, якорь - нижний центр. */
export interface MapObjectDef {
  id: string;
  role: "landmark" | "decor" | "boss";
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  /** Файл в public/campaign-map/objects/; undefined, пока ассет не поставлен (рисуется плейсхолдер). */
  file?: string;
}

export interface MapTerritory {
  id: string;
  chapter: number;
  col: number;
  row: number;
  /** Тема: цвет плейсхолдера и миниатюры. */
  theme: TerrainTheme;
  /** Файл тайла в public/campaign-map/territories/; art заполняется, когда ассет поставлен (иначе рисуется плейсхолдер). */
  artFile: string;
  art?: string;
  /** Сюжетная точка (мировые координаты). */
  node: Pt;
  /** Промежуточные точки дороги от этой точки к точке следующей главы (мировые; сама точка и следующая не входят). */
  roadNext: readonly Pt[];
  /** Морской участок после дороги (пунктир): у последней территории он уходит за край готовой карты. */
  seaNext?: readonly Pt[];
  objects: readonly MapObjectDef[];
  /** Описание сцены для художника и документации. */
  brief: string;
}

const T = TILE;

export const TERRITORIES: readonly MapTerritory[] = [
  {
    id: "t01",
    chapter: 1,
    col: 0,
    row: 0,
    theme: "forest",
    artFile: "t01-forest-start.webp",
    art: "t01-forest-start.webp",
    node: { x: 300, y: 312 },
    roadNext: [
      { x: 395, y: 318 },
      { x: 470, y: 322 },
      { x: 545, y: 300 },
      { x: 610, y: 272 },
      { x: 690, y: 292 },
      { x: 770, y: 322 },
    ],
    objects: [],
    brief: "Глава 1 «Новое начало»: домик с соломенной крышей, костёр и пень на опушке густого леса. Дорога начинается на поляне перед домом.",
  },
  {
    id: "t02",
    chapter: 2,
    col: 1,
    row: 0,
    theme: "settlement",
    artFile: "t02-forest-settlement.webp",
    art: "t02-forest-settlement.webp",
    node: { x: 860, y: 300 },
    roadNext: [
      { x: 800, y: 335 },
      { x: 755, y: 380 },
      { x: 715, y: 440 },
      { x: 690, y: 500 },
      { x: 628, y: 558 },
      { x: 590, y: 612 },
      { x: 580, y: 668 },
      { x: 600, y: 715 },
      { x: 660, y: 735 },
      { x: 740, y: 732 },
      { x: 805, y: 712 },
    ],
    objects: [],
    brief: "Глава 2 «Лесное поселение»: лесопилка, склад, навес с брёвнами, дома первых жителей. Дорога огибает ручей с водопадом.",
  },
  {
    id: "t03",
    chapter: 3,
    col: 1,
    row: 1,
    theme: "farmland",
    artFile: "t03-fertile-fields.webp",
    art: "t03-fertile-fields.webp",
    node: { x: 860, y: 690 },
    roadNext: [
      { x: 805, y: 712 },
      { x: 740, y: 732 },
      { x: 660, y: 735 },
      { x: 600, y: 720 },
      { x: 520, y: 732 },
      { x: 450, y: 735 },
    ],
    objects: [],
    brief: "Глава 3 «Плодородные земли»: красный амбар, ветряная мельница, пекарня, пшеничное поле, огород, куры. Точка во дворе фермы.",
  },
  {
    id: "t04",
    chapter: 4,
    col: 0,
    row: 1,
    theme: "valley",
    artFile: "t04-stone-valley.webp",
    art: "t04-stone-valley.webp",
    node: { x: 350, y: 720 },
    roadNext: [
      { x: 310, y: 775 },
      { x: 285, y: 830 },
      { x: 268, y: 890 },
      { x: 255, y: 950 },
      { x: 245, y: 1005 },
    ],
    objects: [],
    brief: "Глава 4 «Каменная долина»: кузница, вход в шахту, кристаллы, скалы. Дорога спускается к сторожевым башням.",
  },
  {
    id: "t05",
    chapter: 5,
    col: 0,
    row: 2,
    theme: "wolves",
    artFile: "t05-wolf-threat.webp",
    art: "t05-wolf-threat.webp",
    node: { x: 240, y: 1050 },
    roadNext: [
      { x: 310, y: 1062 },
      { x: 365, y: 1005 },
      { x: 405, y: 960 },
      { x: 455, y: 915 },
      { x: 510, y: 890 },
      { x: 575, y: 915 },
      { x: 625, y: 970 },
      { x: 690, y: 1038 },
      { x: 780, y: 1062 },
    ],
    objects: [],
    brief: "Глава 5 «Волчья угроза»: две сторожевые башни с частоколом, волчья пещера. Точка перед воротами частокола.",
  },
  {
    id: "t06",
    chapter: 6,
    col: 1,
    row: 2,
    theme: "castle",
    artFile: "t06-flock-castle.webp",
    art: "t06-flock-castle.webp",
    node: { x: 880, y: 1064 },
    roadNext: [
      { x: 960, y: 1080 },
      { x: 1050, y: 1086 },
      { x: 1120, y: 1082 },
      { x: 1150, y: 1080 },
    ],
    // дальше путь уходит за море: за пределами готовой карты (никакой связи с удалёнными главами)
    seaNext: [
      { x: 1200, y: 1082 },
      { x: 1260, y: 1090 },
      { x: 1358, y: 1078 },
    ],
    objects: [],
    brief: "Глава 6 «Королевство отары»: замок с синими крышами и красными знамёнами на утёсе у моря. Дорога идёт вдоль обрыва к причалу.",
  },
];

/** Прямоугольник тайла в мировых координатах без перекрытия. */
export const tileRect = (t: MapTerritory): Rect => ({ x0: t.col * T.w, y0: t.row * T.h, x1: (t.col + 1) * T.w, y1: (t.row + 1) * T.h });

/** Прямоугольник тайла вместе с перекрытием (bleed): так лежит картинка. */
export const MAP_BLEED_RECT = (t: MapTerritory): Rect => {
  const r = tileRect(t);
  return { x0: r.x0 - T.bleed, y0: r.y0 - T.bleed, x1: r.x1 + T.bleed, y1: r.y1 + T.bleed };
};

export interface MapNodeDef {
  chapter: number;
  territory: string;
  x: number;
  y: number;
}

export interface MapSegment {
  id: string;
  from: number;
  /** Номер следующей главы (для последнего отрезка - первая ещё не нарисованная). */
  to: number;
  /** Сухопутная дорога. */
  points: readonly Pt[];
  /** SVG path сухопутной части в мировых координатах. */
  d: string;
  /** Морской участок (пунктир) после дороги, если есть. */
  seaPoints?: readonly Pt[];
  seaD?: string;
  /** Последний отрезок: путь уходит за край готовой карты. */
  toFrontier: boolean;
}

const sortedTerritories = [...TERRITORIES].sort((a, b) => a.chapter - b.chapter);
const lastTerritory = sortedTerritories[sortedTerritories.length - 1];

export const MAP_NODES: readonly MapNodeDef[] = sortedTerritories.map((t) => ({ chapter: t.chapter, territory: t.id, x: t.node.x, y: t.node.y }));

/** Конец готового маршрута: куда уходит дорога за край карты (маркер «Дорога продолжается»). */
export const FRONTIER: Pt = (() => {
  const tail = lastTerritory.seaNext ?? lastTerritory.roadNext;
  return tail.length ? tail[tail.length - 1] : lastTerritory.node;
})();

/** Ломаная -> гладкий кубический путь (Catmull-Rom, tension 0.5). */
export function smoothPath(pts: readonly Pt[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0].x} ${pts[0].y}`;
  let d = `M${r(pts[0].x)} ${r(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${r(c1.x)} ${r(c1.y)} ${r(c2.x)} ${r(c2.y)} ${r(p2.x)} ${r(p2.y)}`;
  }
  return d;
}
const r = (n: number) => Math.round(n * 10) / 10;

function buildSegments(): MapSegment[] {
  const out: MapSegment[] = [];
  for (let i = 0; i < sortedTerritories.length; i++) {
    const a = sortedTerritories[i];
    const b = sortedTerritories[i + 1];
    const sea = a.seaNext?.length ? a.seaNext : undefined;
    const land: Pt[] = [a.node, ...a.roadNext];
    if (b && !sea) land.push(b.node);
    let seaPoints: Pt[] | undefined;
    if (sea) {
      seaPoints = [land[land.length - 1], ...sea];
      if (b) seaPoints.push(b.node);
    }
    out.push({
      id: `s${a.chapter}`,
      from: a.chapter,
      to: a.chapter + 1,
      points: land,
      d: smoothPath(land),
      seaPoints,
      seaD: seaPoints ? smoothPath(seaPoints) : undefined,
      toFrontier: !b,
    });
  }
  return out;
}
export const MAP_SEGMENTS: readonly MapSegment[] = buildSegments();

/** Границы мира: все тайлы с перекрытием + область за маркером «Дорога продолжается». */
export const WORLD_BOUNDS: Rect = (() => {
  const rects = TERRITORIES.map(MAP_BLEED_RECT);
  const b: Rect = { x0: Math.min(...rects.map((q) => q.x0)), y0: Math.min(...rects.map((q) => q.y0)), x1: Math.max(...rects.map((q) => q.x1)), y1: Math.max(...rects.map((q) => q.y1)) };
  const pad = 110;
  return { x0: b.x0, y0: b.y0, x1: Math.max(b.x1, FRONTIER.x + pad), y1: Math.max(b.y1, FRONTIER.y + pad) };
})();

export const mapChapterIds = (): readonly number[] => sortedTerritories.map((t) => t.chapter);
export const lastMapChapter = lastTerritory.chapter;
export const nodeOf = (chapter: number): MapNodeDef | undefined => MAP_NODES.find((n) => n.chapter === chapter);
export const territoryOf = (chapter: number): MapTerritory | undefined => TERRITORIES.find((t) => t.chapter === chapter);

/** Точка камеры «конец маршрута» (когда текущая глава ещё не нарисована): между последней точкой и маркером продолжения. */
export const ROUTE_END: Pt = (() => {
  const n = nodeOf(lastMapChapter) ?? FRONTIER;
  return { x: (n.x + FRONTIER.x) / 2, y: (n.y + FRONTIER.y) / 2 };
})();

export const artUrl = (t: MapTerritory) => (t.art ? `${ASSET_ROOT}/territories/${t.art}` : null);
export const objectUrl = (o: MapObjectDef) => (o.file ? `${ASSET_ROOT}/objects/${o.file}` : null);
/** Сколько территорий и объектов ещё без ассета (для готовой карты первых шести глав должно быть 0). */
export const placeholderCount = () => TERRITORIES.filter((t) => !t.art).length + TERRITORIES.reduce((n, t) => n + t.objects.filter((o) => !o.file).length, 0);
