/**
 * Сюжетные земли, которых нет среди территорий игры: острова и локации глав 11+ (зоны INTERIORS), лежащие в игре «за горизонтом».
 * Единый источник для карты мира, карты экспедиций, маркеров глав, маршрутов и положения овечек. Всё выводится из INTERIORS:
 * новая зона сама получает место в море, главы, форму берега (по её участкам) и постройки (её игровые кусочки).
 */
import { INTERIORS, type InteriorDef, type Rect } from "../kingdomMap";

export interface Land {
  def: InteriorDef;
  zone: number;
  /** Внутренние главы земли (включительно). */
  first: number;
  last: number;
  /** Середина земли на карте мира (игровые координаты). */
  gx: number;
  gy: number;
  /** Изгиб зоны на карте (у зон с одинаковой разметкой участков острова всё равно разной формы) и середина после изгиба. */
  warp: (x: number, y: number) => [number, number];
  ox: number;
  oy: number;
  /** Во сколько раз земля на карте меньше зоны. */
  scale: number;
  /** Рамка в координатах карты (изометрия). */
  box: Rect;
}

/** Первые четыре зоны - шахта, храм, святилище и архив: они внутри островов игры. */
export const FIRST_LAND_ZONE = 4;
/** Берег вокруг участков зоны (игровые единицы зоны). */
export const COAST_PAD = 300;
const ISO_X = 0.8;
const ISO_Y = 0.4;
/**
 * Архипелаг «левой страницы»: места островов в координатах карты, по порядку глав. Все западнее родного королевства; цепочка
 * петляет, чтобы это читалось как море с островами, а не как список уровней.
 */
const SPOTS: readonly (readonly [number, number])[] = [
  [-4700, 1500],
  [-6800, 450],
  [-6300, -1100],
  [-8800, -650],
  [-9100, 950],
  [-7200, 2350],
  [-4900, 3250],
  [-6900, 4500],
  [-9200, 3750],
  [-11500, 2750],
  [-11700, 800],
  [-11100, -1200],
  [-13700, -150],
  [-14000, 1800],
  [-13300, 3900],
];
/** Новые зоны сверх списка продолжают архипелаг дальше на запад. */
const slotAt = (i: number): readonly [number, number] => SPOTS[i] ?? [-16000 - 2400 * Math.floor((i - SPOTS.length) / 3), ((i - SPOTS.length) % 3) * 1900 - 200];

/** Формы островов: изгиб дугой (радианы), волна и поворот. Остров кораблекрушения (первый) не меняется: его берег и так свой. */
const SHAPES: readonly { bend: number; wave: number; turn: number }[] = [
  { bend: 0, wave: 0, turn: 0 },
  { bend: 3.2, wave: 0, turn: 0.2 },
  { bend: 0, wave: 0.2, turn: -0.5 },
  { bend: -2.6, wave: 0, turn: 0.9 },
  { bend: 1.6, wave: 0.12, turn: -0.9 },
  { bend: 0, wave: -0.24, turn: 0.5 },
  { bend: -3.4, wave: 0, turn: -0.3 },
  { bend: 2.2, wave: 0, turn: 1.6 },
  { bend: 0, wave: 0.15, turn: 0.8 },
  { bend: -1.7, wave: -0.14, turn: 0 },
  { bend: 2.8, wave: 0.08, turn: -1.4 },
  { bend: 0, wave: 0.28, turn: 0.1 },
  { bend: -2.2, wave: 0.1, turn: 2.2 },
  { bend: 3.5, wave: 0, turn: 2.6 },
  { bend: 1.2, wave: -0.2, turn: -0.6 },
];

function warpOf(i: number, cx: number, cy: number, w: number): (x: number, y: number) => [number, number] {
  const { bend, wave, turn } = SHAPES[i % SHAPES.length];
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return (x, y) => {
    let u = x - cx;
    let v = y - cy + Math.sin((u / w) * Math.PI * 2) * wave * w;
    if (bend) {
      const R = w / bend;
      const a = u / R;
      [u, v] = [(R - v) * Math.sin(a), R - (R - v) * Math.cos(a)];
    }
    return [u * cos - v * sin, u * sin + v * cos];
  };
}

function build(): Land[] {
  const defs = INTERIORS.filter((d) => d.id >= FIRST_LAND_ZONE).sort((a, b) => a.chapter - b.chapter);
  return defs.map((def, i) => {
    const rects = def.sections.flatMap((q) => q.walk);
    const cx = (Math.min(...rects.map((r) => r.x0)) + Math.max(...rects.map((r) => r.x1))) / 2;
    const cy = (Math.min(...rects.map((r) => r.y0)) + Math.max(...rects.map((r) => r.y1))) / 2;
    const warp = warpOf(i, cx, cy, Math.max(...rects.map((r) => r.x1)) - Math.min(...rects.map((r) => r.x0)));
    // рамка изогнутого берега: по точкам краёв участков с полями
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const r of rects)
      for (let k = 0; k <= 8; k++) {
        const px = r.x0 - COAST_PAD + ((r.x1 - r.x0 + 2 * COAST_PAD) * k) / 8;
        const py = r.y0 - COAST_PAD + ((r.y1 - r.y0 + 2 * COAST_PAD) * k) / 8;
        for (const [ex, ey] of [
          [px, r.y0 - COAST_PAD],
          [px, r.y1 + COAST_PAD],
          [r.x0 - COAST_PAD, py],
          [r.x1 + COAST_PAD, py],
        ]) {
          const [wx, wy] = warp(ex, ey);
          x0 = Math.min(x0, (wx - wy) * ISO_X);
          x1 = Math.max(x1, (wx - wy) * ISO_X);
          y0 = Math.min(y0, (wx + wy) * ISO_Y);
          y1 = Math.max(y1, (wx + wy) * ISO_Y);
        }
      }
    const scale = Math.min(0.5, 2000 / (x1 - x0), 1150 / (y1 - y0));
    const [sx, sy] = slotAt(i);
    // обратная изометрия: где на карте мира (в игровых координатах) лежит середина земли
    const gx = (sx / ISO_X + sy / ISO_Y) / 2;
    const gy = (sy / ISO_Y - sx / ISO_X) / 2;
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const ox = (mx / ISO_X + my / ISO_Y) / 2;
    const oy = (my / ISO_Y - mx / ISO_X) / 2;
    const hw = ((x1 - x0) / 2) * scale;
    const hh = ((y1 - y0) / 2) * scale;
    const box = { x0: sx - hw, x1: sx + hw, y0: sy - hh - 120, y1: sy + hh + 60 };
    return { def, zone: def.id, first: def.chapter, last: (defs[i + 1]?.chapter ?? def.chapter + 10) - 1, gx, gy, warp, ox, oy, scale, box };
  });
}

export const LANDS: readonly Land[] = build();

/** Первая глава за горизонтом: до неё игрок видит только родное королевство. */
export const NEW_FROM = LANDS[0]?.first ?? Number.MAX_SAFE_INTEGER;

export const landOfChapter = (chapter: number): Land | undefined => LANDS.find((l) => chapter >= l.first && chapter <= l.last);
/** Земли, чьи главы доступны (конец кампании сообщает сервер). Остальных на карте нет совсем. */
export const visibleLands = (end: number): readonly Land[] => LANDS.filter((l) => l.first <= end);

/** Точка зоны -> точка карты мира (обе в игровых координатах). */
export const toLand = (l: Land, x: number, y: number): [number, number] => {
  const [wx, wy] = l.warp(x, y);
  return [l.gx + (wx - l.ox) * l.scale, l.gy + (wy - l.oy) * l.scale];
};

/** Запас вокруг участков зоны, в котором точка ещё считается внутри неё (игровые единицы). */
const INSIDE = 60;

/** Где на карте показать овечку, стоящую в игровой точке: внутри зоны-острова - на этом острове, внутри пещер и храма - у их входа. */
export function mapSpot(x: number, y: number): [number, number] {
  for (const d of INTERIORS) {
    if (!d.sections.some((s) => s.walk.some((r) => x >= r.x0 - INSIDE && x <= r.x1 + INSIDE && y >= r.y0 - INSIDE && y <= r.y1 + INSIDE))) continue;
    const land = LANDS.find((l) => l.zone === d.id);
    if (land) return toLand(land, x, y);
    const host = d.parent !== undefined ? INTERIORS[d.parent] : d;
    return [host.entrance.out.x, host.entrance.out.y];
  }
  return [x, y];
}

/** Место подглавы на своей земле: главы идут по участкам зоны от берега к цели. */
export function landSpot(chapter: number): [number, number] | undefined {
  const l = landOfChapter(chapter);
  if (!l) return undefined;
  const k = Math.min(chapter - l.first, l.def.sections.length - 1);
  const p = l.def.sections[k].checkpoint;
  return toLand(l, p.x, p.y);
}
