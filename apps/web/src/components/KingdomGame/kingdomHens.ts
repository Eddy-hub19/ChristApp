/**
 * Глава 28: королевство курочек. Земля острова (вымощенные дороги, площадь, поля, загоны, ковёр к трону, цветы) рисуется в спрайте острова
 * (`hensGround`), крупные предметы - «кусочки» с глубиной: красно-золотой замок с флагами, фахверковые домики с черепицей и соломой, курятники с
 * насестами, пшеничные поля (колышутся), рынок с полосатыми навесами, колодец, ворота рынка, плетёные заборчики, фонари, гирлянды, декор.
 * Палитра намеренно другая, чем у овечек (зелёное дерево) и лисиц (кирпич, серый камень): охра, красная черепица, пшеничное золото.
 * Три постройки сначала сломаны (`HEN.repairs`): состояние берётся из мира, ремонт показан стуком, пылью и звёздами. Без случайных чисел в кадре.
 */
import { HEN, ISO_X, ISO_Y, TERRITORIES, rng } from "./kingdomMap";
import { EMOTE_FEAR, EMOTE_SLEEP, drawEmote } from "./kingdomEmotes";
import { drawHen, drawHenKing, drawSleepZ } from "./kingdomHenFolk";
import type { KingdomWorld } from "./kingdomWorld";
import { ell, flame, glow, poly, post, prism, type Cols, type Piece, type PieceEnv } from "./kingdomFort";
import {
  COOP_HALF,
  HEN_CASTLE,
  HEN_COOPS,
  HEN_COUNT,
  HEN_DECOR,
  HEN_DOCK_PROPS,
  HEN_FIELDS,
  HEN_FLAGPOLES,
  HEN_GATE,
  HEN_HOUSES,
  HEN_LANTERNS,
  HEN_PENS,
  HEN_PLAZA,
  HEN_ROADS,
  HEN_STALLS,
  HEN_THRONE,
  HEN_WELL,
  HEN_WICKER,
  HOUSE_HALF,
  henPose,
  henShelter,
  STALL_HALF,
  type Box,
  type XY,
} from "./kingdomHenLayout";

const P2 = (x: number, y: number): [number, number] => [(x - y) * ISO_X, (x + y) * ISO_Y];
const GOLD = "#e8c050";
const RED = "#b8262c";
const TIMBER = "#6b4526";

const PLASTER: readonly Cols[] = [
  { l: "#efdfb8", r: "#d3bf90", t: "#f6ead0", line: "rgba(80,50,20,0.22)" },
  { l: "#f0cf9a", r: "#d4ad74", t: "#f8e0b8", line: "rgba(80,50,20,0.22)" },
  { l: "#e9d6a6", r: "#cdb682", t: "#f3e5c0", line: "rgba(80,50,20,0.22)" },
];
const STONE_WARM: Cols = { l: "#e2cfa4", r: "#c3ad7c", t: "#efe1bd", line: "rgba(90,60,25,0.3)" };
const STONE_WARM_D: Cols = { l: "#cdb987", r: "#ad9764", t: "#dccb9a", line: "rgba(90,60,25,0.3)" };
const PLANK: Cols = { l: "#b0763d", r: "#8a5a2c", t: "#c68a4c", line: "rgba(50,28,10,0.35)" };
const PLANK_D: Cols = { l: "#8a5a34", r: "#6b4526", t: "#a8743f", line: "rgba(40,24,10,0.3)" };
const ROOFS: readonly { a: string; b: string; line: string; thatch: boolean }[] = [
  { a: "#b8452c", b: "#8f3320", line: "rgba(60,15,8,0.35)", thatch: false },
  { a: "#dcb55a", b: "#b8923f", line: "rgba(110,80,20,0.4)", thatch: true },
  { a: "#d08a2c", b: "#a86a1c", line: "rgba(80,40,5,0.35)", thatch: false },
];

type Pt = { X: number; Y: number };
const lift = (p: Pt, h: number, z: number): Pt => ({ X: p.X, Y: p.Y - h * z });
const mk = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: HEN.chapter, terr: HEN.territory, margin, draw });
const mid = (a: Pt, b: Pt, t: number): Pt => ({ X: a.X + (b.X - a.X) * t, Y: a.Y + (b.Y - a.Y) * t });

// ---------------------------------------------------------------------------------------------- земля острова

/** Земля острова курочек: сухая трава с цветами, вымощенные дороги, площадь, ковёр, поля, солома в загонах. Вызывается из `islandSprite` внутри обрезки по острову. */
export function hensGround(g: CanvasRenderingContext2D, r: () => number) {
  const R = TERRITORIES[HEN.territory].rect;
  const quad = (b: Box, fill: string, inset = 0) => {
    const pts = [P2(b.x0 + inset, b.y0 + inset), P2(b.x1 - inset, b.y0 + inset), P2(b.x1 - inset, b.y1 - inset), P2(b.x0 + inset, b.y1 - inset)];
    g.fillStyle = fill;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  // пятна высохшей травы, колоски и мелкие цветы
  for (let i = 0; i < 90; i++) {
    const [x, y] = P2(R.x0 + 40 + r() * (R.x1 - R.x0 - 80), R.y0 + 40 + r() * (R.y1 - R.y0 - 80));
    g.fillStyle = ["rgba(214,190,100,0.3)", "rgba(168,150,70,0.26)", "rgba(240,220,140,0.24)"][Math.floor(r() * 3)];
    g.beginPath();
    g.ellipse(x, y, 12 + r() * 26, 5 + r() * 10, r() * 0.4, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 260; i++) {
    const [x, y] = P2(R.x0 + 30 + r() * (R.x1 - R.x0 - 60), R.y0 + 30 + r() * (R.y1 - R.y0 - 60));
    g.strokeStyle = r() < 0.5 ? "rgba(150,130,50,0.55)" : "rgba(200,178,90,0.5)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 4);
    g.stroke();
  }
  // поля: вспаханная земля с бороздами
  for (const f of HEN_FIELDS) {
    quad({ x0: f.x0 - 6, y0: f.y0 - 6, x1: f.x1 + 6, y1: f.y1 + 6 }, "rgba(120,86,46,0.55)");
    quad(f, "#8a6334");
    g.strokeStyle = "rgba(60,38,16,0.42)";
    g.lineWidth = 1.4;
    for (let y = f.y0 + 6; y < f.y1; y += 12) {
      const [ax, ay] = P2(f.x0 + 2, y);
      const [bx, by] = P2(f.x1 - 2, y);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
    }
  }
  // загоны: утоптанная солома
  for (const p of HEN_PENS) {
    quad(p, "#d4b866");
    g.strokeStyle = "rgba(140,110,40,0.5)";
    g.lineWidth = 1;
    for (let i = 0; i < 46; i++) {
      const [x, y] = P2(p.x0 + 6 + r() * (p.x1 - p.x0 - 12), p.y0 + 6 + r() * (p.y1 - p.y0 - 12));
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 4 + r() * 5, y - 1 + r() * 2);
      g.stroke();
    }
  }
  // дороги: тёмная кромка, песчаная основа, светлая середина, брусчатка и колея
  g.lineCap = "round";
  g.lineJoin = "round";
  const stroke = (line: readonly XY[], widths: [number, string][]) => {
    const pts = line.map(([x, y]) => P2(x, y));
    for (const [w, col] of widths) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  };
  // площадь: круглая брусчатка с узором
  {
    const [cx, cy] = P2(HEN_PLAZA[0], HEN_PLAZA[1]);
    for (const [rx, col] of [[96, "rgba(110,84,52,0.5)"], [88, "#c9a874"], [74, "#dcc08a"]] as const) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(cx, cy, rx * ISO_X * 1.25, rx * ISO_Y * 1.25, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "rgba(120,92,56,0.5)";
    g.lineWidth = 1.2;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 7);
      g.lineTo(cx + Math.cos(a) * 88 * ISO_X * 1.1, cy + Math.sin(a) * 88 * ISO_Y * 1.1);
      g.stroke();
    }
    g.beginPath();
    g.ellipse(cx, cy, 44, 22, 0, 0, Math.PI * 2);
    g.stroke();
  }
  for (const line of HEN_ROADS) stroke(line, [[38, "rgba(110,82,50,0.5)"], [31, "#c9a874"], [22, "#dcc08a"]]);
  for (const line of HEN_ROADS) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      for (let d = 6; d < len; d += 11) {
        const t = d / len;
        const [x, y] = P2(ax + (bx - ax) * t + (r() - 0.5) * 20, ay + (by - ay) * t + (r() - 0.5) * 20);
        g.fillStyle = r() < 0.5 ? "rgba(140,108,66,0.55)" : "rgba(238,222,176,0.6)";
        g.beginPath();
        g.ellipse(x, y, 1.8 + r() * 1.8, 1 + r() * 0.9, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // красный ковёр с золотой каймой от дороги к трону
  {
    const x0 = HEN.king.x - 24;
    const x1 = HEN.king.x + 24;
    quad({ x0: x0 - 3, y0: HEN_THRONE[1] - 10, x1: x1 + 3, y1: HEN.king.y + 70 }, "#c9a24a");
    quad({ x0, y0: HEN_THRONE[1] - 10, x1, y1: HEN.king.y + 70 }, "#a8242a");
    g.strokeStyle = "rgba(232,192,80,0.7)";
    g.lineWidth = 1.3;
    for (let y = HEN_THRONE[1]; y < HEN.king.y + 70; y += 14) {
      const [ax, ay] = P2(x0 + 4, y);
      const [bx, by] = P2(x1 - 4, y);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
    }
  }
  // двор у причала: деревянный настил и вытоптанная земля
  quad({ x0: R.x0 + 44, y0: 1640, x1: R.x0 + 130, y1: 1722 }, "rgba(150,116,70,0.7)");
  // цветочные пятна и лужицы
  for (let i = 0; i < 56; i++) {
    const [x, y] = P2(R.x0 + 60 + r() * (R.x1 - R.x0 - 120), R.y0 + 60 + r() * (R.y1 - R.y0 - 120));
    g.fillStyle = ["#f0c84a", "#f5f1e0", "#e8885a", "#f2a6b4"][Math.floor(r() * 4)];
    g.beginPath();
    g.arc(x, y, 1.6 + r() * 1.2, 0, Math.PI * 2);
    g.fill();
  }
  for (const [wx, wy] of [[3944, 1700], [3580, 1760]] as const) {
    const [x, y] = P2(wx, wy);
    g.fillStyle = "rgba(90,70,40,0.3)";
    g.beginPath();
    g.ellipse(x, y, 16, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(170,200,214,0.45)";
    g.beginPath();
    g.ellipse(x - 2, y - 1, 10, 3.6, 0, 0, Math.PI * 2);
    g.fill();
  }
}

// ---------------------------------------------------------------------------------------------- общие части

/** Двускатная крыша: конёк вдоль x, южный скат и восточный фронтон видны; `thatch` - соломенная бахрома. */
function gable(e: PieceEnv, x0: number, y0: number, x1: number, y1: number, base: number, rise: number, over: number, pal: (typeof ROOFS)[number], tilt = 0) {
  const { c, P, z } = e;
  const ym = (y0 + y1) / 2;
  const A = lift(P(x0 - over, y1 + over), base, z);
  const B = lift(P(x1 + over, y1 + over), base, z);
  const C = lift(P(x1 + over, ym), base + rise, z);
  const D = lift(P(x0 - over, ym), base + rise, z);
  const G = lift(P(x1 + over, y0 - over), base, z);
  if (tilt) {
    D.Y += tilt * z;
    C.Y += tilt * z;
  }
  poly(c, [A, B, C, D], pal.a);
  poly(c, [B, G, C], pal.b);
  c.strokeStyle = pal.line;
  c.lineWidth = Math.max(0.6, z * 0.9);
  c.beginPath();
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const l = mid(A, D, t);
    const rr = mid(B, C, t);
    c.moveTo(l.X, l.Y);
    c.lineTo(rr.X, rr.Y);
  }
  c.stroke();
  // кромка и бахрома соломы
  c.strokeStyle = pal.thatch ? "rgba(120,86,20,0.7)" : "rgba(60,20,10,0.5)";
  c.lineWidth = 1.6 * z;
  c.beginPath();
  c.moveTo(A.X, A.Y);
  c.lineTo(B.X, B.Y);
  c.lineTo(G.X, G.Y);
  c.stroke();
  if (pal.thatch) {
    c.strokeStyle = "rgba(180,140,50,0.8)";
    c.lineWidth = 1 * z;
    const n = Math.max(6, Math.round(Math.hypot(B.X - A.X, B.Y - A.Y) / (4 * z)));
    for (let i = 0; i <= n; i++) {
      const p = mid(A, B, i / n);
      c.beginPath();
      c.moveTo(p.X, p.Y);
      c.lineTo(p.X - 1 * z, p.Y + 3.4 * z);
      c.stroke();
    }
  }
}

/** Прямоугольник на южной (левой) грани: t0..t1 вдоль грани, h0..h1 по высоте. */
function faceL(e: PieceEnv, x0: number, x1: number, y: number, t0: number, t1: number, h0: number, h1: number, fill: string) {
  const { c, P, z } = e;
  const a = P(x0 + (x1 - x0) * t0, y);
  const b = P(x0 + (x1 - x0) * t1, y);
  poly(c, [lift(a, h0, z), lift(b, h0, z), lift(b, h1, z), lift(a, h1, z)], fill);
}
/** То же на восточной (правой) грани: вдоль y от y1 (ближе) к y0. */
function faceR(e: PieceEnv, x: number, y0: number, y1: number, t0: number, t1: number, h0: number, h1: number, fill: string) {
  const { c, P, z } = e;
  const a = P(x, y1 + (y0 - y1) * t0);
  const b = P(x, y1 + (y0 - y1) * t1);
  poly(c, [lift(a, h0, z), lift(b, h0, z), lift(b, h1, z), lift(a, h1, z)], fill);
}

function windowL(e: PieceEnv, x0: number, x1: number, y: number, t0: number, t1: number, h0: number, h1: number) {
  const { c, night } = e;
  const lit = night > 0.25;
  faceL(e, x0, x1, y, t0, t1, h0, h1, lit ? `rgba(255,214,110,${0.6 + 0.35 * night})` : "#4a3a28");
  const { P, z } = e;
  const a = lift(P(x0 + (x1 - x0) * t0, y), h0, z);
  const b = lift(P(x0 + (x1 - x0) * t1, y), h1, z);
  c.strokeStyle = TIMBER;
  c.lineWidth = 1.4 * z;
  c.strokeRect(a.X, b.Y, b.X - a.X, a.Y - b.Y);
  c.beginPath();
  c.moveTo((a.X + b.X) / 2, b.Y);
  c.lineTo((a.X + b.X) / 2, a.Y);
  c.stroke();
  // ставни
  faceL(e, x0, x1, y, t0 - 0.045, t0, h0, h1, "#9b3a2a");
  faceL(e, x0, x1, y, t1, t1 + 0.045, h0, h1, "#9b3a2a");
  if (lit) glow(e, (a.X + b.X) / 2, (a.Y + b.Y) / 2, 56, 0.7);
}

function windowR(e: PieceEnv, x: number, y0: number, y1: number, t0: number, t1: number, h0: number, h1: number) {
  const { night } = e;
  const lit = night > 0.25;
  faceR(e, x, y0, y1, t0, t1, h0, h1, lit ? `rgba(255,206,100,${0.55 + 0.35 * night})` : "#3d2f20");
  if (lit) {
    const { P, z } = e;
    const a = P(x, y1 + (y0 - y1) * ((t0 + t1) / 2));
    glow(e, a.X, a.Y - ((h0 + h1) / 2) * z, 50, 0.6);
  }
}

/** Фахверк: бруски по левой и правой граням основания (x0..x1, y0..y1) высотой h. */
function timberFrame(e: PieceEnv, x0: number, y0: number, x1: number, y1: number, h: number) {
  const { c, P, z } = e;
  c.strokeStyle = TIMBER;
  c.lineWidth = 2 * z;
  c.lineCap = "butt";
  c.beginPath();
  for (const t of [0, 0.34, 0.66, 1]) {
    const p = P(x0 + (x1 - x0) * t, y1);
    c.moveTo(p.X, p.Y);
    c.lineTo(p.X, p.Y - h * z);
  }
  const bl = P(x1, y1);
  const br = P(x1, y0);
  c.moveTo(bl.X, bl.Y);
  c.lineTo(br.X, br.Y);
  c.moveTo(bl.X, bl.Y - h * z);
  c.lineTo(br.X, br.Y - h * z);
  // средние балки
  const l0 = P(x0, y1);
  c.moveTo(l0.X, l0.Y - h * 0.5 * z);
  c.lineTo(bl.X, bl.Y - h * 0.5 * z);
  c.lineTo(br.X, br.Y - h * 0.5 * z);
  // косые раскосы
  const m1 = P(x0 + (x1 - x0) * 0.34, y1);
  const m2 = P(x0 + (x1 - x0) * 0.66, y1);
  c.moveTo(m1.X, m1.Y - h * 0.5 * z);
  c.lineTo(l0.X, l0.Y - h * z);
  c.moveTo(m2.X, m2.Y - h * 0.5 * z);
  c.lineTo(bl.X, bl.Y - h * z);
  c.stroke();
}

function chimneySmoke(e: PieceEnv, X: number, Y: number, seed: number) {
  const { c, z, now, night } = e;
  for (let k = 0; k < 4; k++) {
    const ph = ((now / 3600 + k / 4 + seed * 0.19) % 1 + 1) % 1;
    c.fillStyle = `rgba(${night > 0.3 ? 200 : 232},${night > 0.3 ? 200 : 232},${night > 0.3 ? 210 : 236},${0.5 * Math.sin(ph * Math.PI)})`;
    c.beginPath();
    c.arc(X + (Math.sin(ph * 5 + seed) * 5 + ph * 8) * z, Y - ph * 34 * z, (2.6 + ph * 4) * z, 0, Math.PI * 2);
    c.fill();
  }
}

/** Ремонт: стук молотка, пыль и пот, после починки - звёздочки. */
function repairFx(e: PieceEnv, id: number, X: number, Y: number) {
  const { c, z, now, world } = e;
  const t0 = world.henJobs.get(id);
  if (t0 !== undefined) {
    const k = ((now - t0) / 1000) % 1;
    const swing = Math.sin(k * Math.PI * 2 * 2.2);
    const ang = -0.9 + Math.max(0, swing) * 1.5;
    c.save();
    c.translate(X + 12 * z, Y - 34 * z);
    c.rotate(ang);
    c.strokeStyle = "#6b4526";
    c.lineWidth = 2.4 * z;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 15 * z);
    c.stroke();
    c.fillStyle = "#8a8f98";
    c.fillRect(-5 * z, -3 * z, 10 * z, 5 * z);
    c.restore();
    if (swing > 0.85) {
      for (let i = 0; i < 4; i++) {
        c.fillStyle = "rgba(255,230,160,0.85)";
        c.fillRect(X + (4 + i * 3) * z, Y - (22 + i * 2) * z, 1.6 * z, 1.6 * z);
      }
    }
    // пыль
    for (let i = 0; i < 3; i++) {
      const ph = ((now / 700 + i / 3) % 1 + 1) % 1;
      c.fillStyle = `rgba(214,196,150,${0.4 * (1 - ph)})`;
      c.beginPath();
      c.arc(X + (i - 1) * 9 * z, Y - 4 * z - ph * 14 * z, (3 + ph * 4) * z, 0, Math.PI * 2);
      c.fill();
    }
    // полоска прогресса
    const f = Math.min(1, (now - t0) / HEN.repair.ms);
    c.fillStyle = "rgba(40,28,10,0.7)";
    c.fillRect(X - 16 * z, Y - 52 * z, 32 * z, 4.5 * z);
    c.fillStyle = "#f0c84a";
    c.fillRect(X - 15 * z, Y - 51 * z, 30 * z * f, 2.5 * z);
  }
  const fixed = world.henFixedAt.get(id);
  if (fixed !== undefined && now - fixed < 2200) {
    const f = (now - fixed) / 2200;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + f * 2;
      c.fillStyle = `rgba(255,224,120,${1 - f})`;
      c.fillRect(X + Math.cos(a) * (14 + f * 22) * z - 1.5 * z, Y - 26 * z + Math.sin(a) * (10 + f * 18) * z, 3 * z, 3 * z);
    }
  }
}

const broken = (e: PieceEnv, id: number) => ((e.world.hen.fix >> id) & 1) === 0 && e.world.chapter >= HEN.chapter;

// ---------------------------------------------------------------------------------------------- замок

function flagBanner(e: PieceEnv, x: number, y: number, base: number, h: number, seed: number) {
  const { c, P, z, now } = e;
  const p = P(x, y);
  const top = p.Y - (base + h) * z;
  c.strokeStyle = "#3b2a1a";
  c.lineWidth = 2 * z;
  c.beginPath();
  c.moveTo(p.X, p.Y - base * z);
  c.lineTo(p.X, top);
  c.stroke();
  const w = Math.sin(now / 240 + seed) * 3 * z;
  const w2 = Math.sin(now / 240 + seed + 1.3) * 3 * z;
  c.fillStyle = RED;
  c.beginPath();
  c.moveTo(p.X, top);
  c.quadraticCurveTo(p.X + 12 * z, top + 1 * z + w, p.X + 26 * z, top + 3 * z + w2);
  c.lineTo(p.X + 20 * z, top + 9 * z + w2);
  c.lineTo(p.X + 26 * z, top + 15 * z + w2);
  c.quadraticCurveTo(p.X + 12 * z, top + 13 * z + w, p.X, top + 16 * z);
  c.closePath();
  c.fill();
  // золотая курочка на полотнище
  c.fillStyle = GOLD;
  c.beginPath();
  c.ellipse(p.X + 11 * z, top + 8.5 * z + w * 0.6, 3.4 * z, 2.4 * z, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(p.X + 14 * z, top + 6 * z + w * 0.6, 1.5 * z, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = GOLD;
  c.beginPath();
  c.arc(p.X, top - 1 * z, 1.8 * z, 0, Math.PI * 2);
  c.fill();
}

function conicalRoof(e: PieceEnv, x: number, y: number, hw: number, base: number, rise: number, col: string, shade: string) {
  const { c, P, z } = e;
  const apex = lift(P(x, y), base + rise, z);
  const a = lift(P(x - hw, y + hw), base, z);
  const b = lift(P(x + hw, y + hw), base, z);
  const d = lift(P(x + hw, y - hw), base, z);
  poly(c, [a, b, apex], col);
  poly(c, [b, d, apex], shade);
  c.strokeStyle = "rgba(60,15,8,0.35)";
  c.lineWidth = Math.max(0.6, z);
  c.beginPath();
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    const l = mid(a, apex, t);
    const rr = mid(b, apex, t);
    c.moveTo(l.X, l.Y);
    c.lineTo(rr.X, rr.Y);
  }
  c.stroke();
  c.fillStyle = GOLD;
  c.beginPath();
  c.arc(apex.X, apex.Y - 1 * z, 2 * z, 0, Math.PI * 2);
  c.fill();
}

function archWindow(e: PieceEnv, x0: number, x1: number, y: number, t0: number, t1: number, h0: number, h1: number) {
  windowL(e, x0, x1, y, t0, t1, h0, h1);
}

function castlePiece(): Piece {
  const B = HEN_CASTLE;
  const cx = (B.x0 + B.x1) / 2;
  return mk(cx, B.y1 + 24, 230, (e) => {
    const { c, P, z, night, now } = e;
    const p = P(cx, B.y1);
    ell(c, p.X + 8 * z, p.Y + 6 * z, 120 * z, 26 * z, "rgba(40,24,8,0.26)");
    // дальние башни
    for (const [tx, ty] of [[B.x0 + 20, B.y0 + 20], [B.x1 - 20, B.y0 + 20]] as const) {
      prism(c, P, z, tx - 18, ty - 18, tx + 18, ty + 18, 0, 92, STONE_WARM_D, 3);
      conicalRoof(e, tx, ty, 24, 92, 38, "#a83a2a", "#7a2a1e");
    }
    // главный зал: тёплый камень, зубцы
    prism(c, P, z, B.x0, B.y0 + 10, B.x1, B.y1, 0, 62, STONE_WARM, 4);
    prism(c, P, z, B.x0 - 3, B.y0 + 10, B.x1 + 3, B.y1 + 3, 58, 5, STONE_WARM_D);
    for (let x = B.x0 + 4; x < B.x1 - 8; x += 17) prism(c, P, z, x, B.y1 - 2, x + 9, B.y1 + 3, 63, 7, STONE_WARM_D);
    for (let y = B.y0 + 14; y < B.y1 - 8; y += 17) prism(c, P, z, B.x1 - 3, y, B.x1 + 3, y + 9, 63, 7, STONE_WARM_D);
    // золотой пояс
    prism(c, P, z, B.x0 - 1, B.y1 - 1, B.x1 + 1, B.y1 + 2, 30, 3, { l: GOLD, r: "#b8902c", t: GOLD, line: "rgba(0,0,0,0)" });
    // окна главного зала
    for (const t of [0.12, 0.27, 0.66, 0.8]) archWindow(e, B.x0, B.x1, B.y1 + 0.5, t, t + 0.05, 34, 52);
    // центральная башня с часами и красной крышей
    prism(c, P, z, cx - 30, B.y0 + 16, cx + 30, B.y0 + 70, 62, 70, STONE_WARM, 4);
    gable(e, cx - 30, B.y0 + 16, cx + 30, B.y0 + 70, 132, 40, 4, ROOFS[0]);
    for (const t of [0.22, 0.6]) windowL(e, cx - 30, cx + 30, B.y0 + 70.5, t, t + 0.16, 96, 118);
    // часы на восточной грани башни
    {
      const q = P(cx + 30, B.y0 + 43);
      c.fillStyle = "#f6ecd2";
      c.beginPath();
      c.arc(q.X, q.Y - 96 * z, 10 * z, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#5a3a1a";
      c.lineWidth = 1.6 * z;
      c.stroke();
      const a = (now / 60000) * Math.PI * 2;
      c.beginPath();
      c.moveTo(q.X, q.Y - 96 * z);
      c.lineTo(q.X + Math.sin(a) * 7 * z, q.Y - 96 * z - Math.cos(a) * 7 * z);
      c.moveTo(q.X, q.Y - 96 * z);
      c.lineTo(q.X + Math.sin(a * 12) * 4.5 * z, q.Y - 96 * z - Math.cos(a * 12) * 4.5 * z);
      c.stroke();
    }
    // привратная башня выступает вперёд: ворота с решёткой
    prism(c, P, z, cx - 42, B.y1 - 4, cx + 42, B.y1 + 34, 0, 84, STONE_WARM, 3);
    gable(e, cx - 42, B.y1 - 4, cx + 42, B.y1 + 34, 84, 26, 5, ROOFS[0]);
    {
      const a = P(cx - 16, B.y1 + 34.5);
      const b = P(cx + 16, B.y1 + 34.5);
      poly(c, [lift(a, 0, z), lift(b, 0, z), lift(b, 40, z), lift(mid(a, b, 0.5), 52, z), lift(a, 40, z)], "#2a1d14");
      c.strokeStyle = "#8c6a2a";
      c.lineWidth = 1.5 * z;
      for (let i = 1; i < 6; i++) {
        const q = mid(a, b, i / 6);
        c.beginPath();
        c.moveTo(q.X, q.Y);
        c.lineTo(q.X, q.Y - 44 * z + (Math.abs(i - 3) * 3) * z);
        c.stroke();
      }
      // красно-золотой вымпел над воротами
      faceL(e, cx - 42, cx + 42, B.y1 + 34.5, 0.34, 0.66, 58, 78, RED);
      faceL(e, cx - 42, cx + 42, B.y1 + 34.5, 0.34, 0.66, 56, 58, GOLD);
      if (night > 0.25) glow(e, (a.X + b.X) / 2, a.Y - 26 * z, 90, 0.9);
    }
    // передние угловые башни
    for (const tx of [B.x0 + 6, B.x1 - 6]) {
      prism(c, P, z, tx - 20, B.y1 - 24, tx + 20, B.y1 + 16, 0, 118, STONE_WARM, 4);
      prism(c, P, z, tx - 22, B.y1 - 26, tx + 22, B.y1 + 18, 112, 5, STONE_WARM_D);
      conicalRoof(e, tx, B.y1 - 4, 28, 117, 46, "#b8452c", "#8f3320");
      windowL(e, tx - 20, tx + 20, B.y1 + 16.5, 0.36, 0.64, 64, 92);
      flagBanner(e, tx, B.y1 - 4, 163, 26, tx);
    }
    flagBanner(e, cx, B.y0 + 43, 172, 26, 3.3);
    // флюгер-петух на крыше центральной башни
    {
      const q = P(cx, B.y0 + 43);
      c.fillStyle = "#3b2a1a";
      c.fillRect(q.X - 0.8 * z, q.Y - 180 * z, 1.6 * z, 8 * z);
      c.fillStyle = GOLD;
      c.beginPath();
      c.ellipse(q.X, q.Y - 184 * z, 4.5 * z, 3 * z, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(q.X + 4 * z, q.Y - 187 * z, 1.8 * z, 0, Math.PI * 2);
      c.fill();
    }
    // тёплый свет из окон ночью
    if (night > 0.25) {
      const a = P(cx, B.y1 + 20);
      glow(e, a.X, a.Y - 50 * z, 220, 0.8);
    }
  });
}

function throne(): Piece {
  const [tx, ty] = HEN_THRONE;
  return mk(tx, ty, 90, (e) => {
    const { c, P, z, night } = e;
    const p = P(tx, ty);
    ell(c, p.X + 3 * z, p.Y + 3 * z, 46 * z, 12 * z, "rgba(40,24,8,0.25)");
    prism(c, P, z, tx - 36, ty - 8, tx + 36, ty + 28, 0, 6, STONE_WARM, 0);
    prism(c, P, z, tx - 28, ty - 6, tx + 28, ty + 20, 6, 6, STONE_WARM, 0);
    // кресло: золотая высокая спинка, красная подушка, подлокотники
    prism(c, P, z, tx - 16, ty - 6, tx + 16, ty - 1, 12, 46, { l: "#d9b04a", r: "#a8802a", t: "#f0cd6a", line: "rgba(80,50,0,0.35)" });
    prism(c, P, z, tx - 16, ty - 1, tx + 16, ty + 14, 12, 8, { l: "#b8262c", r: "#8f1a20", t: "#d23a40", line: "rgba(40,0,0,0.3)" });
    prism(c, P, z, tx - 19, ty - 1, tx - 15, ty + 14, 12, 14, { l: "#d9b04a", r: "#a8802a", t: "#f0cd6a", line: "rgba(80,50,0,0.35)" });
    prism(c, P, z, tx + 15, ty - 1, tx + 19, ty + 14, 12, 14, { l: "#d9b04a", r: "#a8802a", t: "#f0cd6a", line: "rgba(80,50,0,0.35)" });
    // навершие спинки: корона
    const top = lift(P(tx, ty - 3), 62, z);
    c.fillStyle = GOLD;
    c.beginPath();
    c.moveTo(top.X - 9 * z, top.Y + 4 * z);
    c.lineTo(top.X - 9 * z, top.Y - 5 * z);
    c.lineTo(top.X - 4 * z, top.Y - 1 * z);
    c.lineTo(top.X, top.Y - 8 * z);
    c.lineTo(top.X + 4 * z, top.Y - 1 * z);
    c.lineTo(top.X + 9 * z, top.Y - 5 * z);
    c.lineTo(top.X + 9 * z, top.Y + 4 * z);
    c.closePath();
    c.fill();
    c.fillStyle = "#d9352b";
    c.beginPath();
    c.arc(top.X, top.Y - 1 * z, 2 * z, 0, Math.PI * 2);
    c.fill();
    // факелы у трона
    for (const sx of [-44, 44]) {
      const q = P(tx + sx, ty + 4);
      c.fillStyle = "#4a3320";
      c.fillRect(q.X - 1.6 * z, q.Y - 30 * z, 3.2 * z, 30 * z);
      flame(c, q.X, q.Y - 31 * z, z, e.now, sx, 0.9);
      glow(e, q.X, q.Y - 36 * z, 100, night > 0.1 ? 1 : 0.4);
    }
  });
}

// ---------------------------------------------------------------------------------------------- дома, курятники

function housePiece(i: number): Piece {
  const H = HEN_HOUSES[i];
  const { x, y } = H;
  const hw = HOUSE_HALF.x;
  const hd = HOUSE_HALF.y;
  const roof = ROOFS[H.roof];
  const wall = PLASTER[H.wall % PLASTER.length];
  return mk(x, y, 100, (e) => {
    const { c, P, z } = e;
    const p = P(x, y);
    ell(c, p.X + 5 * z, p.Y + 5 * z, 46 * z, 15 * z, "rgba(40,24,8,0.24)");
    prism(c, P, z, x - hw, y - hd, x + hw, y + hd, 0, 7, STONE_WARM_D, 1);
    prism(c, P, z, x - hw + 1, y - hd + 1, x + hw - 1, y + hd - 1, 7, 33, wall, 0);
    timberFrame(e, x - hw + 1, y - hd + 1, x + hw - 1, y + hd - 1, 40);
    // дверь на южной грани со ступенькой и фонариком
    faceL(e, x - hw, x + hw, y + hd - 0.5, 0.4, 0.6, 7, 30, "#6b3a22");
    {
      const q = P(x + hw * 0.18, y + hd - 0.5);
      c.fillStyle = GOLD;
      c.beginPath();
      c.arc(q.X + 3 * z, q.Y - 19 * z, 1.2 * z, 0, Math.PI * 2);
      c.fill();
    }
    windowL(e, x - hw, x + hw, y + hd - 0.5, 0.12, 0.28, 18, 31);
    windowL(e, x - hw, x + hw, y + hd - 0.5, 0.72, 0.88, 18, 31);
    windowR(e, x + hw - 0.5, y - hd, y + hd, 0.36, 0.64, 18, 31);
    // цветочный ящик под окном
    faceL(e, x - hw, x + hw, y + hd + 0.5, 0.1, 0.3, 13, 18, "#8a5a34");
    for (let k = 0; k < 4; k++) {
      const q = P(x - hw + (hw * 2) * (0.12 + k * 0.05), y + hd + 1);
      c.fillStyle = ["#e8625a", "#f0c84a", "#f2a6b4", "#e8625a"][k];
      c.beginPath();
      c.arc(q.X, q.Y - 19.5 * z, 1.7 * z, 0, Math.PI * 2);
      c.fill();
    }
    // насест у двери: жердь на двух столбиках
    const q1 = P(x - hw - 10, y + hd - 6);
    const q2 = P(x - hw - 10, y + hd - 24);
    c.strokeStyle = "#7a5230";
    c.lineWidth = 2.2 * z;
    c.beginPath();
    c.moveTo(q1.X, q1.Y);
    c.lineTo(q1.X, q1.Y - 14 * z);
    c.moveTo(q2.X, q2.Y);
    c.lineTo(q2.X, q2.Y - 14 * z);
    c.moveTo(q1.X, q1.Y - 13 * z);
    c.lineTo(q2.X, q2.Y - 13 * z);
    c.stroke();
    // крыша и труба
    gable(e, x - hw, y - hd, x + hw, y + hd, 40, 26, 6, roof);
    const ch = P(x + 18, y - 6);
    prism(c, P, z, x + 14, y - 10, x + 24, y, 46, 22, STONE_WARM_D, 2);
    chimneySmoke(e, ch.X, ch.Y - 72 * z, i);
    // ночью свет из окон: тёплый круг у стены
    if (e.night > 0.25) {
      const a = P(x, y + hd);
      glow(e, a.X, a.Y - 16 * z, 80, 0.9);
    }
  }, 14);
}

function coopPiece(i: number): Piece {
  const [x, y] = HEN_COOPS[i];
  const hw = COOP_HALF.x - 4;
  const hd = COOP_HALF.y - 4;
  const roof = ROOFS[i === 0 ? 2 : i === 1 ? 1 : 0];
  return mk(x, y, 90, (e) => {
    const { c, P, z, now, world } = e;
    const p = P(x, y);
    ell(c, p.X + 4 * z, p.Y + 4 * z, 40 * z, 13 * z, "rgba(40,24,8,0.24)");
    const bad = i === 0 && broken(e, 0);
    prism(c, P, z, x - hw, y - hd, x + hw, y + hd, 0, 22, PLANK, 5);
    // лаз для курочек с пандусом и насест-жердь
    faceL(e, x - hw, x + hw, y + hd + 0.5, 0.2, 0.36, 2, 12, "#2a1d14");
    const r0 = P(x - hw + hw * 2 * 0.28, y + hd + 0.5);
    const r1 = P(x - hw + hw * 2 * 0.28 + 8, y + hd + 16);
    c.strokeStyle = "#9b6a38";
    c.lineWidth = 5 * z;
    c.beginPath();
    c.moveTo(r0.X, r0.Y - 3 * z);
    c.lineTo(r1.X, r1.Y);
    c.stroke();
    c.strokeStyle = "#6b4526";
    c.lineWidth = 1.2 * z;
    for (let k = 1; k <= 3; k++) {
      const q = mid({ X: r0.X, Y: r0.Y - 3 * z }, r1, k / 4);
      c.beginPath();
      c.moveTo(q.X - 2.5 * z, q.Y);
      c.lineTo(q.X + 2.5 * z, q.Y);
      c.stroke();
    }
    windowL(e, x - hw, x + hw, y + hd + 0.5, 0.58, 0.8, 10, 18);
    // выносной насест
    const a = P(x + hw + 12, y + hd - 4);
    const b = P(x + hw + 12, y - hd + 4);
    c.strokeStyle = "#7a5230";
    c.lineWidth = 2.2 * z;
    c.beginPath();
    c.moveTo(a.X, a.Y);
    c.lineTo(a.X, a.Y - 15 * z);
    c.moveTo(b.X, b.Y);
    c.lineTo(b.X, b.Y - 15 * z);
    c.moveTo(a.X, a.Y - 14 * z);
    c.lineTo(b.X, b.Y - 14 * z);
    c.stroke();
    // солома у входа
    c.strokeStyle = "rgba(214,176,70,0.9)";
    c.lineWidth = 1.2 * z;
    for (let k = 0; k < 9; k++) {
      c.beginPath();
      c.moveTo(r1.X - 8 * z + k * 2.2 * z, r1.Y + 2 * z);
      c.lineTo(r1.X - 5 * z + k * 2.2 * z, r1.Y - 2 * z + (k % 2) * 1.5 * z);
      c.stroke();
    }
    if (bad) {
      // обвалившаяся крыша: покосившийся скат с дырой, доски на земле
      gable(e, x - hw, y - hd, x + hw, y + hd, 22, 18, 4, roof, 6);
      const hole = lift(P(x + 4, y + 2), 34, z);
      c.fillStyle = "#2a1d14";
      c.beginPath();
      c.ellipse(hole.X, hole.Y, 9 * z, 4.4 * z, -0.2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#a8743f";
      c.lineWidth = 3 * z;
      const g0 = P(x - hw - 4, y + hd + 8);
      const g1 = P(x - hw + 24, y + hd + 18);
      c.beginPath();
      c.moveTo(g0.X, g0.Y);
      c.lineTo(g1.X, g1.Y - 3 * z);
      c.moveTo(g0.X + 6 * z, g0.Y + 4 * z);
      c.lineTo(g1.X + 10 * z, g1.Y + 3 * z);
      c.stroke();
      // дымок-пыль из дыры
      for (let k = 0; k < 2; k++) {
        const ph = ((now / 2600 + k / 2) % 1 + 1) % 1;
        c.fillStyle = `rgba(200,180,140,${0.4 * Math.sin(ph * Math.PI)})`;
        c.beginPath();
        c.arc(hole.X + (Math.sin(ph * 6) * 4) * z, hole.Y - ph * 20 * z, (2 + ph * 3) * z, 0, Math.PI * 2);
        c.fill();
      }
    } else gable(e, x - hw, y - hd, x + hw, y + hd, 22, 18, 4, roof);
    if (i === 0) repairFx(e, 0, p.X, p.Y);
    void world;
    if (e.night > 0.25 && !bad) {
      const q = P(x, y + hd);
      glow(e, q.X, q.Y - 12 * z, 60, 0.7);
    }
  });
}

// ---------------------------------------------------------------------------------------------- поля, загоны, заборы

function fieldPiece(i: number): Piece {
  const f = HEN_FIELDS[i];
  const cx = (f.x0 + f.x1) / 2;
  const cy = (f.y0 + f.y1) / 2;
  const piece = mk(cx, cy, 120, (e) => {
    const { c, P, z, now } = e;
    // колосья рядами: при порывах ветра волна идёт по полю (фаза зависит от координат)
    for (let y = f.y0 + 8; y < f.y1; y += 11) {
      for (let x = f.x0 + 6; x < f.x1; x += 9) {
        const wave = Math.sin(now / 650 + x * 0.045 + y * 0.03) * 2.6 + Math.sin(now / 1900 + y * 0.02) * 1.4;
        const p = P(x + (y % 3), y);
        const tx = p.X + wave * z;
        const ty = p.Y - 21 * z;
        c.strokeStyle = "#c9a43c";
        c.lineWidth = 1.2 * z;
        c.beginPath();
        c.moveTo(p.X, p.Y);
        c.quadraticCurveTo(p.X + wave * 0.3 * z, p.Y - 11 * z, tx, ty);
        c.stroke();
        c.fillStyle = "#ecc65a";
        c.beginPath();
        c.ellipse(tx + wave * 0.15 * z, ty - 3 * z, 1.7 * z, 4 * z, wave * 0.05, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "rgba(240,214,120,0.9)";
        c.lineWidth = 0.7 * z;
        c.beginPath();
        c.moveTo(tx, ty - 6 * z);
        c.lineTo(tx + 1 * z, ty - 10 * z);
        c.moveTo(tx - 1 * z, ty - 5 * z);
        c.lineTo(tx - 2 * z, ty - 9 * z);
        c.stroke();
      }
    }
  });
  const halfX = (f.x1 - f.x0 + f.y1 - f.y0) * ISO_X / 2;
  const halfY = (f.x1 - f.x0 + f.y1 - f.y0) * ISO_Y / 2;
  return { ...piece, raster: [-halfX - 8, -halfY - 36, halfX + 8, halfY + 4], rasterPeriod: 125 };
}

function wickerRun(x0: number, y0: number, x1: number, y1: number, h = 15): Piece {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return mk(cx, cy, 60 + Math.hypot(x1 - x0, y1 - y0), (e) => {
    const { c, P, z } = e;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(2, Math.round(len / 13));
    const a = P(x0, y0);
    const b = P(x1, y1);
    c.lineCap = "round";
    // плетёные жерди: две волнистые ленты
    for (const k of [0.32, 0.7]) {
      c.strokeStyle = k < 0.5 ? "#c79a52" : "#b78442";
      c.lineWidth = 2.3 * z;
      c.beginPath();
      for (let i = 0; i <= n * 3; i++) {
        const t = i / (n * 3);
        const q = mid(a, b, t);
        const yy = q.Y - h * k * z + Math.sin(t * n * Math.PI * 2 + (k > 0.5 ? Math.PI : 0)) * 1.6 * z;
        if (i) c.lineTo(q.X, yy);
        else c.moveTo(q.X, yy);
      }
      c.stroke();
    }
    // колышки
    c.strokeStyle = "#7a5230";
    c.lineWidth = 2 * z;
    for (let i = 0; i <= n; i++) {
      const q = mid(a, b, i / n);
      c.beginPath();
      c.moveTo(q.X, q.Y);
      c.lineTo(q.X, q.Y - (h + 2) * z);
      c.stroke();
    }
  });
}

function penPieces(i: number): Piece[] {
  const p = HEN_PENS[i];
  const out = [wickerRun(p.x0, p.y0, p.x1, p.y0), wickerRun(p.x0, p.y0, p.x0, p.y1), wickerRun(p.x0, p.y1, p.x1, p.y1), wickerRun(p.x1, p.y0, p.x1, p.y1)];
  const cx = (p.x0 + p.x1) / 2;
  const cy = (p.y0 + p.y1) / 2;
  out.push(
    mk(cx, cy, 80, (e) => {
      const { c, P, z } = e;
      // кормушка и тюк сена
      prism(c, P, z, cx - 18, cy - 5, cx + 4, cy + 5, 0, 7, PLANK_D, 0);
      c.fillStyle = "#e8cf6a";
      const q = P(cx - 7, cy);
      for (let k = 0; k < 8; k++) c.fillRect(q.X - 10 * z + k * 2.4 * z, q.Y - 9 * z - (k % 3) * z, 1.8 * z, 3 * z);
      prism(c, P, z, cx + 16, cy - 12, cx + 34, cy + 2, 0, 11, { l: "#e3c25c", r: "#c4a040", t: "#f0d675", line: "rgba(120,90,20,0.45)" }, 2);
    }, 2),
  );
  return out;
}

// ---------------------------------------------------------------------------------------------- рынок, колодец, ворота

function stallPiece(i: number): Piece {
  const [x, y] = HEN_STALLS[i];
  const hw = STALL_HALF.x - 4;
  const hd = STALL_HALF.y - 4;
  const stripe = i % 2 ? ["#b8262c", "#f4e6c8"] : ["#d9a43a", "#f4e6c8"];
  return mk(x, y, 100, (e) => {
    const { c, P, z, now } = e;
    const p = P(x, y);
    ell(c, p.X + 3 * z, p.Y + 4 * z, 36 * z, 11 * z, "rgba(40,24,8,0.22)");
    for (const [dx, dy] of [[-hw, hd], [hw, hd], [-hw, -hd], [hw, -hd]] as const) post(c, P, z, x + dx, y + dy, 0, 34, 1.6, PLANK_D);
    // прилавок
    prism(c, P, z, x - hw, y - hd + 2, x + hw, y + hd - 2, 8, 10, PLANK, 1);
    // товар: яйца, кукуруза, яблоки, мешки зерна
    const top = P(x, y);
    const kind = i % 4;
    for (let k = 0; k < 7; k++) {
      const q = P(x - hw + 6 + k * ((hw * 2 - 12) / 6), y + ((k % 2) * 6 - 3));
      if (kind === 0) c.fillStyle = k % 2 ? "#f7f1df" : "#e4c89a";
      else if (kind === 1) c.fillStyle = k % 2 ? "#e8c04a" : "#d9a43a";
      else if (kind === 2) c.fillStyle = k % 2 ? "#c0352a" : "#d9552e";
      else c.fillStyle = k % 2 ? "#d8c08a" : "#c4a468";
      c.beginPath();
      c.ellipse(q.X, q.Y - 20 * z, (kind === 3 ? 3.4 : 2.4) * z, (kind === 0 ? 3 : 2.4) * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    // полосатый навес с фестонами и лёгким колыханием
    const sway = Math.sin(now / 900 + i) * 0.6 * z;
    const A = lift(P(x - hw - 4, y + hd + 5), 36, z);
    const B = lift(P(x + hw + 4, y + hd + 5), 36, z);
    const C = lift(P(x + hw + 4, y - hd - 3), 46, z);
    const D = lift(P(x - hw - 4, y - hd - 3), 46, z);
    const n = 6;
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      poly(c, [mid(A, B, t0), mid(A, B, t1), mid(D, C, t1), mid(D, C, t0)], stripe[k % 2]);
      // фестон
      const f0 = mid(A, B, t0);
      const f1 = mid(A, B, t1);
      c.fillStyle = stripe[k % 2];
      c.beginPath();
      c.moveTo(f0.X, f0.Y);
      c.quadraticCurveTo((f0.X + f1.X) / 2, f0.Y + 6 * z + sway, f1.X, f1.Y);
      c.closePath();
      c.fill();
    }
    // правый скат навеса виден как тёмная кромка
    poly(c, [B, lift(P(x + hw + 4, y - hd - 3), 36, z), C], "rgba(60,20,10,0.28)");
    // вывеска-курочка
    c.fillStyle = GOLD;
    c.beginPath();
    c.arc(top.X, top.Y - 52 * z, 3 * z, 0, Math.PI * 2);
    c.fill();
    if (e.night > 0.25) glow(e, top.X, top.Y - 30 * z, 70, 0.7);
    void kind;
  }, 6);
}

function wellPiece(): Piece {
  const [x, y] = HEN_WELL;
  return mk(x, y, 90, (e) => {
    const { c, P, z, now } = e;
    const p = P(x, y);
    const bad = broken(e, 2);
    ell(c, p.X + 3 * z, p.Y + 4 * z, 30 * z, 10 * z, "rgba(40,24,8,0.25)");
    // каменный сруб (восьмигранный из призм)
    prism(c, P, z, x - 17, y - 17, x + 17, y + 17, 0, 16, STONE_WARM, 3);
    prism(c, P, z, x - 12, y - 12, x + 12, y + 12, 16, 2, { l: "#2a3f52", r: "#1e3040", t: "#3f6a8a", line: "rgba(0,0,0,0)" });
    // вода: блик
    const sh = Math.sin(now / 500) * 0.5 + 0.5;
    const w = lift(P(x, y), 18, z);
    c.fillStyle = `rgba(150,200,230,${0.25 + sh * 0.25})`;
    c.beginPath();
    c.ellipse(w.X, w.Y, 9 * z, 3.6 * z, 0, 0, Math.PI * 2);
    c.fill();
    if (bad) {
      // сломанная крыша: один столб обломан, балки лежат на земле, трещины в камне
      post(c, P, z, x - 16, y + 16, 16, 30, 2.2, PLANK_D);
      post(c, P, z, x + 16, y + 16, 16, 12, 2.2, PLANK_D);
      c.strokeStyle = "#8a5a34";
      c.lineWidth = 4 * z;
      const a = P(x + 22, y + 22);
      const b = P(x + 40, y + 28);
      c.beginPath();
      c.moveTo(a.X, a.Y - 3 * z);
      c.lineTo(b.X, b.Y - 6 * z);
      c.stroke();
      const rf = P(x + 30, y + 34);
      poly(c, [{ X: rf.X - 16 * z, Y: rf.Y - 2 * z }, { X: rf.X + 12 * z, Y: rf.Y - 8 * z }, { X: rf.X + 18 * z, Y: rf.Y + 2 * z }, { X: rf.X - 8 * z, Y: rf.Y + 6 * z }], "#a8452c");
      c.strokeStyle = "rgba(40,24,10,0.7)";
      c.lineWidth = 1.3 * z;
      const cr = P(x - 8, y + 17);
      c.beginPath();
      c.moveTo(cr.X, cr.Y - 14 * z);
      c.lineTo(cr.X + 3 * z, cr.Y - 8 * z);
      c.lineTo(cr.X - 1 * z, cr.Y - 3 * z);
      c.stroke();
      // оборвавшееся ведро на земле
      const bk = P(x - 24, y + 26);
      c.fillStyle = "#8a5a34";
      c.fillRect(bk.X - 4 * z, bk.Y - 6 * z, 8 * z, 6 * z);
    } else {
      for (const [dx, dy] of [[-16, 16], [16, 16], [-16, -16], [16, -16]] as const) post(c, P, z, x + dx, y + dy, 16, 30, 2, PLANK_D);
      gable(e, x - 20, y - 20, x + 20, y + 20, 46, 16, 4, ROOFS[0]);
      // ворот с верёвкой и ведром
      const t = P(x, y);
      c.strokeStyle = "#5a3a1a";
      c.lineWidth = 2.4 * z;
      c.beginPath();
      c.moveTo(t.X - 14 * z, t.Y - 36 * z);
      c.lineTo(t.X + 14 * z, t.Y - 36 * z);
      c.stroke();
      const sw = Math.sin(now / 1100) * 1.2 * z;
      c.strokeStyle = "#c9b27a";
      c.lineWidth = 1.2 * z;
      c.beginPath();
      c.moveTo(t.X, t.Y - 36 * z);
      c.lineTo(t.X + sw, t.Y - 22 * z);
      c.stroke();
      c.fillStyle = "#8a5a34";
      c.fillRect(t.X + sw - 3.4 * z, t.Y - 22 * z, 6.8 * z, 6 * z);
    }
    repairFx(e, 2, p.X, p.Y);
  });
}

function gatePiece(): Piece {
  const [x, y] = HEN_GATE;
  return mk(x, y, 110, (e) => {
    const { c, P, z, now } = e;
    const bad = broken(e, 1);
    const p = P(x, y);
    // два столба по бокам дороги (дорога идёт по x, арка поперёк неё)
    const lo = y - 40;
    const hi = y + 40;
    ell(c, p.X, p.Y + 3 * z, 50 * z, 12 * z, "rgba(40,24,8,0.22)");
    prism(c, P, z, x - 7, lo - 6, x + 7, lo + 6, 0, 56, PLANK, 3);
    if (!bad) prism(c, P, z, x - 7, hi - 6, x + 7, hi + 6, 0, 56, PLANK, 3);
    else {
      // второй столб накренён и расколот
      prism(c, P, z, x - 7, hi - 6, x + 7, hi + 6, 0, 26, PLANK, 2);
      const a = lift(P(x, hi), 26, z);
      c.fillStyle = "#b0763d";
      c.beginPath();
      c.moveTo(a.X - 7 * z, a.Y);
      c.lineTo(a.X - 1 * z, a.Y - 8 * z);
      c.lineTo(a.X + 4 * z, a.Y - 2 * z);
      c.lineTo(a.X + 8 * z, a.Y - 10 * z);
      c.lineTo(a.X + 9 * z, a.Y);
      c.closePath();
      c.fill();
    }
    if (!bad) {
      // перекладина с красной черепичкой и вывеской золотой курочки
      prism(c, P, z, x - 8, lo - 7, x + 8, hi + 7, 56, 8, PLANK_D, 0);
      prism(c, P, z, x - 10, lo - 8, x + 10, hi + 8, 64, 3, { l: "#b8452c", r: "#8f3320", t: "#cc5a38", line: "rgba(60,15,8,0.3)" });
      const m = lift(P(x + 8.5, y), 58, z);
      c.fillStyle = "#f7e4a8";
      c.beginPath();
      c.ellipse(m.X, m.Y, 14 * z, 6 * z, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = GOLD;
      c.beginPath();
      c.ellipse(m.X, m.Y + 0.5 * z, 5.6 * z, 3.2 * z, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(m.X + 5 * z, m.Y - 2.6 * z, 2 * z, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#d9352b";
      c.fillRect(m.X + 4 * z, m.Y - 5.6 * z, 3 * z, 1.8 * z);
      // гирлянда флажков под перекладиной
      const A = lift(P(x + 9, lo), 55, z);
      const B = lift(P(x + 9, hi), 55, z);
      c.strokeStyle = "#6b4526";
      c.lineWidth = 1 * z;
      c.beginPath();
      c.moveTo(A.X, A.Y);
      c.quadraticCurveTo((A.X + B.X) / 2, (A.Y + B.Y) / 2 + 12 * z, B.X, B.Y);
      c.stroke();
      for (let k = 1; k < 8; k++) {
        const t = k / 8;
        const q = { X: A.X + (B.X - A.X) * t, Y: A.Y + (B.Y - A.Y) * t + Math.sin(t * Math.PI) * 11 * z };
        c.fillStyle = ["#b8262c", "#e8c050", "#f4e6c8", "#d9822b"][k % 4];
        c.beginPath();
        c.moveTo(q.X - 2.4 * z, q.Y);
        c.lineTo(q.X + 2.4 * z, q.Y);
        c.lineTo(q.X, q.Y + 6 * z + Math.sin(now / 400 + k) * 0.8 * z);
        c.closePath();
        c.fill();
      }
    } else {
      // упавшая перекладина лежит на земле разломанная, торчат доски
      c.strokeStyle = "#8a5a34";
      c.lineWidth = 5 * z;
      c.lineCap = "round";
      const a = P(x - 20, y - 18);
      const b = P(x + 10, y - 2);
      c.beginPath();
      c.moveTo(a.X, a.Y - 2 * z);
      c.lineTo(b.X, b.Y - 4 * z);
      c.stroke();
      const a2 = P(x + 16, y + 4);
      const b2 = P(x - 6, y + 22);
      c.beginPath();
      c.moveTo(a2.X, a2.Y - 3 * z);
      c.lineTo(b2.X, b2.Y - 2 * z);
      c.stroke();
      c.fillStyle = "#f7e4a8";
      c.save();
      const m = P(x - 6, y + 8);
      c.translate(m.X, m.Y - 3 * z);
      c.rotate(-0.4);
      c.fillRect(-9 * z, -3 * z, 18 * z, 6 * z);
      c.restore();
    }
    repairFx(e, 1, p.X, p.Y);
  });
}

// ---------------------------------------------------------------------------------------------- флаги, фонари, причал, декор

function lanternPiece(x: number, y: number, seed: number): Piece {
  return mk(x, y, 110, (e) => {
    const { c, P, z, now, night } = e;
    const p = P(x, y);
    ell(c, p.X, p.Y + 1 * z, 6 * z, 2.5 * z, "rgba(20,12,4,0.25)");
    post(c, P, z, x, y, 0, 32, 1.6, PLANK_D);
    c.strokeStyle = "#3a2a1a";
    c.lineWidth = 1.5 * z;
    c.beginPath();
    c.moveTo(p.X, p.Y - 31 * z);
    c.lineTo(p.X + 7 * z, p.Y - 31 * z);
    c.lineTo(p.X + 7 * z, p.Y - 28 * z);
    c.stroke();
    const lx = p.X + 7 * z;
    const ly = p.Y - 20 * z;
    const lit = night > 0.15;
    c.fillStyle = "#3a2a1a";
    c.fillRect(lx - 3.6 * z, ly - 9 * z, 7.2 * z, 2 * z);
    c.fillRect(lx - 3.6 * z, ly + 1 * z, 7.2 * z, 2 * z);
    c.fillStyle = lit ? "#ffd979" : "#9a8f6a";
    c.fillRect(lx - 2.6 * z, ly - 7 * z, 5.2 * z, 8 * z);
    c.fillStyle = "#b8262c";
    c.beginPath();
    c.moveTo(lx - 4.4 * z, ly - 9 * z);
    c.lineTo(lx, ly - 13 * z);
    c.lineTo(lx + 4.4 * z, ly - 9 * z);
    c.closePath();
    c.fill();
    if (lit) glow(e, lx, ly - 3 * z, 116, 0.9 + Math.sin(now / 300 + seed) * 0.04);
  });
}

function flagPolePiece(x: number, y: number, seed: number, tall: number): Piece {
  return mk(x, y, 90, (e) => {
    const { c, P, z } = e;
    const p = P(x, y);
    ell(c, p.X, p.Y + 1 * z, 6 * z, 2.5 * z, "rgba(20,12,4,0.25)");
    flagBanner(e, x, y, 0, tall, seed);
  });
}

/** Мачта на площади с гирляндами флажков к навесам прилавков. */
function maypolePiece(): Piece {
  const [x, y] = [HEN_PLAZA[0] + 2, HEN_PLAZA[1] + 2];
  return mk(x, y, 220, (e) => {
    const { c, P, z, now } = e;
    const p = P(x, y);
    const top = lift(p, 78, z);
    // гирлянды к навесам
    HEN_STALLS.forEach(([sx, sy], i) => {
      const q = lift(P(sx, sy), 46, z);
      c.strokeStyle = "#6b4526";
      c.lineWidth = 1 * z;
      c.beginPath();
      c.moveTo(top.X, top.Y);
      c.quadraticCurveTo((top.X + q.X) / 2, (top.Y + q.Y) / 2 + 16 * z, q.X, q.Y);
      c.stroke();
      const n = 7;
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const bx = top.X + (q.X - top.X) * t;
        const by = top.Y + (q.Y - top.Y) * t + Math.sin(t * Math.PI) * 14 * z;
        c.fillStyle = ["#b8262c", "#e8c050", "#f4e6c8", "#d9822b"][(k + i) % 4];
        c.beginPath();
        c.moveTo(bx - 2.4 * z, by);
        c.lineTo(bx + 2.4 * z, by);
        c.lineTo(bx, by + 6 * z + Math.sin(now / 420 + k + i) * 0.8 * z);
        c.closePath();
        c.fill();
      }
    });
    ell(c, p.X, p.Y + 1 * z, 8 * z, 3 * z, "rgba(20,12,4,0.25)");
    post(c, P, z, x, y, 0, 78, 2.2, PLANK_D);
    flagBanner(e, x, y, 70, 18, 7);
  }, 20);
}

function dockProp(kind: "crate" | "barrel" | "net" | "bale", x: number, y: number): Piece {
  return mk(x, y, 50, (e) => {
    const { c, P, z } = e;
    const p = P(x, y);
    ell(c, p.X + 2 * z, p.Y + 2 * z, 12 * z, 4 * z, "rgba(30,20,8,0.25)");
    if (kind === "crate") {
      prism(c, P, z, x - 8, y - 8, x + 8, y + 8, 0, 14, PLANK, 1);
    } else if (kind === "barrel") {
      c.fillStyle = "#8a5a34";
      c.beginPath();
      c.ellipse(p.X, p.Y - 8 * z, 7.5 * z, 10 * z, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#3a2a1a";
      c.lineWidth = 1.6 * z;
      for (const k of [-4, 4]) {
        c.beginPath();
        c.ellipse(p.X, p.Y - 8 * z + k * z, 7.4 * z, 2 * z, 0, 0, Math.PI);
        c.stroke();
      }
      c.fillStyle = "#a8743f";
      c.beginPath();
      c.ellipse(p.X, p.Y - 17 * z, 6.4 * z, 2.4 * z, 0, 0, Math.PI * 2);
      c.fill();
    } else if (kind === "net") {
      c.strokeStyle = "rgba(160,140,90,0.9)";
      c.lineWidth = 1 * z;
      for (let i = -3; i <= 3; i++) {
        c.beginPath();
        c.moveTo(p.X + i * 3 * z, p.Y - 14 * z);
        c.lineTo(p.X + i * 3.6 * z, p.Y);
        c.stroke();
      }
      for (let j = 1; j < 4; j++) {
        c.beginPath();
        c.moveTo(p.X - 10 * z, p.Y - j * 3.5 * z);
        c.lineTo(p.X + 10 * z, p.Y - j * 3.5 * z);
        c.stroke();
      }
      post(c, P, z, x - 10, y, 0, 18, 1.1, PLANK_D);
      post(c, P, z, x + 10, y, 0, 18, 1.1, PLANK_D);
    } else {
      prism(c, P, z, x - 9, y - 7, x + 9, y + 7, 0, 11, { l: "#e3c25c", r: "#c4a040", t: "#f0d675", line: "rgba(120,90,20,0.45)" }, 2);
    }
  });
}

function decorPiece(d: { kind: string; x: number; y: number; v: number }, idx: number): Piece {
  const { x, y, v } = d;
  switch (d.kind) {
    case "barrel":
      return dockProp("barrel", x, y);
    case "bale":
      return dockProp("bale", x, y);
    case "basket":
      return mk(x, y, 40, ({ c, P, z }) => {
        const p = P(x, y);
        ell(c, p.X + 1 * z, p.Y + 2 * z, 9 * z, 3 * z, "rgba(30,20,8,0.25)");
        c.fillStyle = "#c79a52";
        c.beginPath();
        c.moveTo(p.X - 8 * z, p.Y - 10 * z);
        c.lineTo(p.X + 8 * z, p.Y - 10 * z);
        c.lineTo(p.X + 6 * z, p.Y);
        c.lineTo(p.X - 6 * z, p.Y);
        c.closePath();
        c.fill();
        c.strokeStyle = "#8a6230";
        c.lineWidth = 1 * z;
        for (let k = 1; k < 4; k++) {
          c.beginPath();
          c.moveTo(p.X - 7 * z, p.Y - k * 2.5 * z);
          c.lineTo(p.X + 7 * z, p.Y - k * 2.5 * z);
          c.stroke();
        }
        c.fillStyle = v % 2 ? "#e8c04a" : "#f7f1df";
        for (let k = 0; k < 4; k++) {
          c.beginPath();
          c.arc(p.X - 5 * z + k * 3.4 * z, p.Y - 11 * z, 2.2 * z, 0, Math.PI * 2);
          c.fill();
        }
      });
    case "flowers":
      return mk(x, y, 40, ({ c, P, z, now }) => {
        const p = P(x, y);
        for (let k = 0; k < 6; k++) {
          const ox = ((k * 7 + v * 3) % 15) - 7;
          const oy = ((k * 5 + v * 4) % 9) - 4;
          const sw = Math.sin(now / 800 + k + idx) * 1.2 * z;
          c.strokeStyle = "#4f8a3a";
          c.lineWidth = 1.1 * z;
          c.beginPath();
          c.moveTo(p.X + ox * z, p.Y + oy * z);
          c.lineTo(p.X + ox * z + sw, p.Y + oy * z - 8 * z);
          c.stroke();
          c.fillStyle = ["#f0c84a", "#e8625a", "#f5f1e0", "#f2a6b4"][(k + v) % 4];
          c.beginPath();
          c.arc(p.X + ox * z + sw, p.Y + oy * z - 9 * z, 2.1 * z, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = "#d98a1a";
          c.beginPath();
          c.arc(p.X + ox * z + sw, p.Y + oy * z - 9 * z, 0.8 * z, 0, Math.PI * 2);
          c.fill();
        }
      });
    case "tree":
      return mk(x, y, 90, ({ c, P, z, now }) => {
        const p = P(x, y);
        const s = 0.9 + (v % 3) * 0.12;
        ell(c, p.X + 6 * z, p.Y + 3 * z, 20 * s * z, 7 * s * z, "rgba(30,24,8,0.26)");
        c.fillStyle = "#6b4526";
        c.fillRect(p.X - 2.6 * s * z, p.Y - 20 * s * z, 5.2 * s * z, 20 * s * z);
        const sway = Math.sin(now / 1900 + idx) * 1.2 * z;
        // яблоня: тёплая круглая крона (желтеющая листва) с красными яблоками
        for (const [dx, dy, r, col] of [[-9, -34, 11, "#8aa842"], [8, -33, 12, "#7e9c3c"], [0, -43, 13, "#9bb94c"], [-2, -30, 11, "#a6c254"]] as const) {
          c.fillStyle = col;
          c.beginPath();
          c.arc(p.X + (dx + sway * 0.4) * s * z, p.Y + dy * s * z, r * s * z, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = "#cf3a2a";
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.arc(p.X + (Math.cos(k * 2.1 + v) * 11 + sway * 0.4) * s * z, p.Y + (-34 + Math.sin(k * 1.7 + v) * 8) * s * z, 1.8 * s * z, 0, Math.PI * 2);
          c.fill();
        }
      });
    case "bush":
      return mk(x, y, 50, ({ c, P, z }) => {
        const p = P(x, y);
        ell(c, p.X + 3 * z, p.Y + 2 * z, 14 * z, 5 * z, "rgba(30,24,8,0.24)");
        for (const [dx, dy, r, col] of [[-6, -6, 7, "#7f9a3a"], [6, -6, 7, "#8aa842"], [0, -11, 8, "#98b64a"]] as const) {
          c.fillStyle = col;
          c.beginPath();
          c.arc(p.X + dx * z, p.Y + dy * z, r * z, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = v % 2 ? "#d9352b" : "#f0c84a";
        for (let k = 0; k < 4; k++) {
          c.beginPath();
          c.arc(p.X + (k - 1.5) * 4 * z, p.Y - (6 + (k % 2) * 4) * z, 1.3 * z, 0, Math.PI * 2);
          c.fill();
        }
      });
    case "scarecrow":
      return mk(x, y, 70, ({ c, P, z, now }) => {
        const p = P(x, y);
        ell(c, p.X + 2 * z, p.Y + 2 * z, 10 * z, 3.4 * z, "rgba(30,20,8,0.25)");
        c.strokeStyle = "#6b4526";
        c.lineWidth = 2.4 * z;
        c.beginPath();
        c.moveTo(p.X, p.Y);
        c.lineTo(p.X, p.Y - 34 * z);
        c.moveTo(p.X - 13 * z, p.Y - 26 * z);
        c.lineTo(p.X + 13 * z, p.Y - 26 * z);
        c.stroke();
        const sw = Math.sin(now / 700 + idx) * 1.6 * z;
        c.fillStyle = v ? "#b8262c" : "#4a7ab0";
        c.beginPath();
        c.moveTo(p.X - 6 * z, p.Y - 28 * z);
        c.lineTo(p.X + 6 * z, p.Y - 28 * z);
        c.lineTo(p.X + 7 * z + sw, p.Y - 12 * z);
        c.lineTo(p.X - 7 * z + sw, p.Y - 12 * z);
        c.closePath();
        c.fill();
        c.fillStyle = "#e3c25c";
        c.beginPath();
        c.arc(p.X, p.Y - 38 * z, 5 * z, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#6b4526";
        c.fillRect(p.X - 7 * z, p.Y - 42 * z, 14 * z, 2.4 * z);
        c.fillRect(p.X - 4 * z, p.Y - 50 * z, 8 * z, 8 * z);
      });
    default:
      // указатель
      return mk(x, y, 60, ({ c, P, z }) => {
        const p = P(x, y);
        ell(c, p.X + 1 * z, p.Y + 2 * z, 7 * z, 2.6 * z, "rgba(30,20,8,0.25)");
        c.strokeStyle = "#6b4526";
        c.lineWidth = 2.6 * z;
        c.beginPath();
        c.moveTo(p.X, p.Y);
        c.lineTo(p.X, p.Y - 28 * z);
        c.stroke();
        c.fillStyle = "#c79a52";
        c.beginPath();
        c.moveTo(p.X - 14 * z, p.Y - 26 * z);
        c.lineTo(p.X + 10 * z, p.Y - 26 * z);
        c.lineTo(p.X + 16 * z, p.Y - 22 * z);
        c.lineTo(p.X + 10 * z, p.Y - 18 * z);
        c.lineTo(p.X - 14 * z, p.Y - 18 * z);
        c.closePath();
        c.fill();
        c.fillStyle = GOLD;
        c.beginPath();
        c.arc(p.X - 6 * z, p.Y - 22 * z, 2.4 * z, 0, Math.PI * 2);
        c.fill();
      });
  }
}

let cache: Piece[] | null = null;

/** Все кусочки острова курочек (отсортированы по глубине). Рендер добавляет видимые в общий список. */
export function henPieces(): Piece[] {
  if (cache) return cache;
  const out: Piece[] = [castlePiece(), throne(), wellPiece(), gatePiece(), maypolePiece()];
  HEN_HOUSES.forEach((_, i) => out.push(housePiece(i)));
  HEN_COOPS.forEach((_, i) => out.push(coopPiece(i)));
  HEN_FIELDS.forEach((_, i) => out.push(fieldPiece(i)));
  HEN_PENS.forEach((_, i) => out.push(...penPieces(i)));
  HEN_STALLS.forEach((_, i) => out.push(stallPiece(i)));
  HEN_LANTERNS.forEach(([x, y], i) => out.push(lanternPiece(x, y, i)));
  HEN_FLAGPOLES.slice(0, 4).forEach(([x, y], i) => out.push(flagPolePiece(x, y, i * 1.7, 58)));
  HEN_WICKER.forEach(([a, b, c, d]) => out.push(wickerRun(a, b, c, d)));
  HEN_DOCK_PROPS.forEach((p) => out.push(dockProp(p.kind, p.x, p.y)));
  HEN_DECOR.forEach((d, i) => out.push(decorPiece(d, i)));
  out.sort((p, q) => p.d - q.d);
  cache = out;
  return out;
}

const SCREEN_X = (x: number, y: number) => (x - y) * ISO_X;

/** Вид одной курочки на кадр (то, что нужно рендеру: позиция, фаза, эмоция). */
export interface HenView {
  x: number;
  y: number;
  look: Parameters<typeof drawHen>[4];
  emote: number;
}

/**
 * Толпа курочек. Позиции - чистая функция (id, игровое время), здесь только сглаживание для кадра: испуг (бегут к укрытию при волках),
 * любопытство к ближайшей овечке (поворот и «?»), радость после передачи запасов королю. Ничего не отправляется по сети.
 */
export class HenCrowd {
  private fear = new Float32Array(HEN_COUNT);
  private lastNow = 0;
  private views: HenView[] = Array.from({ length: HEN_COUNT }, (_, i) => ({
    x: 0,
    y: 0,
    emote: -1,
    look: { skin: i, right: true, walk: 0, moving: false, peck: 0, sleeping: false, fear: 0, scale: 1, blink: false, joy: 0, now: 0 },
  }));
  private kingRight = false;

  /** Ближайшая овечка к точке (онлайн, живая, на земле) в пределах `max`. */
  private nearest(world: KingdomWorld, x: number, y: number, max: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bd = max;
    for (const p of world.players) {
      if (!p || !p.online || p.hp <= 0 || p.flying) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) [best, bd] = [p, d];
    }
    return best;
  }

  /** Обновить сглаживание (раз в кадр, пока остров виден). */
  update(world: KingdomWorld, now: number) {
    const dt = Math.min(0.2, Math.max(0, (now - this.lastNow) / 1000));
    this.lastNow = now;
    const panic = world.henPanic();
    const clock = world.clockMs(now);
    const joy = now - world.henGaveAt < 3500;
    for (let i = 0; i < HEN_COUNT; i++) {
      const target = panic ? 1 : 0;
      this.fear[i] += (target - this.fear[i]) * Math.min(1, dt * (panic ? 4 : 1.2));
      const f = this.fear[i];
      const pose = henPose(i, clock);
      const shelter = henShelter(i);
      const v = this.views[i];
      const x = pose.x + (shelter[0] - pose.x) * f;
      const y = pose.y + (shelter[1] - pose.y) * f;
      v.x = x;
      v.y = y;
      const L = v.look;
      let ang = pose.ang;
      let curious = false;
      if (!pose.sleeping && f < 0.2) {
        const n = this.nearest(world, x, y, 150);
        if (n) {
          ang = Math.atan2(n.y - y, n.x - x);
          curious = true;
        }
      }
      if (f > 0.2) ang = Math.atan2(shelter[1] - pose.y, shelter[0] - pose.x);
      L.right = Math.cos(ang) - Math.sin(ang) >= 0;
      L.sleeping = pose.sleeping && f < 0.3;
      L.moving = f > 0.2 || (pose.moving && !curious);
      L.walk = now / (f > 0.2 ? 70 : 170) + i * 1.7;
      L.peck = pose.pecking && !curious ? 0.5 + 0.5 * Math.sin(now / 160 + i) : 0;
      L.fear = f;
      L.scale = 0.92 + (i % 3) * 0.06;
      L.blink = Math.floor(now / 140 + i * 11) % 23 === 0;
      L.joy = joy && f < 0.3 && !pose.sleeping ? 1 : 0;
      L.now = now;
      v.emote = f > 0.4 ? EMOTE_FEAR : L.sleeping ? EMOTE_SLEEP : L.joy ? 9 : curious && Math.floor(now / 3000 + i) % 3 === 0 ? 11 : Math.floor(clock / 20000 + i * 3) % 9 === 0 && !pose.sleeping ? 0 : -1;
    }
    const k = this.nearest(world, HEN.king.x, HEN.king.y, 420);
    if (k) this.kingRight = SCREEN_X(k.x - HEN.king.x, k.y - HEN.king.y) >= 0;
  }

  view(i: number): HenView {
    return this.views[i];
  }

  drawHen(c: CanvasRenderingContext2D, i: number, X: number, Y: number, z: number, now: number) {
    const v = this.views[i];
    drawHen(c, X, Y, z, v.look);
    if (v.look.sleeping) drawSleepZ(c, X, Y - 14 * z, z, now, i);
    if (v.emote >= 0) drawEmote(c, v.emote, X, Y - 30 * z * v.look.scale, 26 * z, 0.95);
  }

  drawKing(c: CanvasRenderingContext2D, world: KingdomWorld, X: number, Y: number, z: number, now: number) {
    drawHenKing(c, X, Y, z, { right: this.kingRight, now, joy: now - world.henGaveAt < 3500 ? 1 : 0, alarm: world.henPanic() ? 1 : 0 });
  }
}

/** Рука помощи сверху: золотое сияние вокруг трона во время ночи и при радости короля (рисуется поверх в списке огней). */
export function throneGlow(e: PieceEnv) {
  const p = e.P(HEN.king.x, HEN.king.y);
  glow(e, p.X, p.Y - 28 * e.z, 140, 0.7);
}

export const henRng = rng;
