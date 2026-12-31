/**
 * «Рождественская история»: земля - снег, сугробы, тропинки, замёрзшее озеро, остров, настилы мостов и горы
 * за краем поля. Всё процедурное и неподвижное: рисуется в тайлы (см. flockValley.ts).
 */

import { seeded, type Ctx, type Pt } from "../KingdomGame/kingdomBuild";
import { TAU, firSprite, glow, oval, rockSprite, type Sprite } from "./flockValleyArt";

export interface ValleyCfg {
  cx: number;
  cy: number;
  islandR: number;
  lakeR: number;
  bridgeHalf: number;
  edge: number;
  snowRate: number;
  iceAccel: number;
  iceBrake: number;
  pushCap: number;
  pushK: number;
  obstacles: readonly (readonly [number, number, number, number])[];
  /** Декор без столкновений: [x, y, вид, масштаб] (сервер не кладёт под ним еду). */
  scenery?: readonly (readonly [number, number, number, number])[];
  forest: { x: number; y: number; r: number };
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const near = (b: Box, x: number, y: number, r: number) => x + r > b.x0 && x - r < b.x1 && y + r > b.y0 && y - r < b.y1;

/** Внешний берег озера в направлении `a`: четыре лепестка по сторонам света. */
export function valleyShoreR(v: Pick<ValleyCfg, "lakeR">, a: number): number {
  return v.lakeR * (0.86 + 0.14 * Math.cos(4 * a));
}

export const BRIDGE_DIRS: readonly Pt[] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

/** Расстояния от центра до начала и конца настила (по диагонали). */
export const bridgeSpan = (v: ValleyCfg): [number, number] => [v.islandR - 55, valleyShoreR(v, Math.PI / 4) + 55];

/** Подъём настила в доле пути t (пологая арка). */
export const bridgeArch = (t: number) => Math.sin(Math.PI * t) * 30;

/** Контур берега с лёгкой неровностью. */
export function shorePath(c: Ctx, v: ValleyCfg, grow: number) {
  c.beginPath();
  for (let i = 0; i <= 144; i++) {
    const a = (i / 144) * TAU;
    const r = valleyShoreR(v, a) + grow + Math.sin(a * 17) * 10 + Math.sin(a * 7 + 2) * 8;
    const x = v.cx + Math.cos(a) * r;
    const y = v.cy + Math.sin(a) * r;
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
}

export function islandPath(c: Ctx, v: ValleyCfg, grow: number) {
  c.beginPath();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * TAU;
    const r = v.islandR + grow + Math.sin(a * 9) * 13 + Math.sin(a * 4 + 1) * 9;
    const x = v.cx + Math.cos(a) * r;
    const y = v.cy + Math.sin(a) * r;
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
}

// ---------- снег ----------

let driftShape: Path2D | null = null;

/** Сугроб шириной 200: бугристый гребень и плоское основание. */
function drift(): Path2D {
  if (driftShape) return driftShape;
  const p = new Path2D();
  p.moveTo(-100, 14);
  p.bezierCurveTo(-92, -6, -66, -10, -48, -12);
  p.bezierCurveTo(-36, -36, 6, -42, 22, -20);
  p.bezierCurveTo(46, -32, 74, -18, 76, -4);
  p.bezierCurveTo(92, -2, 100, 6, 104, 14);
  p.bezierCurveTo(60, 32, -56, 34, -100, 14);
  p.closePath();
  driftShape = p;
  return p;
}

function paintSnow(c: Ctx, v: ValleyCfg, world: number, b: Box) {
  c.fillStyle = "#c6ccfa";
  c.fillRect(b.x0 - 2, b.y0 - 2, b.x1 - b.x0 + 4, b.y1 - b.y0 + 4);
  const rnd = seeded(2027);
  // крупные пологие перепады света
  for (let i = 0; i < 260; i++) {
    const x = rnd() * (world + 700) - 350;
    const y = rnd() * (world + 700) - 350;
    const r = 110 + rnd() * 190;
    const light = rnd() < 0.55;
    if (!near(b, x, y, r)) continue;
    c.save();
    c.translate(x, y);
    c.scale(1, 0.55);
    glow(c, 0, 0, r, light ? "240,242,255" : "146,150,232", light ? 0.7 : 0.3);
    c.restore();
  }
  // тропинки от деревни, стоянки, пещеры и подарков к мостам
  const [, far] = bridgeSpan(v);
  const d = (far + 40) * Math.SQRT1_2;
  const paths: [Pt, Pt, Pt][] = [
    [[v.cx - d, v.cy - d], [760, 900], [620, 760]],
    [[v.cx + d, v.cy - d], [2700, 900], [3000, 960]],
    [[v.cx - d, v.cy + d], [980, 2520], [860, 2720]],
    [[v.cx + d, v.cy + d], [2520, 2500], [2960, 2620]],
  ];
  c.lineCap = "round";
  for (const [from, mid, to] of paths) {
    for (const [w, color] of [
      [150, "rgba(236,237,255,0.35)"],
      [96, "rgba(178,178,236,0.22)"],
      [58, "rgba(232,228,252,0.4)"],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(...from);
      c.quadraticCurveTo(...mid, ...to);
      c.stroke();
    }
  }
  // сугробы: голубая тень, объём градиентом, блик по гребню
  const shape = drift();
  const body = c.createLinearGradient(0, -34, 0, 30);
  body.addColorStop(0, "#f7f8ff");
  body.addColorStop(0.5, "#dde0ff");
  body.addColorStop(1, "#c3c8fa");
  for (let i = 0; i < 130; i++) {
    const x = rnd() * world;
    const y = rnd() * world;
    const k = 0.45 + rnd() * 0.85;
    const flip = rnd() < 0.5 ? -1 : 1;
    if (!near(b, x, y, 130 * k)) continue;
    c.save();
    c.translate(x, y);
    c.scale(k * flip, k);
    oval(c, 14, 20, 108, 24, "rgba(112,116,206,0.24)");
    c.fillStyle = body;
    c.fill(shape);
    c.strokeStyle = "rgba(255,255,255,0.9)";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-40, -14);
    c.bezierCurveTo(-28, -32, 0, -34, 14, -20);
    c.stroke();
    c.restore();
  }
  // искорки
  c.lineWidth = 2;
  c.strokeStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 1100; i++) {
    const x = rnd() * world;
    const y = rnd() * world;
    const r = 2 + rnd() * 4;
    if (!near(b, x, y, r)) continue;
    if (i % 5) {
      oval(c, x, y, r * 0.4, r * 0.4, "rgba(255,255,255,0.85)");
      continue;
    }
    c.beginPath();
    c.moveTo(x - r, y);
    c.lineTo(x + r, y);
    c.moveTo(x, y - r);
    c.lineTo(x, y + r);
    c.stroke();
  }
}

// ---------- озеро ----------

/** Трещины: ломаные с ответвлениями от случайных точек (сид фиксирован - тайлы стыкуются). */
function paintCracks(c: Ctx, v: ValleyCfg, b: Box) {
  const rnd = seeded(53);
  c.lineCap = "round";
  c.lineJoin = "round";
  for (let i = 0; i < 120; i++) {
    let x = v.cx + (rnd() - 0.5) * v.lakeR * 2;
    let y = v.cy + (rnd() - 0.5) * v.lakeR * 2;
    let a = rnd() * TAU;
    const visible = near(b, x, y, 220);
    const line: Pt[] = [[x, y]];
    const branches: [Pt, Pt][] = [];
    for (let s = 0; s < 5; s++) {
      a += (rnd() - 0.5) * 1.3;
      const len = 22 + rnd() * 34;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      line.push([x, y]);
      if (rnd() < 0.45) {
        const side = a + (rnd() < 0.5 ? 1 : -1) * (0.7 + rnd() * 0.5);
        branches.push([[x, y], [x + Math.cos(side) * len * 0.8, y + Math.sin(side) * len * 0.8]]);
      }
    }
    if (!visible) continue;
    for (const [color, width, shift] of [
      ["rgba(28,70,150,0.3)", 4, 3],
      ["rgba(206,240,255,0.55)", 2.2, 0],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      line.forEach(([px, py], n) => (n ? c.lineTo(px, py + shift) : c.moveTo(px, py + shift)));
      for (const [from, to] of branches) {
        c.moveTo(from[0], from[1] + shift);
        c.lineTo(to[0], to[1] + shift);
      }
      c.stroke();
    }
  }
}

function floe(c: Ctx, x: number, y: number, r: number) {
  oval(c, x, y + r * 0.32, r * 1.14, r * 0.68, "rgba(20,48,120,0.35)");
  oval(c, x, y + r * 0.16, r, r * 0.6, "#8d94d8");
  oval(c, x, y, r, r * 0.58, "#dde0ff");
  oval(c, x - r * 0.18, y - r * 0.12, r * 0.62, r * 0.3, "#f7f8ff");
}

/** Округлые комья снега вдоль берега. */
function paintShoreLumps(c: Ctx, v: ValleyCfg, b: Box, radius: (a: number) => number, count: number, seed: number) {
  const rnd = seeded(seed);
  for (let i = 0; i < count; i++) {
    const a = ((i + rnd() * 0.6) / count) * TAU;
    const r = radius(a) + rnd() * 16;
    const x = v.cx + Math.cos(a) * r;
    const y = v.cy + Math.sin(a) * r;
    const s = 14 + rnd() * 20;
    if (!near(b, x, y, s * 2)) continue;
    oval(c, x + 3, y + s * 0.3, s, s * 0.6, "rgba(112,116,206,0.35)");
    oval(c, x, y, s, s * 0.62, "#e3e6ff");
    oval(c, x - s * 0.2, y - s * 0.16, s * 0.56, s * 0.28, "#ffffff");
  }
}

function paintLake(c: Ctx, v: ValleyCfg, b: Box) {
  if (!near(b, v.cx, v.cy, v.lakeR + 110)) return;
  c.lineJoin = "round";
  // берег: снежный бортик и его обрыв
  shorePath(c, v, 36);
  c.fillStyle = "#e3e6ff";
  c.fill();
  shorePath(c, v, 10);
  c.fillStyle = "#8b90d6";
  c.fill();
  c.save();
  shorePath(c, v, 10);
  c.clip();
  // вода чуть ниже берега - сверху видна стенка льда
  c.translate(0, 18);
  const ice = c.createRadialGradient(v.cx, v.cy, v.islandR * 0.8, v.cx, v.cy, v.lakeR);
  ice.addColorStop(0, "#7cc4ee");
  ice.addColorStop(0.55, "#4f93d2");
  ice.addColorStop(1, "#3b72b8");
  shorePath(c, v, 4);
  c.fillStyle = ice;
  c.fill();
  c.translate(0, -18);
  const rnd = seeded(97);
  for (let i = 0; i < 80; i++) {
    const x = v.cx + (rnd() - 0.5) * v.lakeR * 2;
    const y = v.cy + (rnd() - 0.5) * v.lakeR * 2;
    const r = 60 + rnd() * 140;
    const light = rnd() < 0.5;
    if (near(b, x, y, r)) glow(c, x, y, r, light ? "154,220,250" : "34,78,160", light ? 0.4 : 0.35);
  }
  paintCracks(c, v, b);
  // косые отражения
  c.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const x = v.cx + (rnd() - 0.5) * v.lakeR * 1.9;
    const y = v.cy + (rnd() - 0.5) * v.lakeR * 1.9;
    const len = 40 + rnd() * 90;
    if (!near(b, x, y, len)) continue;
    for (const [off, w, a] of [
      [0, 9, 0.2],
      [18, 3, 0.34],
    ]) {
      c.strokeStyle = `rgba(230,248,255,${a})`;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x + off, y);
      c.lineTo(x + off + len * 0.6, y - len * 0.45);
      c.stroke();
    }
  }
  c.strokeStyle = "rgba(200,236,255,0.6)";
  c.lineWidth = 8;
  shorePath(c, v, -22);
  c.stroke();
  c.restore();
  floe(c, v.cx + v.lakeR * 0.77, v.cy + 60, 62);
  floe(c, v.cx - v.lakeR * 0.74, v.cy - 130, 40);
  floe(c, v.cx + 60, v.cy + v.lakeR * 0.72, 34);
  paintShoreLumps(c, v, b, (a) => valleyShoreR(v, a) + 14, 96, 611);
  // остров
  c.save();
  c.translate(0, 30);
  islandPath(c, v, 16);
  c.fillStyle = "rgba(20,48,120,0.35)";
  c.fill();
  c.restore();
  c.save();
  c.translate(0, 16);
  islandPath(c, v, 8);
  c.fillStyle = "#8b90d6";
  c.fill();
  c.restore();
  islandPath(c, v, 6);
  c.fillStyle = "#e3e6ff";
  c.fill();
  islandPath(c, v, -34);
  c.fillStyle = "#ced3fc";
  c.fill();
  paintShoreLumps(c, v, b, () => v.islandR - 14, 44, 619);
  glow(c, v.cx, v.cy + 50, v.islandR * 1.05, "255,206,140", 0.62);
}

// ---------- настилы мостов ----------

function paintDecks(c: Ctx, v: ValleyCfg, b: Box) {
  const [r0, r1] = bridgeSpan(v);
  const half = v.bridgeHalf - 8;
  const planks = 16;
  for (const [sx, sy] of BRIDGE_DIRS) {
    const ux = sx * Math.SQRT1_2;
    const uy = sy * Math.SQRT1_2;
    const at = (t: number, side: number, drop = 0): Pt => {
      const r = r0 + (r1 - r0) * t;
      return [v.cx + ux * r - uy * side * half, v.cy + uy * r + ux * side * half - bridgeArch(t) + drop];
    };
    if (!near(b, ...at(0.5, 0), r1 - r0)) continue;
    const quad = (pts: Pt[], fill: string) => {
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    };
    const steps = Array.from({ length: planks + 1 }, (_, i) => i / planks);
    // тень на льду и торцы настила
    quad([...steps.map((t) => at(t, 1, 44)), ...steps.map((t) => at(1 - t, -1, 44))], "rgba(18,40,104,0.3)");
    for (const side of [-1, 1]) quad([...steps.map((t) => at(t, side)), ...steps.map((t) => at(1 - t, side, 22))], "#6b3a30");
    const tones = ["#e7b07a", "#dc9e68", "#efbd88", "#d4945f"];
    const rnd = seeded(700 + sx * 3 + sy);
    for (let i = 0; i < planks; i++) {
      const t0 = i / planks;
      const t1 = (i + 1) / planks;
      quad([at(t0, -1), at(t1, -1), at(t1, 1), at(t0, 1)], tones[Math.floor(rnd() * tones.length)]);
      c.lineCap = "round";
      c.strokeStyle = "rgba(92,44,30,0.7)";
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(...at(t0, -1));
      c.lineTo(...at(t0, 1));
      c.stroke();
      c.strokeStyle = "rgba(255,228,190,0.6)";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(...at(t0 + 0.012, -0.9));
      c.lineTo(...at(t0 + 0.012, 0.9));
      c.stroke();
      // гвозди и наметённый снег у краёв
      for (const side of [-0.82, 0.82]) {
        const [x, y] = at((t0 + t1) / 2, side);
        oval(c, x, y, 3, 3, "#7a4434");
        if (rnd() < 0.6) oval(c, x + (rnd() - 0.5) * 16, y, 9 + rnd() * 9, 6 + rnd() * 4, "rgba(242,244,255,0.92)");
      }
    }
    for (const t of [0, 1]) {
      const [x, y] = at(t, 0);
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(uy, ux) + Math.PI / 2);
      oval(c, 0, 0, half * 1.02, 20, "rgba(238,240,255,0.92)");
      c.restore();
    }
    glow(c, ...at(0.5, 0), 190, "255,208,140", 0.28);
  }
}

// ---------- горы за краем поля ----------

interface Border {
  x: number;
  y: number;
  k: number;
  rock: boolean;
  variant: number;
}

let borderFor: { world: number; items: Border[] } | null = null;

function borderOf(world: number): Border[] {
  if (borderFor?.world === world) return borderFor.items;
  const rnd = seeded(88);
  const items: Border[] = [];
  let n = 0;
  for (let t = -120; t < world + 200; t += 170) {
    for (const [x, y] of [
      [t, -90],
      [t, world + 110],
      [-110, t],
      [world + 110, t],
    ]) {
      items.push({ x: x + (rnd() - 0.5) * 50, y: y + (rnd() - 0.5) * 50, k: 0.95 + rnd() * 0.3, rock: true, variant: n++ % 3 });
    }
  }
  for (let i = 0; i < 620; i++) {
    const x = -660 + rnd() * (world + 1320);
    const y = -620 + rnd() * (world + 1300);
    const rock = rnd() < 0.35;
    const k = (rock ? 1.15 : 0.95) + rnd() * 0.45;
    if (x > -200 && x < world + 200 && y > -200 && y < world + 260) continue;
    items.push({ x, y, k, rock, variant: i % 3 });
  }
  items.sort((a, b) => a.y - b.y);
  borderFor = { world, items };
  return items;
}

/** Кеш спрайтов гор общий с картой - его передаёт flockValley. */
export type SpriteCache = (key: string, make: () => Sprite) => Sprite;

export function stamp(c: Ctx, s: Sprite, x: number, y: number, k: number) {
  c.drawImage(s.cv, x - s.ax * k, y - s.ay * k, s.w * k, s.h * k);
}

function paintBorder(c: Ctx, world: number, b: Box, cached: SpriteCache) {
  for (const item of borderOf(world)) {
    if (!near(b, item.x, item.y, 420)) continue;
    const s = item.rock ? cached(`rock${item.variant}`, () => rockSprite(item.variant)) : cached(`fir${item.variant}`, () => firSprite(item.variant));
    stamp(c, s, item.x, item.y, item.k);
  }
}

/** Вся земля внутри прямоугольника `b` (мировые координаты). */
export function paintGround(c: Ctx, v: ValleyCfg, world: number, b: Box, cached: SpriteCache) {
  paintSnow(c, v, world, b);
  paintLake(c, v, b);
  paintDecks(c, v, b);
  paintBorder(c, world, b, cached);
}
