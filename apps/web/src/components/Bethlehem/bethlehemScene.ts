// Сцена «Вифлеем» v2: открытый хлев, ясли в центре композиции, естественный уголок земли.
import {
  TAU, clamp, rng, lit, mix, tone, P, poly, vgrad, box, shadow, glow, sphere, drawSky, drawStar, drawFar, drawItem, drawLambAt, drawLanternBody,
  type G, type Pt, type Cam, type ItemKind,
} from "./bethlehemArt";

export interface PlacedView { kind: ItemKind; x: number; y: number; ph: number; born?: number; sel?: boolean; ghost?: boolean; bad?: boolean }

/** Минимальное расстояние между дарами (как на сервере). */
export const MIN_GAP = 16;

/** Центр земли и базовые радиусы (мир). Увеличение `extent` расширяет луг под новые дары. */
export const GROUND = { cx: 120, cy: 100, rx: 300, ry: 240 };
export const MANGER_AT: Pt = [122, 122];

function blobR(a: number) {
  return 1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a + 2) + 0.03 * Math.sin(9 * a + 0.5);
}
function blobPts(extent: number, k = 1): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const r = blobR(a) * k;
    out.push([GROUND.cx + Math.cos(a) * GROUND.rx * extent * r, GROUND.cy + Math.sin(a) * GROUND.ry * extent * r]);
  }
  return out;
}
/** Внутри ли точка земли (с запасом от края). */
export function onGround(x: number, y: number, extent: number, k = 0.86) {
  const dx = (x - GROUND.cx) / (GROUND.rx * extent), dy = (y - GROUND.cy) / (GROUND.ry * extent);
  const a = Math.atan2(dy, dx);
  return Math.hypot(dx, dy) < blobR(a) * k;
}
/** Зона хлева и святого семейства: здесь не растут кусты и камни. */
export function inHolyZone(x: number, y: number) {
  return x > -28 && x < 262 && y > -50 && y < 178;
}
/** Дар можно поставить в любую точку кадра: на траву, у яслей, на крышу хлева. */
export function canPlace(x: number, y: number, extent: number) {
  const b = sceneBounds(extent);
  const sx = x - y, sy = (x + y) / 2;
  return sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1;
}

/** Размер сцены: подбирается так, чтобы вся композиция влезала в экран. */
export interface CamOpts { zoom?: number; panX?: number; panY?: number; extent?: number; top?: number; bottom?: number; margin?: number }
export function sceneBounds(extent: number) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of blobPts(extent, 1.04)) {
    const sx = x - y, sy = (x + y) / 2;
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy + 14);
  }
  // перед островком стоят пастухи с овцами
  y1 += 56;
  // звезда над яслями
  const my = (MANGER_AT[0] + MANGER_AT[1]) / 2;
  y0 = Math.min(y0, my - 345);
  return { x0, x1, y0, y1 };
}
export function makeCam2(W: number, H: number, o: CamOpts = {}): Cam {
  const ext = o.extent ?? 0.75;
  const b = sceneBounds(ext);
  const m = o.margin ?? 10;
  const top = o.top ?? 0, bot = o.bottom ?? 0;
  const fit = Math.min((W - m * 2) / (b.x1 - b.x0), (H - top - bot) / (b.y1 - b.y0));
  const S = fit * (o.zoom ?? 1);
  const cxw = (b.x0 + b.x1) / 2, cyw = (b.y0 + b.y1) / 2;
  return { S, ox: W / 2 - cxw * S + (o.panX ?? 0), oy: top + (H - top - bot) / 2 - cyw * S + (o.panY ?? 0) };
}
export function fitScale(W: number, H: number, o: CamOpts = {}) {
  return makeCam2(W, H, { ...o, zoom: 1, panX: 0, panY: 0 }).S;
}

// ───────── земля ─────────
const SOIL = "#3b3326", GRASS_A = "#2f5236", GRASS_B = "#23402f";

function drawGround(g: G, c: Cam, extent: number, t: number) {
  const pts = blobPts(extent).map(([x, y]) => P(c, x, y));
  const th = 6 * c.S;
  // боковая стенка почвы (сдвиг вниз)
  const side = pts.map(([x, y]): Pt => [x, y + th]);
  g.fillStyle = vgrad(g, Math.min(...pts.map((p) => p[1])), Math.max(...side.map((p) => p[1])), [[0, "#4a3f2d"], [1, "#171209"]]);
  g.beginPath();
  side.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  // тень под островком земли
  const mid = P(c, GROUND.cx, GROUND.cy);
  // трава
  const gr = g.createRadialGradient(mid[0], mid[1], 10, mid[0], mid[1], GROUND.rx * extent * c.S * 1.1);
  gr.addColorStop(0, "#3a6240");
  gr.addColorStop(0.6, GRASS_A);
  gr.addColorStop(1, GRASS_B);
  g.fillStyle = gr;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  // светлая кромка и тёмный ободок: без прямоугольных краёв
  g.strokeStyle = "rgba(120,160,100,0.35)";
  g.lineWidth = 2 * c.S + 0.5;
  g.stroke();
  // клочья травы, пятна земли
  g.save();
  g.clip();
  const r = rng(77);
  for (let i = 0; i < 60 * extent * extent + 40; i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    const x = GROUND.cx + Math.cos(a) * GROUND.rx * extent * d * 0.95, y = GROUND.cy + Math.sin(a) * GROUND.ry * extent * d * 0.95;
    const [sx, sy] = P(c, x, y);
    g.fillStyle = r() > 0.5 ? "rgba(70,120,70,0.28)" : "rgba(20,40,28,0.3)";
    g.beginPath();
    g.ellipse(sx, sy, (10 + r() * 22) * c.S, (4 + r() * 8) * c.S, 0, 0, TAU);
    g.fill();
  }
  // тёплый свет от яслей на землю
  const m = P(c, MANGER_AT[0], MANGER_AT[1]);
  glow(g, m[0], m[1] + 6 * c.S, 190 * c.S, "255,196,110", 0.3 + 0.03 * Math.sin(t / 500));
  g.restore();
}

// ───────── декор по краю: камни, кусты, деревья ─────────
type Deco = { d: number; kind: "rock" | "bush" | "tree" | "cypress" | "tuft" | "flower"; x: number; y: number; s: number; v: number };
const decoCache = new Map<number, Deco[]>();
function buildDeco(extent: number): Deco[] {
  const hit = decoCache.get(extent);
  if (hit) return hit;
  const r = rng(404);
  const out: Deco[] = [];
  const push = (kind: Deco["kind"], x: number, y: number, s: number) => out.push({ d: x + y, kind, x, y, s, v: r() });
  // по краю
  for (let i = 0; i < Math.round(70 * extent); i++) {
    const a = r() * TAU, k = 0.84 + r() * 0.16;
    const x = GROUND.cx + Math.cos(a) * GROUND.rx * extent * blobR(a) * k, y = GROUND.cy + Math.sin(a) * GROUND.ry * extent * blobR(a) * k;
    const q = r();
    push(q < 0.45 ? "rock" : q < 0.82 ? "bush" : "tuft", x, y, 0.6 + r() * 0.9);
  }
  // деревья: сзади и по бокам, но не перед хлевом
  const tr: [number, number, Deco["kind"], number][] = [
    [-70, 10, "tree", 1.2], [300, 20, "tree", 1.05], [330, 130, "cypress", 1.2], [-110, 120, "cypress", 1.1], [-40, -20, "bush", 1.3], [270, -10, "bush", 1.2],
    [-120, 230, "tree", 0.9], [350, 240, "tree", 0.95],
  ];
  for (const [x, y, kd, s] of tr) if (onGround(x, y, extent, 0.97)) push(kd, x, y, s);
  // россыпь цветов и кустов внутри
  for (let i = 0; i < 26 * extent; i++) {
    const a = r() * TAU, d = 0.35 + r() * 0.55;
    const x = GROUND.cx + Math.cos(a) * GROUND.rx * extent * d, y = GROUND.cy + Math.sin(a) * GROUND.ry * extent * d;
    if (inHolyZone(x, y) || !onGround(x, y, extent, 0.9)) continue;
    push(r() > 0.5 ? "flower" : "tuft", x, y, 0.7 + r() * 0.6);
  }
  decoCache.set(extent, out);
  return out;
}
function drawDeco(g: G, c: Cam, o: Deco, t: number) {
  const [x, y] = P(c, o.x, o.y);
  const u = c.S * o.s;
  if (o.kind === "rock") {
    shadow(g, x + 3 * u, y + 2 * u, 20 * u, 7 * u, 0.5);
    const w = (11 + o.v * 9) * u, h = (7 + o.v * 6) * u;
    const col = o.v > 0.5 ? "#6b6a74" : "#5a5964";
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - w, y);
    g.lineTo(x - w * 0.8, y - h * 0.7);
    g.lineTo(x - w * 0.2, y - h * 1.05);
    g.lineTo(x + w * 0.55, y - h * 0.85);
    g.lineTo(x + w, y - h * 0.1);
    g.lineTo(x + w * 0.7, y + h * 0.18);
    g.lineTo(x - w * 0.6, y + h * 0.2);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,230,180,0.22)";
    g.beginPath();
    g.moveTo(x - w * 0.8, y - h * 0.7);
    g.lineTo(x - w * 0.2, y - h * 1.05);
    g.lineTo(x + w * 0.1, y - h * 0.6);
    g.lineTo(x - w * 0.6, y - h * 0.3);
    g.fill();
    g.fillStyle = "rgba(8,10,24,0.4)";
    g.beginPath();
    g.moveTo(x + w * 0.2, y - h * 0.4);
    g.lineTo(x + w, y - h * 0.1);
    g.lineTo(x + w * 0.7, y + h * 0.18);
    g.lineTo(x + w * 0.1, y + h * 0.1);
    g.fill();
  } else if (o.kind === "bush") {
    shadow(g, x, y + 2 * u, 26 * u, 8 * u, 0.45);
    const n = 4;
    for (let i = 0; i < n; i++) {
      const ox = (i - 1.5) * 8 * u, oy = -(3 + (i % 2) * 4) * u;
      sphere(g, x + ox, y + oy, (11 + o.v * 4) * u, (9 + o.v * 3) * u, i % 2 ? "#2f5a3a" : "#3a6a42", 0.28);
    }
    if (o.v > 0.55) {
      g.fillStyle = "#ffcf8a";
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + (i - 1) * 9 * u, y - (8 + i * 2) * u, 1.3 * u, 0, TAU); g.fill(); }
    }
  } else if (o.kind === "tree") {
    shadow(g, x + 6 * u, y + 2 * u, 38 * u, 11 * u, 0.5);
    g.fillStyle = "#4a3a2a";
    g.beginPath();
    g.moveTo(x - 5 * u, y);
    g.quadraticCurveTo(x - 4 * u, y - 24 * u, x - 9 * u, y - 46 * u);
    g.lineTo(x + 3 * u, y - 46 * u);
    g.quadraticCurveTo(x + 5 * u, y - 24 * u, x + 6 * u, y);
    g.fill();
    const sway = Math.sin(t / 1600 + o.v * 6) * 1.2 * u;
    const blobs: [number, number, number, number][] = [[-14, -58, 20, 14], [12, -60, 21, 14], [0, -74, 22, 16], [-2, -52, 24, 14]];
    blobs.forEach(([bx, by, rx, ry], i) => sphere(g, x + bx * u + sway * (i % 2 ? 1 : -1), y + by * u, rx * u, ry * u, i % 2 ? "#4d6f4a" : "#58774d", 0.3));
  } else if (o.kind === "cypress") {
    shadow(g, x + 4 * u, y + 2 * u, 18 * u, 6 * u, 0.5);
    const h = 86 * u;
    const gr = g.createLinearGradient(x - 12 * u, 0, x + 12 * u, 0);
    gr.addColorStop(0, "#35603f");
    gr.addColorStop(1, "#16281d");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x, y - h);
    g.quadraticCurveTo(x + 15 * u, y - h * 0.5, x + 9 * u, y);
    g.lineTo(x - 9 * u, y);
    g.quadraticCurveTo(x - 15 * u, y - h * 0.5, x, y - h);
    g.fill();
  } else if (o.kind === "tuft") {
    g.strokeStyle = "rgba(90,150,90,0.8)";
    g.lineWidth = 1.2 * u;
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(x + i * 1.6 * u, y);
      g.quadraticCurveTo(x + i * 2.4 * u, y - 5 * u, x + i * 3.4 * u + Math.sin(t / 900 + i) * 0.6 * u, y - (7 + (i % 2) * 3) * u);
      g.stroke();
    }
  } else {
    g.strokeStyle = "rgba(80,140,80,0.8)";
    g.lineWidth = 1 * u;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 7 * u); g.stroke();
    g.fillStyle = o.v > 0.5 ? "#ffd9a0" : "#f4a9c0";
    g.beginPath(); g.arc(x, y - 8 * u, 2.2 * u, 0, TAU); g.fill();
  }
}

// ───────── хлев ─────────
const WOOD = "#7a5a3a";
function wallY(g: G, c: Cam, x0: number, x1: number, y: number, z0: number, z1: number, col: string) {
  // стена, перпендикулярная y: видна грань +y
  const a = P(c, x0, y, z0), b = P(c, x1, y, z0), b2 = P(c, x1, y, z1), a2 = P(c, x0, y, z1);
  const gr = g.createLinearGradient(a[0], 0, b[0], 0);
  gr.addColorStop(0, lit(col, -0.28));
  gr.addColorStop(1, lit(col, 0.05));
  poly(g, [a, b, b2, a2], gr);
  g.strokeStyle = "rgba(20,12,6,0.45)";
  g.lineWidth = Math.max(0.7, c.S * 0.9);
  for (let x = x0 + 14; x < x1; x += 14) {
    const p = P(c, x, y, z0), q = P(c, x, y, z1);
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
  }
  g.strokeStyle = "rgba(255,220,170,0.1)";
  for (let x = x0 + 15; x < x1; x += 14) {
    const p = P(c, x, y, z0), q = P(c, x, y, z1);
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
  }
}
function wallX(g: G, c: Cam, x: number, y0: number, y1: number, z0: number, z1: number, col: string) {
  const a = P(c, x, y0, z0), b = P(c, x, y1, z0), b2 = P(c, x, y1, z1), a2 = P(c, x, y0, z1);
  poly(g, [a, b, b2, a2], lit(col, -0.12));
  g.strokeStyle = "rgba(20,12,6,0.45)";
  g.lineWidth = Math.max(0.7, c.S * 0.9);
  for (let y = y0 + 14; y < y1; y += 14) {
    const p = P(c, x, y, z0), q = P(c, x, y, z1);
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
  }
}
function post(g: G, c: Cam, x: number, y: number, h: number) {
  const t = tone(WOOD);
  box(g, c, x - 4, y - 4, 0, 8, 8, h, t, "rgba(20,12,6,0.5)");
}

const STB = { x0: 0, x1: 176, y0: 0, y1: 52, h: 88 };

function drawStableBack(g: G, c: Cam, t: number) {
  const { x0, x1, y0, y1, h } = STB;
  // соломенная подстилка под навесом
  const f = [P(c, x0 - 6, y0, 0), P(c, x1 + 20, y0, 0), P(c, x1 + 30, 170, 0), P(c, x0 - 20, 176, 0)];
  poly(g, f, "#6b5636");
  const r = rng(21);
  g.lineWidth = Math.max(0.8, c.S);
  for (let i = 0; i < 170; i++) {
    const x = x0 - 8 + r() * (x1 - x0 + 40), y = y0 + r() * (170 - y0);
    const [a, b] = P(c, x, y);
    g.strokeStyle = r() > 0.5 ? "rgba(224,190,110,0.75)" : "rgba(160,126,70,0.7)";
    g.beginPath(); g.moveTo(a, b); g.lineTo(a + (r() - 0.5) * 12 * c.S, b - (r() * 2) * c.S); g.stroke();
  }
  // задняя и левая стены, лёгкие
  wallY(g, c, x0, x1, y0, 0, h - 8, "#6a4c2e");
  wallX(g, c, x0, y0, y1, 0, h - 14, "#6a4c2e");
  // неяркий свет внутри
  const m = P(c, 110, 60, 40);
  glow(g, m[0], m[1], 190 * c.S, "255,190,110", 0.2 + 0.02 * Math.sin(t / 600));
}

/** Голова и туловище животного у задней стены: вол и ослик - традиционные соседи яслей. */
function drawBeast(g: G, c: Cam, t: number, x: number, y: number, ox: boolean, dir: 1 | -1) {
  const [bx, by] = P(c, x, y);
  const u = c.S;
  const nod = Math.sin(t / 1500 + x) * 1.2 * u;
  const body = ox ? "#8a5a3c" : "#8d8a94";
  shadow(g, bx, by + 2 * u, 30 * u, 9 * u, 0.45);
  g.fillStyle = lit(body, -0.4);
  for (const dx of [-14, -6, 7, 14]) g.fillRect(bx + dx * u - 2.4 * u, by - 14 * u, 4.8 * u, 15 * u);
  sphere(g, bx, by - 24 * u, 22 * u, 15 * u, body, 0.25);
  const hx = bx + dir * 21 * u, hy = by - 38 * u + nod;
  if (ox) {
    g.strokeStyle = "#e9dfc2";
    g.lineWidth = 3 * u;
    g.lineCap = "round";
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(hx + sd * 6 * u, hy - 8 * u); g.quadraticCurveTo(hx + sd * 16 * u, hy - 10 * u, hx + sd * 14 * u, hy - 19 * u); g.stroke(); }
  } else {
    for (const sd of [-1, 1]) sphere(g, hx + sd * 6 * u, hy - 15 * u, 3.2 * u, 10 * u, body, 0.2);
  }
  sphere(g, hx, hy, 10 * u, 11 * u, body, 0.3);
  sphere(g, hx + dir * 3 * u, hy + 7 * u, 7 * u, 5.4 * u, ox ? "#d8b49a" : "#e6e0d8", 0.25);
  g.fillStyle = "#1c1420";
  for (const sd of [-1, 1]) g.fillRect(hx + sd * 4 * u - u, hy - 3 * u, 2.2 * u, 2.6 * u);
}

/** Украшения вертепа: еловая гирлянда с огоньками и бантами по краю крыши, венки на столбах, пуансеттии, звезда. */
function drawDecorations(g: G, c: Cam, t: number) {
  const { x0, x1, y0, y1 } = STB;
  const u = c.S;
  const D = P(c, x0 - 8, y1 + 4, 76), C = P(c, x1 + 8, y1 + 4, 76);
  const at = (k: number): Pt => [D[0] + (C[0] - D[0]) * k, D[1] + (C[1] - D[1]) * k + Math.abs(Math.sin(k * Math.PI * 3)) * 9 * u];
  for (let i = 0; i <= 60; i++) {
    const [a, b] = at(i / 60);
    g.fillStyle = i % 2 ? "#2f6a40" : "#3f8a52";
    g.beginPath(); g.ellipse(a, b, 5.4 * u, 3 * u, i * 1.7, 0, TAU); g.fill();
  }
  const bulbs = ["#ffd66a", "#ff7a6a", "#8ad0ff"];
  for (let i = 0; i < 13; i++) {
    const [a, b] = at((i + 0.5) / 13);
    const on = 0.65 + 0.35 * Math.sin(t / 420 + i * 2.1);
    glow(g, a, b + 4 * u, 9 * u, "255,214,130", 0.4 * on);
    g.globalAlpha = 0.6 + 0.4 * on;
    sphere(g, a, b + 4 * u, 2.4 * u, 2.8 * u, bulbs[i % 3], 0.5);
    g.globalAlpha = 1;
  }
  for (const k of [0, 1 / 3, 2 / 3, 1]) {
    const [a, b] = at(k);
    g.fillStyle = "#c9302c";
    g.beginPath(); g.ellipse(a - 5 * u, b, 5 * u, 3 * u, -0.5, 0, TAU); g.ellipse(a + 5 * u, b, 5 * u, 3 * u, 0.5, 0, TAU); g.fill();
    g.fillRect(a - 3 * u, b, 2.2 * u, 9 * u);
    g.fillRect(a + 1 * u, b, 2.2 * u, 8 * u);
    sphere(g, a, b, 2.6 * u, 2.6 * u, "#e04a44", 0.4);
  }
  // венки на передних столбах и пуансеттия у правого
  for (const px of [x0 + 4, x1 - 4]) {
    const [a, b] = P(c, px, y1 + 4, 44);
    for (let i = 0; i < 14; i++) {
      const an = (i / 14) * TAU;
      g.fillStyle = i % 2 ? "#2f7a46" : "#3f9658";
      g.beginPath(); g.ellipse(a + Math.cos(an) * 9 * u, b + Math.sin(an) * 9 * u, 4.2 * u, 2.3 * u, an + Math.PI / 2, 0, TAU); g.fill();
    }
    sphere(g, a, b + 9 * u, 2.8 * u, 2.8 * u, "#c9302c", 0.45);
    if (px === x0 + 4) continue; // у левого столба пуансеттия ложилась бы на голову Марии
    const [fx, fy] = P(c, px, y1 + 14);
    sphere(g, fx, fy - 4 * u, 7 * u, 5 * u, "#9a6a46", 0.25);
    for (let i = 0; i < 6; i++) {
      const an = (i / 6) * TAU;
      g.fillStyle = i % 2 ? "#c9302c" : "#e04a44";
      g.beginPath(); g.ellipse(fx + Math.cos(an) * 6 * u, fy - 11 * u + Math.sin(an) * 3.4 * u, 6 * u, 2.6 * u, an, 0, TAU); g.fill();
    }
    sphere(g, fx, fy - 11 * u, 2.2 * u, 2 * u, "#f2c14a", 0.4);
  }
  // звезда на коньке крыши
  const [sx, sy] = P(c, (x0 + x1) / 2, y0 - 8, 108);
  glow(g, sx, sy, 24 * u, "255,214,130", 0.45);
  g.fillStyle = "#ffe08a";
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = (i % 2 ? 5 : 12) * u, an = (i * TAU) / 10 - Math.PI / 2;
    if (i) g.lineTo(sx + Math.cos(an) * r, sy + Math.sin(an) * r);
    else g.moveTo(sx + Math.cos(an) * r, sy + Math.sin(an) * r);
  }
  g.closePath();
  g.fill();
}

function drawStableFront(g: G, c: Cam, t: number) {
  const { x0, x1, y0, y1 } = STB;
  // передние столбы: только по краям, фронт открыт
  post(g, c, x0 + 4, y1, 78);
  post(g, c, x1 - 4, y1, 78);
  post(g, c, x1 - 4, y0 + 6, 86);
  // лёгкая односкатная крыша из соломы: тонкая, приподнятая, не нависает над семьёй
  const zb = 92, zf = 78, th = 4;
  const A = P(c, x0 - 8, y0 - 8, zb), B = P(c, x1 + 8, y0 - 8, zb), C = P(c, x1 + 8, y1 + 4, zf), D = P(c, x0 - 8, y1 + 4, zf);
  const A2: Pt = [A[0], A[1] + th * c.S], B2: Pt = [B[0], B[1] + th * c.S], C2: Pt = [C[0], C[1] + th * c.S], D2: Pt = [D[0], D[1] + th * c.S];
  poly(g, [D, C, C2, D2], "#7a5a2c", "rgba(30,18,6,0.5)", 0.8);
  poly(g, [C, B, B2, C2], "#5c421e", "rgba(30,18,6,0.5)", 0.8);
  const rg = g.createLinearGradient(A[0], A[1], C[0], C[1]);
  rg.addColorStop(0, "#c9a35c");
  rg.addColorStop(1, "#a07f3e");
  poly(g, [A, B, C, D], rg, "rgba(30,18,6,0.4)", 0.8);
  // солома: штрихи вдоль ската
  const r = rng(9);
  g.lineWidth = Math.max(0.8, c.S * 0.9);
  for (let i = 0; i < 90; i++) {
    const u = r(), v = r();
    const p: Pt = [A[0] + (B[0] - A[0]) * u + (D[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (D[1] - A[1]) * v];
    const q: Pt = [p[0] + (D[0] - A[0]) * 0.08, p[1] + (D[1] - A[1]) * 0.08];
    g.strokeStyle = r() > 0.5 ? "rgba(240,210,140,0.55)" : "rgba(90,64,26,0.5)";
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
  }
  // подвесные фонари
  for (const [lx, ph] of [[28, 0.4], [148, 2.2]] as [number, number][]) {
    const top = P(c, lx, y1 + 2, zf - 2);
    const bot = P(c, lx, y1 + 2, zf - 24);
    g.strokeStyle = "rgba(40,30,20,0.9)";
    g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(bot[0], bot[1] - 8 * c.S); g.stroke();
    drawLanternBody(g, bot[0], bot[1], c.S * 0.7, t, ph, true);
  }
  drawDecorations(g, c, t);
}

// ───────── ясли ─────────
function drawManger(g: G, c: Cam, t: number) {
  const [mx, my] = MANGER_AT;
  const S = c.S;
  const [bx, by] = P(c, mx, my);
  // мягкое золотое сияние
  const pulse = 0.5 + 0.5 * Math.sin(t / 700);
  glow(g, bx, by - 22 * S, 120 * S, "255,214,130", 0.38 + 0.06 * pulse);
  shadow(g, bx, by + 4 * S, 62 * S, 18 * S, 0.5);
  // перекрещенные ножки
  g.lineCap = "round";
  for (const sx of [-1, 1]) {
    for (const k of [-1, 1]) {
      g.strokeStyle = "#4f3820";
      g.lineWidth = 6 * S;
      g.beginPath(); g.moveTo(bx + sx * 40 * S - k * 12 * S, by - 2 * S); g.lineTo(bx + sx * 40 * S + k * 12 * S, by - 26 * S); g.stroke();
      g.strokeStyle = "#7a5a3a";
      g.lineWidth = 3 * S;
      g.beginPath(); g.moveTo(bx + sx * 40 * S - k * 12 * S - S, by - 2 * S); g.lineTo(bx + sx * 40 * S + k * 12 * S - S, by - 26 * S); g.stroke();
    }
  }
  // корыто (вид сбоку/сверху): трапеция с досками
  const tw = 56 * S, th = 22 * S, ty = by - 26 * S;
  const body = g.createLinearGradient(bx - tw, 0, bx + tw, 0);
  body.addColorStop(0, "#6a4a2a");
  body.addColorStop(0.5, "#9a7344");
  body.addColorStop(1, "#7a5832");
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(bx - tw, ty - 6 * S);
  g.lineTo(bx + tw, ty - 6 * S);
  g.lineTo(bx + tw * 0.82, ty + th * 0.9);
  g.quadraticCurveTo(bx, ty + th * 1.15, bx - tw * 0.82, ty + th * 0.9);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(30,16,6,0.55)";
  g.lineWidth = Math.max(0.8, S);
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(bx - tw + (tw * 2 * i) / 4, ty - 6 * S);
    g.lineTo(bx - tw * 0.82 + (tw * 1.64 * i) / 4, ty + th * 0.95);
    g.stroke();
  }
  g.strokeStyle = "rgba(255,220,160,0.28)";
  g.beginPath(); g.moveTo(bx - tw, ty - 6 * S); g.lineTo(bx + tw, ty - 6 * S); g.stroke();
  // сено внутри и вываливающееся по краям
  const hay = g.createLinearGradient(0, ty - 18 * S, 0, ty + 4 * S);
  hay.addColorStop(0, "#f0d58a");
  hay.addColorStop(1, "#b99347");
  g.fillStyle = hay;
  g.beginPath();
  g.moveTo(bx - tw * 1.04, ty - 4 * S);
  g.quadraticCurveTo(bx - tw * 0.5, ty - 22 * S, bx, ty - 17 * S);
  g.quadraticCurveTo(bx + tw * 0.5, ty - 22 * S, bx + tw * 1.04, ty - 4 * S);
  g.quadraticCurveTo(bx, ty + 4 * S, bx - tw * 1.04, ty - 4 * S);
  g.fill();
  const r = rng(61);
  g.lineWidth = Math.max(0.8, S * 0.9);
  for (let i = 0; i < 70; i++) {
    const x = bx - tw * 1.05 + r() * tw * 2.1, y = ty - 4 * S - r() * 15 * S;
    g.strokeStyle = r() > 0.45 ? "rgba(255,232,160,0.85)" : "rgba(170,130,60,0.8)";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 14 * S, y + (r() - 0.3) * 7 * S); g.stroke();
  }
  // младенец: пелёнка, головка, золотой нимб
  const cx = bx + 2 * S, cy = ty - 16 * S;
  glow(g, cx, cy - 6 * S, 46 * S, "255,226,150", 0.65);
  g.fillStyle = vgrad(g, cy - 10 * S, cy + 8 * S, [[0, "#fff7e4"], [1, "#e6d4ae"]]);
  g.beginPath();
  g.ellipse(cx + 8 * S, cy, 26 * S, 9 * S, -0.04, 0, TAU);
  g.fill();
  g.strokeStyle = "rgba(150,120,70,0.5)";
  g.lineWidth = Math.max(0.7, S * 0.8);
  g.beginPath(); g.moveTo(cx - 2 * S, cy - 6 * S); g.quadraticCurveTo(cx + 8 * S, cy - 1 * S, cx + 18 * S, cy - 7 * S); g.stroke();
  g.beginPath(); g.moveTo(cx + 2 * S, cy + 3 * S); g.quadraticCurveTo(cx + 12 * S, cy + 7 * S, cx + 24 * S, cy + 2 * S); g.stroke();
  babyFace(g, cx - 14 * S, cy - 4 * S, S);
  g.strokeStyle = `rgba(255,232,160,${0.7 + 0.2 * pulse})`;
  g.lineWidth = 1.6 * S;
  g.beginPath(); g.ellipse(cx - 14 * S, cy - 16 * S, 11 * S, 3.6 * S, 0, 0, TAU); g.stroke();
}

/** Лицо спящего младенца анфас: прядка волос, закрытые глазки с ресничками, носик, лёгкая улыбка, румянец. */
function babyFace(g: G, x: number, y: number, S: number) {
  sphere(g, x, y, 9.4 * S, 9 * S, "#f6d3ae", 0.3);
  g.lineCap = "round";
  // мягкая прядка на макушке
  g.strokeStyle = "rgba(150,100,55,0.75)";
  g.lineWidth = Math.max(0.7, S * 0.9);
  g.beginPath();
  g.moveTo(x - 3.4 * S, y - 6.6 * S);
  g.quadraticCurveTo(x - 0.5 * S, y - 9.6 * S, x + 2.2 * S, y - 7.2 * S);
  g.moveTo(x - 0.6 * S, y - 7.4 * S);
  g.quadraticCurveTo(x + 1.8 * S, y - 9 * S, x + 4 * S, y - 6.4 * S);
  g.stroke();
  // спящие глазки: дуга века и по две реснички
  g.strokeStyle = "rgba(110,66,44,0.9)";
  g.lineWidth = Math.max(0.7, S * 0.75);
  for (const sd of [-1, 1]) {
    const ex = x + sd * 3.5 * S, ey = y - 0.6 * S;
    g.beginPath();
    g.moveTo(ex - 1.9 * S, ey);
    g.quadraticCurveTo(ex, ey + 1.9 * S, ex + 1.9 * S, ey);
    g.moveTo(ex + sd * 1.2 * S, ey + 0.8 * S);
    g.lineTo(ex + sd * 1.9 * S, ey + 1.7 * S);
    g.moveTo(ex, ey + 0.95 * S);
    g.lineTo(ex + sd * 0.3 * S, ey + 2 * S);
    g.stroke();
  }
  // носик и улыбка
  g.strokeStyle = "rgba(180,110,80,0.55)";
  g.beginPath();
  g.arc(x, y + 1.9 * S, 0.9 * S, 0.3, Math.PI - 0.3);
  g.stroke();
  g.strokeStyle = "rgba(190,90,85,0.85)";
  g.beginPath();
  g.moveTo(x - 1.7 * S, y + 4.5 * S);
  g.quadraticCurveTo(x, y + 6 * S, x + 1.7 * S, y + 4.5 * S);
  g.stroke();
  // румянец
  for (const sd of [-1, 1]) glow(g, x + sd * 5.2 * S, y + 2.8 * S, 2.8 * S, "240,130,120", 0.5);
}

// ───────── лицо ─────────
function face(g: G, x: number, y: number, r: number, dir: 1 | -1, skin: string, look = 0.35) {
  const gr = g.createRadialGradient(x - dir * r * 0.3, y - r * 0.3, r * 0.1, x, y, r * 1.15);
  gr.addColorStop(0, lit(skin, 0.22));
  gr.addColorStop(0.6, skin);
  gr.addColorStop(1, lit(skin, -0.3));
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(x, y, r * 0.84, r, dir * 0.06, 0, TAU);
  g.fill();
  const ex = x + dir * r * 0.22;
  g.strokeStyle = "rgba(60,34,24,0.85)";
  g.lineWidth = Math.max(0.7, r * 0.09);
  g.lineCap = "round";
  for (const k of [-0.28, 0.34]) {
    g.beginPath();
    g.arc(ex + k * r * 0.9 * dir, y - r * 0.02 + r * look * 0.2, r * 0.13, 0.2, Math.PI - 0.2);
    g.stroke();
    g.strokeStyle = "rgba(70,44,26,0.7)";
    g.beginPath();
    g.moveTo(ex + k * r * 0.9 * dir - r * 0.14, y - r * 0.2);
    g.quadraticCurveTo(ex + k * r * 0.9 * dir, y - r * 0.28, ex + k * r * 0.9 * dir + r * 0.14, y - r * 0.2);
    g.stroke();
    g.strokeStyle = "rgba(60,34,24,0.85)";
  }
  g.strokeStyle = "rgba(120,70,50,0.55)";
  g.beginPath();
  g.moveTo(ex + dir * r * 0.18, y + r * 0.02);
  g.lineTo(ex + dir * r * 0.26, y + r * 0.3);
  g.lineTo(ex + dir * r * 0.06, y + r * 0.33);
  g.stroke();
  g.strokeStyle = "rgba(150,70,60,0.7)";
  g.beginPath();
  g.moveTo(ex - r * 0.08, y + r * 0.55);
  g.quadraticCurveTo(ex + dir * r * 0.14, y + r * 0.6, ex + dir * r * 0.3, y + r * 0.5);
  g.stroke();
  g.fillStyle = "rgba(235,120,110,0.18)";
  g.beginPath(); g.ellipse(ex + dir * r * 0.2, y + r * 0.35, r * 0.2, r * 0.13, 0, 0, TAU); g.fill();
}
function foldLines(g: G, u: number, lines: number[][], col: string, w = 1.2) {
  g.strokeStyle = col;
  g.lineWidth = Math.max(0.7, w * u);
  g.lineCap = "round";
  for (const l of lines) {
    g.beginPath();
    g.moveTo(l[0] * u, l[1] * u);
    g.quadraticCurveTo(l[2] * u, l[3] * u, l[4] * u, l[5] * u);
    g.stroke();
  }
}

// ───────── Мария: сидит у яслей, склонилась к младенцу ─────────
function drawMary(g: G, c: Cam, t: number) {
  const [x, y] = P(c, 64, 132);
  const u = c.S;
  const br = Math.sin(t / 1400) * 0.6 * u;
  g.save();
  g.translate(x, y);
  shadow(g, 4 * u, 4 * u, 56 * u, 14 * u, 0.5);
  // платье и покров
  const body = g.createLinearGradient(-40 * u, 0, 44 * u, 0);
  body.addColorStop(0, "#26396f");
  body.addColorStop(0.6, "#3d5aa8");
  body.addColorStop(1, "#5877bf");
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(-38 * u, 4 * u);
  g.bezierCurveTo(-44 * u, -14 * u, -26 * u, -36 * u, -14 * u, -50 * u + br);
  g.bezierCurveTo(-6 * u, -58 * u + br, 8 * u, -57 * u + br, 13 * u, -49 * u + br);
  g.bezierCurveTo(22 * u, -38 * u, 38 * u, -22 * u, 46 * u, -9 * u);
  g.bezierCurveTo(52 * u, 0, 46 * u, 8 * u, 34 * u, 8 * u);
  g.bezierCurveTo(10 * u, 11 * u, -22 * u, 11 * u, -38 * u, 4 * u);
  g.closePath();
  g.fill();
  // нижняя кремовая рубаха
  g.fillStyle = "#e6dcc4";
  g.beginPath();
  g.moveTo(24 * u, 8 * u);
  g.bezierCurveTo(38 * u, 9 * u, 50 * u, 4 * u, 48 * u, -4 * u);
  g.bezierCurveTo(42 * u, 0, 30 * u, 1 * u, 22 * u, 3 * u);
  g.closePath();
  g.fill();
  foldLines(g, u, [
    [-22, -44, -30, -20, -30, 4], [-10, -46, -16, -20, -14, 8], [0, -44, 2, -20, -2, 9], [12, -40, 20, -22, 30, 8],
    [20, -26, 30, -16, 42, -8], [-30, -26, -22, -10, -6, 4],
  ], "rgba(14,22,60,0.55)", 1.4);
  foldLines(g, u, [[-18, -42, -24, -24, -22, -4], [6, -42, 12, -26, 18, -10], [24, -16, 32, -10, 40, -4]], "rgba(190,210,255,0.28)", 1);
  // рука к яслям
  g.strokeStyle = "#4967b0";
  g.lineWidth = 8 * u;
  g.lineCap = "round";
  g.beginPath(); g.moveTo(8 * u, -44 * u + br); g.quadraticCurveTo(26 * u, -40 * u, 42 * u, -26 * u); g.stroke();
  g.strokeStyle = "rgba(200,220,255,0.25)";
  g.lineWidth = 2 * u;
  g.beginPath(); g.moveTo(8 * u, -47 * u + br); g.quadraticCurveTo(26 * u, -43 * u, 40 * u, -29 * u); g.stroke();
  sphere(g, 45 * u, -24 * u, 4.6 * u, 3.6 * u, "#e7b58a", 0.3);
  // покрывало на голове
  g.fillStyle = vgrad(g, -86 * u, -34 * u, [[0, "#f3ecd8"], [1, "#cfc4a8"]]);
  g.beginPath();
  g.moveTo(-10 * u, -62 * u + br);
  g.bezierCurveTo(-14 * u, -84 * u, 20 * u, -86 * u, 22 * u, -64 * u + br);
  g.bezierCurveTo(26 * u, -50 * u, 22 * u, -40 * u, 12 * u, -34 * u);
  g.bezierCurveTo(6 * u, -44 * u, -6 * u, -46 * u, -10 * u, -62 * u + br);
  g.closePath();
  g.fill();
  foldLines(g, u, [[-6, -72, -8, -58, -2, -44], [12, -78, 18, -60, 14, -42]], "rgba(120,100,60,0.45)", 1);
  face(g, 11 * u, -62 * u + br, 10.5 * u, 1, "#e7b58a", 0.8);
  // тёплый отсвет от яслей справа
  const rl = g.createLinearGradient(0, 0, 50 * u, 0);
  rl.addColorStop(0, "rgba(255,200,120,0)");
  rl.addColorStop(1, "rgba(255,200,120,0.22)");
  g.fillStyle = rl;
  g.fillRect(0, -62 * u, 50 * u, 70 * u);
  g.restore();
}

// ───────── Иосиф: стоит рядом, с посохом ─────────
function drawJoseph(g: G, c: Cam, t: number) {
  const [x, y] = P(c, 176, 112);
  const u = c.S;
  const sw = Math.sin(t / 2000) * 0.5 * u;
  g.save();
  g.translate(x, y);
  shadow(g, 0, 4 * u, 34 * u, 10 * u, 0.5);
  // посох
  g.strokeStyle = "#5a3f26";
  g.lineWidth = 3.4 * u;
  g.lineCap = "round";
  g.beginPath(); g.moveTo(-31 * u, 2 * u); g.quadraticCurveTo(-34 * u, -60 * u, -30 * u, -126 * u); g.stroke();
  g.strokeStyle = "rgba(255,220,160,0.25)";
  g.lineWidth = 1 * u;
  g.beginPath(); g.moveTo(-32 * u, 2 * u); g.quadraticCurveTo(-35 * u, -60 * u, -31 * u, -126 * u); g.stroke();
  // сандалии
  g.fillStyle = "#2c1d12";
  g.beginPath(); g.ellipse(-9 * u, 3 * u, 8 * u, 3.4 * u, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(12 * u, 3.4 * u, 8 * u, 3.4 * u, 0, 0, TAU); g.fill();
  // туника
  const tun = g.createLinearGradient(-24 * u, 0, 26 * u, 0);
  tun.addColorStop(0, "#5e4526");
  tun.addColorStop(0.5, "#8c6a3c");
  tun.addColorStop(1, "#b58b4e");
  g.fillStyle = tun;
  g.beginPath();
  g.moveTo(-22 * u, 1 * u);
  g.bezierCurveTo(-25 * u, -30 * u, -23 * u, -62 * u, -17 * u, -90 * u + sw);
  g.bezierCurveTo(-11 * u, -100 * u, 12 * u, -100 * u, 18 * u, -90 * u + sw);
  g.bezierCurveTo(25 * u, -62 * u, 27 * u, -30 * u, 24 * u, 1 * u);
  g.bezierCurveTo(10 * u, 6 * u, -10 * u, 6 * u, -22 * u, 1 * u);
  g.closePath();
  g.fill();
  foldLines(g, u, [[-12, -50, -16, -26, -14, 2], [0, -50, 2, -24, -2, 4], [11, -50, 16, -28, 18, 2], [-18, -84, -20, -66, -17, -50]], "rgba(40,24,8,0.5)", 1.4);
  foldLines(g, u, [[-6, -46, -8, -26, -7, 0], [6, -46, 10, -26, 10, 0]], "rgba(255,226,160,0.22)", 1);
  // плащ через плечо
  const cl = g.createLinearGradient(-26 * u, -90 * u, 14 * u, -10 * u);
  cl.addColorStop(0, "#3c5a4c");
  cl.addColorStop(1, "#22362c");
  g.fillStyle = cl;
  g.beginPath();
  g.moveTo(-18 * u, -92 * u + sw);
  g.bezierCurveTo(-30 * u, -66 * u, -26 * u, -34 * u, -14 * u, -18 * u);
  g.bezierCurveTo(-4 * u, -34 * u, 6 * u, -66 * u, 10 * u, -94 * u + sw);
  g.closePath();
  g.fill();
  foldLines(g, u, [[-12, -84, -18, -56, -12, -26], [-4, -86, -6, -56, -6, -30]], "rgba(0,0,0,0.4)", 1.2);
  // пояс-верёвка
  g.strokeStyle = "#3b2a16";
  g.lineWidth = 3.4 * u;
  g.beginPath(); g.moveTo(-23 * u, -52 * u); g.quadraticCurveTo(0, -46 * u, 25 * u, -52 * u); g.stroke();
  g.strokeStyle = "#d8b87a";
  g.lineWidth = 1 * u;
  g.setLineDash([2 * u, 2 * u]);
  g.beginPath(); g.moveTo(-23 * u, -52 * u); g.quadraticCurveTo(0, -46 * u, 25 * u, -52 * u); g.stroke();
  g.setLineDash([]);
  // рука с посохом и свободная рука
  g.strokeStyle = "#7a5a32";
  g.lineWidth = 8 * u;
  g.beginPath(); g.moveTo(-14 * u, -88 * u + sw); g.quadraticCurveTo(-30 * u, -76 * u, -31 * u, -62 * u); g.stroke();
  sphere(g, -31 * u, -60 * u, 4.4 * u, 4 * u, "#d9a47a", 0.3);
  g.strokeStyle = "#9a7440";
  g.beginPath(); g.moveTo(15 * u, -88 * u + sw); g.quadraticCurveTo(26 * u, -66 * u, 20 * u, -46 * u); g.stroke();
  sphere(g, 20 * u, -43 * u, 4.2 * u, 3.8 * u, "#d9a47a", 0.3);
  // шея, волосы, лицо, борода
  g.fillStyle = "#c68f68";
  g.fillRect(-4 * u, -102 * u + sw, 8 * u, 8 * u);
  const hx = -2 * u, hy = -112 * u + sw;
  g.fillStyle = "#3a2616";
  g.beginPath(); g.ellipse(hx + 2 * u, hy - 1 * u, 13.5 * u, 13.5 * u, 0, 0, TAU); g.fill();
  face(g, hx - 1 * u, hy + 1 * u, 11 * u, -1, "#d9a47a", 0.8);
  g.fillStyle = "#3a2616";
  g.beginPath();
  g.moveTo(hx - 10 * u, hy + 3 * u);
  g.bezierCurveTo(hx - 10 * u, hy + 20 * u, hx + 4 * u, hy + 22 * u, hx + 9 * u, hy + 6 * u);
  g.bezierCurveTo(hx + 2 * u, hy + 10 * u, hx - 6 * u, hy + 9 * u, hx - 10 * u, hy + 3 * u);
  g.fill();
  g.fillStyle = "#3a2616";
  g.beginPath();
  g.moveTo(hx - 12 * u, hy - 2 * u);
  g.bezierCurveTo(hx - 12 * u, hy - 16 * u, hx + 12 * u, hy - 17 * u, hx + 12 * u, hy - 3 * u);
  g.bezierCurveTo(hx + 4 * u, hy - 10 * u, hx - 6 * u, hy - 9 * u, hx - 12 * u, hy - 2 * u);
  g.fill();
  // тёплый отсвет от яслей слева
  const rl = g.createLinearGradient(-30 * u, 0, 0, 0);
  rl.addColorStop(0, "rgba(255,200,120,0.18)");
  rl.addColorStop(1, "rgba(255,200,120,0)");
  g.fillStyle = rl;
  g.fillRect(-30 * u, -120 * u, 30 * u, 124 * u);
  g.restore();
}

// ───────── волхвы с дарами ─────────
/**
 * Цикл шествия, мс: приход, поклонение, уход; в конце короткая пауза, пока волхвов не видно. Во время поклонения сначала
 * все вместе кланяются (`bowAt`, `bow`), и только потом по очереди (`turn`, с `giveAt`) подходят к яслям и оставляют дар; дары лежат там и тают (`fade`), когда следующее шествие уже в пути.
 */
export const MAGI = { walk: 16000, adore: 14000, rest: 3000, lag: 1100, bowAt: 2600, bow: 3000, giveAt: 6000, turn: 3100, step: 1100, put: 900, fade: 5000 } as const;
const MAGI_FROM: Pt = [-90, 430];
interface Magus { stop: Pt; gift_at: Pt; robe: string; cape: string; skin: string; beard: string | null; gift: ItemKind }
const MAGUS: readonly Magus[] = [
  { stop: [122, 214], gift_at: [170, 134], robe: "#7a2e5c", cape: "#c79a3a", skin: "#e7b58a", beard: "#e8e4da", gift: "gold" },
  { stop: [78, 222], gift_at: [155, 157], robe: "#1f6a72", cape: "#8a2f34", skin: "#8a5636", beard: "#2a1a10", gift: "frankincense" },
  { stop: [36, 228], gift_at: [132, 172], robe: "#3b4a9a", cape: "#2f7a46", skin: "#d9a47a", beard: null, gift: "myrrh" },
];
/** Где стоит волхв, когда ставит дар: чуть левее него (руки протянуты вправо). */
const putSpot = ([x, y]: Pt): Pt => [x - 10, y + 14];

/** Время внутри цикла волхва `i`. Сдвиг на 40% пути: при открытии страницы волхвы уже в дороге; задние отстают. */
function magiTime(i: number, t: number) {
  const cycle = MAGI.walk * 2 + MAGI.adore + MAGI.rest;
  return (((t + MAGI.walk * 0.4 - i * MAGI.lag) % cycle) + cycle) % cycle;
}
/** Общий момент шествия (считается от прихода первого) во времени волхва `i`: чтобы действовать одновременно или строго по очереди. */
const shared = (i: number, ms: number) => MAGI.walk + ms - i * MAGI.lag;
/** Начало подхода волхва `i` к яслям (время его цикла). */
const visitStart = (i: number) => shared(i, MAGI.giveAt + i * MAGI.turn);

/** Где сейчас волхв `i`: точка земли, направление взгляда, идёт ли, несёт ли дар, видимость и поклон 0..1. */
export function magusAt(i: number, t: number) {
  const { walk, adore, step, put } = MAGI;
  const u = magiTime(i, t);
  const { stop, gift_at } = MAGUS[i];
  const k = u < walk ? u / walk : u < walk + adore ? 1 : u < walk * 2 + adore ? 1 - (u - walk - adore) / walk : 0;
  let x = MAGI_FROM[0] + (stop[0] - MAGI_FROM[0]) * k;
  let y = MAGI_FROM[1] + (stop[1] - MAGI_FROM[1]) * k;
  let walking = u < walk || (u >= walk + adore && u < walk * 2 + adore);
  // общий поклон: все трое склоняются разом, дары ещё в руках
  const w = u - shared(i, MAGI.bowAt);
  let bow = w > 0 && w < MAGI.bow ? clamp(Math.min(w, MAGI.bow - w) / 700, 0, 1) : 0;
  let lay = 0;
  // подход к яслям: шаги вперёд, поклон с даром, шаги назад
  const v = u - visitStart(i);
  if (v >= 0 && v < step * 2 + put) {
    const near = v < step ? v / step : v < step + put ? 1 : 1 - (v - step - put) / step;
    const to = putSpot(gift_at);
    x += (to[0] - stop[0]) * near;
    y += (to[1] - stop[1]) * near;
    walking = v < step || v >= step + put;
    if (!walking) bow = lay = Math.sin(((v - step) / put) * Math.PI);
  }
  return {
    x,
    y,
    dir: (u >= walk + adore ? -1 : 1) as 1 | -1,
    walking,
    carrying: u < visitStart(i) + step + put / 2,
    alpha: clamp(k * 6, 0, 1),
    bow,
    /** Насколько дар опущен к земле, 0..1. */
    lay,
  };
}

/** Видимость оставленного дара волхва `i`, 0..1. */
export function magiGiftAlpha(i: number, t: number) {
  const u = magiTime(i, t);
  if (u >= visitStart(i) + MAGI.step + MAGI.put / 2) return 1;
  return clamp(1 - u / MAGI.fade, 0, 1);
}

function drawMagus(g: G, c: Cam, t: number, i: number) {
  const m = magusAt(i, t);
  if (m.alpha <= 0.01) return;
  const who = MAGUS[i];
  const [x, y] = P(c, m.x, m.y);
  const u = c.S;
  const step = m.walking ? Math.sin(t / 170 + i * 2) : 0;
  const bob = m.walking ? Math.abs(step) * 2.6 : 0;
  g.save();
  g.globalAlpha = m.alpha;
  g.translate(x, y);
  shadow(g, 0, 3 * u, 30 * u, 9 * u, 0.5);
  g.scale(m.dir * u, u);
  // ноги шагают из-под одежды
  g.fillStyle = "#2c1d12";
  for (const sd of [-1, 1]) {
    g.beginPath();
    g.ellipse(sd * 7 + sd * step * 6, 2 - Math.max(0, sd * step) * 4, 7, 3.2, 0, 0, TAU);
    g.fill();
  }
  g.translate(0, -bob);
  g.translate(0, m.bow * 7); // поклон: приседают и склоняются вперёд, к яслям
  g.rotate(m.bow * 0.42);
  // плащ за спиной, колышется на ходу
  poly(g, [[-10, -62], [-27 - step * 4, -6], [-4, -4], [6, -60]], who.cape);
  const rg = g.createLinearGradient(-20, 0, 20, 0);
  rg.addColorStop(0, lit(who.robe, -0.3));
  rg.addColorStop(1, lit(who.robe, 0.18));
  g.fillStyle = rg;
  g.beginPath();
  g.moveTo(-18 - step * 2, 0);
  g.quadraticCurveTo(-18, -36, -11, -64);
  g.quadraticCurveTo(0, -70, 11, -64);
  g.quadraticCurveTo(18, -36, 18 + step * 2, 0);
  g.quadraticCurveTo(0, 5, -18 - step * 2, 0);
  g.fill();
  g.strokeStyle = "#f2c14a";
  g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(-15, -34); g.quadraticCurveTo(0, -30, 15, -34); g.stroke();
  g.beginPath(); g.moveTo(-17, -3); g.quadraticCurveTo(0, 2, 17, -3); g.stroke();
  // голова, борода, корона
  sphere(g, 2, -75, 9.5, 10.5, who.skin, 0.25);
  g.strokeStyle = "rgba(50,28,18,0.9)";
  g.lineWidth = 1.2;
  for (const ex of [2, 8]) { g.beginPath(); g.arc(ex, -76, 1.6, 0.2, Math.PI - 0.2); g.stroke(); }
  if (who.beard) {
    g.fillStyle = who.beard;
    g.beginPath(); g.moveTo(-6, -72); g.quadraticCurveTo(0, -55, 11, -70); g.quadraticCurveTo(3, -67, -6, -72); g.fill();
  }
  poly(g, [[-7, -83], [-9, -95], [-3, -89], [2, -98], [7, -89], [13, -95], [11, -83]], "#f6c845", "rgba(120,80,10,0.6)", 1);
  sphere(g, 2, -87, 2, 2, "#c9302c", 0.5);
  // руки протягивают дар; кладя, опускают его к земле
  const gy = -40 + m.lay * 24;
  g.strokeStyle = lit(who.robe, 0.1);
  g.lineWidth = 8;
  g.lineCap = "round";
  g.beginPath(); g.moveTo(-4, -58); g.quadraticCurveTo(6, -38, 22, gy + 2); g.stroke();
  sphere(g, 23, gy + 2, 4, 3.6, who.skin, 0.3);
  if (m.carrying) drawItem(g, who.gift, 26, gy, 0.5, t, i, 0);
  g.restore();
}

// ───────── пастухи с овцами ─────────
/** Цикл пастухов, мс: приходят с разных сторон, долго смотрят на младенца, уходят. */
export const FLOCK = { walk: 18000, look: 34000, rest: 2000, lag: 1500 } as const;
/** `at` - место на экране по горизонтали, доля полуширины островка: пастух встаёт на траве перед ним, не заходя на островок. */
interface Shepherd { at: number; size: number; robe: string; scarf: string }
const SHEPHERDS: readonly Shepherd[] = [
  { at: -0.7, size: 1.3, robe: "#6b5a3a", scarf: "#c9b48a" },
  { at: -0.24, size: 1.4, robe: "#4f6a48", scarf: "#a8564a" },
  { at: 0.24, size: 1.25, robe: "#7a4a34", scarf: "#e0d6bc" },
  { at: 0.7, size: 1.35, robe: "#4a5670", scarf: "#b8975a" },
];
/** Две овцы относительно пастуха, в экранных единицах: [вбок, вниз]. */
const PAIR: readonly Pt[] = [[-34, 8], [38, 18]];

/** Экранные единицы (sx = x - y, sy = (x + y) / 2) -> земля. */
const fromScreen = (sx: number, sy: number): Pt => [sy + sx / 2, sy - sx / 2];
/** Нижний край островка под точкой `sx`. */
function frontEdge(sx: number, extent: number) {
  const pts = blobPts(extent).map(([x, y]): Pt => [x - y, (x + y) / 2]);
  let low = -1e9;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    if (ax !== bx && sx >= Math.min(ax, bx) && sx <= Math.max(ax, bx)) low = Math.max(low, ay + ((by - ay) * (sx - ax)) / (bx - ax));
  }
  return low;
}

/** Где стоит пастух `i` и откуда приходит (экранные единицы): всегда ниже островка, поэтому путь его не пересекает. */
function shepherdRoute(i: number, extent: number) {
  const mid = GROUND.cx - GROUND.cy;
  const sx = mid + SHEPHERDS[i].at * GROUND.rx * extent * 1.2;
  const sy = Math.max(...[-60, -30, 0, 30, 60].map((d) => frontEdge(sx + d, extent))) + 26;
  return { stop: [sx, sy] as Pt, from: [sx + SHEPHERDS[i].at * 420, sy + 170] as Pt };
}

/** Где сейчас пастух `i`: точка земли, куда смотрит (1 - вправо), идёт ли, видимость и поклон 0..1. */
export function shepherdAt(i: number, t: number, extent: number) {
  const { walk, look, rest, lag } = FLOCK;
  const cycle = walk * 2 + look + rest;
  // при открытии страницы пастухи уже в пути
  const u = (((t + walk * 0.35 - i * lag) % cycle) + cycle) % cycle;
  const { from, stop } = shepherdRoute(i, extent);
  const k = u < walk ? u / walk : u < walk + look ? 1 : u < walk * 2 + look ? 1 - (u - walk - look) / walk : 0;
  const leaving = u >= walk + look;
  const toManger = SHEPHERDS[i].at < 0 ? 1 : -1;
  const w = u - walk - 2500;
  const [x, y] = fromScreen(from[0] + (stop[0] - from[0]) * k, from[1] + (stop[1] - from[1]) * k);
  return {
    x,
    y,
    dir: (leaving ? -toManger : toManger) as 1 | -1,
    walking: u < walk || (leaving && u < walk * 2 + look),
    alpha: clamp(k * 5, 0, 1),
    bow: w > 0 && w < 5000 ? clamp(Math.min(w, 5000 - w) / 900, 0, 1) : 0,
  };
}

function drawShepherd(g: G, c: Cam, t: number, i: number, extent: number) {
  const m = shepherdAt(i, t, extent);
  if (m.alpha <= 0.01) return;
  const who = SHEPHERDS[i];
  const [x, y] = P(c, m.x, m.y);
  const step = m.walking ? Math.sin(t / 180 + i * 1.7) : 0;
  g.save();
  g.globalAlpha = m.alpha;
  g.translate(x, y);
  shadow(g, 0, 3 * c.S, 28 * c.S, 8 * c.S, 0.5);
  g.scale(m.dir * c.S, c.S);
  g.fillStyle = "#2c1d12";
  for (const sd of [-1, 1]) {
    g.beginPath();
    g.ellipse(sd * 6 + sd * step * 6, 2 - Math.max(0, sd * step) * 4, 6.6, 3, 0, 0, TAU);
    g.fill();
  }
  g.translate(0, m.bow * 6 - (m.walking ? Math.abs(step) * 2.6 : 0));
  g.rotate(m.bow * 0.3);
  const rg = g.createLinearGradient(-18, 0, 18, 0);
  rg.addColorStop(0, lit(who.robe, -0.3));
  rg.addColorStop(1, lit(who.robe, 0.2));
  g.fillStyle = rg;
  g.beginPath();
  g.moveTo(-16 - step * 2, 0);
  g.quadraticCurveTo(-16, -34, -10, -60);
  g.quadraticCurveTo(0, -66, 10, -60);
  g.quadraticCurveTo(16, -34, 16 + step * 2, 0);
  g.quadraticCurveTo(0, 5, -16 - step * 2, 0);
  g.fill();
  g.strokeStyle = "#3b2a16";
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(-14, -34); g.quadraticCurveTo(0, -30, 14, -34); g.stroke();
  // голова в платке
  g.fillStyle = who.scarf;
  g.beginPath(); g.moveTo(-10, -58); g.quadraticCurveTo(-13, -84, 2, -83); g.quadraticCurveTo(14, -81, 11, -70); g.lineTo(-2, -60); g.closePath(); g.fill();
  sphere(g, 3, -70, 8.5, 9.5, "#d9a47a", 0.25);
  g.strokeStyle = "rgba(50,28,18,0.9)";
  g.lineWidth = 1.2;
  for (const ex of [3, 8]) { g.beginPath(); g.arc(ex, -71, 1.5, 0.2, Math.PI - 0.2); g.stroke(); }
  g.fillStyle = who.scarf;
  g.beginPath(); g.ellipse(1, -78, 11, 5, -0.15, 0, TAU); g.fill();
  // посох и рука
  g.strokeStyle = "#5a3f26";
  g.lineWidth = 3;
  g.lineCap = "round";
  g.beginPath(); g.moveTo(20 + step * 3, 2); g.lineTo(18, -82); g.quadraticCurveTo(18, -92, 27, -88); g.stroke();
  g.strokeStyle = lit(who.robe, 0.1);
  g.lineWidth = 7;
  g.beginPath(); g.moveTo(-2, -52); g.quadraticCurveTo(8, -38, 18, -46); g.stroke();
  sphere(g, 19, -46, 3.8, 3.4, "#d9a47a", 0.3);
  g.restore();
}

// ───────── ангелы с трубами ─────────
/** Цикл ангелов, мс: слетаются сверху, трубят, улетают, пауза. */
export const ANGELS = { fly: 5000, play: 16000, rest: 9000, lag: 500 } as const;
/** Где зависает каждый ангел относительно яслей на экране: [вбок, вверх] и сторона, куда он трубит. */
const CHOIR: readonly { at: Pt; dir: 1 | -1 }[] = [
  { at: [-158, -196], dir: -1 },
  { at: [6, -232], dir: 1 },
  { at: [164, -186], dir: 1 },
];

/** Где сейчас ангел `i`: смещение от яслей (экранные единицы), видимость и трубит ли. */
export function angelAt(i: number, t: number) {
  const { fly, play, rest, lag } = ANGELS;
  const cycle = fly * 2 + play + rest;
  const u = (((t - i * lag) % cycle) + cycle) % cycle;
  const k = u < fly ? u / fly : u < fly + play ? 1 : u < fly * 2 + play ? 1 - (u - fly - play) / fly : 0;
  const e = k * k * (3 - 2 * k); // плавный разгон и торможение
  const [x, y] = CHOIR[i].at;
  return {
    dx: x * (1 + (1 - e) * 0.9),
    dy: y - (1 - e) * 340 + Math.sin(t / 900 + i * 2) * 5 * e,
    alpha: clamp(k * 3, 0, 1),
    playing: u >= fly && u < fly + play,
  };
}

function drawAngel(g: G, c: Cam, t: number, i: number, manger: Pt) {
  const m = angelAt(i, t);
  if (m.alpha <= 0.01) return;
  const x = manger[0] + m.dx * c.S, y = manger[1] + m.dy * c.S;
  g.save();
  g.globalAlpha = m.alpha;
  glow(g, x, y - 30 * c.S, 66 * c.S, "255,236,180", 0.34);
  g.translate(x, y);
  g.scale(CHOIR[i].dir * c.S, c.S);
  const flap = Math.sin(t / (m.playing ? 260 : 130) + i) * 9;
  // крылья за спиной
  for (const [ox, col, k] of [[-4, "#cfd8f2", 0.8], [-10, "#f6f8ff", 1]] as const) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(ox, -34);
    g.quadraticCurveTo(ox - 30 * k, -72 * k - flap, ox - 46 * k, -56 - flap);
    g.quadraticCurveTo(ox - 34 * k, -40, ox - 36 * k, -26 - flap * 0.4);
    g.quadraticCurveTo(ox - 16, -20, ox, -22);
    g.fill();
  }
  const rg = g.createLinearGradient(-16, 0, 16, 0);
  rg.addColorStop(0, "#d9d2ee");
  rg.addColorStop(1, "#fffaf0");
  g.fillStyle = rg;
  g.beginPath();
  g.moveTo(0, -40);
  g.quadraticCurveTo(12, -30, 8, -16);
  g.quadraticCurveTo(10, -2, -16 + flap * 0.3, 8);
  g.quadraticCurveTo(-22, -2, -10, -20);
  g.quadraticCurveTo(-10, -36, 0, -40);
  g.fill();
  g.strokeStyle = "#f2c14a";
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(-9, -22); g.quadraticCurveTo(0, -18, 8, -20); g.stroke();
  sphere(g, 2, -49, 8.5, 9, "#f1c9a0", 0.35);
  sphere(g, -1, -54, 9, 6, "#d9a548", 0.35);
  g.strokeStyle = "rgba(90,50,30,0.85)";
  g.lineWidth = 1.2;
  for (const ex of [3, 8]) { g.beginPath(); g.arc(ex, -49, 1.5, 0.2, Math.PI - 0.2); g.stroke(); }
  g.strokeStyle = "#ffe08a";
  g.lineWidth = 2;
  g.beginPath(); g.ellipse(1, -64, 9, 3, 0, 0, TAU); g.stroke();
  // труба у губ и руки на ней
  poly(g, [[8, -45], [40, -55], [40, -53], [8, -42]], "#f2c14a", "rgba(130,90,20,0.7)", 0.8);
  poly(g, [[38, -55], [52, -68], [57, -49], [40, -53]], "#ffd86a", "rgba(130,90,20,0.7)", 0.8);
  g.strokeStyle = "#e9e2f6";
  g.lineWidth = 5;
  g.lineCap = "round";
  g.beginPath(); g.moveTo(-2, -34); g.quadraticCurveTo(12, -30, 20, -46); g.stroke();
  sphere(g, 21, -48, 3, 3, "#f1c9a0", 0.3);
  // звук: расходящиеся дуги и нотки
  if (m.playing) {
    for (let w = 0; w < 3; w++) {
      const q = (t / 900 + w / 3 + i * 0.2) % 1;
      g.strokeStyle = `rgba(255,232,160,${0.8 * (1 - q)})`;
      g.lineWidth = 2;
      g.beginPath(); g.arc(50, -59, 8 + q * 30, -0.95, 0.35); g.stroke();
      const nx = 58 + q * 34, ny = -62 - q * 26 + w * 9;
      g.fillStyle = `rgba(255,240,196,${1 - q})`;
      g.beginPath(); g.ellipse(nx, ny, 3.4, 2.6, -0.4, 0, TAU); g.fill();
      g.fillRect(nx + 2.4, ny - 11, 1.4, 11);
    }
  }
  g.restore();
}

// ───────── сцена ─────────
export interface SceneOpts { extent?: number }
export function drawScene2(g: G, W: number, H: number, t: number, cam: Cam, items: PlacedView[], opts: SceneOpts = {}) {
  const extent = opts.extent ?? 0.75;
  drawSky(g, W, H);
  const mg = P(cam, MANGER_AT[0], MANGER_AT[1], 0);
  // горизонт чуть выше задней кромки земли
  const backY = Math.min(...blobPts(extent).map(([x, y]) => P(cam, x, y)[1]));
  const hy = backY + 18 * cam.S;
  drawFar(g, W, H, hy, clamp(cam.S * 1.6, 0.6, 1.4));
  // звезда строго над яслями
  const R = Math.max(9, 15 * cam.S);
  const sy = Math.max(R * 4.2, mg[1] - 330 * cam.S);
  drawStar(g, mg[0], sy, R, 0.5 + 0.5 * Math.sin(t / 900));
  // передний склон: земля продолжается к зрителю, остров не «висит» в пустоте
  {
    const top = mg[1] - 10 * cam.S, bot = H;
    const fg = g.createLinearGradient(0, top, 0, bot);
    fg.addColorStop(0, "#27503a");
    fg.addColorStop(0.35, "#1b3a2c");
    fg.addColorStop(1, "#0d1c18");
    g.fillStyle = fg;
    g.beginPath();
    g.moveTo(0, bot);
    for (let x = 0; x <= W; x += 10) g.lineTo(x, top + 18 * cam.S * Math.sin(x / (W * 0.18) + 1) + 10 * cam.S * Math.sin(x / (W * 0.07)));
    g.lineTo(W, bot);
    g.closePath();
    g.fill();
  }
  drawGround(g, cam, extent, t);
  drawStableBack(g, cam, t);
  drawBeast(g, cam, t, 40, 74, false, 1);
  drawBeast(g, cam, t, 92, 50, true, -1);
  type Draw = { d: number; fn: () => void };
  const list: Draw[] = [
    { d: 112 + 122, fn: () => drawManger(g, cam, t) },
    { d: 64 + 132, fn: () => drawMary(g, cam, t) },
    { d: 176 + 112, fn: () => drawJoseph(g, cam, t) },
  ];
  SHEPHERDS.forEach((who, i) => {
    const h = shepherdAt(i, t, extent);
    list.push({ d: h.x + h.y, fn: () => drawShepherd(g, cam, t, i, extent) });
    PAIR.forEach(([dx, dy], n) => {
      const [ox, oy] = fromScreen(dx, dy);
      const sx = h.x + ox, sy = h.y + oy;
      list.push({
        d: sx + sy,
        fn: () => {
          const [a, b] = P(cam, sx, sy, 0);
          const hop = h.walking ? Math.abs(Math.sin(t / 190 + i * 3 + n * 1.6)) * 3 * cam.S : 0;
          g.save();
          g.globalAlpha = h.alpha;
          drawLambAt(g, a, b - hop, cam.S * who.size * (n ? 0.85 : 1), t, i * 1.9 + n, h.dir);
          g.restore();
        },
      });
    });
  });
  MAGUS.forEach((who, i) => {
    const left = magiGiftAlpha(i, t);
    if (left > 0.01) {
      const [x, y] = who.gift_at;
      list.push({ d: x + y, fn: () => { const [a, b] = P(cam, x, y, 0); g.save(); g.globalAlpha = left; drawItem(g, who.gift, a, b, cam.S * 0.62, t, i, 0.4); g.restore(); } });
    }
    const m = magusAt(i, t);
    list.push({ d: m.x + m.y, fn: () => drawMagus(g, cam, t, i) });
  });
  for (const o of buildDeco(extent)) list.push({ d: o.d, fn: () => drawDeco(g, cam, o, t) });
  // дары людей рисуются поверх хлева и фигур: иначе дар «на крыше» прятался бы за ней
  const gifts: Draw[] = [];
  for (const it of items) {
    gifts.push({
      d: it.x + it.y,
      fn: () => {
        const [a, b] = P(cam, it.x, it.y, 0);
        const age = it.born ? clamp((t - it.born) / 700, 0, 1) : 1;
        const e = 1 - Math.pow(1 - age, 3);
        g.save();
        if (it.ghost) g.globalAlpha = 0.65;
        shadow(g, a + 3 * cam.S, b + 2 * cam.S, 17 * cam.S, 6.5 * cam.S, 0.55 * e);
        const drop = (1 - e) * 26 * cam.S;
        g.translate(a, b - drop);
        g.rotate(Math.sin(it.ph * 7) * 0.05);
        drawItem(g, it.kind, 0, 0, cam.S * (0.9 + 0.1 * e) * 0.78, t, it.ph, 0.12 * e);
        g.restore();
        if (it.sel || it.ghost) {
          g.strokeStyle = it.bad ? "rgba(255,120,110,0.95)" : "rgba(255,236,180,0.9)";
          g.lineWidth = 1.6;
          g.setLineDash([4, 4]);
          g.beginPath();
          g.ellipse(a, b + 1, 24 * cam.S, 10 * cam.S, 0, 0, TAU);
          g.stroke();
          g.setLineDash([]);
        }
      },
    });
  }
  list.sort((p, q) => p.d - q.d);
  for (const o of list) o.fn();
  drawStableFront(g, cam, t);
  gifts.sort((p, q) => p.d - q.d);
  for (const o of gifts) o.fn();
  CHOIR.forEach((_, i) => drawAngel(g, cam, t, i, mg));
  // золотой отсвет и искры
  glow(g, mg[0], mg[1] - 20 * cam.S, 240 * cam.S, "255,190,110", 0.1);
  const r = rng(5);
  for (let i = 0; i < 22; i++) {
    const ph = r() * TAU, sp = 0.00006 + r() * 0.00008;
    const bx = mg[0] + (r() - 0.5) * 300 * cam.S, by = mg[1] + (r() - 0.2) * 60 * cam.S;
    const fx = bx + Math.sin(t * sp * 8 + ph) * 14 * cam.S, fy = by - ((t * sp * 60 + r() * 100) % 120) * cam.S * 0.9;
    g.fillStyle = `rgba(255,222,150,${0.25 + 0.35 * Math.sin(t / 700 + ph) ** 2})`;
    g.beginPath(); g.arc(fx, fy, 1.1 + r() * 0.9, 0, TAU); g.fill();
  }
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.78);
  vg.addColorStop(0, "rgba(3,6,20,0)");
  vg.addColorStop(1, "rgba(3,6,20,0.45)");
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  void mix;
}

/** Экранная точка -> мир (земля, z=0). */
export function screenToWorld(c: Cam, sx: number, sy: number): Pt {
  const a = (sx - c.ox) / c.S, b = (2 * (sy - c.oy)) / c.S;
  return [(a + b) / 2, (b - a) / 2];
}
/** Размер луга по числу даров (зеркало сервера, шаг 0.02). */
export function extentFor(count: number) {
  return Math.round((0.82 + 0.5 * (1 - Math.exp(-Math.max(0, count) / 400))) * 50) / 50;
}
