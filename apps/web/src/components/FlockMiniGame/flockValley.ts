/**
 * «Рождественская история»: физика льда (зеркало backend/src/flock/flock.valley.ts) и сцена карты.
 * Вся графика нарисована кодом: объекты - flockValleyArt.ts, земля - flockValleyGround.ts, картинок нет.
 * Слои: земля (кеш тайлами) → следы и блики → еда → объекты позади овечек → овечки → объекты перед ними → снег.
 * Декор по сети не синхронизируется: расклад приходит один раз в welcome.valley, анимации считает клиент.
 */

import type { Ctx } from "../KingdomGame/kingdomBuild";
import * as art from "./flockValleyArt";
import { TAU, glow, oval, type Sprite } from "./flockValleyArt";
import { BRIDGE_DIRS, bridgeArch, bridgeSpan, islandPath, paintGround, shorePath, stamp, valleyShoreR, type Box, type ValleyCfg } from "./flockValleyGround";

export { valleyShoreR, type ValleyCfg };

export const VALLEY_MAP_ID = 16;

const OB = { tree: 0, houseBig: 1, waterfall: 2, rock: 3, fire: 4, sled: 5, snowman: 6, houseMid: 7, houseSmall: 8, cave: 9, tent: 10, sign: 11, gifts: 12 } as const;

export interface GlideBody {
  x: number;
  y: number;
  gx?: number;
  gy?: number;
}

// ---------- физика (формулы сервера) ----------

export function valleyIciness(v: ValleyCfg, x: number, y: number): number {
  const dx = x - v.cx;
  const dy = y - v.cy;
  const d = Math.hypot(dx, dy);
  const ring = Math.min(d - v.islandR, valleyShoreR(v, Math.atan2(dy, dx)) - d);
  // мосты идут по диагоналям, там же озеро уже всего
  const bridge = Math.min(Math.abs(dx - dy), Math.abs(dx + dy)) * Math.SQRT1_2 - v.bridgeHalf;
  return Math.max(0, Math.min(1, Math.min(ring, bridge) / v.edge));
}

export function valleyGlide(v: ValleyCfg, c: GlideBody, tx: number, ty: number, dt: number): [number, number] {
  const ice = valleyIciness(v, c.x, c.y);
  const gx = c.gx ?? tx;
  const gy = c.gy ?? ty;
  const braking = Math.hypot(tx, ty) < Math.hypot(gx, gy) * 0.6;
  const rate = v.snowRate + ((braking ? v.iceBrake : v.iceAccel) - v.snowRate) * ice;
  const k = 1 - Math.exp(-rate * dt);
  c.gx = gx + (tx - gx) * k;
  c.gy = gy + (ty - gy) * k;
  return [c.gx, c.gy];
}

export function valleyPushOut(v: ValleyCfg, c: GlideBody, radius: number): void {
  for (const [ox, oy, or] of v.obstacles) {
    const lim = or + Math.min(radius, v.pushCap) * v.pushK;
    const dx = c.x - ox;
    const dy = c.y - oy;
    const d = Math.hypot(dx, dy);
    if (d >= lim) continue;
    const nx = d > 0.001 ? dx / d : 1;
    const ny = d > 0.001 ? dy / d : 0;
    c.x = ox + nx * lim;
    c.y = oy + ny * lim;
    const into = (c.gx ?? 0) * nx + (c.gy ?? 0) * ny;
    if (into < 0) {
      c.gx = (c.gx ?? 0) - into * nx;
      c.gy = (c.gy ?? 0) - into * ny;
    }
  }
}

// ---------- кеш спрайтов ----------

const sprites = new Map<string, Sprite>();

function cached(key: string, make: () => Sprite): Sprite {
  let s = sprites.get(key);
  if (!s) sprites.set(key, (s = make()));
  return s;
}

// ---------- объекты сцены ----------

interface Prop {
  s: Sprite;
  x: number;
  y: number;
  k: number;
  /** По этой высоте объект сортируется с овечками; null - низкий, овечки всегда поверх. */
  base: number | null;
  sway: number;
  seed: number;
  type?: "fire" | "waterfall" | "crystal";
}

type Kind = { key: string; make: () => Sprite; k: number; base: number | null; sway?: number; type?: Prop["type"] };

const OBSTACLE_ART: Record<number, Kind> = {
  [OB.tree]: { key: "tree", make: art.greatTreeSprite, k: 1, base: 60, sway: 0.006 },
  [OB.houseBig]: { key: "house0", make: () => art.houseSprite(0), k: 0.95, base: 70 },
  [OB.houseMid]: { key: "house1", make: () => art.houseSprite(1), k: 0.92, base: 55 },
  [OB.houseSmall]: { key: "house2", make: () => art.houseSprite(2), k: 0.92, base: 45 },
  [OB.waterfall]: { key: "waterfall", make: art.waterfallSprite, k: 1, base: 60, type: "waterfall" },
  [OB.cave]: { key: "cave", make: art.caveSprite, k: 1, base: 70 },
  [OB.rock]: { key: "rock0", make: () => art.rockSprite(0), k: 0.9, base: 30 },
  [OB.fire]: { key: "fire", make: art.campfireSprite, k: 1.05, base: 30, type: "fire" },
  [OB.sled]: { key: "sled", make: art.sledSprite, k: 1, base: 20 },
  [OB.snowman]: { key: "snowman", make: art.snowmanSprite, k: 1, base: 20 },
  [OB.tent]: { key: "tent", make: art.tentSprite, k: 1, base: 50 },
  [OB.sign]: { key: "sign", make: art.signSprite, k: 1, base: 8 },
  [OB.gifts]: { key: "gifts", make: art.giftsSprite, k: 1.2, base: 25 },
};

/** Виды декора (индекс - третий элемент ValleyCfg.scenery, как VALLEY_SCENERY на сервере). */
const SCENERY_ART: Kind[] = [
  { key: "fir0", make: () => art.firSprite(0), k: 1, base: 0, sway: 0.014 },
  { key: "fir1", make: () => art.firSprite(1), k: 1, base: 0, sway: 0.016 },
  { key: "fir2", make: () => art.firSprite(2), k: 1, base: 0, sway: 0.012 },
  { key: "rock1", make: () => art.rockSprite(1), k: 1, base: 30 },
  { key: "lantern", make: art.lanternSprite, k: 1, base: 0 },
  { key: "fence", make: () => art.fenceSprite(0), k: 1, base: 0 },
  { key: "fenceUp", make: () => art.fenceSprite(1), k: 1, base: 0 },
  { key: "fenceDown", make: () => art.fenceSprite(-1), k: 1, base: 0 },
  { key: "banner", make: art.bannerSprite, k: 1, base: 0 },
  { key: "barrels", make: art.barrelsSprite, k: 1, base: 10 },
  { key: "log", make: () => art.logSprite(false), k: 1, base: null },
  { key: "log2", make: () => art.logSprite(true), k: 1, base: null },
  { key: "stump", make: art.stumpSprite, k: 1, base: null },
  { key: "crystal", make: art.crystalSprite, k: 1, base: 10, type: "crystal" },
  { key: "holly", make: art.hollySprite, k: 1, base: null },
  { key: "gifts", make: art.giftsSprite, k: 1, base: 25 },
];

let sceneFor: { cfg: ValleyCfg; props: Prop[] } | null = null;

/** Все стоящие объекты карты, отсортированные по основанию. */
function sceneOf(v: ValleyCfg): Prop[] {
  if (sceneFor?.cfg === v) return sceneFor.props;
  const props: Prop[] = [];
  const add = (kind: Kind, x: number, y: number, k: number) => {
    const scale = kind.k * k;
    props.push({ s: cached(kind.key, kind.make), x, y, k: scale, base: kind.base === null ? null : y + kind.base * scale, sway: kind.sway ?? 0, seed: props.length * 1.7, type: kind.type });
  };
  for (const [x, y, , id] of v.obstacles) if (OBSTACLE_ART[id]) add(OBSTACLE_ART[id], x, y, 1);
  for (const [x, y, id, k] of v.scenery ?? []) if (SCENERY_ART[id]) add(SCENERY_ART[id], x, y, k);
  // перила мостов - кусками, чтобы овечка шла между дальними и ближними
  const [r0, r1] = bridgeSpan(v);
  const half = v.bridgeHalf - 4;
  const parts = 4;
  for (const [sx, sy] of BRIDGE_DIRS) {
    const ux = sx * Math.SQRT1_2;
    const uy = sy * Math.SQRT1_2;
    const step = (r1 - r0) / parts;
    for (const side of [-1, 1]) {
      for (let i = 0; i < parts; i++) {
        const r = r0 + step * (i + 0.5);
        const x = v.cx + ux * r - uy * side * half;
        const y = v.cy + uy * r + ux * side * half;
        const lamp = i === 0 ? -1 : i === parts - 1 ? 1 : 0;
        // форма куска зависит только от направления и номера - кеш общий для обеих сторон
        const s = cached(`rail:${sx}:${sy}:${i}:${Math.round(step)}`, () => art.railSprite(ux * step, uy * step, bridgeArch(i / parts), bridgeArch((i + 1) / parts), lamp));
        props.push({ s, x, y, k: 1, base: y, sway: 0, seed: props.length * 1.7 });
      }
    }
  }
  props.sort((a, b) => (a.base ?? a.y) - (b.base ?? b.y));
  sceneFor = { cfg: v, props };
  return props;
}

// ---------- еда и кусты ----------

const food = new Map<number, HTMLCanvasElement>();

/** Праздничная еда: мандарины, пряник, леденец, зимние ягоды, конфета, печенье-звезда. */
export function valleyFoodSprite(variant: number): HTMLCanvasElement {
  let cv = food.get(variant);
  if (!cv) food.set(variant, (cv = art.paintFood(variant)));
  return cv;
}

/** Ель-укрытие (кусты этой карты): крона радиуса `r` с центром в (x, y). */
export function drawValleyBush(ctx: Ctx, x: number, y: number, r: number, id: number, time: number) {
  const s = cached(`bush${id % 3}`, () => art.bushSprite(id % 3));
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, Math.sin(time * 1.3 + id) * 0.018, 1, 0, 0);
  stamp(ctx, s, 0, 0, r / art.BUSH_R);
  ctx.restore();
}

// ---------- земля (тайлы) ----------

const TILE = 680;
const MARGIN = 680;
const tiles = new Map<string, HTMLCanvasElement>();
let tilesFor: ValleyCfg | null = null;

/** Освободить память карты (после матча / при уходе на другую карту). */
export function releaseValley() {
  tiles.clear();
  sprites.clear();
  food.clear();
  halos.clear();
  tilesFor = null;
  sceneFor = null;
  trails.clear();
  prints.length = 0;
  puffs.length = 0;
}

export type ValleyView = Box;

/** Земля и тёплые пятна света от окон и фонарей на снегу. */
function paintStatic(c: Ctx, v: ValleyCfg, world: number, b: Box) {
  paintGround(c, v, world, b, cached);
  for (const p of sceneOf(v)) {
    for (const [lx, ly, r] of p.s.lamps) {
      const x = p.x + lx * p.k;
      const y = p.y + ly * p.k + 70;
      const size = r * p.k * 2.4;
      if (x + size > b.x0 && x - size < b.x1 && y + size > b.y0 && y - size < b.y1) glow(c, x, y, size, p.type === "crystal" ? "140,226,255" : "255,196,120", 0.34);
    }
  }
}

/** Кешированная земля под едой и овечками. `px` - пикселей канвы на единицу мира. */
export function drawValleyGround(ctx: Ctx, v: ValleyCfg, world: number, view: ValleyView, px: number, lowFx: boolean) {
  if (tilesFor !== v) {
    tiles.clear();
    tilesFor = v;
  }
  const steps = lowFx ? [0.5, 0.75] : [0.5, 0.75, 1, 1.5, 2];
  const res = steps.find((s) => s >= px) ?? steps[steps.length - 1];
  const first = (n: number) => Math.floor((Math.max(-MARGIN, n) + MARGIN) / TILE);
  const last = (n: number) => Math.floor((Math.min(world + MARGIN - 1, n) + MARGIN) / TILE);
  const size = Math.ceil(TILE * res);
  let shown = 0;
  for (let i = first(view.x0); i <= last(view.x1); i++) {
    for (let j = first(view.y0); j <= last(view.y1); j++) {
      const x = i * TILE - MARGIN;
      const y = j * TILE - MARGIN;
      const key = `${i}:${j}:${res}`;
      let tile = tiles.get(key);
      if (tile) tiles.delete(key);
      else {
        tile = document.createElement("canvas");
        tile.width = tile.height = size;
        const c = tile.getContext("2d")!;
        c.scale(size / TILE, size / TILE);
        c.translate(-x, -y);
        paintStatic(c, v, world, { x0: x, y0: y, x1: x + TILE, y1: y + TILE });
      }
      tiles.set(key, tile);
      shown++;
      // нахлёст в 1 единицу прячет швы между тайлами
      ctx.drawImage(tile, x, y, TILE + 1, TILE + 1);
    }
  }
  // крупные тайлы тяжелее - держим их меньше
  const limit = Math.max(res > 1 ? 9 : 16, shown);
  for (const key of tiles.keys()) {
    if (tiles.size <= limit) break;
    tiles.delete(key);
  }
}

// ---------- следы и снежные брызги ----------

interface Print {
  x: number;
  y: number;
  angle: number;
  size: number;
  ice: boolean;
  at: number;
}

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  at: number;
}

const PRINT_MS = 6000;
const PUFF_MS = 600;
const trails = new Map<number, { x: number; y: number; sx: number; sy: number; at: number; side: number }>();
const prints: Print[] = [];
const puffs: Puff[] = [];

export interface ValleyCell {
  id: number;
  x: number;
  y: number;
  mass: number;
}

type RadiusOf = (mass: number) => number;

function trackCells(v: ValleyCfg, cells: Iterable<ValleyCell>, radiusOf: RadiusOf, view: ValleyView, now: number, lowFx: boolean) {
  const maxPrints = lowFx ? 60 : 160;
  const maxPuffs = lowFx ? 0 : 40;
  for (const cell of cells) {
    if (cell.x < view.x0 - 100 || cell.x > view.x1 + 100 || cell.y < view.y0 - 100 || cell.y > view.y1 + 100) continue;
    const t = trails.get(cell.id);
    if (!t || now - t.at > 500) {
      trails.set(cell.id, { x: cell.x, y: cell.y, sx: cell.x, sy: cell.y, at: now, side: 1 });
      continue;
    }
    const dt = Math.max(1, now - t.at) / 1000;
    const vx = (cell.x - t.x) / dt;
    const vy = (cell.y - t.y) / dt;
    t.x = cell.x;
    t.y = cell.y;
    t.at = now;
    const step = Math.hypot(cell.x - t.sx, cell.y - t.sy);
    const r = radiusOf(cell.mass);
    if (step < Math.max(18, r * 0.55)) continue;
    const ice = valleyIciness(v, cell.x, cell.y) > 0.5;
    const angle = Math.atan2(cell.y - t.sy, cell.x - t.sx);
    t.sx = cell.x;
    t.sy = cell.y;
    t.side = -t.side;
    if (prints.length >= maxPrints) prints.shift();
    const off = r * 0.35 * t.side;
    prints.push({ x: cell.x - Math.sin(angle) * off, y: cell.y + Math.cos(angle) * off, angle, size: Math.min(r, 70), ice, at: now });
    if (Math.hypot(vx, vy) > 150 && puffs.length < maxPuffs) {
      puffs.push({ x: cell.x - Math.cos(angle) * r * 0.8, y: cell.y - Math.sin(angle) * r * 0.8, vx: -vx * 0.2 + (t.side * vy) / 8, vy: -vy * 0.2 - (t.side * vx) / 8, at: now });
    }
  }
}

function drawTrails(ctx: Ctx, now: number) {
  while (prints.length && now - prints[0].at > PRINT_MS) prints.shift();
  while (puffs.length && now - puffs[0].at > PUFF_MS) puffs.shift();
  ctx.lineCap = "round";
  for (const p of prints) {
    ctx.globalAlpha = 1 - (now - p.at) / PRINT_MS;
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    if (p.ice) {
      // на льду - светлый росчерк вдоль движения
      ctx.strokeStyle = "rgba(235,250,255,0.75)";
      ctx.lineWidth = Math.max(2, p.size * 0.08);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - cos * p.size * 0.9, p.y - sin * p.size * 0.9);
      ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(92,100,170,0.38)";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(p.x - sin * p.size * 0.09 * side, p.y + cos * p.size * 0.09 * side, p.size * 0.16, p.size * 0.075, p.angle, 0, TAU);
        ctx.fill();
      }
    }
  }
  for (const p of puffs) {
    const k = (now - p.at) / PUFF_MS;
    ctx.globalAlpha = 1 - k;
    oval(ctx, p.x + (p.vx * k * PUFF_MS) / 1000, p.y + (p.vy * k * PUFF_MS) / 1000, 3 + k * 4, 3 + k * 4, "#f4f7ff");
  }
  ctx.globalAlpha = 1;
}

// ---------- живые эффекты на земле (под едой и овечками) ----------

/** Мягкое свечение из кеша: без градиента на каждом кадре. */
const halos = new Map<string, HTMLCanvasElement>();

function halo(c: Ctx, x: number, y: number, r: number, rgb: string, a: number) {
  if (a <= 0.02) return;
  let cv = halos.get(rgb);
  if (!cv) {
    cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    glow(cv.getContext("2d")!, 32, 32, 32, rgb, 1);
    halos.set(rgb, cv);
  }
  const alpha = c.globalAlpha;
  c.globalAlpha = alpha * a;
  c.drawImage(cv, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = alpha;
}

/** Следы овечек и блики на льду. `time` - секунды, `now` - мс. */
export function drawValleyLive(ctx: Ctx, v: ValleyCfg, view: ValleyView, cells: Iterable<ValleyCell>, radiusOf: RadiusOf, time: number, now: number, lowFx: boolean, reduce: boolean) {
  trackCells(v, cells, radiusOf, view, now, lowFx);
  drawTrails(ctx, now);
  if (reduce) return;
  const count = lowFx ? 14 : 36;
  ctx.strokeStyle = "#f2fcff";
  ctx.lineCap = "round";
  ctx.lineWidth = 3;
  for (let i = 0; i < count; i++) {
    // постоянные точки по кругу озера, каждая вспыхивает в своё время
    const a = i * 2.39996;
    const x = v.cx + Math.cos(a) * (v.islandR + 60 + ((i * 97) % 100) * 0.01 * (valleyShoreR(v, a) - v.islandR - 100));
    const y = v.cy + Math.sin(a) * (v.islandR + 60 + ((i * 97) % 100) * 0.01 * (valleyShoreR(v, a) - v.islandR - 100));
    if (x < view.x0 || x > view.x1 || y < view.y0 || y > view.y1 || valleyIciness(v, x, y) < 0.5) continue;
    const k = Math.sin(time * 1.4 + i * 2.1);
    if (k <= 0.3) continue;
    const r = 16 * (k - 0.3);
    ctx.globalAlpha = k;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r);
    ctx.lineTo(x, y + r);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---------- объекты (сортируются по глубине с овечками) ----------

let flamePath: Path2D | null = null;

/** Язык пламени высотой 100 с основанием в (0, 0). */
function flame(): Path2D {
  if (flamePath) return flamePath;
  const p = new Path2D();
  p.moveTo(0, 6);
  p.bezierCurveTo(-44, 4, -42, -38, -18, -56);
  p.bezierCurveTo(-18, -36, -8, -36, -6, -48);
  p.bezierCurveTo(-8, -70, 4, -86, 12, -100);
  p.bezierCurveTo(10, -74, 28, -66, 30, -46);
  p.bezierCurveTo(38, -50, 36, -60, 34, -66);
  p.bezierCurveTo(52, -36, 40, 4, 0, 6);
  p.closePath();
  flamePath = p;
  return p;
}

function fire(ctx: Ctx, time: number) {
  const layers: [string, number, number, number][] = [
    ["#ff6a1f", 1, -10, 7.3],
    ["#ffa52b", 0.74, 8, 9.1],
    ["#ffe77a", 0.46, -2, 11.7],
  ];
  for (const [color, k, dx, speed] of layers) {
    ctx.save();
    ctx.translate(dx, 8);
    ctx.transform(1, 0, Math.sin(time * speed * 0.7 + dx) * 0.14, 1, 0, 0);
    ctx.scale(k * (1 + Math.sin(time * speed) * 0.07), k * (1 + Math.sin(time * speed * 1.3 + 1) * 0.15));
    ctx.fillStyle = color;
    ctx.fill(flame());
    ctx.restore();
  }
  for (let n = 0; n < 6; n++) {
    const k = (time * 0.55 + n / 6) % 1;
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * (1 - k);
    oval(ctx, Math.sin(n * 3 + time * 2) * 34 * (0.4 + k), -40 - k * 130, 3.5, 3.5, "#ffd45e");
    ctx.globalAlpha = alpha;
  }
}

/** Один объект: кеш плюс живое - мерцание, свет, дым, пламя, струи. Ели покачиваются наклоном от основания. */
function drawProp(ctx: Ctx, p: Prop, time: number, alpha: number, lowFx: boolean, reduce: boolean) {
  const { s } = p;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x, p.y);
  if (p.sway && !reduce) ctx.transform(1, 0, Math.sin(time * 1.1 + p.seed) * p.sway, 1, 0, 0);
  ctx.scale(p.k, p.k);
  ctx.drawImage(s.cv, -s.ax, -s.ay, s.w, s.h);
  const t = reduce ? 0 : time;
  s.lamps.forEach(([x, y, r], i) => halo(ctx, x, y, r, p.type === "crystal" ? "150,235,255" : "255,200,110", 0.2 + 0.12 * Math.sin(t * 2.1 + p.seed + i)));
  if (!lowFx) s.bulbs.forEach(([x, y, r], i) => halo(ctx, x, y, r, "255,235,160", Math.sin(t * 2.6 + i * 1.7 + p.seed) * 0.85));
  if (s.star) halo(ctx, s.star[0], s.star[1], 110, "255,230,140", 0.4 + 0.25 * Math.sin(t * 1.7));
  if (p.type === "fire") fire(ctx, t);
  else if (p.type === "waterfall") {
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineCap = "round";
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let n = 0; n < (lowFx ? 6 : 14); n++) {
      const k = (t * 0.8 + n * 0.377) % 1;
      const x = ((n * 37) % 112) - 56;
      const y = -220 + k * 240;
      ctx.moveTo(x, y);
      ctx.lineTo(x * 1.03, y + 28);
    }
    ctx.stroke();
    for (let n = 0; n < 6; n++) {
      const k = (t * 0.6 + n / 6) % 1;
      ctx.globalAlpha = alpha * (1 - k) * 0.8;
      oval(ctx, -80 + n * 32, 52 - k * 24, 8 + k * 16, 6 + k * 10, "#ffffff");
    }
    ctx.globalAlpha = alpha;
  }
  if (s.smoke && !lowFx) {
    for (let n = 0; n < 4; n++) {
      const k = (t * 0.2 + n / 4 + p.seed) % 1;
      ctx.globalAlpha = alpha * Math.min(1, k * 5) * (1 - k) * 0.75;
      const x = s.smoke[0] + Math.sin(k * 5 + p.seed) * 16 + k * 46;
      const y = s.smoke[1] - k * 160;
      const r = 12 + k * 26;
      oval(ctx, x, y, r, r * 0.86, "#eef0ff");
      oval(ctx, x - r * 0.25, y - r * 0.25, r * 0.55, r * 0.48, "#ffffff");
    }
  }
  ctx.restore();
}

/** Объекты текущего кадра, которые должны закрыть овечек (заполняет проход «позади»). */
const front: { p: Prop; alpha: number }[] = [];

const bounds = (p: Prop) => ({
  x0: p.x - (p.s.ax - p.s.w * 0.16) * p.k,
  x1: p.x + (p.s.w * 0.84 - p.s.ax) * p.k,
  y0: p.y - (p.s.ay - p.s.h * 0.16) * p.k,
  y1: p.y + (p.s.h * 0.84 - p.s.ay) * p.k,
});

/**
 * Два прохода за кадр. `over = false` (до овечек) рисует всё, что стоит позади них, и откладывает остальное;
 * `over = true` (после овечек) дорисовывает отложенное. Заслоняющий овечку объект становится полупрозрачным.
 */
export function drawValleyObjects(ctx: Ctx, v: ValleyCfg, view: ValleyView, cells: readonly ValleyCell[], radiusOf: RadiusOf, time: number, over: boolean, lowFx: boolean, reduce: boolean) {
  if (over) {
    for (const { p, alpha } of front) drawProp(ctx, p, time, alpha, lowFx, reduce);
    return;
  }
  front.length = 0;
  const raised: ReturnType<typeof bounds>[] = [];
  for (const p of sceneOf(v)) {
    const b = bounds(p);
    if (b.x1 < view.x0 - 150 || b.x0 > view.x1 + 150 || b.y1 < view.y0 - 150 || b.y0 > view.y1 + 150) continue;
    let covers = false;
    let alpha = 1;
    if (p.base !== null) {
      for (const c of cells) {
        if (c.y >= p.base) continue;
        const r = radiusOf(c.mass);
        const dx = c.x - Math.max(b.x0, Math.min(b.x1, c.x));
        const dy = c.y - Math.max(b.y0, Math.min(b.y1, c.y));
        if (dx * dx + dy * dy >= r * r * 0.8) continue;
        covers = true;
        if (dx === 0 && dy === 0) {
          alpha = 0.5;
          break;
        }
      }
      // стоящий перед уже поднятым объектом тоже рисуется после овечек, иначе нарушится порядок
      covers ||= raised.some((o) => o.x0 < b.x1 && o.x1 > b.x0 && o.y0 < b.y1 && o.y1 > b.y0);
    }
    if (covers) {
      front.push({ p, alpha });
      raised.push(b);
    } else drawProp(ctx, p, time, 1, lowFx, reduce);
  }
}

// ---------- снегопад (в координатах экрана) ----------

export function drawValleySky(ctx: Ctx, W: number, H: number, time: number, lowFx: boolean, reduce: boolean) {
  if (reduce) return;
  const count = Math.min(lowFx ? 35 : 90, Math.round((W * H) / 9000));
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const depth = 1 + (i % 3);
    const x = (((i * 137.5 + Math.sin(time * 0.6 + i) * 18 * depth) % W) + W) % W;
    const y = ((i * 71.3 + time * (16 + depth * 13)) % (H + 20)) - 10;
    const r = 0.8 + depth * 0.6;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
}

// ---------- миникарта и картинка для карточки ----------

export function drawValleyMinimap(ctx: Ctx, v: ValleyCfg, size: number, world: number) {
  const k = size / world;
  ctx.save();
  ctx.scale(k, k);
  shorePath(ctx, v, 0);
  ctx.fillStyle = "rgba(82,141,203,0.9)";
  ctx.fill();
  islandPath(ctx, v, 0);
  ctx.fillStyle = "rgba(230,232,255,0.95)";
  ctx.fill();
  ctx.strokeStyle = "rgba(176,124,82,0.95)";
  ctx.lineWidth = v.bridgeHalf * 1.4;
  const from = v.islandR * Math.SQRT1_2;
  const to = valleyShoreR(v, Math.PI / 4) * Math.SQRT1_2;
  for (const [sx, sy] of BRIDGE_DIRS) {
    ctx.beginPath();
    ctx.moveTo(v.cx + sx * from, v.cy + sy * from);
    ctx.lineTo(v.cx + sx * to, v.cy + sy * to);
    ctx.stroke();
  }
  ctx.restore();
  for (const [x, y, r, kind] of v.obstacles) {
    const color = kind === OB.tree ? "#2f7560" : kind === OB.fire ? "#ff9a40" : kind === OB.houseBig || kind === OB.houseMid || kind === OB.houseSmall || kind === OB.tent ? "#c5566e" : "#59619c";
    const size2 = Math.max(1.5, r * k);
    oval(ctx, x * k, y * k, size2, size2, color);
  }
}

/** Геометрия по умолчанию - только для картинки карточки (в игре она приходит с сервера в welcome.valley). */
export const VALLEY_PREVIEW: ValleyCfg = {
  cx: 1700,
  cy: 1700,
  islandR: 400,
  lakeR: 940,
  bridgeHalf: 110,
  edge: 70,
  snowRate: 16,
  iceAccel: 3.2,
  iceBrake: 1.7,
  pushCap: 80,
  pushK: 0.7,
  obstacles: [
    [1700, 1700, 150, 0],
    [580, 620, 170, 1],
    [1030, 340, 130, 7],
    [330, 1010, 110, 8],
    [770, 960, 45, 6],
    [2800, 300, 230, 2],
    [3020, 830, 170, 9],
    [2300, 260, 80, 3],
    [3190, 1200, 90, 3],
    [720, 2720, 90, 4],
    [430, 2450, 140, 10],
    [2780, 1150, 60, 5],
    [2900, 2450, 55, 11],
    [3130, 2640, 80, 12],
    [2430, 2420, 45, 6],
  ],
  scenery: [
    [1900, 150, 13, 1.3], [760, 170, 0, 1.17], [1620, 180, 0, 1.06], [2650, 190, 3, 0.8], [180, 200, 1, 1.07], [1795, 275, 1, 0.78],
    [355, 295, 2, 0.83], [2020, 300, 2, 1.02], [1250, 430, 4, 1.1], [2480, 560, 13, 0.9], [1700, 580, 14, 0.95], [2150, 620, 1, 1.07],
    [3300, 620, 13, 1.15], [800, 640, 9, 0.9], [1300, 640, 0, 1.06], [2325, 715, 2, 0.81], [250, 720, 15, 0.8], [1000, 830, 4, 1],
    [2720, 990, 4, 1], [520, 1150, 4, 0.95], [240, 1270, 7, 1], [430, 1330, 7, 1], [630, 1340, 14, 1], [150, 1420, 8, 1.1],
    [3250, 1430, 8, 1.1], [3260, 1620, 3, 0.85], [2320, 1750, 4, 0.9], [560, 1760, 14, 0.85], [355, 1845, 1, 0.88], [130, 1900, 13, 1],
    [2860, 1900, 14, 0.9], [3220, 1900, 0, 1.11], [2583, 2099, 1, 1.18], [210, 2150, 2, 1.13], [3050, 2280, 7, 0.95], [2792, 2286, 1, 0.82],
    [3230, 2350, 7, 0.95], [610, 2460, 9, 0.95], [2621, 2514, 0, 1.18], [2240, 2595, 0, 0.92], [930, 2640, 10, 1], [2926, 2673, 2, 0.88],
    [2629, 2798, 2, 0.94], [2396, 2823, 2, 1.11], [1150, 2830, 2, 1.14], [1700, 2860, 14, 0.9], [3174, 2890, 1, 0.93], [170, 2900, 3, 0.9],
    [950, 2900, 12, 1], [1325, 2925, 0, 0.79], [620, 2930, 11, 1], [2050, 2930, 1, 1.08], [2505, 3022, 0, 0.85], [2225, 3025, 2, 0.83],
    [2875, 3085, 2, 1.13], [1350, 3120, 3, 0.6], [250, 3180, 0, 1.12], [3109, 3198, 0, 0.92], [1330, 3240, 6, 1], [1700, 3240, 4, 1],
    [2250, 3240, 7, 1], [1520, 3250, 5, 1], [2060, 3250, 5, 1], [425, 3275, 1, 0.86], [2580, 3280, 13, 1.2], [1010, 3290, 13, 1.2],
    [2892, 3326, 1, 1.21],
  ],
  forest: { x: 2720, y: 2720, r: 560 },
};

/** Настоящая картинка карты (тем же рисовальщиком, что и в игре). */
export function paintValleyPreview(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const v = VALLEY_PREVIEW;
  const world = 3400;
  const scale = Math.max(canvas.width, canvas.height) / (world + 200);
  c.setTransform(scale, 0, 0, scale, (canvas.width - world * scale) / 2, (canvas.height - world * scale) / 2);
  paintStatic(c, v, world, { x0: -300, y0: -300, x1: world + 300, y1: world + 300 });
  for (const p of sceneOf(v)) drawProp(c, p, 0, 1, false, true);
  c.setTransform(1, 0, 0, 1, 0, 0);
}
