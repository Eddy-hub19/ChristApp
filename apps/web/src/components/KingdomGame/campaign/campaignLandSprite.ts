/**
 * Растр острова-зоны для карты мира: берег по участкам зоны (неровный, без прямоугольников), обрыв, песок, земля участков и настоящие
 * игровые кусочки зоны (деревья, скалы, постройки, маяк, причалы, пещеры). Рисуется один раз и кэшируется рендером карты.
 */
import { ISO_X, ISO_Y, rng, type Rect } from "../kingdomMap";
import { ZONE_ART } from "../kingdomZoneArt";
import type { PieceEnv } from "../kingdomFort";
import type { Layer } from "../kingdomSprites";
import type { KingdomWorld } from "../kingdomWorld";
import { toLand, type Land } from "./campaignLands";

/** Пикселей растра на единицу карты: дальний и ближний планы. */
export const LAND_RES = { far: 0.24, near: 0.6 } as const;
/** Расстояние между точками берега (игровые единицы зоны). */
const COAST_STEP = 110;

/** Неровный контур вокруг участка: одна и та же форма при каждом рисовании. */
export function coastOf(r: Rect, pad: number): [number, number][] {
  const rnd = rng(Math.round(r.x0 * 7 + r.y0 * 13));
  const out: [number, number][] = [];
  const side = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number) => {
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / COAST_STEP));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const d = pad * (0.55 + rnd() * 0.9);
      out.push([ax + (bx - ax) * t + nx * d, ay + (by - ay) * t + ny * d]);
    }
  };
  side(r.x0, r.y0, r.x1, r.y0, 0, -1);
  side(r.x1, r.y0, r.x1, r.y1, 1, 0);
  side(r.x1, r.y1, r.x0, r.y1, 0, 1);
  side(r.x0, r.y1, r.x0, r.y0, -1, 0);
  return out;
}

/** Сплошной неровный берег вокруг прямоугольника в заданном пути (без заливки). */
export function coastPath(c: CanvasRenderingContext2D, r: Rect, pad: number, P: (x: number, y: number) => { X: number; Y: number }, dy = 0) {
  const q = coastOf(r, pad).map(([x, y]) => P(x, y));
  const mid = (i: number) => ({ X: (q[i].X + q[(i + 1) % q.length].X) / 2, Y: (q[i].Y + q[(i + 1) % q.length].Y) / 2 });
  const start = mid(q.length - 1);
  c.moveTo(start.X, start.Y + dy);
  for (let i = 0; i < q.length; i++) {
    const m = mid(i);
    c.quadraticCurveTo(q[i].X, q[i].Y + dy, m.X, m.Y + dy);
  }
  c.closePath();
}

/**
 * Домашний остров на карте: в игре это прямоугольный участок, на карте мира - остров с неровным берегом. Берег выступает за участок,
 * а сам растр острова обрезается чуть внутри него, поэтому прямых кромок не видно.
 */
export function naturalIsland(src: Layer, r: Rect, grass: string): Layer {
  const pad = 130;
  const P = (x: number, y: number) => ({ X: (x - y) * ISO_X, Y: (x + y) * ISO_Y });
  const x0 = Math.min(src.sx0, P(r.x0 - pad * 1.5, r.y1 + pad * 1.5).X);
  const x1 = Math.max(src.sx0 + src.cv.width * src.k, P(r.x1 + pad * 1.5, r.y0 - pad * 1.5).X);
  const y0 = Math.min(src.sy0, P(r.x0 - pad * 1.5, r.y0 - pad * 1.5).Y);
  const y1 = Math.max(src.sy0 + src.cv.height * src.k, P(r.x1 + pad * 1.5, r.y1 + pad * 1.5).Y + 46);
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((x1 - x0) / src.k);
  cv.height = Math.ceil((y1 - y0) / src.k);
  const c = cv.getContext("2d")!;
  c.setTransform(1 / src.k, 0, 0, 1 / src.k, -x0 / src.k, -y0 / src.k);
  const fill = (rect: Rect, p: number, color: string, dy = 0) => {
    c.beginPath();
    coastPath(c, rect, p, P, dy);
    c.fillStyle = color;
    c.fill();
  };
  fill(r, pad, "#6e5338", 46);
  fill(r, pad, "#e2c98b");
  fill(r, pad * 0.55, grass);
  c.save();
  c.beginPath();
  coastPath(c, { x0: r.x0 + 70, y0: r.y0 + 70, x1: r.x1 - 70, y1: r.y1 - 70 }, 50, P);
  c.clip();
  c.drawImage(src.cv, src.sx0, src.sy0, src.cv.width * src.k, src.cv.height * src.k);
  c.restore();
  return { cv, sx0: x0, sy0: y0, k: src.k };
}

export function landSprite(land: Land, world: KingdomWorld, locked: boolean, res: number, winter = false): Layer {
  const { box, def } = land;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((box.x1 - box.x0) * res);
  cv.height = Math.ceil((box.y1 - box.y0) * res);
  const c = cv.getContext("2d")!;
  const z = land.scale * res;
  const P = (x: number, y: number) => {
    const [X, Y] = toLand(land, x, y);
    return { X: ((X - Y) * ISO_X - box.x0) * res, Y: ((X + Y) * ISO_Y - box.y0) * res };
  };
  const rects = def.sections.flatMap((s) => s.walk.map((r) => ({ r, s: s.id })));
  /** Все контуры одним путём: пересечения сливаются в один берег. */
  const shape = (list: readonly { r: Rect }[], pad: number, fill: string, dy = 0) => {
    c.beginPath();
    for (const { r } of list) {
      coastPath(c, r, pad, P, dy);
    }
    c.fillStyle = fill;
    c.fill("nonzero");
  };
  const cliff = 46 * res;
  shape(rects, 250, "rgba(150,232,224,0.35)", cliff);
  shape(rects, 170, "rgba(240,252,255,0.8)", cliff);
  shape(rects, 135, locked ? "#4b5a5e" : "#6e5338", cliff);
  shape(rects, 135, locked ? "#63786f" : "#e2c98b");
  shape(rects, 85, locked ? "#557062" : "#6fa857");
  const art = ZONE_ART[def.id];
  if (!locked && art?.ground) for (const s of def.sections) shape(rects.filter((x) => x.s === s.id), 30, art.ground(s.id));
  if (!locked && art) {
    // на карте видны все участки острова, отмеченное игроком - как в его сохранении
    const real = world.zones[def.id];
    world.zones[def.id] = [(1 << def.sections.length) - 1, real?.[1] ?? 0];
    const env: PieceEnv = { c, P, z, world, now: 4000, night: 0, gate: 1, W: cv.width, H: cv.height, lights: [] };
    for (const piece of [...art.pieces(world, def)].sort((a, b) => a.d - b.d)) piece.draw(env);
    world.zones[def.id] = real;
  }
  if (winter) {
    // снег поверх всего нарисованного; море вокруг остаётся водой
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = "rgba(236,245,253,0.62)";
    c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = "source-over";
  }
  return { cv, sx0: box.x0, sy0: box.y0, k: 1 / res };
}
