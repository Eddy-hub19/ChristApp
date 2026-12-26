/**
 * Остров потерпевших (глава 11 «Кораблекрушение», зона 4). Цельный остров: извилистый берег с прибоем, джунгли, река с водопадом,
 * гора, арки пещер, обломки «Горизонта», лагерь уцелевших, маяк. Всё детерминировано; растительность рисуется из заранее
 * подготовленных спрайтов, чтобы сотни деревьев не стоили кадра.
 */
import { ISLE, rng, type InteriorDef, type Rect } from "./kingdomMap";
import { ell, flame, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import { isleGoal } from "./kingdomIsleGoal";
import type { KingdomWorld } from "./kingdomWorld";
import type { MineLight } from "./kingdomMine";

type PFn = (x: number, y: number) => { X: number; Y: number };
type Ctx = CanvasRenderingContext2D;
type XY = readonly [number, number];
const mk = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: 41, terr: -1, margin, draw });

/** Цвета маяков: порядок на маяке - золото, красный, зелёный, синий (ISLE.beacons = 23, 21, 24, 22). */
const BEACON_COLOR: Record<number, string> = { 21: "#e5483d", 22: "#4aa3f0", 23: "#f0c24a", 24: "#4fd37a" };

/** Береговая линия (мир). Все проходимые участки лежат внутри неё. */
export const COAST: readonly XY[] = [
  [11340, 1640], [11360, 1330], [11500, 1200], [11820, 1150], [11960, 1190], [12180, 1050], [12200, 990], [12030, 800], [12040, 520], [12260, 490],
  [12560, 610], [12800, 510], [13250, 450], [13800, 470], [14300, 420], [14860, 420], [14880, 920], [14790, 1120], [14880, 1300], [14860, 1700],
  [14560, 1780], [14200, 1610], [13900, 1570], [13500, 1710], [13000, 1670], [12500, 1590], [12100, 1710], [11750, 1730], [11480, 1730],
];
/** Река: из водопада через остров в море. */
export const RIVER_PATH: readonly XY[] = [[12110, 590], [12200, 700], [12400, 900], [12700, 1010], [12820, 1200], [12940, 1420], [13000, 1690]];
/** Подножие горы в середине острова. */
const PEAK: XY = [13020, 1290];

/** Виды земли по участкам: пляж, тропа, поляна, пещера, мокрый камень, лагуна, холм, гребень, утёсы, бухта. */
const GROUND = ["#e6cf93", "#b08d5b", "#7fae55", "#6b6660", "#566069", "#d8c089", "#97b562", "#a89a7c", "#8d8a80", "#e3ca8c"] as const;
const SANDY = new Set([0, 5, 9]);
const STONY = new Set([3, 4, 7, 8]);

const isNight = (world: KingdomWorld) => world.chapter === 49 && !world.pointSeen(ISLE.zone, 26);

/** Степень тьмы острова: днём светло, после крушения пасмурно, в пещерах и ночью темно. */
export function isleDark(world: KingdomWorld, def: InteriorDef): number {
  if (isNight(world)) return 0.72;
  if (world.chapter === 41 && !world.pointSeen(ISLE.zone, 2)) return 0.34;
  const me = world.mySection();
  return me === 3 || me === 4 ? 0.48 : Math.min(def.dark, 0.05);
}

function inPoly(x: number, y: number, pts: readonly XY[]): boolean {
  let in_ = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) in_ = !in_;
  }
  return in_;
}

function lineDist(x: number, y: number, pts: readonly XY[], closed = false): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    best = Math.min(best, Math.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k));
  }
  return best;
}

const inRects = (x: number, y: number, rects: readonly { r: Rect }[], e = 0) => rects.some(({ r }) => x >= r.x0 - e && x <= r.x1 + e && y >= r.y0 - e && y <= r.y1 + e);

function openRects(world: KingdomWorld, def: InteriorDef): { r: Rect; s: number }[] {
  const out: { r: Rect; s: number }[] = [];
  for (const s of def.sections) if (world.zoneOpen(def.id, s.id)) for (const r of s.walk) out.push({ r, s: s.id });
  return out;
}

/** Сглаженный замкнутый контур по точкам мира. */
function blob(c: Ctx, P: PFn, pts: readonly XY[]) {
  const q = pts.map(([x, y]) => P(x, y));
  const mid = (a: { X: number; Y: number }, b: { X: number; Y: number }) => ({ X: (a.X + b.X) / 2, Y: (a.Y + b.Y) / 2 });
  const start = mid(q[q.length - 1], q[0]);
  c.beginPath();
  c.moveTo(start.X, start.Y);
  for (let i = 0; i < q.length; i++) {
    const m = mid(q[i], q[(i + 1) % q.length]);
    c.quadraticCurveTo(q[i].X, q[i].Y, m.X, m.Y);
  }
  c.closePath();
}

/** Неровный край поляны: прямоугольник участка с волнистой каймой (одинаковой каждый кадр). */
function patch(r: Rect, e: number): XY[] {
  const rnd = rng(Math.round(r.x0 * 5 + r.y0 * 3));
  const out: XY[] = [];
  const edge = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number) => {
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 70));
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const j = e + rnd() * 22;
      out.push([ax + (bx - ax) * k + nx * j, ay + (by - ay) * k + ny * j]);
    }
  };
  edge(r.x0, r.y0, r.x1, r.y0, 0, -1);
  edge(r.x1, r.y0, r.x1, r.y1, 1, 0);
  edge(r.x1, r.y1, r.x0, r.y1, 0, 1);
  edge(r.x0, r.y1, r.x0, r.y0, -1, 0);
  return out;
}

const grounds = new Map<string, { rim: XY[]; top: XY[]; s: number; bits: { x: number; y: number; k: number; rx: number }[] }[]>();

function groundOf(world: KingdomWorld, def: InteriorDef) {
  const key = String(world.zones[def.id]?.[0] ?? 1);
  let hit = grounds.get(key);
  if (!hit) {
    hit = openRects(world, def).map(({ r, s }) => {
      const rnd = rng(Math.round(r.x0 * 7 + r.y0));
      const n = Math.round(((r.x1 - r.x0) * (r.y1 - r.y0)) / 3200);
      const bits = Array.from({ length: n }, () => ({ x: r.x0 + rnd() * (r.x1 - r.x0), y: r.y0 + rnd() * (r.y1 - r.y0), k: rnd(), rx: 2 + rnd() * 5 }));
      return { rim: patch(r, 12), top: patch(r, -4), s, bits };
    });
    grounds.set(key, hit);
  }
  return hit;
}

function stroke(c: Ctx, P: PFn, pts: readonly XY[]) {
  c.beginPath();
  pts.forEach(([x, y], i) => {
    const q = P(x, y);
    if (!i) c.moveTo(q.X, q.Y);
    else {
      const prev = P(pts[i - 1][0], pts[i - 1][1]);
      c.quadraticCurveTo(prev.X, prev.Y, (prev.X + q.X) / 2, (prev.Y + q.Y) / 2);
    }
  });
  const end = P(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  c.lineTo(end.X, end.Y);
  c.stroke();
}

/** Море, прибой, суша, поляны открытых участков и река. */
export function drawIsleFloor(c: Ctx, P: PFn, z: number, world: KingdomWorld, def: InteriorDef, now: number, W: number, H: number) {
  const night = isNight(world);
  const storm = world.chapter === 41 && !world.pointSeen(ISLE.zone, 2);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, night ? "#0a2238" : storm ? "#2b4a5c" : "#2388a8");
  g.addColorStop(1, night ? "#05121f" : storm ? "#152c3a" : "#105877");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = night ? "rgba(140,190,230,0.08)" : "rgba(210,240,255,0.14)";
  c.lineWidth = Math.max(1, 1.4 * z);
  const step = 52 * z;
  const rough = storm ? 2.6 : 1;
  c.beginPath();
  for (let y = (now / 90) % step; y < H; y += step) {
    for (let x = ((y * 1.7) % 130) - 130; x < W; x += 130 * z) {
      const dy = Math.sin(now / (600 / rough) + x * 0.02 + y * 0.03) * 3 * z * rough;
      c.moveTo(x, y + dy);
      c.quadraticCurveTo(x + 20 * z, y + dy - 5 * z * rough, x + 40 * z, y + dy);
    }
  }
  c.stroke();
  // мелководье и бегущая пена вокруг берега
  const surf = (Math.sin(now / 900) + 1) / 2;
  blob(c, P, COAST);
  c.strokeStyle = night ? "rgba(70,140,170,0.25)" : "rgba(105,215,215,0.38)";
  c.lineWidth = 150 * z;
  c.stroke();
  c.strokeStyle = night ? "rgba(110,180,200,0.22)" : "rgba(150,235,225,0.55)";
  c.lineWidth = 84 * z;
  c.stroke();
  c.strokeStyle = `rgba(240,252,255,${0.35 + surf * 0.4})`;
  c.lineWidth = (34 + surf * 22) * z;
  c.stroke();
  // песчаная кайма и зелень острова
  c.fillStyle = night ? "#8d7c55" : "#dcc386";
  c.fill();
  c.strokeStyle = night ? "#6f6244" : "#c4a96e";
  c.lineWidth = 10 * z;
  c.stroke();
  const inner: XY[] = COAST.map(([x, y]) => [x + (13100 - x) * 0.045, y + (1090 - y) * 0.09]);
  blob(c, P, inner);
  c.fillStyle = night ? "#1d3b27" : "#3f7b3f";
  c.fill();
  // пятна подлеска
  c.save();
  c.clip();
  const rnd = rng(9137);
  for (let i = 0; i < 260; i++) {
    const q = P(11400 + rnd() * 3400, 450 + rnd() * 1250);
    const r = (26 + rnd() * 50) * z;
    if (q.X < -r || q.X > W + r || q.Y < -r || q.Y > H + r) continue;
    ell(c, q.X, q.Y, r, r * 0.5, rnd() < 0.5 ? "rgba(20,60,30,0.28)" : "rgba(140,190,80,0.16)");
  }
  c.restore();
  // поляны и тропы открытых участков: сначала общая кайма, потом середина - соседние куски сливаются без швов
  const lands = groundOf(world, def);
  for (const l of lands) {
    blob(c, P, l.rim);
    c.fillStyle = SANDY.has(l.s) ? "#cbb176" : STONY.has(l.s) ? "#46443f" : "#6b8f45";
    c.fill();
  }
  for (const l of lands) {
    blob(c, P, l.top);
    c.fillStyle = GROUND[l.s];
    c.fill();
  }
  for (const l of lands) {
    for (const b of l.bits) {
      const q = P(b.x, b.y);
      if (q.X < -20 || q.X > W + 20 || q.Y < -20 || q.Y > H + 20) continue;
      if (SANDY.has(l.s)) ell(c, q.X, q.Y, b.rx * z, b.rx * 0.45 * z, b.k < 0.8 ? "rgba(150,118,70,0.3)" : "rgba(255,248,225,0.75)");
      else if (STONY.has(l.s)) ell(c, q.X, q.Y, b.rx * 1.5 * z, b.rx * 0.7 * z, b.k < 0.5 ? "rgba(20,20,22,0.25)" : "rgba(220,215,200,0.14)");
      else {
        c.strokeStyle = b.k < 0.5 ? "#5c8a3a" : "#a9c86a";
        c.lineWidth = 1.4 * z;
        c.beginPath();
        c.moveTo(q.X - 3 * z, q.Y);
        c.lineTo(q.X - 1 * z, q.Y - b.rx * z);
        c.moveTo(q.X + 3 * z, q.Y);
        c.lineTo(q.X + 2 * z, q.Y - b.rx * 0.8 * z);
        c.stroke();
      }
    }
  }
  // река и озерцо под водопадом
  c.strokeStyle = night ? "#2b4a44" : "#8fc7a0";
  c.lineWidth = 46 * z;
  stroke(c, P, RIVER_PATH);
  c.strokeStyle = night ? "#173a55" : "#45a9c9";
  c.lineWidth = 32 * z;
  stroke(c, P, RIVER_PATH);
  c.strokeStyle = "rgba(230,250,255,0.55)";
  c.lineWidth = 2.5 * z;
  c.setLineDash([14 * z, 26 * z]);
  c.lineDashOffset = -(now / 40) * z;
  stroke(c, P, RIVER_PATH);
  c.setLineDash([]);
  const pool = P(12130, 640);
  ell(c, pool.X, pool.Y, 62 * z, 30 * z, night ? "#173a55" : "#3f9fc4");
  for (let i = 0; i < 3; i++) {
    const k = (now / 1400 + i / 3) % 1;
    c.strokeStyle = `rgba(230,250,255,${0.6 * (1 - k)})`;
    c.beginPath();
    c.ellipse(pool.X, pool.Y, (14 + k * 46) * z, (6 + k * 22) * z, 0, 0, Math.PI * 2);
    c.stroke();
  }
}

// ---------------------------------------------------------------- растительность: спрайты

/** Виды: 0 крона, 1 пальма, 2 куст, 3 папоротник, 4 камень, 5 цветы, 6 высокое дерево, 7 скала. */
const PLANT_W = [110, 110, 62, 58, 56, 46, 130, 96];
const PLANT_H = [120, 140, 46, 36, 40, 26, 170, 96];

function paintPlant(c: Ctx, kind: number) {
  const w = PLANT_W[kind];
  const h = PLANT_H[kind];
  const X = w / 2;
  const Y = h - 8;
  const leaf = (x: number, y: number, rx: number, ry: number, col: string, a = 0) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
    c.fill();
  };
  ell(c, X + 3, Y, w * 0.34, 7, "rgba(0,0,0,0.25)");
  if (kind === 0 || kind === 6) {
    const top = kind === 6 ? 62 : 46;
    c.strokeStyle = "#6a4a2c";
    c.lineCap = "round";
    c.lineWidth = kind === 6 ? 11 : 9;
    c.beginPath();
    c.moveTo(X, Y);
    c.quadraticCurveTo(X - 5, Y - (h - top) * 0.5, X + 2, top + 16);
    c.stroke();
    const r = kind === 6 ? 38 : 32;
    leaf(X - r * 0.6, top + 12, r * 0.8, r * 0.62, "#27602f");
    leaf(X + r * 0.6, top + 8, r * 0.82, r * 0.62, "#2c6b33");
    leaf(X, top - 8, r, r * 0.75, "#357a39");
    leaf(X - r * 0.4, top - 14, r * 0.62, r * 0.45, "#468f41");
    leaf(X + r * 0.3, top - 20, r * 0.45, r * 0.3, "#62a84a");
    leaf(X - r * 0.1, top - 26, r * 0.2, r * 0.13, "#8cc25c");
    if (kind === 6) {
      c.strokeStyle = "#3c7a34";
      c.lineWidth = 2;
      for (const dx of [-24, 6, 26]) {
        c.beginPath();
        c.moveTo(X + dx, top + 22);
        c.quadraticCurveTo(X + dx + 7, top + 50, X + dx - 2, top + 68);
        c.stroke();
      }
    }
  } else if (kind === 1) {
    c.strokeStyle = "#8a673c";
    c.lineCap = "round";
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(X - 6, Y);
    c.quadraticCurveTo(X + 10, Y - 50, X + 2, Y - 92);
    c.stroke();
    c.strokeStyle = "rgba(60,40,20,0.45)";
    c.lineWidth = 1.5;
    for (let i = 1; i < 9; i++) {
      c.beginPath();
      c.moveTo(X - 5 + i * 1.4, Y - i * 10);
      c.lineTo(X + 4 + i * 1.2, Y - i * 10 - 2);
      c.stroke();
    }
    const tx = X + 2;
    const ty = Y - 92;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const dx = Math.cos(a) * 48;
      const dy = Math.sin(a) * 18;
      c.fillStyle = i % 2 ? "#3f9140" : "#2d7a36";
      c.beginPath();
      c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + dx * 0.5, ty + dy - 30, tx + dx, ty + dy + 10);
      c.quadraticCurveTo(tx + dx * 0.5, ty + dy - 8, tx, ty + 4);
      c.fill();
    }
    leaf(tx - 5, ty + 6, 5, 5, "#6b4a2a");
    leaf(tx + 5, ty + 7, 5, 5, "#7d5a32");
  } else if (kind === 2) {
    leaf(X - 14, Y - 9, 15, 11, "#2f6c33");
    leaf(X + 13, Y - 10, 16, 12, "#357839");
    leaf(X, Y - 18, 19, 14, "#428a3c");
    leaf(X - 5, Y - 23, 9, 6, "#66a84c");
  } else if (kind === 3) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      c.strokeStyle = i % 2 ? "#4d9a44" : "#37813a";
      c.lineWidth = 4;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(X, Y - 3);
      c.quadraticCurveTo(X + Math.cos(a) * 16, Y - 26, X + Math.cos(a) * 26, Y - 8 + Math.sin(a) * 6);
      c.stroke();
    }
  } else if (kind === 4 || kind === 7) {
    const k = kind === 7 ? 1.9 : 1;
    const q = (x: number, y: number) => ({ X: X + x * k, Y: Y + y * k });
    poly(c, [q(-24, 0), q(-20, -18), q(-4, -32), q(12, -27), q(24, -10), q(20, 1)], "#676b71");
    poly(c, [q(-20, -18), q(-4, -32), q(12, -27), q(0, -17)], "#8d9299");
    poly(c, [q(12, -27), q(24, -10), q(20, 1), q(4, 0), q(0, -17)], "#50545b");
    leaf(X - 12 * k, Y - 20 * k, 8 * k, 3 * k, "#5d8a46", -0.5);
  } else {
    const cols = ["#f06a8a", "#ffd34d", "#ffffff", "#c98cf2"];
    for (let i = 0; i < 9; i++) {
      const x = X - 18 + ((i * 17) % 37);
      const y = Y - 3 - ((i * 7) % 13);
      leaf(x, y + 3, 4, 2, "#3f8a3a");
      leaf(x, y, 2.8, 2.4, cols[i % cols.length]);
    }
  }
}

const sprites: (HTMLCanvasElement | null)[] = [];
function sprite(kind: number): HTMLCanvasElement | null {
  if (kind in sprites) return sprites[kind];
  let made: HTMLCanvasElement | null = null;
  if (typeof document !== "undefined") {
    const el = document.createElement("canvas");
    el.width = PLANT_W[kind] * 2;
    el.height = PLANT_H[kind] * 2;
    const c = el.getContext("2d");
    if (c) {
      c.scale(2, 2);
      paintPlant(c, kind);
      made = el;
    }
  }
  return (sprites[kind] = made);
}

function plant(x: number, y: number, kind: number, size: number, sway: number): Piece {
  return mk(x, y, PLANT_H[kind] * size + 20, ({ c, P, z, now }) => {
    const p = P(x, y);
    const w = PLANT_W[kind] * size * z;
    const h = PLANT_H[kind] * size * z;
    const dx = kind === 4 || kind === 7 ? 0 : Math.sin(now / 1300 + sway) * 1.6 * z;
    const img = sprite(kind);
    if (img) c.drawImage(img, p.X - w / 2 + dx, p.Y - h + 8 * size * z, w, h);
    else {
      c.save();
      c.translate(p.X - w / 2, p.Y - h);
      c.scale(size * z, size * z);
      paintPlant(c, kind);
      c.restore();
    }
  });
}

/** Джунгли вокруг открытых полян. Закрытые участки заросли целиком: открытие участка расчищает путь. */
function jungle(world: KingdomWorld, def: InteriorDef): Piece[] {
  const open = openRects(world, def);
  const rnd = rng(4111);
  const out: Piece[] = [];
  for (let gy = 440; gy < 1760; gy += 58) {
    for (let gx = 11360; gx < 14880; gx += 62) {
      const x = gx + (rnd() - 0.5) * 44;
      const y = gy + (rnd() - 0.5) * 40;
      const pick = rnd();
      const size = 0.75 + rnd() * 0.5;
      if (!inPoly(x, y, COAST)) continue;
      const edge = lineDist(x, y, COAST, true);
      if (edge < 46 || inRects(x, y, open, 30) || lineDist(x, y, RIVER_PATH) < 48) continue;
      if (Math.hypot(x - PEAK[0], y - PEAK[1]) < 190 || Math.hypot(x - 14230, y - 1030) < 110 || Math.hypot(x - 12110, y - 540) < 120) continue;
      // то, что стоит «перед» тропой, низкое: деревья не закрывают овечек
      const front = [30, 60, 95, 130].some((k) => inRects(x - k, y - k, open));
      let kind: number;
      if (front) kind = pick < 0.4 ? 3 : pick < 0.6 ? 2 : pick < 0.75 ? 5 : pick < 0.85 ? 4 : -1;
      else if (edge < 150) kind = pick < 0.42 ? 1 : pick < 0.6 ? 2 : pick < 0.68 ? 4 : -1;
      else kind = pick < 0.34 ? 0 : pick < 0.54 ? 6 : pick < 0.68 ? 1 : pick < 0.82 ? 2 : pick < 0.9 ? 3 : pick < 0.95 ? 7 : 5;
      if (kind >= 0) out.push(plant(x, y, kind, size, x + y));
    }
  }
  // рифы в прибое
  for (const [x, y, s] of [[11250, 1500, 1], [11700, 1850, 0.7], [12300, 1800, 0.9], [13700, 1820, 1.1], [14980, 700, 0.8], [13300, 330, 0.9]] as const) out.push(plant(x, y, 7, s, 0));
  return out;
}

// ---------------------------------------------------------------- достопримечательности

function peak(x: number, y: number): Piece {
  return mk(x, y, 340, ({ c, P, z, world }) => {
    const p = P(x, y);
    const q = (dx: number, dy: number) => ({ X: p.X + dx * z, Y: p.Y + dy * z });
    const night = isNight(world);
    ell(c, p.X, p.Y + 10 * z, 220 * z, 66 * z, "rgba(0,0,0,0.3)");
    poly(c, [q(-210, 6), q(-150, -70), q(-96, -96), q(-44, -190), q(0, -222), q(38, -176), q(92, -142), q(150, -66), q(214, 4), q(110, 46), q(-20, 58), q(-130, 42)], night ? "#2f353c" : "#6d6a62");
    poly(c, [q(-44, -190), q(0, -222), q(38, -176), q(8, -110), q(-30, -40), q(-130, 42), q(-210, 6), q(-150, -70), q(-96, -96)], night ? "#3c444c" : "#8b877b");
    poly(c, [q(0, -222), q(38, -176), q(20, -150), q(2, -168), q(-22, -150), q(-44, -190)], night ? "#5a6470" : "#c9c3b2");
    for (const [dx, dy, rx] of [[-150, 6, 46], [-60, 34, 60], [70, 26, 56], [150, 4, 40], [-100, -66, 26], [96, -80, 30]] as const) ell(c, p.X + dx * z, p.Y + dy * z, rx * z, rx * 0.5 * z, night ? "#1d3b27" : "#3d7a39");
  });
}

function waterfall(x: number, y: number): Piece {
  return mk(x, y, 300, ({ c, P, z, now }) => {
    const p = P(x, y);
    const q = (dx: number, dy: number) => ({ X: p.X + dx * z, Y: p.Y + dy * z });
    poly(c, [q(-120, 14), q(-100, -112), q(-40, -150), q(44, -146), q(104, -96), q(124, 10)], "#63675f");
    poly(c, [q(-100, -112), q(-40, -150), q(44, -146), q(104, -96), q(20, -112)], "#878b80");
    // каменные уступы по краям, чтобы скала не читалась ровной плитой
    for (const [dx, dy, w, h] of [[-92, -20, 30, 16], [-70, -70, 36, 18], [-52, -118, 26, 14], [62, -108, 30, 16], [84, -58, 38, 20], [100, -12, 28, 15], [-60, 2, 26, 12], [62, 6, 30, 13]] as const) {
      ell(c, p.X + dx * z, p.Y + dy * z, w * z, h * z, "#50544d");
      ell(c, p.X + (dx - 5) * z, p.Y + (dy - 5) * z, w * 0.66 * z, h * 0.55 * z, "#9a9e92");
    }
    ell(c, p.X - 70 * z, p.Y - 126 * z, 40 * z, 18 * z, "#3f8340");
    ell(c, p.X + 70 * z, p.Y - 116 * z, 36 * z, 16 * z, "#4a9144");
    poly(c, [q(-26, -144), q(26, -142), q(34, 16), q(-34, 16)], "rgba(120,200,235,0.85)");
    c.strokeStyle = "rgba(245,255,255,0.8)";
    c.lineWidth = 2.5 * z;
    for (let i = 0; i < 7; i++) {
      const dx = -22 + i * 7.5;
      const k = (now / 620 + i * 0.37) % 1;
      c.beginPath();
      c.moveTo(p.X + dx * z, p.Y + (-140 + k * 130) * z);
      c.lineTo(p.X + dx * z, p.Y + (-118 + k * 130) * z);
      c.stroke();
    }
    for (let i = 0; i < 6; i++) ell(c, p.X + (-34 + i * 14) * z, p.Y + (14 + Math.sin(now / 160 + i) * 3) * z, 12 * z, 7 * z, "rgba(240,252,255,0.75)");
  });
}

/** Скальная арка - вход в пещеру. */
function arch(x: number, y: number): Piece {
  return mk(x, y, 260, ({ c, P, z }) => {
    const p = P(x, y);
    const q = (dx: number, dy: number) => ({ X: p.X + dx * z, Y: p.Y + dy * z });
    const rock = (pts: [number, number][], col: string) => poly(c, pts.map(([a, b]) => q(a, b)), col);
    rock([[-96, 16], [-84, -90], [-56, -112], [-46, -70], [-50, 8]], "#5b5750");
    rock([[50, 8], [46, -74], [60, -116], [90, -86], [98, 14]], "#4d4a44");
    rock([[-84, -90], [-40, -138], [34, -142], [90, -86], [46, -74], [0, -94], [-46, -70]], "#6f6a60");
    rock([[-56, -112], [-40, -138], [34, -142], [20, -124], [-26, -122]], "#8c867a");
    ell(c, p.X - 46 * z, p.Y - 130 * z, 24 * z, 10 * z, "#3f7d3c");
  }, -60);
}

/** Разбитый «Горизонт»: две половины корпуса, упавшая мачта, парус и обломки по пляжу. */
function wreck(x: number, y: number): Piece {
  return mk(x, y, 320, ({ c, P, z, now }) => {
    const wet = { l: "#6a4a2c", r: "#4d341e", t: "#84603a", line: "rgba(30,18,8,0.4)" };
    const dark = { l: "#4a331f", r: "#342315", t: "#5e4329", line: "rgba(30,18,8,0.4)" };
    for (const [ox, oy, len, high] of [[-70, 20, 74, 34], [88, 44, 50, 22]] as const) {
      prism(c, P, z, x + ox - len, y + oy - 28, x + ox + len, y + oy + 28, 0, high, wet, 4);
      prism(c, P, z, x + ox - len + 8, y + oy - 20, x + ox + len - 8, y + oy + 20, high - 6, 2, dark);
      for (let i = -3; i <= 3; i++) post(c, P, z, x + ox + (i * len) / 3.4, y + oy - 27, high, 16 + ((i * 7 + 21) % 19), 2.4, wet);
      const f = P(x + ox, y + oy + 34);
      ell(c, f.X, f.Y, len * 0.9 * z, 8 * z, `rgba(240,252,255,${0.35 + Math.sin(now / 500 + ox) * 0.2})`);
    }
    const a = P(x - 70, y + 4);
    const b = P(x + 60, y - 90);
    c.strokeStyle = "#5a3d23";
    c.lineWidth = 7 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(a.X, a.Y - 34 * z);
    c.lineTo(b.X, b.Y - 4 * z);
    c.stroke();
    poly(c, [{ X: b.X, Y: b.Y - 6 * z }, { X: b.X + 44 * z, Y: b.Y - 16 * z }, { X: b.X + 58 * z, Y: b.Y + 14 * z }, { X: b.X + 30 * z, Y: b.Y + 8 * z }, { X: b.X + 12 * z, Y: b.Y + 20 * z }], "rgba(236,226,200,0.95)");
    for (const [dx, dy] of [[40, -70], [150, -20], [200, -90], [90, -130], [-40, -90]] as const) {
      const q = P(x + dx, y + dy);
      c.strokeStyle = "#7a5631";
      c.lineWidth = 4 * z;
      c.beginPath();
      c.moveTo(q.X - 14 * z, q.Y);
      c.lineTo(q.X + 14 * z, q.Y - ((dx % 3) + 3) * z);
      c.stroke();
    }
    const barrel = P(x + 170, y - 60);
    ell(c, barrel.X, barrel.Y, 14 * z, 6 * z, "rgba(0,0,0,0.25)");
    ell(c, barrel.X, barrel.Y - 11 * z, 11 * z, 13 * z, "#8a5a30");
    c.fillStyle = "#3b2a1a";
    c.fillRect(barrel.X - 11 * z, barrel.Y - 17 * z, 22 * z, 3 * z);
    c.fillRect(barrel.X - 11 * z, barrel.Y - 8 * z, 22 * z, 3 * z);
  }, -90);
}

/** Уцелевший из команды: овечка с платком. */
function survivor(x: number, y: number, scarf: string, hurt = false): Piece {
  return mk(x, y, 80, ({ c, P, z, now }) => {
    const p = P(x, y);
    const b = Math.sin(now / 520 + x) * 1.5 * z;
    ell(c, p.X, p.Y + 2 * z, 15 * z, 6 * z, "rgba(0,0,0,0.25)");
    for (const dx of [-7, 6]) {
      c.fillStyle = "#3b2f28";
      c.fillRect(p.X + dx * z, p.Y - 7 * z, 3 * z, 8 * z);
    }
    for (const [dx, dy, r] of [[-7, -14, 9], [3, -16, 10], [-1, -21, 9], [-9, -18, 6], [9, -13, 7]] as const) ell(c, p.X + dx * z, p.Y + dy * z + b, r * z, r * 0.85 * z, "#f4efe4");
    ell(c, p.X + 12 * z, p.Y - 23 * z + b, 7 * z, 6 * z, "#4a3b32");
    ell(c, p.X + 14 * z, p.Y - 24 * z + b, 1.3 * z, 1.3 * z, "#fff");
    ell(c, p.X + 7 * z, p.Y - 17 * z + b, 6 * z, 3 * z, scarf);
    if (hurt) {
      c.fillStyle = "#e8e2d2";
      c.fillRect(p.X + 6 * z, p.Y - 30 * z + b, 12 * z, 3.5 * z);
    }
  });
}

/** Корабль спасателей: подходит к бухте, когда зажжён сигнальный костёр. */
function rescueShip(x: number, y: number): Piece {
  let since = -1;
  return mk(x, y, 700, ({ c, P, z, now }) => {
    if (since < 0) since = now;
    const k = Math.min(1, (now - since) / 9000);
    const sx = x + (1 - k) * 380;
    const sy = y + (1 - k) * 260 + Math.sin(now / 700) * 4;
    const wood = { l: "#8a5a32", r: "#66401f", t: "#a97440", line: "rgba(30,18,8,0.4)" };
    const w = P(sx, sy + 40);
    ell(c, w.X, w.Y, 120 * z, 20 * z, "rgba(240,252,255,0.45)");
    prism(c, P, z, sx - 46, sy - 110, sx + 46, sy + 100, 0, 34, wood, 3);
    for (const [oy, tall] of [[-50, 150], [40, 122]] as const) {
      post(c, P, z, sx, sy + oy, 34, tall, 3.5, WOOD);
      const m = P(sx, sy + oy);
      const sway = Math.sin(now / 800 + oy) * 6 * z;
      poly(c, [{ X: m.X - 44 * z, Y: m.Y - (tall + 14) * z }, { X: m.X + 44 * z, Y: m.Y - (tall + 14) * z }, { X: m.X + 34 * z + sway, Y: m.Y - 62 * z }, { X: m.X - 34 * z + sway, Y: m.Y - 62 * z }], "#f3ead2");
    }
    const f = P(sx, sy - 50);
    poly(c, [{ X: f.X, Y: f.Y - 188 * z }, { X: f.X + 30 * z, Y: f.Y - 180 * z }, { X: f.X, Y: f.Y - 170 * z }], "#e5483d");
  });
}

// ---------------------------------------------------------------- цель и ход работы

const WORK_COLOR = "#ffd34d";

/** Маркер нужной сейчас точки и кольцо прогресса начатой работы. Читает мир в каждом кадре, поэтому кэш не мешает. */
function guide(pt: { id: number; x: number; y: number }): Piece {
  return mk(pt.x, pt.y, 180, ({ c, P, z, now, world }) => {
    const p = P(pt.x, pt.y);
    const work = world.isleWork?.get(pt.id);
    if (work !== undefined && !world.pointSeen(ISLE.zone, pt.id)) {
      c.lineWidth = 6 * z;
      c.strokeStyle = "rgba(0,0,0,0.45)";
      c.beginPath();
      c.arc(p.X, p.Y - 74 * z, 17 * z, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = WORK_COLOR;
      c.beginPath();
      c.arc(p.X, p.Y - 74 * z, 17 * z, -Math.PI / 2, -Math.PI / 2 + (work / 100) * Math.PI * 2);
      c.stroke();
      return;
    }
    if (isleGoal(world.chapter, world.zones?.[ISLE.zone]?.[1] ?? 0)?.id !== pt.id) return;
    const k = (now / 1100) % 1;
    c.strokeStyle = `rgba(255,211,77,${1 - k})`;
    c.lineWidth = 3 * z;
    c.beginPath();
    c.ellipse(p.X, p.Y, (24 + k * 34) * z, (10 + k * 14) * z, 0, 0, Math.PI * 2);
    c.stroke();
    const y = p.Y - (86 + Math.sin(now / 240) * 7) * z;
    poly(c, [{ X: p.X - 13 * z, Y: y - 18 * z }, { X: p.X + 13 * z, Y: y - 18 * z }, { X: p.X, Y: y }], WORK_COLOR);
    c.strokeStyle = "#6b4a10";
    c.lineWidth = 2 * z;
    c.stroke();
  }, 400);
}

function crate(x: number, y: number): Piece {
  return mk(x, y, 60, ({ c, P, z }) => {
    prism(c, P, z, x - 16, y - 12, x + 16, y + 12, 0, 20, WOOD, 1);
    prism(c, P, z, x - 17, y - 3, x + 17, y + 3, 8, 3, { l: "#3a2a1a", r: "#2a1d12", t: "#4a3626", line: "rgba(0,0,0,0.3)" });
  });
}

function campfire(x: number, y: number, lit: boolean): Piece {
  return mk(x, y, 80, ({ c, P, z, now }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 18 * z, 7 * z, "#2e2a26");
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ell(c, p.X + Math.cos(a) * 12 * z, p.Y + Math.sin(a) * 5 * z - 2 * z, 4 * z, 2.5 * z, "#6d6a66");
    }
    c.strokeStyle = "#5b3b1e";
    c.lineWidth = 4 * z;
    c.beginPath();
    c.moveTo(p.X - 11 * z, p.Y - 2 * z);
    c.lineTo(p.X + 11 * z, p.Y - 6 * z);
    c.moveTo(p.X + 11 * z, p.Y - 2 * z);
    c.lineTo(p.X - 11 * z, p.Y - 6 * z);
    c.stroke();
    if (lit) flame(c, p.X, p.Y - 4 * z, z, now, x, 1.4);
  });
}

function tent(x: number, y: number, col: string): Piece {
  return mk(x, y, 100, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y + 2 * z, 30 * z, 9 * z, "rgba(0,0,0,0.22)");
    poly(c, [{ X: p.X - 30 * z, Y: p.Y }, { X: p.X, Y: p.Y - 44 * z }, { X: p.X + 30 * z, Y: p.Y }], col);
    poly(c, [{ X: p.X, Y: p.Y - 44 * z }, { X: p.X + 30 * z, Y: p.Y }, { X: p.X + 8 * z, Y: p.Y + 4 * z }], "rgba(0,0,0,0.22)");
    poly(c, [{ X: p.X - 7 * z, Y: p.Y }, { X: p.X, Y: p.Y - 22 * z }, { X: p.X + 7 * z, Y: p.Y }], "#1d1a17");
  });
}

function lighthouse(x: number, y: number, lens: boolean, lit: boolean): Piece {
  return mk(x, y, 260, ({ c, P, z, now }) => {
    const st = { l: "#d8d2c6", r: "#aaa397", t: "#efe9dc", line: "rgba(60,50,40,0.25)" };
    const red = { l: "#c04a3c", r: "#8f3329", t: "#d8685a", line: "rgba(60,20,10,0.3)" };
    prism(c, P, z, x - 40, y - 40, x + 40, y + 40, 0, 26, st, 2);
    prism(c, P, z, x - 28, y - 28, x + 28, y + 28, 26, 56, st, 2);
    prism(c, P, z, x - 22, y - 22, x + 22, y + 22, 82, 36, red, 1);
    prism(c, P, z, x - 18, y - 18, x + 18, y + 18, 118, 34, st, 1);
    prism(c, P, z, x - 26, y - 26, x + 26, y + 26, 152, 6, red);
    const q = P(x, y);
    if (lens || lit) {
      c.fillStyle = lit ? "rgba(255,238,150,0.95)" : "rgba(150,220,240,0.7)";
      c.beginPath();
      c.arc(q.X, q.Y - 176 * z, 11 * z, 0, Math.PI * 2);
      c.fill();
    }
    if (lit) {
      const a = now / 1300;
      const g = c.createRadialGradient(q.X, q.Y - 176 * z, 6 * z, q.X, q.Y - 176 * z, 190 * z);
      g.addColorStop(0, "rgba(255,240,170,0.5)");
      g.addColorStop(1, "rgba(255,240,170,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(q.X, q.Y - 176 * z);
      c.arc(q.X, q.Y - 176 * z, 190 * z, a - 0.28, a + 0.28);
      c.closePath();
      c.fill();
    }
    poly(c, [{ X: q.X - 22 * z, Y: q.Y - 160 * z }, { X: q.X, Y: q.Y - 196 * z }, { X: q.X + 22 * z, Y: q.Y - 160 * z }], "#3b3f46");
  });
}

function brazier(x: number, y: number, id: number, lit: boolean): Piece {
  return mk(x, y, 90, ({ c, P, z, now }) => {
    const col = BEACON_COLOR[id];
    const iron = { l: "#4a4a52", r: "#33333a", t: "#62626b", line: "#222" };
    prism(c, P, z, x - 12, y - 12, x + 12, y + 12, 0, 8, iron);
    post(c, P, z, x, y, 8, 28, 3, iron);
    prism(c, P, z, x - 15, y - 15, x + 15, y + 15, 36, 8, { ...iron, t: col });
    const q = P(x, y);
    if (lit) {
      const f = 1 + Math.sin(now / 100 + id) * 0.1;
      const g = c.createRadialGradient(q.X, q.Y - 52 * z, 2, q.X, q.Y - 52 * z, 46 * z);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.globalAlpha = 0.85;
      c.fillStyle = g;
      c.beginPath();
      c.arc(q.X, q.Y - 52 * z, 46 * z * f, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
      flame(c, q.X, q.Y - 44 * z, z, now, id, 1.3);
    }
  });
}

function marker(x: number, y: number, kind: string, seen: boolean): Piece {
  const SEEN = "#74dbc6";
  return mk(x, y, 90, ({ c, P, z, now }) => {
    const p = P(x, y);
    const pulse = 0.5 + 0.5 * Math.sin(now / 420 + x);
    if (!seen) {
      c.fillStyle = `rgba(248,210,110,${0.16 + pulse * 0.16})`;
      c.beginPath();
      c.ellipse(p.X, p.Y, 26 * z, 10 * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    const col = seen ? SEEN : "#f8ba62";
    // срезанные лианы больше не загораживают путь
    if (kind === "vines" && seen) return;
    switch (kind) {
      case "rock": {
        const off = seen ? 46 : 0;
        ell(c, p.X + off * z, p.Y + 2 * z, 30 * z, 11 * z, "rgba(0,0,0,0.3)");
        ell(c, p.X + off * z, p.Y - 20 * z, 28 * z, 26 * z, "#6d7178");
        ell(c, p.X + (off - 8) * z, p.Y - 28 * z, 14 * z, 11 * z, "#92979f");
        break;
      }
      case "tracks": {
        c.fillStyle = "rgba(90,70,40,0.65)";
        for (let i = 0; i < 4; i++) ell(c, p.X + i * 11 * z - 18 * z, p.Y + (i % 2 ? 4 : -4) * z, 4 * z, 2.2 * z, "rgba(90,70,40,0.7)");
        break;
      }
      case "journal":
        prism(c, P, z, x - 9, y - 7, x + 9, y + 7, 0, 4, { l: "#6a3a2a", r: "#4a2a1e", t: "#8a4a38", line: "#000" });
        break;
      case "camp":
        break;
      case "spring": {
        ell(c, p.X, p.Y, 26 * z, 10 * z, "#4d6a55");
        ell(c, p.X, p.Y, 21 * z, 8 * z, `rgba(110,200,230,${0.7 + pulse * 0.2})`);
        break;
      }
      case "vines": {
        c.strokeStyle = "#3d8a3a";
        c.lineWidth = 3 * z;
        for (let i = -1; i <= 1; i++) {
          c.beginPath();
          c.moveTo(p.X + i * 10 * z, p.Y - 70 * z);
          c.quadraticCurveTo(p.X + i * 16 * z + Math.sin(now / 700 + i) * 4 * z, p.Y - 36 * z, p.X + i * 10 * z, p.Y);
          c.stroke();
        }
        break;
      }
      case "claws":
        c.strokeStyle = "rgba(20,20,22,0.7)";
        c.lineWidth = 2.4 * z;
        for (let i = -1; i <= 1; i++) {
          c.beginPath();
          c.moveTo(p.X + i * 7 * z - 8 * z, p.Y - 20 * z);
          c.lineTo(p.X + i * 7 * z + 8 * z, p.Y + 4 * z);
          c.stroke();
        }
        break;
      case "shell":
        ell(c, p.X, p.Y - 6 * z, 18 * z, 11 * z, "#d86a3a");
        ell(c, p.X - 4 * z, p.Y - 9 * z, 9 * z, 5 * z, "#ee9266");
        break;
      case "lever":
        post(c, P, z, x, y, 0, 30, 3, WOOD);
        c.strokeStyle = col;
        c.lineWidth = 4 * z;
        c.beginPath();
        c.moveTo(p.X, p.Y - 28 * z);
        c.lineTo(p.X + (seen ? 14 : -14) * z, p.Y - 48 * z);
        c.stroke();
        break;
      case "tide": {
        ell(c, p.X, p.Y, 30 * z, 11 * z, "#223f55");
        ell(c, p.X, p.Y, 24 * z, 8 * z, `rgba(90,170,210,${0.6 + pulse * 0.2})`);
        break;
      }
      case "idol": {
        const stone = { l: "#6a6f78", r: "#4a4e55", t: "#8a8f98", line: "#222" };
        prism(c, P, z, x - 14, y - 14, x + 14, y + 14, 0, 40, stone, 3);
        prism(c, P, z, x - 18, y - 18, x + 18, y + 18, 40, 14, stone);
        c.fillStyle = col;
        c.fillRect(p.X - 5 * z, p.Y - 36 * z, 3 * z, 5 * z);
        c.fillRect(p.X + 2 * z, p.Y - 36 * z, 3 * z, 5 * z);
        break;
      }
      case "chest":
        prism(c, P, z, x - 22, y - 15, x + 22, y + 15, 0, 19, WOOD);
        prism(c, P, z, x - 22, y - 15, x + 22, y + (seen ? -8 : 15), seen ? 29 : 19, 6, { l: "#6a4a2a", r: "#4a321c", t: "#8a643a", line: "#000" });
        break;
      case "nest": {
        ell(c, p.X, p.Y, 40 * z, 15 * z, "#8c6a46");
        ell(c, p.X, p.Y - 3 * z, 30 * z, 10 * z, "#4a3322");
        for (let i = 0; i < 5; i++) ell(c, p.X + (i - 2) * 9 * z, p.Y - 5 * z, 4 * z, 3 * z, "#e8dcc0");
        break;
      }
      case "pearl": {
        const open = true;
        ell(c, p.X, p.Y, 20 * z, 8 * z, "#e8b8c8");
        if (!seen && open) {
          const g = c.createRadialGradient(p.X, p.Y - 8 * z, 1, p.X, p.Y - 8 * z, 16 * z);
          g.addColorStop(0, "#fff");
          g.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = g;
          c.beginPath();
          c.arc(p.X, p.Y - 8 * z, 16 * z, 0, Math.PI * 2);
          c.fill();
        }
        break;
      }
      case "stairs": {
        const st = { l: "#b8b0a2", r: "#8e877b", t: "#d0c9bb", line: "#222" };
        for (let i = 0; i < 4; i++) prism(c, P, z, x - 22 + i * 10, y - 18, x + 22, y + 18, 0, 6 + i * 6, st);
        break;
      }
      case "watch": {
        post(c, P, z, x, y, 0, 36, 3, WOOD);
        prism(c, P, z, x - 14, y - 14, x + 14, y + 14, 36, 5, WOOD);
        break;
      }
      case "dawn": {
        const g = c.createRadialGradient(p.X, p.Y - 30 * z, 2, p.X, p.Y - 30 * z, 50 * z);
        g.addColorStop(0, seen ? "rgba(255,220,140,0.9)" : "rgba(255,180,100,0.35)");
        g.addColorStop(1, "rgba(255,180,100,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(p.X, p.Y - 30 * z, 50 * z, 0, Math.PI * 2);
        c.fill();
        break;
      }
      case "banner": {
        post(c, P, z, x, y, 0, 80, 2.5, WOOD);
        poly(c, [{ X: p.X, Y: p.Y - 80 * z }, { X: p.X + (seen ? 36 : 6) * z, Y: p.Y - 72 * z + Math.sin(now / 300) * 2 * z }, { X: p.X + (seen ? 34 : 6) * z, Y: p.Y - (seen ? 46 : 62) * z }, { X: p.X, Y: p.Y - (seen ? 52 : 70) * z }], seen ? "#e5483d" : "#aaa");
        break;
      }
      case "signal": {
        ell(c, p.X, p.Y, 30 * z, 11 * z, "#2e2a26");
        for (let i = 0; i < 6; i++) ell(c, p.X + (i - 2.5) * 8 * z, p.Y - 5 * z, 6 * z, 4 * z, "#6a4a2a");
        if (seen) {
          flame(c, p.X - 8 * z, p.Y - 6 * z, z, now, 1, 2.2);
          flame(c, p.X + 10 * z, p.Y - 6 * z, z, now, 2, 2);
        }
        break;
      }
      case "raft": {
        const wd = { l: "#9a6e3e", r: "#74512c", t: "#b78650", line: "rgba(40,24,10,0.35)" };
        prism(c, P, z, x - 44, y - 30, x + 44, y + 30, 0, 7, wd, 2);
        post(c, P, z, x, y, 7, 74, 2.5, WOOD);
        const q = P(x, y);
        poly(c, [{ X: q.X, Y: q.Y - 80 * z }, { X: q.X + 38 * z, Y: q.Y - 56 * z }, { X: q.X, Y: q.Y - 30 * z }], "rgba(240,232,210,0.95)");
        break;
      }
      default:
        break;
    }
  });
}

/** Мелочь на полянах: коряги, ракушки, кости, обломки скал. Плоская и у краёв, поэтому никому не мешает. */
function litter(x: number, y: number, kind: number): Piece {
  return mk(x, y, 50, ({ c, P, z }) => {
    const p = P(x, y);
    c.lineCap = "round";
    if (kind === 0) {
      ell(c, p.X, p.Y + 2 * z, 22 * z, 5 * z, "rgba(0,0,0,0.18)");
      c.strokeStyle = "#8a6a45";
      c.lineWidth = 7 * z;
      c.beginPath();
      c.moveTo(p.X - 20 * z, p.Y - 2 * z);
      c.lineTo(p.X + 18 * z, p.Y - 7 * z);
      c.moveTo(p.X - 2 * z, p.Y - 5 * z);
      c.lineTo(p.X + 6 * z, p.Y - 18 * z);
      c.stroke();
    } else if (kind === 1) {
      for (const [dx, dy, col] of [[-8, 0, "#f4d9c2"], [6, -3, "#e8a59a"], [1, 5, "#fff3e0"]] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(p.X + dx * z, p.Y + dy * z, 5 * z, Math.PI, 0);
        c.fill();
      }
    } else if (kind === 2) {
      c.strokeStyle = "#e9e1cc";
      c.lineWidth = 3 * z;
      for (let i = -2; i <= 2; i++) {
        c.beginPath();
        c.moveTo(p.X + i * 6 * z, p.Y);
        c.quadraticCurveTo(p.X + i * 6 * z - 5 * z, p.Y - 12 * z, p.X + i * 6 * z + 3 * z, p.Y - (16 - Math.abs(i) * 3) * z);
        c.stroke();
      }
    } else {
      ell(c, p.X, p.Y + 1 * z, 16 * z, 6 * z, "rgba(0,0,0,0.22)");
      poly(c, [{ X: p.X - 14 * z, Y: p.Y }, { X: p.X - 7 * z, Y: p.Y - 14 * z }, { X: p.X + 8 * z, Y: p.Y - 11 * z }, { X: p.X + 14 * z, Y: p.Y + 1 * z }], "#74787e");
      poly(c, [{ X: p.X - 7 * z, Y: p.Y - 14 * z }, { X: p.X + 8 * z, Y: p.Y - 11 * z }, { X: p.X - 1 * z, Y: p.Y - 6 * z }], "#9a9fa6");
    }
  });
}

/** У краёв открытых участков: середина остаётся для прохода и боя. */
function clutter(world: KingdomWorld, def: InteriorDef): Piece[] {
  const out: Piece[] = [];
  for (const { r, s } of openRects(world, def)) {
    const rnd = rng(Math.round(r.x0 + r.y0 * 13));
    const n = Math.round(((r.x1 - r.x0) * (r.y1 - r.y0)) / 14000);
    const kinds = SANDY.has(s) ? (s === 5 ? [2, 3, 1, 0] : [0, 1, 1, 3]) : STONY.has(s) ? [3, 3, 2] : [0, 3];
    for (let i = 0; i < n; i++) {
      const along = rnd();
      const inset = 16 + rnd() * 34;
      const side = Math.floor(rnd() * 4);
      const x = side < 2 ? r.x0 + along * (r.x1 - r.x0) : side === 2 ? r.x0 + inset : r.x1 - inset;
      const y = side >= 2 ? r.y0 + along * (r.y1 - r.y0) : side === 0 ? r.y0 + inset : r.y1 - inset;
      const kind = kinds[Math.floor(rnd() * kinds.length)];
      if (def.points.every((p) => Math.hypot(p.x - x, p.y - y) > 70) && lineDist(x, y, RIVER_PATH) > 40) out.push(litter(x, y, kind));
    }
  }
  return out;
}

const cache = new Map<string, Piece[]>();

/** Кусочки острова (кэш по маскам участков и точек). */
export function islePieces(world: KingdomWorld, def: InteriorDef): Piece[] {
  const [open, seen] = world.zones[def.id] ?? [1, 0];
  const key = `${open}:${seen}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sees = (id: number) => ((seen >> id) & 1) === 1;
  const opened = (s: number) => ((open >> s) & 1) === 1;
  const out: Piece[] = [...jungle(world, def), ...clutter(world, def), peak(PEAK[0], PEAK[1]), waterfall(12100, 560), wreck(11420, 1690)];
  if (opened(3)) out.push(arch(12640, 830));
  if (opened(4)) out.push(arch(13220, 730));
  // маяк виден издалека всегда: это цель всего пути
  out.push(lighthouse(14230, 1030, sees(19), sees(20)));
  for (const pt of def.points) {
    if (!opened(pt.section)) continue;
    const id = pt.id;
    out.push(guide(pt));
    if (pt.kind === "wreck") continue;
    if (pt.kind === "fire") out.push(campfire(pt.x, pt.y, sees(id)));
    else if (pt.kind === "camp") {
      out.push(campfire(pt.x - 10, pt.y + 10, true), tent(pt.x + 60, pt.y - 40, "#c9b184"), tent(pt.x - 70, pt.y - 60, "#8fa070"), tent(pt.x + 90, pt.y + 60, "#b88a6a"));
      out.push(survivor(pt.x - 52, pt.y + 34, "#c0392b", true), survivor(pt.x + 36, pt.y + 44, "#2e6da4"), survivor(pt.x + 14, pt.y - 56, "#d99a2b"));
    } else if (pt.kind === "crate") out.push(crate(pt.x, pt.y), crate(pt.x + 34, pt.y + 26));
    else if (pt.kind === "beacon") out.push(brazier(pt.x, pt.y, id, sees(id)));
    else if (pt.kind === "lamp") continue;
    else if (pt.kind === "lens") out.push(marker(pt.x, pt.y, "chest", sees(id)));
    else out.push(marker(pt.x, pt.y, pt.kind, sees(id)));
  }
  // смотритель-уцелевший ждёт у маяка, боцман помогает у плота
  if (opened(6)) out.push(survivor(13920, 1220, "#7a5ab5"));
  if (opened(9)) out.push(survivor(14580, 1470, "#c0392b"));
  if (sees(28)) out.push(rescueShip(14990, 1640));
  out.sort((a, b) => a.d - b.d);
  cache.set(key, out);
  return out;
}

/** Свет острова: костры, маяк, горящие огни. */
export function isleLights(world: KingdomWorld, def: InteriorDef): MineLight[] {
  const out: MineLight[] = [];
  const sees = (id: number) => world.pointSeen(def.id, id);
  const at = (id: number, r: number, k: number, tint: string) => out.push({ x: def.points[id].x, y: def.points[id].y, r, k, tint });
  if (sees(2)) at(2, 190, 0.9, "rgba(255,170,80,0.22)");
  if (sees(5)) at(5, 200, 0.9, "rgba(255,170,80,0.22)");
  if (sees(20)) out.push({ x: 14230, y: 1030, r: 380, k: 0.95, tint: "rgba(255,238,150,0.22)" });
  for (const id of ISLE.beacons) if (sees(id)) at(id, 150, 0.9, BEACON_COLOR[id] + "33");
  if (sees(28)) at(28, 220, 0.95, "rgba(255,170,80,0.25)");
  if (world.chapter === 49 && world.zoneOpen(def.id, 8)) at(25, 150, 0.8, "rgba(255,200,120,0.16)");
  const goal = isleGoal(world.chapter, world.zones?.[ISLE.zone]?.[1] ?? 0);
  if (goal) out.push({ x: goal.x, y: goal.y, r: 90, k: 0.6 });
  return out;
}
