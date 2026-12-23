/**
 * Главы 23-24: лес с медвежьей пещерой и лисья крепость (стены, башни, ворота, клетки, трон). Всё рисуется на Canvas в том же 2.5D-стиле,
 * что и остров лисиц. Крупные предметы - «кусочки» с глубиной (x + y), которые рендер сортирует вместе с овечками и зверями.
 */
import { FORT, FOREST, RES_FOX } from "./kingdomMap";
import type { KingdomWorld } from "./kingdomWorld";

export type Proj = (x: number, y: number) => { X: number; Y: number };
type Pt = { X: number; Y: number };

/** Всё, что нужно кусочку для рисования (без аллокации объекта на каждый вызов - один общий, поля меняются). */
export interface PieceEnv {
  c: CanvasRenderingContext2D;
  P: Proj;
  z: number;
  world: KingdomWorld;
  now: number;
  night: number;
  /** 0 - ворота закрыты, 1 - открыты. */
  gate: number;
  W: number;
  H: number;
  lights: (() => void)[];
}

export interface Piece {
  /** Глубина x + y. */
  d: number;
  x: number;
  y: number;
  /** Глава, с которой кусочек виден, и территория, которая должна быть открыта. */
  ch: number;
  terr: number;
  /** Экранный запас для отсечения (в единицах до зума). */
  margin: number;
  draw: (e: PieceEnv) => void;
  raster?: readonly [left: number, top: number, right: number, bottom: number];
  sway?: boolean;
  rasterPeriod?: number;
}

export const STONE = { l: "#9b98a2", r: "#7b7882", t: "#b6b3bc", line: "rgba(40,36,50,0.28)" };
export const STONE_D = { l: "#8a8791", r: "#6b6873", t: "#a29fa9", line: "rgba(40,36,50,0.3)" };
export const WOOD = { l: "#8a5a34", r: "#6b4526", t: "#a8743f", line: "rgba(40,24,10,0.3)" };
const RED = "#c92a2a";
export const GOLD = "#e8c050";

export function poly(c: CanvasRenderingContext2D, pts: Pt[], fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(pts[0].X, pts[0].Y);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].X, pts[i].Y);
  c.closePath();
  c.fill();
}

function quad(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.lineTo(x2, y2);
  c.lineTo(x3, y3);
  c.closePath();
  c.fill();
}

export interface Cols {
  l: string;
  r: string;
  t: string;
  line: string;
}

/** Призма с осями по x и y: видны грани, смотрящие на +y (левая-нижняя) и на +x (правая-нижняя), и крышка. */
export function prism(c: CanvasRenderingContext2D, P: Proj, z: number, x0: number, y0: number, x1: number, y1: number, base: number, h: number, cols: Cols, courses = 0) {
  const a = P(x0, y1);
  const b = P(x1, y1);
  const d = P(x1, y0);
  const e = P(x0, y0);
  const lo = base * z;
  const hi = (base + h) * z;
  // без временных массивов и объектов: призма рисуется сотни раз за кадр на островах с крепостью и храмом
  quad(c, a.X, a.Y - lo, b.X, b.Y - lo, b.X, b.Y - hi, a.X, a.Y - hi, cols.l);
  quad(c, b.X, b.Y - lo, d.X, d.Y - lo, d.X, d.Y - hi, b.X, b.Y - hi, cols.r);
  quad(c, e.X, e.Y - hi, d.X, d.Y - hi, b.X, b.Y - hi, a.X, a.Y - hi, cols.t);
  if (courses > 0) {
    c.strokeStyle = cols.line;
    c.lineWidth = Math.max(0.6, z * 0.9);
    c.beginPath();
    for (let i = 1; i <= courses; i++) {
      const k = lo + ((hi - lo) * i) / (courses + 1);
      c.moveTo(a.X, a.Y - k);
      c.lineTo(b.X, b.Y - k);
      c.lineTo(d.X, d.Y - k);
    }
    c.stroke();
  }
}

/** Столб с кованой макушкой: тонкая призма. */
export function post(c: CanvasRenderingContext2D, P: Proj, z: number, x: number, y: number, base: number, h: number, w = 2.5, cols: Cols = WOOD) {
  prism(c, P, z, x - w, y - w, x + w, y + w, base, h, cols);
}

export function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

export function flame(c: CanvasRenderingContext2D, X: number, Y: number, z: number, now: number, seed: number, size = 1) {
  const f = 1 + Math.sin(now / 90 + seed * 3.1) * 0.12 + Math.sin(now / 47 + seed) * 0.08;
  const s = size * z * f;
  c.fillStyle = "#e8541a";
  c.beginPath();
  c.moveTo(X - 5 * s, Y);
  c.quadraticCurveTo(X - 6 * s, Y - 8 * s, X, Y - 17 * s);
  c.quadraticCurveTo(X + 6 * s, Y - 8 * s, X + 5 * s, Y);
  c.closePath();
  c.fill();
  c.fillStyle = "#ffb534";
  c.beginPath();
  c.moveTo(X - 3 * s, Y);
  c.quadraticCurveTo(X - 3.5 * s, Y - 6 * s, X, Y - 12 * s);
  c.quadraticCurveTo(X + 3.5 * s, Y - 6 * s, X + 3 * s, Y);
  c.closePath();
  c.fill();
  c.fillStyle = "#fff2a8";
  c.beginPath();
  c.ellipse(X, Y - 3 * s, 1.5 * s, 3 * s, 0, 0, Math.PI * 2);
  c.fill();
}

/** Тёплое пятно света: рисуется после затемнения ночи (список lights рендера). */
export function glow(e: PieceEnv, X: number, Y: number, r: number, k = 1) {
  if (e.night < 0.12) return;
  const { c, z, now } = e;
  const flick = 0.9 + Math.sin(now / 110 + X) * 0.06 + Math.sin(now / 53 + Y) * 0.04;
  e.lights.push(() => {
    const g = c.createRadialGradient(X, Y, 2, X, Y, r * z);
    g.addColorStop(0, `rgba(255,190,90,${0.5 * e.night * k * flick})`);
    g.addColorStop(1, "rgba(255,170,70,0)");
    c.fillStyle = g;
    c.fillRect(X - r * z, Y - r * z, r * 2 * z, r * 2 * z);
  });
}

export function torch(e: PieceEnv, x: number, y: number, seed: number) {
  const { c, P, z, now } = e;
  const p = P(x, y);
  ell(c, p.X, p.Y + 1 * z, 6 * z, 2.5 * z, "rgba(20,20,20,0.25)");
  post(c, P, z, x, y, 0, 26, 1.6);
  ell(c, p.X, p.Y - 26 * z, 4 * z, 2 * z, "#3a2a1c");
  flame(c, p.X, p.Y - 27 * z, z, now, seed, 0.9);
  glow(e, p.X, p.Y - 30 * z, 90, 1);
}

function brazier(e: PieceEnv, x: number, y: number, seed: number) {
  const { c, P, z, now } = e;
  const p = P(x, y);
  ell(c, p.X, p.Y + 1 * z, 14 * z, 5 * z, "rgba(20,20,20,0.28)");
  c.fillStyle = "#3b3640";
  c.beginPath();
  c.moveTo(p.X - 11 * z, p.Y - 22 * z);
  c.lineTo(p.X + 11 * z, p.Y - 22 * z);
  c.lineTo(p.X + 6 * z, p.Y - 12 * z);
  c.lineTo(p.X - 6 * z, p.Y - 12 * z);
  c.closePath();
  c.fill();
  c.strokeStyle = "#2a262e";
  c.lineWidth = 2.5 * z;
  c.beginPath();
  c.moveTo(p.X - 5 * z, p.Y - 12 * z);
  c.lineTo(p.X - 8 * z, p.Y);
  c.moveTo(p.X + 5 * z, p.Y - 12 * z);
  c.lineTo(p.X + 8 * z, p.Y);
  c.moveTo(p.X, p.Y - 12 * z);
  c.lineTo(p.X, p.Y);
  c.stroke();
  ell(c, p.X, p.Y - 22 * z, 11 * z, 3.5 * z, "#1f1b22");
  flame(c, p.X - 4 * z, p.Y - 22 * z, z, now, seed, 1.1);
  flame(c, p.X + 4 * z, p.Y - 22 * z, z, now, seed + 2, 0.9);
  glow(e, p.X, p.Y - 28 * z, 130, 1.1);
}

function flagPole(e: PieceEnv, x: number, y: number, base: number, h: number, seed: number) {
  const { c, P, z, now } = e;
  const p = P(x, y);
  c.strokeStyle = "#3b2a1a";
  c.lineWidth = 2 * z;
  c.beginPath();
  c.moveTo(p.X, p.Y - base * z);
  c.lineTo(p.X, p.Y - (base + h) * z);
  c.stroke();
  const top = p.Y - (base + h) * z;
  const w = Math.sin(now / 260 + seed) * 3 * z;
  const w2 = Math.sin(now / 260 + seed + 1.4) * 3 * z;
  c.fillStyle = RED;
  c.beginPath();
  c.moveTo(p.X, top);
  c.quadraticCurveTo(p.X + 14 * z, top + 1 * z + w, p.X + 30 * z, top + 4 * z + w2);
  c.lineTo(p.X + 26 * z, top + 11 * z + w2);
  c.quadraticCurveTo(p.X + 14 * z, top + 14 * z + w, p.X, top + 18 * z);
  c.closePath();
  c.fill();
  c.fillStyle = GOLD;
  c.beginPath();
  c.arc(p.X + 11 * z, top + 9 * z + w * 0.6, 3 * z, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = GOLD;
  c.beginPath();
  c.arc(p.X, top - 1 * z, 1.8 * z, 0, Math.PI * 2);
  c.fill();
}

/** Зубцы на верху стены (только с передних граней, чтобы не дробить кадр). */
function merlonsX(c: CanvasRenderingContext2D, P: Proj, z: number, x0: number, x1: number, y: number, base: number, cols: Cols) {
  for (let x = x0 + 5; x < x1 - 3; x += 15) prism(c, P, z, x, y - 2, Math.min(x + 8, x1), y + 3, base, 6, cols);
}
function merlonsY(c: CanvasRenderingContext2D, P: Proj, z: number, y0: number, y1: number, x: number, base: number, cols: Cols) {
  for (let y = y0 + 5; y < y1 - 3; y += 15) prism(c, P, z, x - 2, y, x + 3, Math.min(y + 8, y1), base, 6, cols);
}

const WALL_H = 34;
const WALL_T = 10;

function wallPiece(x0: number, y0: number, x1: number, y1: number, horizontal: boolean): Piece {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return {
    d: cx + cy,
    x: cx,
    y: cy,
    ch: 24,
    terr: FORT.territory,
    margin: 70,
    draw: (e) => {
      const { c, P, z } = e;
      prism(c, P, z, x0, y0, x1, y1, 0, WALL_H, STONE, 3);
      if (horizontal) merlonsX(c, P, z, x0, x1, y1 - 3, WALL_H, STONE_D);
      else merlonsY(c, P, z, y0, y1, x1 - 3, WALL_H, STONE_D);
    },
  };
}

function towerPiece(x: number, y: number, h: number, seed: number, flag = true): Piece {
  return {
    d: x + y + 3,
    x,
    y,
    ch: 24,
    terr: FORT.territory,
    margin: 130,
    draw: (e) => {
      const { c, P, z, night } = e;
      const p = P(x, y);
      ell(c, p.X + 6 * z, p.Y + 3 * z, 34 * z, 13 * z, "rgba(20,20,30,0.25)");
      prism(c, P, z, x - 20, y - 20, x + 20, y + 20, 0, h, STONE, 4);
      // пояс и бойницы
      prism(c, P, z, x - 22, y - 22, x + 22, y + 22, h - 2, 5, STONE_D);
      for (let k = -1; k <= 1; k += 2) {
        prism(c, P, z, x + k * 11 - 3, y - 20, x + k * 11 + 3, y + 21, h + 3, 7, STONE_D);
      }
      prism(c, P, z, x - 20, y - 3, x + 21, y + 3, h + 3, 7, STONE_D);
      // бойница-окно
      const w = P(x - 5, y + 20.5);
      c.fillStyle = night > 0.3 ? "#ffd070" : "#2a2530";
      c.fillRect(w.X, w.Y - (h * 0.55 + 12) * z, 9 * z, 14 * z);
      if (night > 0.3) glow(e, w.X + 4 * z, w.Y - (h * 0.55 + 4) * z, 60, 0.7);
      if (flag) flagPole(e, x, y, h + 8, 30, seed);
    },
  };
}

/** Брёвна ворот: створки на петлях, k - раскрытость. */
function gateDoors(e: PieceEnv) {
  const { c, P, z } = e;
  const G = FORT.gate;
  const hl = G.x - G.half;
  const hr = G.x + G.half;
  const y = G.y;
  const k = e.gate;
  const L = G.half;
  const th = k * Math.PI * 0.46;
  const H = 40;
  // арка-перекладина над проёмом
  const door = (hx: number, dir: number) => {
    const ex = hx + dir * L * Math.cos(th);
    const ey = y + L * Math.sin(th);
    const a = P(hx, y);
    const b = P(ex, ey);
    const hz = H * z;
    // доски
    const planks = 6;
    for (let i = 0; i < planks; i++) {
      const t0 = i / planks;
      const t1 = (i + 1) / planks;
      const p0 = { X: a.X + (b.X - a.X) * t0, Y: a.Y + (b.Y - a.Y) * t0 };
      const p1 = { X: a.X + (b.X - a.X) * t1, Y: a.Y + (b.Y - a.Y) * t1 };
      poly(c, [p0, p1, { X: p1.X, Y: p1.Y - hz }, { X: p0.X, Y: p0.Y - hz }], i % 2 ? "#7a4f2a" : "#8a5a34");
    }
    c.strokeStyle = "#2f2a2f";
    c.lineWidth = 2.2 * z;
    for (const f of [0.22, 0.7]) {
      c.beginPath();
      c.moveTo(a.X, a.Y - hz * f);
      c.lineTo(b.X, b.Y - hz * f);
      c.stroke();
    }
    c.fillStyle = "#3b3640";
    c.beginPath();
    c.arc(a.X + (b.X - a.X) * 0.9, a.Y + (b.Y - a.Y) * 0.9 - hz * 0.5, 1.8 * z, 0, Math.PI * 2);
    c.fill();
  };
  door(hl, 1);
  door(hr, -1);
}

function gatePiece(): Piece {
  const G = FORT.gate;
  return {
    d: G.x + G.y + 6,
    x: G.x,
    y: G.y,
    ch: 24,
    terr: FORT.territory,
    margin: 120,
    draw: (e) => {
      const { c, P, z } = e;
      const p = P(G.x, G.y);
      ell(c, p.X, p.Y + 2 * z, G.half * 1.1 * z, 9 * z, "rgba(20,15,10,0.22)");
      // притолока (над створками) и красные полотнища
      gateDoors(e);
      prism(c, P, z, G.x - G.half - 2, G.y - 8, G.x + G.half + 2, G.y + 8, 42, 9, STONE_D, 0);
      prism(c, P, z, G.x - G.half - 2, G.y - 8, G.x + G.half + 2, G.y + 8, 51, 5, STONE, 0);
      const bx = P(G.x - 14, G.y + 8.5);
      c.fillStyle = RED;
      c.fillRect(bx.X, bx.Y - 50 * z, 28 * z, 9 * z);
      c.fillStyle = GOLD;
      c.fillRect(bx.X, bx.Y - 42 * z, 28 * z, 1.6 * z);
      c.beginPath();
      c.arc(bx.X + 14 * z, bx.Y - 46 * z, 2.6 * z, 0, Math.PI * 2);
      c.fill();
    },
  };
}

function entryLintel(): Piece {
  // вход с моста (север): арка между двумя сторожевыми башнями
  const cx = 1500;
  const y = 4238;
  return {
    d: cx + y + 5,
    x: cx,
    y,
    ch: 24,
    terr: FORT.territory,
    margin: 100,
    draw: (e) => {
      const { c, P, z } = e;
      prism(c, P, z, cx - 48, y - 8, cx + 48, y + 8, 44, 9, STONE_D);
      prism(c, P, z, cx - 48, y - 8, cx + 48, y + 8, 53, 5, STONE);
      const bx = P(cx - 20, y + 8.5);
      c.fillStyle = RED;
      c.beginPath();
      c.moveTo(bx.X, bx.Y - 52 * z);
      c.lineTo(bx.X + 40 * z, bx.Y - 52 * z);
      c.lineTo(bx.X + 40 * z, bx.Y - 30 * z);
      c.lineTo(bx.X + 20 * z, bx.Y - 24 * z);
      c.lineTo(bx.X, bx.Y - 30 * z);
      c.closePath();
      c.fill();
      c.fillStyle = GOLD;
      c.beginPath();
      c.arc(bx.X + 20 * z, bx.Y - 42 * z, 4 * z, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = RED;
      c.beginPath();
      c.arc(bx.X + 20 * z, bx.Y - 42 * z, 2 * z, 0, Math.PI * 2);
      c.fill();
    },
  };
}

function hay(x: number, y: number): Piece {
  return {
    d: x + y,
    x,
    y,
    ch: 24,
    terr: FORT.territory,
    margin: 40,
    draw: ({ c, P, z }) => {
      const p = P(x, y);
      ell(c, p.X, p.Y + 1 * z, 22 * z, 8 * z, "rgba(30,25,10,0.22)");
      c.fillStyle = "#c9a73e";
      c.beginPath();
      c.ellipse(p.X, p.Y - 9 * z, 17 * z, 10 * z, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#dbbd55";
      c.beginPath();
      c.ellipse(p.X - 2 * z, p.Y - 12 * z, 14 * z, 7 * z, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(110,80,20,0.5)";
      c.lineWidth = 1.4 * z;
      for (const dx of [-6, 0, 6]) {
        c.beginPath();
        c.moveTo(p.X + dx * z, p.Y - 17 * z);
        c.lineTo(p.X + dx * z + 2 * z, p.Y - 2 * z);
        c.stroke();
      }
    },
  };
}

function crate(x: number, y: number, s = 12): Piece {
  return {
    d: x + y,
    x,
    y,
    ch: 24,
    terr: FORT.territory,
    margin: 40,
    draw: ({ c, P, z }) => {
      const p = P(x, y);
      ell(c, p.X, p.Y + 2 * z, 16 * z, 6 * z, "rgba(20,15,10,0.22)");
      prism(c, P, z, x - s, y - s, x + s, y + s, 0, s * 1.5, WOOD, 1);
      c.strokeStyle = "rgba(40,24,10,0.55)";
      c.lineWidth = 1.4 * z;
      const a = P(x - s, y + s);
      const b = P(x + s, y + s);
      c.beginPath();
      c.moveTo(a.X, a.Y);
      c.lineTo(b.X, b.Y - s * 1.5 * z);
      c.stroke();
    },
  };
}

function barrel(x: number, y: number): Piece {
  return {
    d: x + y,
    x,
    y,
    ch: 24,
    terr: FORT.territory,
    margin: 40,
    draw: ({ c, P, z }) => {
      const p = P(x, y);
      ell(c, p.X, p.Y + 2 * z, 12 * z, 5 * z, "rgba(20,15,10,0.22)");
      c.fillStyle = "#7a4f2a";
      c.beginPath();
      c.moveTo(p.X - 8 * z, p.Y);
      c.quadraticCurveTo(p.X - 11 * z, p.Y - 10 * z, p.X - 8 * z, p.Y - 20 * z);
      c.lineTo(p.X + 8 * z, p.Y - 20 * z);
      c.quadraticCurveTo(p.X + 11 * z, p.Y - 10 * z, p.X + 8 * z, p.Y);
      c.closePath();
      c.fill();
      ell(c, p.X, p.Y - 20 * z, 8 * z, 3 * z, "#9b6a3a");
      c.strokeStyle = "#3b3640";
      c.lineWidth = 1.8 * z;
      for (const f of [5, 14]) {
        c.beginPath();
        c.moveTo(p.X - 9.5 * z, p.Y - f * z);
        c.lineTo(p.X + 9.5 * z, p.Y - f * z);
        c.stroke();
      }
    },
  };
}

function rack(x: number, y: number): Piece {
  return {
    d: x + y,
    x,
    y,
    ch: 24,
    terr: FORT.territory,
    margin: 60,
    draw: ({ c, P, z }) => {
      const p = P(x, y);
      ell(c, p.X, p.Y + 2 * z, 24 * z, 7 * z, "rgba(20,15,10,0.2)");
      post(c, P, z, x - 18, y, 0, 24, 1.8);
      post(c, P, z, x + 18, y, 0, 24, 1.8);
      c.strokeStyle = "#6b4526";
      c.lineWidth = 2.5 * z;
      const a = P(x - 18, y);
      const b = P(x + 18, y);
      c.beginPath();
      c.moveTo(a.X, a.Y - 16 * z);
      c.lineTo(b.X, b.Y - 16 * z);
      c.stroke();
      // копья
      for (let i = 0; i < 4; i++) {
        const q = P(x - 12 + i * 8, y);
        c.strokeStyle = "#7a5230";
        c.lineWidth = 1.8 * z;
        c.beginPath();
        c.moveTo(q.X, q.Y - 4 * z);
        c.lineTo(q.X + 3 * z, q.Y - 40 * z);
        c.stroke();
        c.fillStyle = "#c8ccd4";
        c.beginPath();
        c.moveTo(q.X + 3 * z, q.Y - 48 * z);
        c.lineTo(q.X + 0.5 * z, q.Y - 39 * z);
        c.lineTo(q.X + 5.5 * z, q.Y - 39 * z);
        c.closePath();
        c.fill();
      }
    },
  };
}

function banner(x: number, y: number, seed: number): Piece {
  return {
    d: x + y + 1,
    x,
    y,
    ch: 24,
    terr: FORT.territory,
    margin: 80,
    draw: (e) => {
      const { c, P, z, now } = e;
      const p = P(x, y);
      ell(c, p.X, p.Y + 1 * z, 8 * z, 3 * z, "rgba(20,15,10,0.22)");
      post(c, P, z, x, y, 0, 78, 1.6);
      const w = Math.sin(now / 420 + seed) * 2 * z;
      c.fillStyle = RED;
      c.beginPath();
      c.moveTo(p.X - 12 * z, p.Y - 76 * z);
      c.lineTo(p.X + 12 * z, p.Y - 76 * z + w * 0.4);
      c.lineTo(p.X + 12 * z + w, p.Y - 32 * z);
      c.lineTo(p.X + w, p.Y - 24 * z);
      c.lineTo(p.X - 12 * z + w, p.Y - 32 * z);
      c.closePath();
      c.fill();
      c.fillStyle = GOLD;
      c.fillRect(p.X - 12 * z, p.Y - 76 * z, 24 * z, 2.5 * z);
      c.beginPath();
      c.arc(p.X + w * 0.5, p.Y - 55 * z, 5 * z, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = RED;
      c.beginPath();
      c.arc(p.X + w * 0.5, p.Y - 55 * z, 2.4 * z, 0, Math.PI * 2);
      c.fill();
    },
  };
}

function dais(): Piece {
  const x = FORT.arena.x;
  const y = FORT.arena.y + 78;
  return {
    d: x + y,
    x,
    y,
    ch: 24,
    terr: FORT.territory,
    margin: 140,
    draw: (e) => {
      const { c, P, z } = e;
      const p = P(x, y);
      ell(c, p.X + 4 * z, p.Y + 4 * z, 78 * z, 26 * z, "rgba(20,15,25,0.26)");
      prism(c, P, z, x - 60, y - 26, x + 60, y + 26, 0, 9, STONE_D, 1);
      prism(c, P, z, x - 40, y - 18, x + 40, y + 18, 9, 9, STONE, 1);
      // ковёр на ступенях
      const a = P(x - 14, y + 26);
      const b = P(x + 14, y + 26);
      c.fillStyle = RED;
      c.beginPath();
      c.moveTo(a.X, a.Y);
      c.lineTo(b.X, b.Y);
      c.lineTo(b.X, b.Y - 9 * z);
      c.lineTo(a.X, a.Y - 9 * z);
      c.closePath();
      c.fill();
      // трон: золотая спинка с красной подушкой
      const t = P(x, y + 4);
      const top = t.Y - 18 * z;
      c.fillStyle = "#7a5a1c";
      c.fillRect(t.X - 14 * z, top - 40 * z, 28 * z, 40 * z);
      c.fillStyle = GOLD;
      c.beginPath();
      c.moveTo(t.X - 14 * z, top - 40 * z);
      c.lineTo(t.X - 14 * z, top - 52 * z);
      c.lineTo(t.X - 7 * z, top - 44 * z);
      c.lineTo(t.X, top - 56 * z);
      c.lineTo(t.X + 7 * z, top - 44 * z);
      c.lineTo(t.X + 14 * z, top - 52 * z);
      c.lineTo(t.X + 14 * z, top - 40 * z);
      c.closePath();
      c.fill();
      c.fillStyle = RED;
      c.fillRect(t.X - 11 * z, top - 34 * z, 22 * z, 26 * z);
      c.fillStyle = GOLD;
      c.fillRect(t.X - 15 * z, top - 8 * z, 30 * z, 8 * z);
      c.fillStyle = RED;
      c.fillRect(t.X - 12 * z, top - 8 * z, 24 * z, 5 * z);
    },
  };
}

function log(x: number, y: number, claws: boolean): Piece {
  return {
    d: x + y,
    x,
    y,
    ch: 23,
    terr: FOREST.territory,
    margin: 60,
    draw: ({ c, P, z }) => {
      const p = P(x, y);
      ell(c, p.X + 3 * z, p.Y + 2 * z, 30 * z, 8 * z, "rgba(10,20,10,0.25)");
      c.fillStyle = "#5a3d24";
      c.beginPath();
      c.moveTo(p.X - 26 * z, p.Y - 2 * z);
      c.quadraticCurveTo(p.X - 28 * z, p.Y - 14 * z, p.X - 16 * z, p.Y - 15 * z);
      c.lineTo(p.X + 20 * z, p.Y - 11 * z);
      c.quadraticCurveTo(p.X + 30 * z, p.Y - 9 * z, p.X + 26 * z, p.Y);
      c.closePath();
      c.fill();
      c.fillStyle = "#7a5632";
      c.beginPath();
      c.ellipse(p.X + 24 * z, p.Y - 5 * z, 4 * z, 6 * z, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(210,185,140,0.9)";
      c.lineWidth = 1.5 * z;
      if (claws) {
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(p.X - 8 * z + i * 5 * z, p.Y - 13 * z);
          c.lineTo(p.X - 4 * z + i * 5 * z, p.Y - 3 * z);
          c.stroke();
        }
      }
      c.fillStyle = "#4a8a3e";
      c.beginPath();
      c.ellipse(p.X - 12 * z, p.Y - 14 * z, 8 * z, 2.4 * z, 0, 0, Math.PI * 2);
      c.fill();
    },
  };
}

/** Пещера медведя: каменный свод, тёмный зев, кости у входа; ночью в темноте блестят глаза (пока медведь жив). */
function cavePiece(): Piece {
  const x = FOREST.cave.x;
  const y = FOREST.cave.y;
  return {
    d: x + y + 20,
    x,
    y,
    ch: 23,
    terr: FOREST.territory,
    margin: 190,
    draw: (e) => {
      const { c, P, z, now, world, night } = e;
      const p = P(x, y);
      ell(c, p.X + 10 * z, p.Y + 6 * z, 120 * z, 34 * z, "rgba(10,18,10,0.3)");
      // скальный массив
      const rocks: [number, number, number, number, string][] = [
        [-70, -2, 56, 44, "#6e6a64"],
        [64, -2, 58, 46, "#625e59"],
        [-30, -34, 70, 52, "#7a766f"],
        [34, -36, 66, 50, "#6b6761"],
        [0, -62, 68, 42, "#85817a"],
      ];
      for (const [dx, dy, rx, ry, col] of rocks) {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(p.X + dx * z, p.Y + dy * z, rx * z, ry * z, 0, Math.PI, 0);
        c.lineTo(p.X + (dx + rx) * z, p.Y + 4 * z);
        c.lineTo(p.X + (dx - rx) * z, p.Y + 4 * z);
        c.closePath();
        c.fill();
      }
      c.fillStyle = "rgba(255,255,255,0.1)";
      c.beginPath();
      c.ellipse(p.X - 18 * z, p.Y - 76 * z, 40 * z, 10 * z, -0.15, 0, Math.PI * 2);
      c.fill();
      // зев
      const g = c.createRadialGradient(p.X, p.Y - 20 * z, 4 * z, p.X, p.Y - 18 * z, 42 * z);
      g.addColorStop(0, "#050404");
      g.addColorStop(0.7, "#120e0c");
      g.addColorStop(1, "#2a231e");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(p.X - 38 * z, p.Y + 2 * z);
      c.quadraticCurveTo(p.X - 40 * z, p.Y - 44 * z, p.X, p.Y - 52 * z);
      c.quadraticCurveTo(p.X + 40 * z, p.Y - 44 * z, p.X + 38 * z, p.Y + 2 * z);
      c.closePath();
      c.fill();
      // сталактиты по верху зева
      c.fillStyle = "#3a352f";
      for (let i = -3; i <= 3; i++) {
        const tx = p.X + i * 10 * z;
        const ty = p.Y - 46 * z + Math.abs(i) * 4.5 * z;
        c.beginPath();
        c.moveTo(tx - 4 * z, ty);
        c.lineTo(tx, ty + (9 + (i & 1) * 5) * z);
        c.lineTo(tx + 4 * z, ty);
        c.closePath();
        c.fill();
      }
      // глаза в темноте
      if (!(world.beasts & 1) && !world.beast && night > 0.15) {
        const blink = Math.sin(now / 900) > 0.92 ? 0.1 : 1;
        c.fillStyle = `rgba(255,200,60,${0.85 * blink})`;
        c.beginPath();
        c.ellipse(p.X - 9 * z, p.Y - 20 * z, 2.6 * z, 1.8 * z, 0, 0, Math.PI * 2);
        c.ellipse(p.X + 9 * z, p.Y - 20 * z, 2.6 * z, 1.8 * z, 0, 0, Math.PI * 2);
        c.fill();
      }
      // кости, череп и следы когтей
      c.strokeStyle = "#e8dfc8";
      c.lineWidth = 3 * z;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(p.X - 52 * z, p.Y + 10 * z);
      c.lineTo(p.X - 34 * z, p.Y + 6 * z);
      c.moveTo(p.X - 46 * z, p.Y + 14 * z);
      c.lineTo(p.X - 38 * z, p.Y + 4 * z);
      c.moveTo(p.X + 40 * z, p.Y + 12 * z);
      c.lineTo(p.X + 58 * z, p.Y + 8 * z);
      c.stroke();
      c.fillStyle = "#efe6d0";
      c.beginPath();
      c.ellipse(p.X + 30 * z, p.Y + 10 * z, 7 * z, 5.5 * z, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#2b2420";
      c.beginPath();
      c.arc(p.X + 28 * z, p.Y + 9 * z, 1.5 * z, 0, Math.PI * 2);
      c.arc(p.X + 33 * z, p.Y + 9 * z, 1.5 * z, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(20,14,10,0.7)";
      c.lineWidth = 1.8 * z;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(p.X - 60 * z + i * 5 * z, p.Y - 26 * z);
        c.lineTo(p.X - 56 * z + i * 5 * z, p.Y - 8 * z);
        c.stroke();
      }
      // мох и корни
      c.fillStyle = "#4a8a3e";
      c.beginPath();
      c.ellipse(p.X - 20 * z, p.Y - 82 * z, 20 * z, 4 * z, 0, 0, Math.PI * 2);
      c.ellipse(p.X + 44 * z, p.Y - 48 * z, 12 * z, 3.4 * z, 0, 0, Math.PI * 2);
      c.fill();
    },
  };
}

/** Состояние клетки: есть ли в ней настоящие пленные этой группы. */
export function cageOccupied(world: KingdomWorld, cell: number): boolean {
  for (const r of world.residents) if (r.st === RES_FOX && r.cell === cell) return true;
  return false;
}

const CAGE_RX = 76;
const CAGE_RY = 58;
const CAGE_H = 40;
const BARS = 16;

/** Клетка: задние прутья + основание (в сортировку), передние прутья - отдельным проходом поверх пленных (cageFront). */
function cageDraw(e: PieceEnv, center: { x: number; y: number }, cell: number, front: boolean) {
  const { c, P, z, world } = e;
  const occ = cageOccupied(world, cell);
  const open = !occ;
  const p = P(center.x, center.y);
  if (!front) {
    // помост и тень
    const ringPath = (rx: number, ry: number, dx: number, dy: number) => {
      c.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const q = P(center.x + Math.cos(a) * rx, center.y + Math.sin(a) * ry);
        if (i) c.lineTo(q.X + dx, q.Y + dy);
        else c.moveTo(q.X + dx, q.Y + dy);
      }
      c.closePath();
    };
    c.fillStyle = "rgba(30,24,16,0.25)";
    ringPath(CAGE_RX + 6, CAGE_RY + 6, 4 * z, 3 * z);
    c.fill();
    c.fillStyle = "#6b5a46";
    ringPath(CAGE_RX, CAGE_RY, 0, 0);
    c.fill();
    c.fillStyle = "#7d6a54";
    ringPath(CAGE_RX * 0.9, CAGE_RY * 0.9, 0, -1 * z);
    c.fill();
  }
  // прутья: задняя половина (sin < 0) в сортировке, передняя (sin >= 0) - поверх жителей
  c.lineCap = "round";
  for (let i = 0; i < BARS; i++) {
    const a = (i / BARS) * Math.PI * 2 + 0.2;
    const sn = Math.sin(a);
    const isFront = sn >= 0;
    if (isFront !== front) continue;
    // дверь на передней стороне (вблизи угла +y): открытая - проём без прутьев
    if (open && isFront && Math.abs(a - Math.PI / 2) < 0.6) continue;
    const q = P(center.x + Math.cos(a) * CAGE_RX, center.y + sn * CAGE_RY);
    c.strokeStyle = isFront ? "#2e2a30" : "#3d383f";
    c.lineWidth = 2.2 * z;
    c.beginPath();
    c.moveTo(q.X, q.Y);
    c.lineTo(q.X, q.Y - CAGE_H * z);
    c.stroke();
  }
  // обод: верхнее кольцо (половина по стороне) и нижнее
  for (const lift of [CAGE_H, 0]) {
    c.strokeStyle = "#2a262e";
    c.lineWidth = 2.6 * z;
    c.beginPath();
    const steps = 18;
    let started = false;
    for (let i = 0; i <= steps; i++) {
      const a = front ? (i / steps) * Math.PI : Math.PI + (i / steps) * Math.PI;
      const q = P(center.x + Math.cos(a) * CAGE_RX, center.y + Math.sin(a) * CAGE_RY);
      if (!started) {
        c.moveTo(q.X, q.Y - lift * z);
        started = true;
      } else c.lineTo(q.X, q.Y - lift * z);
    }
    c.stroke();
  }
  // открытая дверца распахнута сбоку, замок на закрытой
  if (front) {
    const door = P(center.x + Math.cos(Math.PI / 2 - 0.6) * CAGE_RX, center.y + Math.sin(Math.PI / 2 - 0.6) * CAGE_RY);
    if (open) {
      c.strokeStyle = "#3d383f";
      c.lineWidth = 2 * z;
      c.beginPath();
      c.moveTo(door.X, door.Y);
      c.lineTo(door.X + 22 * z, door.Y + 6 * z);
      c.moveTo(door.X, door.Y - CAGE_H * z);
      c.lineTo(door.X + 22 * z, door.Y + 6 * z - CAGE_H * z);
      c.moveTo(door.X + 11 * z, door.Y + 3 * z);
      c.lineTo(door.X + 11 * z, door.Y + 3 * z - CAGE_H * z);
      c.stroke();
    } else {
      const lk = P(center.x, center.y + CAGE_RY);
      c.fillStyle = GOLD;
      c.fillRect(lk.X - 4 * z, lk.Y - 22 * z, 8 * z, 7 * z);
      c.strokeStyle = GOLD;
      c.lineWidth = 1.6 * z;
      c.beginPath();
      c.arc(lk.X, lk.Y - 22 * z, 3 * z, Math.PI, 0);
      c.stroke();
    }
  }
}

function cagePiece(center: { x: number; y: number }, cell: number): Piece {
  return {
    d: center.x + center.y,
    x: center.x,
    y: center.y,
    ch: 24,
    terr: FORT.territory,
    margin: 140,
    draw: (e) => cageDraw(e, center, cell, false),
  };
}

export const CAGES = [
  { center: FORT.cagesOuter, cell: 3 },
  { center: FORT.cagesInner, cell: 4 },
] as const;

/** Передние прутья клеток: поверх пленных жителей. */
export function cageFront(e: PieceEnv) {
  for (const k of CAGES) {
    const p = e.P(k.center.x, k.center.y);
    if (p.X < -180 * e.z || p.X > e.W + 180 * e.z || p.Y < -120 * e.z || p.Y > e.H + 160 * e.z) continue;
    cageDraw(e, k.center, k.cell, true);
  }
}

function build(): Piece[] {
  const out: Piece[] = [];
  const split = (a: number, b: number, max = 62) => {
    const n = Math.max(1, Math.ceil((b - a) / max));
    return Array.from({ length: n }, (_, i) => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n] as const);
  };
  const R = { x0: 1268, x1: 1832, y0: 4238, y1: 4802 };
  const T = WALL_T;
  // северная стена: проём для моста между сторожевыми башнями
  for (const [a, b] of split(R.x0, 1408)) out.push(wallPiece(a, R.y0 - T / 2, b, R.y0 + T / 2, true));
  for (const [a, b] of split(1592, R.x1)) out.push(wallPiece(a, R.y0 - T / 2, b, R.y0 + T / 2, true));
  // южная стена
  for (const [a, b] of split(R.x0, R.x1)) out.push(wallPiece(a, R.y1 - T / 2, b, R.y1 + T / 2, true));
  // западная и восточная
  for (const [a, b] of split(R.y0, R.y1)) {
    out.push(wallPiece(R.x0 - T / 2, a, R.x0 + T / 2, b, false));
    out.push(wallPiece(R.x1 - T / 2, a, R.x1 + T / 2, b, false));
  }
  // внутренняя стена с воротами
  const gy = FORT.gate.y;
  for (const [a, b] of split(R.x0, 1454)) out.push(wallPiece(a, gy - T / 2, b, gy + T / 2, true));
  for (const [a, b] of split(1646, R.x1)) out.push(wallPiece(a, gy - T / 2, b, gy + T / 2, true));
  // башни: углы, вход, ворота
  out.push(towerPiece(R.x0, R.y0, 66, 0), towerPiece(R.x1, R.y0, 66, 1), towerPiece(R.x0, R.y1, 66, 2), towerPiece(R.x1, R.y1, 66, 3));
  out.push(towerPiece(1430, R.y0, 72, 4), towerPiece(1570, R.y0, 72, 5));
  out.push(towerPiece(1476, gy, 62, 6, false), towerPiece(1624, gy, 62, 7, false));
  out.push(gatePiece(), entryLintel());
  // двор: тюки, ящики, бочки, стойки с копьями
  out.push(hay(1330, 4296), hay(1374, 4312), hay(1766, 4300), crate(1790, 4336), crate(1790, 4366, 10), barrel(1740, 4318), barrel(1760, 4322), rack(1700, 4300), rack(1486, 4462), barrel(1306, 4296), crate(1325, 4470, 10));
  // главный двор: знамёна, жаровни, трон
  out.push(banner(1450, 4600, 0), banner(1650, 4600, 1.7), banner(1330, 4720, 3), banner(1770, 4560, 5), dais());
  // клетки
  out.push(cagePiece(FORT.cagesOuter, 3), cagePiece(FORT.cagesInner, 4));
  // лес: пещера и поваленные деревья со следами когтей
  out.push(cavePiece(), log(1470, 3735, true), log(1600, 3790, true), log(1520, 3610, false), log(1340, 3820, false));
  out.sort((a, b) => a.d - b.d);
  return out;
}

/** Кусочки с горящим огнём - отдельными мелкими предметами. */
function lightPieces(): Piece[] {
  const pts: { x: number; y: number; k: 0 | 1 }[] = [
    { x: 1480, y: 4496, k: 0 }, { x: 1620, y: 4496, k: 0 }, { x: 1480, y: 4548, k: 0 }, { x: 1620, y: 4548, k: 0 },
    { x: 1476, y: 4262, k: 0 }, { x: 1524, y: 4262, k: 0 }, { x: 1330, y: 4440, k: 0 }, { x: 1770, y: 4440, k: 0 },
    { x: 1330, y: 4600, k: 0 }, { x: 1792, y: 4592, k: 0 }, { x: 1330, y: 4770, k: 0 }, { x: 1770, y: 4770, k: 0 },
    { x: 1490, y: 4725, k: 1 }, { x: 1610, y: 4725, k: 1 }, { x: 1550, y: 4390, k: 1 },
  ];
  return pts.map((q, i) => ({
    d: q.x + q.y + 1,
    x: q.x,
    y: q.y,
    ch: 24,
    terr: FORT.territory,
    margin: 150,
    draw: (e: PieceEnv) => (q.k ? brazier(e, q.x, q.y, i) : torch(e, q.x, q.y, i)),
  }));
}

let cache: Piece[] | null = null;
/** Все кусочки глав 23-24 (отсортированы по глубине; рендер добавляет видимые в общий список). */
export function structPieces(): Piece[] {
  if (!cache) {
    cache = [...build(), ...lightPieces()];
    cache.sort((a, b) => a.d - b.d);
  }
  return cache;
}

/** Нужна ли отрисовка кусочка в этой главе / при открытой территории. */
export function pieceActive(p: Piece, chapter: number, open: (t: number) => boolean): boolean {
  return chapter >= p.ch && open(p.terr);
}

