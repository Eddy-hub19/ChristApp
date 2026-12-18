/**
 * Общие приёмы рисования зданий «Королевства»: стены из досок и камня, двускатная крыша с черепицей и свесами,
 * окна, двери, контактные тени и мелкий реквизит. Всё рисуется один раз в offscreen-canvas (см. kingdomBuildings.ts),
 * в кадре остаётся только drawImage. Свет везде слева сверху: левые грани светлее правых.
 */

import type { Sprite } from "./kingdomSprites";

export const BSS = 2; // supersampling, как в kingdomSprites

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];
/** Точка на грани здания: u 0..1 вдоль стены, z - высота над землёй. */
export type Face = (u: number, z: number) => Pt;

export interface Geo {
  cx: number;
  by: number;
  a: number;
  b: number;
  h: number;
}

export function makeCanvas(w: number, h: number): { cv: HTMLCanvasElement; g: Ctx } {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(w * BSS);
  cv.height = Math.ceil(h * BSS);
  const g = cv.getContext("2d")!;
  g.scale(BSS, BSS);
  return { cv, g };
}

export const faceL = (o: Geo): Face => (u, z) => [o.cx - o.a + o.a * u, o.by + o.b * u - z];
export const faceR = (o: Geo): Face => (u, z) => [o.cx + o.a * u, o.by + o.b - o.b * u - z];

export function quad(g: Ctx, f: Face, u0: number, u1: number, z0: number, z1: number) {
  g.beginPath();
  g.moveTo(...f(u0, z0));
  g.lineTo(...f(u1, z0));
  g.lineTo(...f(u1, z1));
  g.lineTo(...f(u0, z1));
  g.closePath();
}

export function poly(g: Ctx, pts: Pt[]) {
  g.beginPath();
  g.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]);
  g.closePath();
}

export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Мягкая контактная тень под зданием: ромб основы чуть шире стен, плотнее у стен. */
export function contactShadow(g: Ctx, o: Geo, spread = 1.0) {
  const y = o.by + o.b * 0.5;
  g.save();
  g.translate(o.cx, y);
  g.scale(1, o.b / o.a); // эллиптический градиент: мягкий край по всему контуру, без жёсткой обрезки
  const grd = g.createRadialGradient(0, 0, 2, 0, 0, o.a * spread);
  grd.addColorStop(0, "rgba(25,35,20,0.36)");
  grd.addColorStop(0.6, "rgba(25,35,20,0.16)");
  grd.addColorStop(1, "rgba(25,35,20,0)");
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, o.a * spread, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Грань стены: вертикальный градиент (светлее сверху, темнее у земли). */
export function wall(g: Ctx, f: Face, o: Geo, top: string, bottom: string, z1 = o.h) {
  const grd = g.createLinearGradient(0, f(0.5, z1)[1], 0, f(0.5, 0)[1]);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  quad(g, f, 0, 1, 0, z1);
  g.fill();
}

/** Горизонтальные доски: тёмный шов и светлая кромка под ним, редкие стыки. */
export function planks(g: Ctx, f: Face, u0: number, u1: number, z0: number, z1: number, step: number, seed = 1, dark = "rgba(55,32,14,0.34)", light = "rgba(255,240,205,0.16)") {
  const r = seeded(seed);
  g.lineWidth = 1;
  let row = 0;
  for (let z = z0 + step; z < z1 - 0.5; z += step, row++) {
    g.strokeStyle = dark;
    g.beginPath();
    g.moveTo(...f(u0, z));
    g.lineTo(...f(u1, z));
    g.stroke();
    g.strokeStyle = light;
    g.beginPath();
    g.moveTo(...f(u0, z - 1));
    g.lineTo(...f(u1, z - 1));
    g.stroke();
    // стык досок: короткая вертикаль, со сдвигом по рядам
    const ub = u0 + (u1 - u0) * (0.2 + 0.6 * r());
    g.strokeStyle = dark;
    g.beginPath();
    g.moveTo(...f(ub, z));
    g.lineTo(...f(ub, z - step));
    g.stroke();
  }
}

/** Каменная кладка рядами с разбежкой швов. */
export function masonry(g: Ctx, f: Face, u0: number, u1: number, z0: number, z1: number, rowH: number, cols: number, seed = 3, joint = "rgba(25,28,36,0.38)", chip = "rgba(255,255,255,0.10)") {
  const r = seeded(seed);
  g.lineWidth = 1;
  let row = 0;
  for (let z = z0; z < z1 - 0.5; z += rowH, row++) {
    const zt = Math.min(z + rowH, z1);
    g.strokeStyle = joint;
    g.beginPath();
    g.moveTo(...f(u0, zt));
    g.lineTo(...f(u1, zt));
    g.stroke();
    const n = cols;
    for (let i = 0; i < n; i++) {
      const u = u0 + ((i + (row % 2 ? 0.5 : 0.0) + (r() - 0.5) * 0.2) / n) * (u1 - u0);
      if (u <= u0 + 0.005 || u >= u1 - 0.005) continue;
      g.beginPath();
      g.moveTo(...f(u, z));
      g.lineTo(...f(u, zt));
      g.stroke();
    }
    // блик на верхней кромке ряда
    g.strokeStyle = chip;
    g.beginPath();
    g.moveTo(...f(u0, zt - 1));
    g.lineTo(...f(u1, zt - 1));
    g.stroke();
  }
}

/** Тень под свесом крыши: тёмная полоса вдоль верха стены. */
export function eaveShadow(g: Ctx, f: Face, o: Geo, depth = 8, a = 0.3) {
  const top = f(0.5, o.h)[1];
  const grd = g.createLinearGradient(0, top, 0, top + depth + 6);
  grd.addColorStop(0, `rgba(30,18,10,${a})`);
  grd.addColorStop(1, "rgba(30,18,10,0)");
  g.fillStyle = grd;
  quad(g, f, 0, 1, o.h - depth, o.h);
  g.fill();
}

/** Рёбра стены: вертикальная светлая/тёмная кромка (угловые стойки). */
export function cornerPost(g: Ctx, f: Face, u: number, z0: number, z1: number, w: number, color: string, edge = "rgba(0,0,0,0.25)") {
  const [x0, y0] = f(u, z0);
  const [x1, y1] = f(u, z1);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  g.strokeStyle = edge;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(x0 + w / 2, y0);
  g.lineTo(x1 + w / 2, y1);
  g.stroke();
}

export interface RoofOpts {
  /** Высота конька над верхом стен. */
  r: number;
  light: string;
  dark: string;
  /** Цвет досок свеса и конька. */
  trim: string;
  /** Ряды черепицы: шаг по скату (px) и зубцы. */
  courses?: number;
  scallop?: boolean;
  /** Свес над стеной (доля ската) и над фронтоном. */
  over?: number;
  gableOver?: number;
}

export interface RoofGeom {
  ridge: [Pt, Pt];
  eave: [Pt, Pt];
  apexGable: Pt;
}

/**
 * Двускатная крыша: конёк идёт параллельно левой стене, левый скат виден целиком, на правой стене - фронтон (треугольник).
 * Возвращает опорные точки, чтобы вешать трубы и флюгеры.
 */
export function gableRoof(g: Ctx, o: Geo, ro: RoofOpts, drawGable: (tri: Pt[]) => void): RoofGeom {
  const { cx, by, a, b, h } = o;
  const over = ro.over ?? 0.14;
  const gov = ro.gableOver ?? 0.07;
  const Lt: Pt = [cx - a, by - h];
  const Bt: Pt = [cx, by + b - h];
  const Rt: Pt = [cx + a, by - h];
  // конёк
  const m1: Pt = [cx - a / 2, by - h - b / 2 - ro.r];
  const m2: Pt = [cx + a / 2, by - h + b / 2 - ro.r];
  const vx = m2[0] - m1[0];
  const vy = m2[1] - m1[1];
  const r1: Pt = [m1[0] - vx * gov, m1[1] - vy * gov];
  const r2: Pt = [m2[0] + vx * gov, m2[1] + vy * gov];
  // свес: тот же вектор «конёк -> карниз», чуть длиннее
  const dx = Lt[0] - m1[0];
  const dy = Lt[1] - m1[1];
  const e1: Pt = [r1[0] + dx * (1 + over), r1[1] + dy * (1 + over)];
  const e2: Pt = [r2[0] + dx * (1 + over), r2[1] + dy * (1 + over)];
  // фронтон на правой стене
  const apex: Pt = [(Bt[0] + Rt[0]) / 2, (Bt[1] + Rt[1]) / 2 - ro.r];
  drawGable([Bt, Rt, apex]);
  // тень от свеса на фронтоне: узкая полоса вдоль кромки крыши
  g.save();
  poly(g, [Bt, Rt, apex]);
  g.clip();
  g.strokeStyle = "rgba(30,18,10,0.28)";
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(...Bt);
  g.lineTo(...apex);
  g.lineTo(...Rt);
  g.stroke();
  g.restore();
  // скат
  const grd = g.createLinearGradient(...r1, ...e1);
  grd.addColorStop(0, ro.light);
  grd.addColorStop(1, ro.dark);
  g.fillStyle = grd;
  poly(g, [r1, r2, e2, e1]);
  g.fill();
  // ряды черепицы
  const courses = ro.courses ?? 5;
  g.save();
  poly(g, [r1, r2, e2, e1]);
  g.clip();
  g.lineWidth = 1;
  for (let i = 1; i < courses; i++) {
    const t = i / courses;
    const p1: Pt = [r1[0] + (e1[0] - r1[0]) * t, r1[1] + (e1[1] - r1[1]) * t];
    const p2: Pt = [r2[0] + (e2[0] - r2[0]) * t, r2[1] + (e2[1] - r2[1]) * t];
    g.strokeStyle = "rgba(40,16,10,0.30)";
    g.beginPath();
    g.moveTo(...p1);
    g.lineTo(...p2);
    g.stroke();
    g.strokeStyle = "rgba(255,230,200,0.13)";
    g.beginPath();
    g.moveTo(p1[0], p1[1] + 1);
    g.lineTo(p2[0], p2[1] + 1);
    g.stroke();
    // стыки плиток вдоль ряда, со сдвигом
    const tiles = Math.max(4, Math.round(Math.hypot(vx, vy) / 9));
    const nx = (e1[0] - r1[0]) / courses;
    const ny = (e1[1] - r1[1]) / courses;
    g.strokeStyle = "rgba(40,16,10,0.16)";
    for (let k = 0; k < tiles; k++) {
      const s = (k + (i % 2 ? 0.5 : 0)) / tiles;
      if (s > 1) continue;
      const x = p1[0] + (p2[0] - p1[0]) * s;
      const y = p1[1] + (p2[1] - p1[1]) * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + nx, y + ny);
      g.stroke();
    }
  }
  g.restore();
  if (ro.scallop) {
    // нижняя кромка зубцами
    g.fillStyle = ro.dark;
    const n = Math.max(6, Math.round(Math.hypot(vx, vy) / 8));
    for (let k = 0; k < n; k++) {
      const s0 = k / n;
      const s1 = (k + 1) / n;
      const p0: Pt = [e1[0] + (e2[0] - e1[0]) * s0, e1[1] + (e2[1] - e1[1]) * s0];
      const p1: Pt = [e1[0] + (e2[0] - e1[0]) * s1, e1[1] + (e2[1] - e1[1]) * s1];
      g.beginPath();
      g.moveTo(...p0);
      g.quadraticCurveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + 3.2, ...p1);
      g.closePath();
      g.fill();
    }
  }
  // толщина карниза: тёмная доска под кромкой
  g.fillStyle = ro.trim;
  poly(g, [e1, e2, [e2[0], e2[1] + 3], [e1[0], e1[1] + 3]]);
  g.fill();
  g.fillStyle = "rgba(0,0,0,0.22)";
  poly(g, [e1, e2, [e2[0], e2[1] + 1.2], [e1[0], e1[1] + 1.2]]);
  g.fill();
  // торцевая доска (фронтонный свес)
  g.strokeStyle = ro.trim;
  g.lineWidth = 2.6;
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(...e2);
  g.lineTo(...r2);
  g.stroke();
  g.strokeStyle = "rgba(255,235,200,0.25)";
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(e2[0], e2[1] - 1.2);
  g.lineTo(r2[0], r2[1] - 1.2);
  g.stroke();
  // конёк
  g.strokeStyle = ro.trim;
  g.lineWidth = 3.2;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(...r1);
  g.lineTo(...r2);
  g.stroke();
  g.strokeStyle = "rgba(255,240,210,0.35)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(r1[0], r1[1] - 1);
  g.lineTo(r2[0], r2[1] - 1);
  g.stroke();
  g.lineCap = "butt";
  return { ridge: [r1, r2], eave: [e1, e2], apexGable: apex };
}

export interface WindowOpts {
  frame: string;
  glass?: string;
  glow?: boolean;
  shutters?: string;
  mullion?: boolean;
  /** Подоконник и ящик с цветами. */
  box?: boolean;
}

/** Окно в плоскости грани: рама, стекло с бликом, перекрестие, ставни, подоконник. */
export function windowOn(g: Ctx, f: Face, u0: number, u1: number, z0: number, z1: number, w: WindowOpts) {
  const pad = 0.012;
  if (w.shutters) {
    g.fillStyle = w.shutters;
    quad(g, f, u0 - 0.075, u0 - 0.008, z0 - 1, z1 + 1);
    g.fill();
    quad(g, f, u1 + 0.008, u1 + 0.075, z0 - 1, z1 + 1);
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.25)";
    g.lineWidth = 0.8;
    for (const [a, b] of [[u0 - 0.075, u0 - 0.008], [u1 + 0.008, u1 + 0.075]]) {
      const um = (a + b) / 2;
      g.beginPath();
      g.moveTo(...f(um, z0));
      g.lineTo(...f(um, z1));
      g.stroke();
    }
  }
  g.fillStyle = w.frame;
  quad(g, f, u0 - pad, u1 + pad, z0 - 1.6, z1 + 1.6);
  g.fill();
  const grd = g.createLinearGradient(...f(u0, z1), ...f(u1, z0));
  if (w.glow) {
    grd.addColorStop(0, "#ffe9a8");
    grd.addColorStop(1, "#f6b955");
  } else {
    grd.addColorStop(0, "#cfeaf7");
    grd.addColorStop(1, "#7fb8d8");
  }
  g.fillStyle = w.glass ?? grd;
  quad(g, f, u0, u1, z0, z1);
  g.fill();
  // блик
  g.fillStyle = "rgba(255,255,255,0.32)";
  g.beginPath();
  g.moveTo(...f(u0 + (u1 - u0) * 0.1, z1 - 1));
  g.lineTo(...f(u0 + (u1 - u0) * 0.45, z1 - 1));
  g.lineTo(...f(u0 + (u1 - u0) * 0.2, z0 + (z1 - z0) * 0.35));
  g.lineTo(...f(u0 + (u1 - u0) * 0.1, z0 + (z1 - z0) * 0.35));
  g.closePath();
  g.fill();
  if (w.mullion !== false) {
    g.strokeStyle = w.frame;
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(...f((u0 + u1) / 2, z0));
    g.lineTo(...f((u0 + u1) / 2, z1));
    g.moveTo(...f(u0, (z0 + z1) / 2));
    g.lineTo(...f(u1, (z0 + z1) / 2));
    g.stroke();
  }
  // подоконник и тень под ним
  g.fillStyle = "rgba(255,240,210,0.55)";
  quad(g, f, u0 - 0.02, u1 + 0.02, z0 - 2.6, z0 - 1.4);
  g.fill();
  g.fillStyle = "rgba(30,18,10,0.22)";
  quad(g, f, u0 - 0.01, u1 + 0.01, z0 - 5, z0 - 2.6);
  g.fill();
  if (w.box) {
    g.fillStyle = "#6b4526";
    quad(g, f, u0 - 0.02, u1 + 0.02, z0 - 6, z0 - 2.4);
    g.fill();
    const cols = ["#ff8aa6", "#ffd24a", "#fff4f0", "#ff8aa6", "#ffd24a"];
    for (let i = 0; i < 5; i++) {
      const [x, y] = f(u0 + ((u1 - u0) * (i + 0.5)) / 5, z0 - 2.4);
      g.fillStyle = "#4e9a3e";
      g.beginPath();
      g.arc(x, y - 1, 2.1, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = cols[i];
      g.beginPath();
      g.arc(x, y - 2.2, 1.4, 0, Math.PI * 2);
      g.fill();
    }
  }
}

export interface DoorOpts {
  wood: string;
  frame: string;
  strap?: string;
  arch?: boolean;
  glow?: string;
}

/** Дверь с рамой, досками, ручкой и каменным порожком. */
export function doorOn(g: Ctx, f: Face, u0: number, u1: number, z1: number, d: DoorOpts) {
  g.fillStyle = d.frame;
  quad(g, f, u0 - 0.025, u1 + 0.025, 0, z1 + 2.4);
  g.fill();
  const grd = g.createLinearGradient(...f(u0, z1), ...f(u0, 0));
  grd.addColorStop(0, d.wood);
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = d.wood;
  quad(g, f, u0, u1, 0, z1);
  g.fill();
  g.fillStyle = "rgba(0,0,0,0.18)";
  quad(g, f, u0, u1, 0, z1 * 0.35);
  g.fill();
  g.strokeStyle = "rgba(30,16,6,0.4)";
  g.lineWidth = 0.9;
  const n = 4;
  for (let i = 1; i < n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    g.beginPath();
    g.moveTo(...f(u, 0));
    g.lineTo(...f(u, z1));
    g.stroke();
  }
  if (d.strap) {
    g.strokeStyle = d.strap;
    g.lineWidth = 1.6;
    for (const z of [z1 * 0.25, z1 * 0.72]) {
      g.beginPath();
      g.moveTo(...f(u0, z));
      g.lineTo(...f(u1, z));
      g.stroke();
    }
  }
  g.fillStyle = "#e8c15a";
  g.beginPath();
  g.arc(...f(u1 - (u1 - u0) * 0.16, z1 * 0.45), 1.3, 0, Math.PI * 2);
  g.fill();
  // порожек
  g.fillStyle = "#b9b3a6";
  quad(g, f, u0 - 0.04, u1 + 0.04, -2.4, 0.6);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.3)";
  quad(g, f, u0 - 0.04, u1 + 0.04, -0.2, 0.6);
  g.fill();
}

/* ---------- реквизит ---------- */

export function barrel(g: Ctx, x: number, y: number, s = 1, wood = "#9a6a3a", hoop = "#3e4350") {
  const w = 8.5 * s;
  const h = 13 * s;
  g.fillStyle = "rgba(25,35,20,0.28)";
  g.beginPath();
  g.ellipse(x + 1.5 * s, y + 1, w * 1.15, 3.4 * s, 0, 0, Math.PI * 2);
  g.fill();
  const grd = g.createLinearGradient(x - w, 0, x + w, 0);
  grd.addColorStop(0, shade(wood, 14));
  grd.addColorStop(0.5, wood);
  grd.addColorStop(1, shade(wood, -26));
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x - w * 0.9, y - h);
  g.quadraticCurveTo(x - w * 1.15, y - h / 2, x - w * 0.9, y);
  g.lineTo(x + w * 0.9, y);
  g.quadraticCurveTo(x + w * 1.15, y - h / 2, x + w * 0.9, y - h);
  g.closePath();
  g.fill();
  g.strokeStyle = hoop;
  g.lineWidth = 1.3 * s;
  for (const t of [0.28, 0.72]) {
    g.beginPath();
    g.ellipse(x, y - h * t, w * 1.02, 2.2 * s, 0, 0, Math.PI);
    g.stroke();
  }
  g.fillStyle = shade(wood, 30);
  g.beginPath();
  g.ellipse(x, y - h, w * 0.9, 2.9 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(60,35,15,0.5)";
  g.lineWidth = 0.8;
  g.stroke();
}

export function crate(g: Ctx, x: number, y: number, s = 1, wood = "#b98a54") {
  const w = 11 * s;
  const d = 5.5 * s;
  const h = 11 * s;
  g.fillStyle = "rgba(25,35,20,0.28)";
  g.beginPath();
  g.ellipse(x + 2 * s, y + 1, w * 1.1, d * 0.9, 0, 0, Math.PI * 2);
  g.fill();
  // левая, правая грани и крышка
  g.fillStyle = shade(wood, 8);
  poly(g, [[x - w, y - d], [x, y], [x, y - h], [x - w, y - h - d]]);
  g.fill();
  g.fillStyle = shade(wood, -22);
  poly(g, [[x, y], [x + w, y - d], [x + w, y - h - d], [x, y - h]]);
  g.fill();
  g.fillStyle = shade(wood, 26);
  poly(g, [[x - w, y - h - d], [x, y - h], [x + w, y - h - d], [x, y - h - d * 2]]);
  g.fill();
  g.strokeStyle = "rgba(50,28,10,0.55)";
  g.lineWidth = 1;
  poly(g, [[x - w, y - d], [x, y], [x, y - h], [x - w, y - h - d]]);
  g.stroke();
  poly(g, [[x, y], [x + w, y - d], [x + w, y - h - d], [x, y - h]]);
  g.stroke();
  g.beginPath();
  g.moveTo(x - w, y - h * 0.5 - d);
  g.lineTo(x, y - h * 0.5);
  g.moveTo(x, y - h * 0.5);
  g.lineTo(x + w, y - h * 0.5 - d);
  g.stroke();
}

export function sack(g: Ctx, x: number, y: number, s = 1, cloth = "#d9c79a") {
  g.fillStyle = "rgba(25,35,20,0.28)";
  g.beginPath();
  g.ellipse(x + 1.5 * s, y + 1, 8.5 * s, 3 * s, 0, 0, Math.PI * 2);
  g.fill();
  const grd = g.createRadialGradient(x - 3 * s, y - 9 * s, 1, x, y - 6 * s, 11 * s);
  grd.addColorStop(0, shade(cloth, 22));
  grd.addColorStop(1, shade(cloth, -22));
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x - 7 * s, y);
  g.quadraticCurveTo(x - 10 * s, y - 9 * s, x - 3.5 * s, y - 14 * s);
  g.lineTo(x + 3.5 * s, y - 14 * s);
  g.quadraticCurveTo(x + 10 * s, y - 9 * s, x + 7 * s, y);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(70,50,20,0.55)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x - 3.6 * s, y - 13 * s);
  g.quadraticCurveTo(x, y - 11 * s, x + 3.6 * s, y - 13 * s);
  g.stroke();
}

export function lantern(g: Ctx, x: number, y: number, s = 1, lit = true) {
  g.strokeStyle = "#3a2c1c";
  g.lineWidth = 1.4 * s;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y + 3 * s);
  g.stroke();
  g.fillStyle = "#3a2c1c";
  g.fillRect(x - 3 * s, y + 3 * s, 6 * s, 1.6 * s);
  g.fillStyle = lit ? "#ffd979" : "#bfae7a";
  g.fillRect(x - 2.2 * s, y + 4.6 * s, 4.4 * s, 5 * s);
  g.fillStyle = "#3a2c1c";
  g.fillRect(x - 3 * s, y + 9.6 * s, 6 * s, 1.4 * s);
}

export function stoneChimney(g: Ctx, x: number, y: number, w: number, h: number, light: string, dark: string, cap = "#4a4f59") {
  // y - низ трубы (там, где она уходит за кромку крыши)
  g.fillStyle = light;
  poly(g, [[x - w, y - w * 0.5], [x, y], [x, y - h], [x - w, y - h - w * 0.5]]);
  g.fill();
  g.fillStyle = dark;
  poly(g, [[x, y], [x + w, y - w * 0.5], [x + w, y - h - w * 0.5], [x, y - h]]);
  g.fill();
  g.fillStyle = cap;
  poly(g, [[x - w - 1.5, y - h - w * 0.5 - 1], [x, y - h + 1], [x + w + 1.5, y - h - w * 0.5 - 1], [x, y - h - w - 3]]);
  g.fill();
  g.fillStyle = "#1f2024";
  poly(g, [[x - w + 2, y - h - w * 0.5 - 1.5], [x, y - h - 0.5], [x + w - 2, y - h - w * 0.5 - 1.5], [x, y - h - w + 0.5]]);
  g.fill();
  g.strokeStyle = "rgba(20,22,28,0.35)";
  g.lineWidth = 0.9;
  for (let i = 1; i < 4; i++) {
    const t = (i / 4) * h;
    g.beginPath();
    g.moveTo(x - w, y - t - w * 0.5);
    g.lineTo(x, y - t);
    g.lineTo(x + w, y - t - w * 0.5);
    g.stroke();
  }
}

/** Осветлить/затемнить hex-цвет на n пунктов (-255..255). */
export function shade(hex: string, n: number): string {
  const v = hex.replace("#", "");
  const c = (i: number) => Math.max(0, Math.min(255, parseInt(v.slice(i, i + 2), 16) + n));
  return `rgb(${c(0)},${c(2)},${c(4)})`;
}

/* ---------- каркас спрайта и реестр зданий ---------- */

export function frame(a: number, b: number, h: number, roofH: number, extraTop = 0, extraW = 0) {
  const W = a * 2 + 34 + extraW;
  const bottom = Math.ceil(b * 0.62 + 6); // запас снизу под мягкую тень
  const H = h + roofH + b * 2 + 18 + bottom + extraTop;
  const { cv, g } = makeCanvas(W, H);
  const cx = W / 2;
  const by = H - bottom - b;
  const geo: Geo = { cx, by, a, b, h };
  return { cv, g, geo, anchor: { ax: cx, ay: by + b * 0.55 } };
}

export const done = (cv: HTMLCanvasElement, ax: number, ay: number): Sprite => ({ cv, ax, ay, k: 1 / BSS });

/** Точка на скате: t вдоль конька, s вниз по скату (0 - конёк, 1 - карниз). */
export function onSlope(r: { ridge: [Pt, Pt]; eave: [Pt, Pt] }, t: number, s: number): Pt {
  const rx = r.ridge[0][0] + (r.ridge[1][0] - r.ridge[0][0]) * t;
  const ry = r.ridge[0][1] + (r.ridge[1][1] - r.ridge[0][1]) * t;
  const ex = r.eave[0][0] + (r.eave[1][0] - r.eave[0][0]) * t;
  const ey = r.eave[0][1] + (r.eave[1][1] - r.eave[0][1]) * t;
  return [rx + (ex - rx) * s, ry + (ey - ry) * s];
}


/** Точка спрайта относительно якоря (px спрайта до зума): так renderer ставит эффекты поверх готового спрайта. */
export const rel = (anchor: { ax: number; ay: number }, p: Pt): Pt => [p[0] - anchor.ax, p[1] - anchor.ay];

/** Живые эффекты здания: рисует renderer поверх статичного спрайта; всё в px спрайта от якоря. */
export interface BuildingFx {
  /** Окна: ночью светятся. dx,dy - центр; face "L" левая стена, "R" правая (наклон параллелограмма). */
  windows?: { dx: number; dy: number; face: "L" | "R"; w?: number; h?: number }[];
  /** Фонари у входа и на столбах (ночью тёплое пятно). */
  lamps?: { dx: number; dy: number }[];
  /** Огонь (горн, печь, костёр): мерцающее свечение, сильнее ночью. */
  fire?: { dx: number; dy: number; r: number }[];
  /** Дымоходы: лёгкий дым, когда здание работает или горит печь. */
  smoke?: { dx: number; dy: number }[];
  /** Флаги: в спрайте нарисован только древко, полотнище рисует renderer. */
  flags?: { dx: number; dy: number; color: string; len?: number }[];
}

export interface BuildingDef {
  /** Число уровней (как maxLevelOf). */
  max: number;
  draw: (level: number) => Sprite;
  /** Точки эффектов по уровням (не меняются, считаются один раз при первой отрисовке). */
  fx?: (level: number) => BuildingFx;
}

/**
 * Вальмовая (четырёхскатная) крыша в стиле новых зданий: два видимых ската с рядами черепицы, толстый свес,
 * тень от карниза на стенах, коньковые рёбра. Подходит зданиям с ромбовидной основой (оружейная и др.).
 */
export function hipRoof(g: Ctx, o: Geo, roofH: number, c: { light: string; dark: string; trim: string; courses?: number; over?: number }) {
  const { cx, by, a, b, h } = o;
  const ov = c.over ?? 8;
  const L: Pt = [cx - a, by];
  const B: Pt = [cx, by + b];
  const R: Pt = [cx + a, by];
  const apex: Pt = [cx, by - h - roofH];
  const Lw: Pt = [L[0] - ov, L[1] - h + 3];
  const Bw: Pt = [B[0], B[1] - h + ov * 0.6];
  const Rw: Pt = [R[0] + ov, R[1] - h + 3];
  // тень от карниза на стенах
  for (const [p, q, al] of [[L, B, 0.34], [B, R, 0.26]] as const) {
    const grd = g.createLinearGradient(0, p[1] - h, 0, p[1] - h + 14);
    grd.addColorStop(0, `rgba(20,14,10,${al})`);
    grd.addColorStop(1, "rgba(20,14,10,0)");
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(p[0], p[1] - h);
    g.lineTo(q[0], q[1] - h);
    g.lineTo(q[0], q[1] - h + 14);
    g.lineTo(p[0], p[1] - h + 14);
    g.closePath();
    g.fill();
  }
  const slopes: [Pt, Pt, string, string][] = [
    [Lw, Bw, shade(c.light, 10), c.light],
    [Bw, Rw, c.dark, shade(c.dark, -14)],
  ];
  const n = c.courses ?? 5;
  for (const [p, q, top, bot] of slopes) {
    const grd = g.createLinearGradient(0, apex[1], 0, Math.max(p[1], q[1]));
    grd.addColorStop(0, top);
    grd.addColorStop(1, bot);
    g.fillStyle = grd;
    poly(g, [p, q, apex]);
    g.fill();
    g.save();
    poly(g, [p, q, apex]);
    g.clip();
    // ряды черепицы: линии параллельно карнизу, швы вразбежку
    g.strokeStyle = "rgba(20,24,34,0.32)";
    g.lineWidth = 1;
    for (let i = 1; i < n; i++) {
      const s = i / n;
      const p1: Pt = [p[0] + (apex[0] - p[0]) * s, p[1] + (apex[1] - p[1]) * s];
      const q1: Pt = [q[0] + (apex[0] - q[0]) * s, q[1] + (apex[1] - q[1]) * s];
      g.beginPath();
      g.moveTo(...p1);
      g.lineTo(...q1);
      g.stroke();
      // вертикальные швы между рядами
      const cols = Math.max(2, Math.round((1 - s) * 7));
      const s2 = (i - 1) / n;
      const p0: Pt = [p[0] + (apex[0] - p[0]) * s2, p[1] + (apex[1] - p[1]) * s2];
      const q0: Pt = [q[0] + (apex[0] - q[0]) * s2, q[1] + (apex[1] - q[1]) * s2];
      for (let j = 0; j < cols; j++) {
        const t = (j + (i % 2 ? 0.5 : 0.1)) / cols;
        g.beginPath();
        g.moveTo(p0[0] + (q0[0] - p0[0]) * t, p0[1] + (q0[1] - p0[1]) * t);
        g.lineTo(p1[0] + (q1[0] - p1[0]) * t, p1[1] + (q1[1] - p1[1]) * t);
        g.stroke();
      }
    }
    g.fillStyle = "rgba(255,255,255,0.07)";
    g.beginPath();
    g.moveTo(p[0], p[1]);
    g.lineTo(q[0], q[1]);
    g.lineTo(q[0] + (apex[0] - q[0]) * 0.12, q[1] + (apex[1] - q[1]) * 0.12);
    g.lineTo(p[0] + (apex[0] - p[0]) * 0.12, p[1] + (apex[1] - p[1]) * 0.12);
    g.closePath();
    g.fill();
    g.restore();
  }
  // толстый край карниза и коньковые рёбра
  g.lineJoin = "round";
  g.lineCap = "round";
  g.strokeStyle = c.trim;
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(...Lw);
  g.lineTo(...Bw);
  g.lineTo(...Rw);
  g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.16)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(Lw[0] + 1, Lw[1] - 1.4);
  g.lineTo(Bw[0], Bw[1] - 1.6);
  g.lineTo(Rw[0] - 1, Rw[1] - 1.4);
  g.stroke();
  g.strokeStyle = shade(c.trim, 8);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(...Bw);
  g.lineTo(...apex);
  g.moveTo(...Lw);
  g.lineTo(...apex);
  g.moveTo(...Rw);
  g.lineTo(...apex);
  g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.2)";
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(Bw[0] - 1, Bw[1] - 1);
  g.lineTo(apex[0] - 1, apex[1] + 1);
  g.stroke();
}
