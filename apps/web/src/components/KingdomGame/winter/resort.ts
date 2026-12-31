/**
 * Западный лес Снежной долины: раскладка (лес, поляны, ручей, дорожки, зона отдыха) и её предметы.
 * Всё декоративное: серверу о нём знать незачем. Старая восточная часть долины остаётся в `scene.ts`.
 */
import { ISO_Y } from "../kingdomMap";
import { RESORT, ROUTE_COLORS, SKI_GATES, SKI_HUB, SKI_LINES, VALLEY } from "./config";
import { noise } from "./snow";

const TAU = Math.PI * 2;
type C = CanvasRenderingContext2D;
type P = readonly [number, number];
/** Западнее этой границы начинается новая территория. */
const EDGE = -1580;

const ell = (c: C, x: number, y: number, rx: number, ry: number, fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
};
const poly = (c: C, pts: number[], fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
};
const line = (c: C, pts: number[], color: string, width: number) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
};

/** Извилистые пешие дорожки: от старой долины к стартам, дальше к хижине и полянам. */
export const PATHS: readonly (readonly P[])[] = [
  [[-270, 820], [-520, 700], [-800, 620], [-1050, 660], [-1300, 760], [-1520, 930], [SKI_HUB[0], SKI_HUB[1]]],
  [[SKI_HUB[0], SKI_HUB[1]], [-1960, 830], [-2280, 920], [-2560, 870], [-2860, 800], [-3150, 790], [-3380, 880], [RESORT.x, RESORT.y]],
  [[-2560, 870], [-2440, 1100], [-2520, 1300]],
  [[RESORT.x, RESORT.y], [-3600, 1250], [-3450, 1480]],
];
/** Малые поляны с костром. */
export const CAMPS: readonly P[] = [[-2560, 870], [-2520, 1300], [-3450, 1490]];
/** Замёрзший ручей: извивается с севера на юг. */
export const streamX = (y: number) => -2660 + Math.sin(y / 230) * 100 + Math.sin(y / 97) * 26;

/** Точки вдоль ломаной через равные отрезки с направлением. */
function along(pts: readonly { x: number; y: number }[], step: number, from = step / 2) {
  const out: { x: number; y: number; dx: number; dy: number }[] = [];
  let next = from;
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (; len && next <= s + len; next += step) {
      const k = (next - s) / len;
      out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len });
    }
    s += len;
  }
  return out;
}
const pathPts = PATHS.map((p) => p.map(([x, y]) => ({ x, y })));
/** Всё, что должно оставаться проезжим: деревья и камни сюда не ставим. */
const CLEAR = [...SKI_LINES, ...pathPts].flatMap((l) => along(l, 45));

/** Мостики там, где маршруты и дорожки пересекают ручей. */
export const BRIDGES: readonly { x: number; y: number; dx: number; dy: number }[] = [...SKI_LINES, ...pathPts].reduce<{ x: number; y: number; dx: number; dy: number }[]>((out, l) => {
  const pts = along(l, 24);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (a.x - streamX(a.y) < 0 === b.x - streamX(b.y) < 0) continue;
    if (!out.some((q) => Math.hypot(q.x - b.x, q.y - b.y) < 90)) out.push(b);
  }
  return out;
}, []);

const free = (x: number, y: number, r: number) =>
  x < EDGE && x > VALLEY.rect.x0 + 50 && y > VALLEY.rect.y0 + 50 && y < VALLEY.rect.y1 - 50 &&
  Math.abs(x - streamX(y)) > 75 &&
  Math.hypot(x - RESORT.x, y - RESORT.y) > 300 + r &&
  Math.hypot(x - SKI_HUB[0], y - SKI_HUB[1]) > 220 + r &&
  CAMPS.every(([cx, cy]) => Math.hypot(x - cx, y - cy) > 150 + r) &&
  CLEAR.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > (100 + r) ** 2);

export interface Fir {
  x: number;
  y: number;
  v: number;
  size: number;
}
/** Лес: плотные группы разной величины, одиночки между ними и поляны там, где групп не выпало. */
export const FOREST: readonly Fir[] = (() => {
  const R = VALLEY.rect;
  const out: Fir[] = [];
  const w = EDGE - R.x0;
  const h = R.y1 - R.y0;
  const put = (x: number, y: number, size: number, i: number) => {
    if (!free(x, y, 0) || out.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < 46 * 46)) return;
    out.push({ x, y, v: i % 3, size });
  };
  for (let k = 0, i = 0; k < 90; k++) {
    const cx = R.x0 + noise(k * 3 + 1) * w;
    const cy = R.y0 + noise(k * 5 + 2) * h;
    const count = 3 + Math.floor(noise(k + 40) * 9);
    const spread = 60 + noise(k + 80) * 130;
    for (let j = 0; j < count; j++, i++) {
      const a = noise(i * 7 + 3) * TAU;
      const d = Math.sqrt(noise(i * 11 + 5)) * spread;
      // в середине группы деревья выше
      put(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0.62 + noise(i + 9) * 0.45 + (1 - d / spread) * 0.45, i);
    }
  }
  for (let i = 0; i < 260; i++) put(R.x0 + noise(i + 2000) * w, R.y0 + noise(i + 3000) * h, 0.55 + noise(i + 4000) * 0.5, i);
  // стена леса по дальним краям
  for (let x = R.x0 + 70, i = 0; x < EDGE; x += 85, i++) put(x + noise(i) * 30, R.y0 + 70 + noise(i + 5) * 50, 1.1 + noise(i + 8) * 0.5, i);
  for (let y = R.y0 + 70, i = 0; y < R.y1; y += 85, i++) put(R.x0 + 70 + noise(i + 3) * 50, y, 1.1 + noise(i + 11) * 0.5, i);
  return out;
})();

const scatter = (count: number, seed: number, r: number) => {
  const R = VALLEY.rect;
  const out: { x: number; y: number; k: number }[] = [];
  for (let i = 0; i < count; i++) {
    const x = R.x0 + noise(seed + i * 3) * (EDGE - R.x0);
    const y = R.y0 + noise(seed + i * 7 + 1) * (R.y1 - R.y0);
    if (free(x, y, r)) out.push({ x, y, k: noise(seed + i) });
  }
  return out;
};
export const DRIFTS = scatter(420, 500, -40);
export const ROCKS = scatter(150, 900, -20);

export type ExtraKind = "lantern" | "arch" | "sign" | "bench" | "fire" | "rack" | "festoon" | "lodge";
export interface Extra {
  kind: ExtraKind;
  x: number;
  y: number;
  /** Трасса, сторона или размер - по виду предмета. */
  v: number;
}

/** Высокие предметы: сортируются по глубине вместе с овечками. */
export const EXTRAS: readonly Extra[] = (() => {
  const out: Extra[] = [];
  const add = (kind: ExtraKind, x: number, y: number, v = 0) => out.push({ kind, x, y, v });
  // фонари вдоль маршрутов (через один - с другой стороны) и дорожек
  [...SKI_LINES, ...pathPts.slice(1)].forEach((l, n) => {
    along(l, 430, 260 + n * 40).forEach((p, i) => {
      const side = i % 2 ? 1 : -1;
      const x = p.x - p.dy * 88 * side;
      const y = p.y + p.dx * 88 * side;
      if (x < EDGE && !out.some((q) => Math.hypot(q.x - x, q.y - y) < 120)) add("lantern", x, y, i);
    });
  });
  // старты, общий финиш и указатели
  SKI_GATES.forEach((gates, r) => add("arch", gates[0][0], gates[0][1], r));
  const end = SKI_GATES[0][SKI_GATES[0].length - 1];
  add("arch", end[0], end[1], -1);
  SKI_LINES.forEach((l, r) => {
    const pts = along(l, 60);
    for (const k of [0.1, 0.4, 0.7]) {
      const p = pts[Math.floor(pts.length * k)];
      add("sign", p.x + p.dy * 100, p.y - p.dx * 100, r);
    }
  });
  add("sign", -480, 690, 3);
  add("sign", -1400, 830, 3);
  // большая зона отдыха: хижина, костёр, скамейки, стойки для лыж и гирлянды
  add("lodge", RESORT.x - 130, RESORT.y - 110);
  add("fire", RESORT.x + 40, RESORT.y + 50, 2);
  for (const [dx, dy, v] of [[-70, 60, 0], [50, -60, 1], [150, 60, 0], [40, 165, 1]]) add("bench", RESORT.x + dx, RESORT.y + dy, v);
  add("rack", RESORT.x + 120, RESORT.y - 150);
  add("rack", RESORT.x - 190, RESORT.y + 80);
  for (let i = 0; i < 7; i++) {
    const a = -0.5 + (i / 6) * 3.4;
    add("festoon", RESORT.x + Math.cos(a) * 250, RESORT.y + Math.sin(a) * 250, i);
  }
  for (const [x, y] of CAMPS) {
    add("fire", x, y, 1);
    add("bench", x - 75, y + 15, 0);
    add("bench", x + 10, y - 75, 1);
  }
  add("rack", SKI_HUB[0] + 110, SKI_HUB[1] - 150);
  add("fire", SKI_HUB[0] + 150, SKI_HUB[1] + 30, 1);
  add("bench", SKI_HUB[0] + 150, SKI_HUB[1] + 110, 1);
  return out;
})();

/* ---------- Ели ---------- */

const FIR = { w: 150, h: 240, ox: 75, oy: 220 };
const firs: HTMLCanvasElement[] = [];
const GREENS = [["#1d5138", "#2a7049"], ["#17463c", "#23614f"], ["#26553a", "#357a4c"]];

/** Высокая заснеженная ель: три вида, каждый рисуется один раз. */
function firCanvas(v: number) {
  if (firs[v]) return firs[v];
  const cv = document.createElement("canvas");
  cv.width = FIR.w * 2;
  cv.height = FIR.h * 2;
  const g = cv.getContext("2d")!;
  g.setTransform(2, 0, 0, 2, FIR.ox * 2, FIR.oy * 2);
  ell(g, 6, 2, 56, 20, "rgba(40,70,110,0.22)");
  poly(g, [-9, 4, 9, 4, 6, -28, -6, -28], "#6b4a2f");
  const tiers = 4 + (v % 2);
  const top = [196, 208, 180][v];
  const [dark, light] = GREENS[v];
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers;
    const base = 18 + (top - 50) * k;
    const half = (v === 1 ? 50 : 62) * (1 - k * 0.66);
    const tall = (top - base) / (i === tiers - 1 ? 1 : 2.1);
    const tier = (dy: number, color: string, s: number) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, -base - tall);
      g.quadraticCurveTo(half * 0.3 * s, -base - tall * 0.4, half * s, -base + dy);
      for (let n = 5; n > 0; n--) {
        const x = -half * s + (2 * half * s * (n - 0.5)) / 6;
        g.quadraticCurveTo(x + half * s * 0.1, -base + dy - 4, x, -base + dy + 7);
      }
      g.lineTo(-half * s, -base + dy);
      g.quadraticCurveTo(-half * 0.3 * s, -base - tall * 0.4, 0, -base - tall);
      g.fill();
    };
    tier(2, dark, 1);
    tier(-3, light, 0.9);
    // снег лежит на лапах и макушке яруса
    for (let n = 0; n < 5; n++) ell(g, -half * 0.8 + n * half * 0.4, -base - 2 + (n % 2) * 3, half * 0.19, 4.2, "#eef7ff");
    poly(g, [0, -base - tall, half * 0.3, -base - tall * 0.56, half * 0.08, -base - tall * 0.62, -half * 0.12, -base - tall * 0.5, -half * 0.3, -base - tall * 0.56], "#f7fbff");
  }
  return (firs[v] = cv);
}

export function fir(c: C, X: number, Y: number, z: number, f: Fir) {
  const s = z * f.size;
  c.drawImage(firCanvas(f.v), X - FIR.ox * s, Y - FIR.oy * s, FIR.w * s, FIR.h * s);
}

/* ---------- Предметы ---------- */

export function bench(c: C, X: number, Y: number, z: number, turned: number) {
  const s = turned ? -1 : 1;
  const P = (x: number, y: number) => [X + x * s * z, Y + y * z];
  ell(c, X, Y + 3 * z, 34 * z, 11 * z, "rgba(40,70,110,0.2)");
  for (const x of [-24, 24]) line(c, [...P(x, 2 + x * 0.3), ...P(x, -14 + x * 0.3)], "#5a3d26", 5 * z);
  line(c, [...P(-30, -21), ...P(30, -3)], "#a9764a", 9 * z);
  line(c, [...P(-30, -37), ...P(30, -19)], "#8a5f3b", 7 * z);
  line(c, [...P(-30, -26), ...P(30, -8)], "#f2f8ff", 2.5 * z);
}

/** Костёр; `size` 1 - походный, 2 - большой. */
export function bonfire(c: C, X: number, Y: number, z: number, size: number, now: number, seed: number) {
  const k = z * (size === 2 ? 1.8 : 1);
  ell(c, X, Y, 30 * k, 13 * k, "#cfd9e6");
  for (let i = 0; i < 9; i++) ell(c, X + Math.cos((i / 9) * TAU) * 24 * k, Y + Math.sin((i / 9) * TAU) * 10 * k, 6 * k, 4.4 * k, i % 2 ? "#8c95a1" : "#a2abb6");
  line(c, [X - 18 * k, Y + 4 * k, X + 14 * k, Y - 8 * k], "#6b4326", 7 * k);
  line(c, [X + 18 * k, Y + 4 * k, X - 14 * k, Y - 8 * k], "#7d5130", 7 * k);
  for (const [dx, h, w, color] of [[0, 46, 15, "#ff7a2a"], [-6, 30, 9, "#ffa53a"], [5, 34, 8, "#ffb340"], [0, 22, 7, "#ffe68a"]] as const) {
    const flick = 1 + 0.18 * Math.sin(now / 90 + dx + seed) + 0.1 * Math.sin(now / 53 + h);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(X + (dx - w) * k, Y - 3 * k);
    c.quadraticCurveTo(X + (dx - w * 0.8) * k, Y - h * 0.5 * k, X + (dx + Math.sin(now / 140 + h) * 3) * k, Y - h * flick * k);
    c.quadraticCurveTo(X + (dx + w * 0.8) * k, Y - h * 0.5 * k, X + (dx + w) * k, Y - 3 * k);
    c.fill();
  }
  for (let i = 0; i < 5; i++) {
    const age = (now / 1500 + i / 5 + noise(seed + i)) % 1;
    ell(c, X + Math.sin(age * 7 + i) * 9 * k, Y - (30 + age * 60) * k, 1.6 * k * (1 - age), 1.6 * k * (1 - age), "#ffd27a");
  }
}

/** Стойка с лыжами и палками. */
export function rack(c: C, X: number, Y: number, z: number) {
  ell(c, X, Y + 3 * z, 34 * z, 11 * z, "rgba(40,70,110,0.2)");
  for (const x of [-28, 28]) line(c, [X + x * z, Y + x * 0.25 * z, X + x * z, Y + (x * 0.25 - 30) * z], "#7a5434", 5 * z);
  line(c, [X - 30 * z, Y - 37 * z, X + 30 * z, Y - 22 * z], "#a87a4c", 5 * z);
  for (let i = 0; i < 4; i++) {
    const x = -21 + i * 13;
    const color = [...ROUTE_COLORS, "#f2b731"][i];
    line(c, [X + x * z, Y + x * 0.25 * z, X + (x + 5) * z, Y + (x * 0.25 - 54) * z, X + (x + 9) * z, Y + (x * 0.25 - 58) * z], color, 3.6 * z);
    line(c, [X + (x + 6) * z, Y + (x * 0.25 + 2) * z, X + (x + 8) * z, Y + (x * 0.25 - 42) * z], "#6b5440", 1.6 * z);
  }
}

/** Значок трассы: круг, квадрат или ромб - различим и без цвета. */
function mark(c: C, x: number, y: number, r: number, route: number) {
  c.fillStyle = "#fff";
  c.beginPath();
  if (route === 0) c.arc(x, y, r, 0, TAU);
  else if (route === 1) c.rect(x - r, y - r, r * 2, r * 2);
  else {
    c.moveTo(x, y - r * 1.4);
    c.lineTo(x + r * 1.1, y);
    c.lineTo(x, y + r * 1.4);
    c.lineTo(x - r * 1.1, y);
  }
  c.fill();
}

/** Ворота старта (`route` 0..2) и финиша (-1). */
export function arch(c: C, X: number, Y: number, z: number, route: number) {
  const P = (x: number, y: number): [number, number] => [X + x * z, Y + y * z];
  // ворота стоят поперёк хода: вдоль оси y мира
  const a: [number, number] = [34, -34 * (ISO_Y / 0.8)];
  const b: [number, number] = [-a[0], -a[1]];
  for (const [x, y] of [a, b]) line(c, [...P(x, y), ...P(x, y - 70)], "#7a5434", 5 * z);
  const color = route < 0 ? "#39424e" : ROUTE_COLORS[route];
  poly(c, [...P(a[0], a[1] - 70), ...P(b[0], b[1] - 70), ...P(b[0], b[1] - 52), ...P(a[0], a[1] - 52)], color);
  if (route < 0)
    for (let i = 0; i < 8; i++) ell(c, ...P(a[0] + ((b[0] - a[0]) * (i + 0.5)) / 8, a[1] + ((b[1] - a[1]) * (i + 0.5)) / 8 - 66 + (i % 2) * 10), 4 * z, 4 * z, "#fff");
  else mark(c, ...P(0, -61), 6 * z, route);
  for (const [x, y] of [a, b]) ell(c, ...P(x, y - 72), 6 * z, 3.4 * z, "#fff");
}

/** Деревянный указатель: стрелка с цветом и значком трассы; 3 - дорога к стартам и хижине. */
export function sign(c: C, X: number, Y: number, z: number, route: number) {
  ell(c, X, Y + 2 * z, 13 * z, 5 * z, "rgba(40,70,110,0.2)");
  line(c, [X, Y, X, Y - 46 * z], "#7a5434", 5 * z);
  const board = (dy: number, color: string) => poly(c, [X + 22 * z, Y - (50 - dy) * z, X + 10 * z, Y - (60 - dy) * z, X - 22 * z, Y - (60 - dy) * z, X - 22 * z, Y - (40 - dy) * z, X + 10 * z, Y - (40 - dy) * z], color);
  board(0, "#a87a4c");
  if (route < 3) {
    poly(c, [X - 19 * z, Y - 56 * z, X + 7 * z, Y - 56 * z, X + 7 * z, Y - 44 * z, X - 19 * z, Y - 44 * z], ROUTE_COLORS[route]);
    mark(c, X - 7 * z, Y - 50 * z, 3.6 * z, route);
  } else {
    poly(c, [X - 14 * z, Y - 46 * z, X - 8 * z, Y - 55 * z, X - 2 * z, Y - 46 * z], "#2a7049");
    poly(c, [X - 1 * z, Y - 46 * z, X - 1 * z, Y - 52 * z, X + 5 * z, Y - 56 * z, X + 11 * z, Y - 52 * z, X + 11 * z, Y - 46 * z], "#fff4d0");
  }
  line(c, [X - 22 * z, Y - 61 * z, X + 10 * z, Y - 61 * z], "#f7fbff", 3.5 * z);
}
