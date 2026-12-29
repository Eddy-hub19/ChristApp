/** Судно: настоящая объёмная модель (корпус из досок, палуба, парус, груз), которую качает и разворачивает. */
import { KY, KZ, TAU, VIEW, clamp01, dot, glow, hash, mix, normalOf, polygon, shade, type RGB, type V3 } from "./iso";

export interface ShipPose {
  x: number;
  y: number;
  /** Курс: 0 - вправо, отрицательный - вдаль. */
  heading: number;
  roll: number;
  pitch: number;
  heave: number;
}

type P2 = [number, number];

const STERN = -122;
const BOW = 140;
const LENGTH = BOW - STERN;
export const DECK_Z = 20;
const SEG = 18;
const PLANKS = 6;

const along = (s: number) => STERN + s * LENGTH;
const beam = (s: number) => 60 * (s < 0.45 ? 0.64 + 0.36 * Math.sin((s / 0.45) * (Math.PI / 2)) : Math.max(0, Math.cos(((s - 0.45) / 0.55) * (Math.PI / 2))) ** 0.75);
/** Линия борта: корма и нос приподняты. */
const sheer = (s: number) => 34 + 40 * (Math.max(0, s - 0.55) / 0.45) ** 2 + 24 * (Math.max(0, 0.32 - s) / 0.32) ** 2;
const hull = (s: number, t: number, side: number): V3 => [along(s) + (s - 0.5) * 16 * t * t, side * beam(s) * (0.58 + 0.42 * Math.sin((t * Math.PI) / 2)), sheer(s) * t ** 1.15];
const deckHalf = (s: number) => Math.abs(hull(s, (DECK_Z / sheer(s)) ** (1 / 1.15), 1)[1]) - 2;

export function frameOf(pose: ShipPose) {
  const ch = Math.cos(pose.heading), sh = Math.sin(pose.heading);
  const cr = Math.cos(pose.roll), sr = Math.sin(pose.roll);
  const cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
  const turn = (u: number, v: number, z: number): V3 => {
    const v1 = v * cr - z * sr, z1 = v * sr + z * cr;
    const u2 = u * cp - z1 * sp, z2 = u * sp + z1 * cp;
    return [u2 * ch - v1 * sh, u2 * sh + v1 * ch, z2];
  };
  /** Точка модели -> координаты мира на экране. */
  const at = (u: number, v: number, z: number): P2 => {
    const p = turn(u, v, z);
    return [pose.x + p[0], (pose.y + p[1]) * KY - (p[2] + pose.heave) * KZ];
  };
  return { at, turn, depth: (u: number, v: number) => dot(turn(u, v, 0), VIEW) };
}
export type Frame = ReturnType<typeof frameOf>;

/** Грань в координатах модели; `out` - куда она должна смотреть (для отсечения изнанки). */
export function face(c: CanvasRenderingContext2D, f: Frame, pts: V3[], color: RGB, out: V3 | null, edge?: string, light = 1) {
  let n = normalOf(pts[0], pts[1], pts[pts.length - 1]);
  if (dot(n, out ?? VIEW) < 0) n = [-n[0], -n[1], -n[2]];
  let world = f.turn(n[0], n[1], n[2]);
  if (dot(world, VIEW) < 0) {
    if (out) return;
    world = [-world[0], -world[1], -world[2]];
  }
  polygon(c, pts.map((p) => f.at(p[0], p[1], p[2])));
  const fill = shade(color, world, light);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = fill;
  c.lineWidth = 0.7;
  c.stroke();
  if (edge) {
    const a = f.at(...pts[0]), b = f.at(...pts[1]);
    c.strokeStyle = edge;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }
}

export function line(c: CanvasRenderingContext2D, f: Frame, pts: V3[], color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  pts.forEach((p, i) => {
    const [x, y] = f.at(p[0], p[1], p[2]);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  });
  c.stroke();
}

const WOOD: RGB[] = [[132, 78, 40], [150, 92, 48], [139, 84, 43], [158, 98, 52]];

function hullSide(c: CanvasRenderingContext2D, f: Frame, side: number) {
  for (let j = 0; j < PLANKS; j++) {
    const t0 = j / PLANKS, t1 = (j + 1) / PLANKS;
    for (let i = 0; i < SEG; i++) {
      const s0 = i / SEG, s1 = (i + 1) / SEG;
      // верхний пояс крашеный, нижний - тёмный от воды
      const top = j === PLANKS - 1;
      const wood: RGB = top ? [42, 126, 132] : j === 0 ? [88, 54, 34] : WOOD[(j + Math.floor(hash(i >> 2, j * 7 + side) * 4)) % 4];
      face(c, f, [hull(s0, t0, side), hull(s1, t0, side), hull(s1, t1, side), hull(s0, t1, side)], wood, [0, side, 0.15], "rgba(56,28,12,0.65)");
    }
    // стыки досок и гвозди
    for (let i = 2 + (j % 3); i < SEG - 1; i += 4) {
      const n = f.turn(0, side, 0);
      if (dot(n, VIEW) <= 0 || j === PLANKS - 1) continue;
      line(c, f, [hull(i / SEG, t0 + 0.02, side), hull(i / SEG, t1 - 0.02, side)], "rgba(56,28,12,0.55)", 1);
      const [x, y] = f.at(...hull((i + 0.22) / SEG, (t0 + t1) / 2, side));
      c.fillStyle = "rgba(40,22,10,0.7)";
      c.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    }
  }
}

function gunwale(c: CanvasRenderingContext2D, f: Frame, side: number) {
  const top: V3[] = [];
  for (let i = 0; i <= SEG; i++) top.push(hull(i / SEG, 1, side));
  line(c, f, top, "#5a3019", 6.5);
  line(c, f, top.map(([u, v, z]) => [u, v, z + 1.6]), "#d29a58", 2.6);
}

function innerSide(c: CanvasRenderingContext2D, f: Frame, side: number) {
  for (let i = 0; i < SEG; i++) {
    const s0 = i / SEG, s1 = (i + 1) / SEG;
    const a = hull(s0, 1, side), b = hull(s1, 1, side);
    face(c, f, [[along(s0), side * deckHalf(s0), DECK_Z], [along(s1), side * deckHalf(s1), DECK_Z], b, a], [112, 70, 40], null, "rgba(56,28,12,0.5)", 0.82);
    if (i % 3 === 1) line(c, f, [[along(s0), side * deckHalf(s0), DECK_Z], a], "#4a2a16", 3);
  }
}

function deck(c: CanvasRenderingContext2D, f: Frame) {
  const rows = 7;
  for (let j = 0; j < rows; j++) {
    const a = (j / rows) * 2 - 1, b = ((j + 1) / rows) * 2 - 1;
    for (let i = 0; i < SEG; i++) {
      const s0 = i / SEG, s1 = (i + 1) / SEG;
      const tone: RGB[] = [[196, 144, 86], [208, 158, 98], [188, 136, 80]];
      face(c, f, [[along(s0), a * deckHalf(s0), DECK_Z], [along(s1), a * deckHalf(s1), DECK_Z], [along(s1), b * deckHalf(s1), DECK_Z], [along(s0), b * deckHalf(s0), DECK_Z]], tone[Math.floor(hash((i + j * 3) >> 2, j) * 3)], [0, 0, 1], "rgba(96,56,26,0.6)");
      if ((i + j * 2) % 5 === 0) line(c, f, [[along(s0), a * deckHalf(s0), DECK_Z], [along(s0), b * deckHalf(s0), DECK_Z]], "rgba(96,56,26,0.6)", 1);
    }
  }
}

function transom(c: CanvasRenderingContext2D, f: Frame) {
  for (let j = 0; j < PLANKS; j++) {
    const t0 = j / PLANKS, t1 = (j + 1) / PLANKS;
    face(c, f, [hull(0, t0, -1), hull(0, t0, 1), hull(0, t1, 1), hull(0, t1, -1)], j === PLANKS - 1 ? [42, 126, 132] : WOOD[j % 4], [-1, 0, 0], "rgba(56,28,12,0.7)");
  }
  if (dot(f.turn(-1, 0, 0), VIEW) <= 0) return;
  // два окошка кормы, светятся тёплым
  for (const v of [-17, 17]) {
    const u = STERN - 7;
    face(c, f, [[u, v - 9, 17], [u, v + 9, 17], [u, v + 9, 34], [u, v - 9, 34]], [86, 50, 28], [-1, 0, 0]);
    polygon(c, [f.at(u - 1, v - 6, 20), f.at(u - 1, v + 6, 20), f.at(u - 1, v + 6, 31), f.at(u - 1, v - 6, 31)]);
    c.fillStyle = "#ffd87a";
    c.fill();
    line(c, f, [[u - 1, v, 20], [u - 1, v, 31]], "#56321c", 1.6);
  }
}

// ---------- груз ----------
function lathe(c: CanvasRenderingContext2D, f: Frame, u: number, v: number, z: number, rings: readonly (readonly [number, number])[], color: RGB, seam: string) {
  const sides = 12;
  for (let k = 0; k < rings.length - 1; k++) {
    const [z0, r0] = rings[k], [z1, r1] = rings[k + 1];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU, b = ((i + 1) / sides) * TAU, m = (a + b) / 2;
      const p = (ang: number, r: number, h: number): V3 => [u + Math.cos(ang) * r, v + Math.sin(ang) * r, z + h];
      face(c, f, [p(a, r0, z0), p(b, r0, z0), p(b, r1, z1), p(a, r1, z1)], color, [Math.cos(m), Math.sin(m), 0]);
      if (i % 2 === 0 && dot(f.turn(Math.cos(a), Math.sin(a), 0), VIEW) > 0) line(c, f, [p(a, r0, z0), p(a, r1, z1)], seam, 0.9);
    }
  }
}

function disc(f: Frame, u: number, v: number, z: number, r: number): V3[] {
  return Array.from({ length: 12 }, (_, i) => [u + Math.cos((i / 12) * TAU) * r, v + Math.sin((i / 12) * TAU) * r, z] as V3);
}

function barrel(c: CanvasRenderingContext2D, f: Frame, u: number, v: number, r = 13, h = 30) {
  lathe(c, f, u, v, DECK_Z, [[0, r * 0.82], [h * 0.3, r], [h * 0.7, r], [h, r * 0.82]], [168, 100, 50], "rgba(60,30,12,0.6)");
  face(c, f, disc(f, u, v, DECK_Z + h, r * 0.82), [196, 140, 82], [0, 0, 1]);
  for (const [hz, hr] of [[h * 0.14, r * 0.92], [h * 0.82, r * 0.91]]) {
    const hoop = disc(f, u, v, DECK_Z + hz, hr + 0.4).filter((p) => dot(f.turn(p[0] - u, p[1] - v, 0), VIEW) > 0);
    if (hoop.length > 1) line(c, f, hoop.sort((a, b) => f.at(...a)[0] - f.at(...b)[0]), "#3d434d", 2.6);
  }
}

function crate(c: CanvasRenderingContext2D, f: Frame, u: number, v: number, s: number, z = DECK_Z) {
  const a = s / 2;
  const p = (i: number, j: number, k: number): V3 => [u + i * a, v + j * a, z + k * s];
  const sides: [V3[], V3][] = [
    [[p(-1, 1, 0), p(1, 1, 0), p(1, 1, 1), p(-1, 1, 1)], [0, 1, 0]],
    [[p(-1, -1, 0), p(1, -1, 0), p(1, -1, 1), p(-1, -1, 1)], [0, -1, 0]],
    [[p(1, -1, 0), p(1, 1, 0), p(1, 1, 1), p(1, -1, 1)], [1, 0, 0]],
    [[p(-1, -1, 0), p(-1, 1, 0), p(-1, 1, 1), p(-1, -1, 1)], [-1, 0, 0]],
    [[p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], [0, 0, 1]],
  ];
  for (const [pts, n] of sides) {
    if (dot(f.turn(n[0], n[1], n[2]), VIEW) <= 0) continue;
    face(c, f, pts, [190, 134, 72], n);
    line(c, f, [...pts, pts[0]], "#6d4020", 2.4);
    line(c, f, [pts[0], pts[2]], "#8a5529", 2.2);
  }
}

function sack(c: CanvasRenderingContext2D, f: Frame, u: number, v: number, r: number) {
  lathe(c, f, u, v, DECK_Z, [[0, r * 0.85], [r * 0.6, r], [r * 1.2, r * 0.72], [r * 1.5, r * 0.26], [r * 1.85, r * 0.45]], [214, 188, 138], "rgba(140,108,66,0.45)");
  line(c, f, disc(f, u, v, DECK_Z + r * 1.5, r * 0.3).slice(1, 7), "#8a5a2c", 2.2);
}

function coil(c: CanvasRenderingContext2D, f: Frame, u: number, v: number) {
  for (const [r, z] of [[12, 1], [9, 3.5], [6, 5.5]]) {
    const ring = disc(f, u, v, DECK_Z + z, r);
    line(c, f, [...ring, ring[0]], "#7d5d31", 3.6);
    line(c, f, [...ring, ring[0]], "#d9b878", 1.8);
  }
}

// ---------- мачта и парус ----------
const MAST: P2 = [-30, -18];
const MAST_H = 226;
const BRACE = 0.62;
const YARD: P2 = [Math.sin(BRACE), Math.cos(BRACE)];
const AHEAD: P2 = [Math.cos(BRACE), -Math.sin(BRACE)];

function sailPoint(a: number, w: number, time: number, calm: number): V3 {
  const half = mix(56, 66, w);
  const bulge = 30 * (1 - a * a * 0.85) * Math.sin(Math.PI * (w * 0.82 + 0.09)) + calm * 3.4 * Math.sin(time * 2.3 + w * 4 + a * 2.2) * (0.3 + w);
  const z = 200 - w * 98 - 9 * (a * a) * w + calm * 1.6 * Math.sin(time * 3 + a * 5) * w * w;
  return [MAST[0] + 7 + YARD[0] * a * half + AHEAD[0] * bulge, MAST[1] + YARD[1] * a * half + AHEAD[1] * bulge, z];
}

function sail(c: CanvasRenderingContext2D, f: Frame, time: number, calm: number) {
  const cols = 10, rows = 8;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p = (x: number, y: number) => sailPoint((x / cols) * 2 - 1, y / rows, time, calm);
      const color: RGB = j === 5 || j === 6 ? [214, 96, 68] : [250, 236, 204];
      face(c, f, [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], color, null, undefined, 1.08);
    }
  }
  const edge = (fn: (k: number) => V3) => Array.from({ length: 13 }, (_, i) => fn(i / 12));
  for (const a of [-0.6, -0.2, 0.2, 0.6]) line(c, f, edge((k) => sailPoint(a, k, time, calm)), "rgba(150,112,70,0.3)", 1);
  line(c, f, edge((k) => sailPoint(k * 2 - 1, 1, time, calm)), "#a87f52", 2.2);
  line(c, f, edge((k) => sailPoint(-1, k, time, calm)), "#a87f52", 1.8);
  line(c, f, edge((k) => sailPoint(1, k, time, calm)), "#a87f52", 1.8);
  emblem(c, f, time, calm);
}

/** Знак на парусе: кудрявая овечка, лежащая по выпуклости ткани. */
function emblem(c: CanvasRenderingContext2D, f: Frame, time: number, calm: number) {
  const o = f.at(...sailPoint(0, 0.36, time, calm));
  const x = f.at(...sailPoint(0.26, 0.36, time, calm));
  const y = f.at(...sailPoint(0, 0.53, time, calm));
  const flip = x[0] < o[0] ? -1 : 1;
  c.save();
  c.transform(((x[0] - o[0]) * flip) / 18, ((x[1] - o[1]) * flip) / 18, (y[0] - o[0]) / 18, (y[1] - o[1]) / 18, o[0], o[1]);
  c.fillStyle = "#c4573f";
  c.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    c.moveTo(Math.cos(a) * 12 + 6, Math.sin(a) * 10);
    c.arc(Math.cos(a) * 12, Math.sin(a) * 10, 6, 0, TAU);
  }
  c.arc(0, 0, 13, 0, TAU);
  c.fill();
  c.fillStyle = "#faecca";
  c.beginPath();
  c.ellipse(3, 2, 6.5, 7.5, 0, 0, TAU);
  c.fill();
  c.restore();
}

function mast(c: CanvasRenderingContext2D, f: Frame, time: number, calm: number) {
  const [u, v] = MAST;
  const top: V3 = [u, v, MAST_H];
  // дальние ванты - за парусом
  for (const s of [0.32, 0.62]) line(c, f, [top, hull(s, 1, -1)], "#6f5434", 1.6);
  line(c, f, [top, hull(1, 1, 1)], "#6f5434", 1.6);
  line(c, f, [[u, v, DECK_Z], top], "#5b3318", 9);
  line(c, f, [[u - 1.6, v, DECK_Z], [u - 1.6, v, MAST_H]], "#b57a42", 2.6);
  sail(c, f, time, calm);
  // рей и шкоты от нижних углов паруса к бортам
  const yard: V3[] = [[u + 7 - YARD[0] * 62, v - YARD[1] * 62, 201], [u + 7 + YARD[0] * 62, v + YARD[1] * 62, 201]];
  line(c, f, yard, "#5b3318", 6);
  line(c, f, yard.map(([a, b, h]) => [a, b, h + 1.5]), "#b57a42", 1.8);
  line(c, f, [sailPoint(-1, 1, time, calm), hull(0.2, 1, -1)], "#7b5c38", 1.4);
  line(c, f, [sailPoint(1, 1, time, calm), hull(0.24, 1, 1)], "#7b5c38", 1.4);
  // флажок на верхушке
  const flag = (i: number): V3 => [u - i * 8, v - i * 1.2, MAST_H - 2 + Math.sin(time * 6 - i) * calm * i * 0.9];
  for (let i = 0; i < 4; i++) {
    const a = flag(i), b = flag(i + 1);
    face(c, f, [a, b, [b[0], b[1], b[2] - 11 + i * 2], [a[0], a[1], a[2] - 13 + i * 2]], [224, 84, 60], null);
  }
  const [x, y] = f.at(u, v, MAST_H + 3);
  c.fillStyle = "#e8b34a";
  c.beginPath();
  c.arc(x, y, 4, 0, TAU);
  c.fill();
}

function lantern(c: CanvasRenderingContext2D, f: Frame, time: number, calm: number) {
  const u = -108, v = 26;
  line(c, f, [[u, v, DECK_Z], [u, v, 72], [u + 10, v, 76]], "#4c2b15", 4);
  const [hx, hy] = f.at(u + 10, v, 76);
  const sway = Math.sin(time * 1.9) * 0.16 * calm;
  c.save();
  c.translate(hx, hy);
  c.rotate(sway);
  glow(c, 0, 11, 34 + Math.sin(time * 9) * 1.5, "255,196,92", 0.55);
  c.strokeStyle = "#3a3f48";
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, 4);
  c.stroke();
  c.fillStyle = "#ffe29a";
  c.fillRect(-5, 6, 10, 12);
  c.strokeRect(-5, 6, 10, 12);
  c.beginPath();
  c.moveTo(0, 6);
  c.lineTo(0, 18);
  c.stroke();
  c.fillStyle = "#3a3f48";
  c.beginPath();
  c.moveTo(-7, 6);
  c.lineTo(0, 1.5);
  c.lineTo(7, 6);
  c.fill();
  c.fillRect(-6, 18, 12, 2.5);
  c.restore();
}

function stem(c: CanvasRenderingContext2D, f: Frame) {
  const pts: V3[] = [];
  for (let i = 0; i <= 8; i++) pts.push(hull(1, i / 8, 1));
  const [u, , z] = pts[8];
  for (let i = 1; i <= 14; i++) {
    const a = (i / 14) * 4.4;
    const r = 13 * (1 - i / 22);
    pts.push([u - 2 + Math.sin(a) * r, 0, z + 14 - Math.cos(a) * r]);
  }
  line(c, f, pts, "#4f2a14", 7);
  line(c, f, pts.map(([a, b, h]) => [a - 1.5, b, h + 1]), "#c98f4e", 2.2);
}

export interface DeckItem {
  u: number;
  v: number;
  draw: () => void;
}

/** Отражение и тень на воде - до корпуса. */
export function drawShipShadow(c: CanvasRenderingContext2D, pose: ShipPose, time: number) {
  const f = frameOf({ ...pose, heave: 0, roll: 0, pitch: 0 });
  const side = (s: number, k: number): P2 => {
    const [x, y] = f.at(...hull(s, 0, k));
    return [x, y];
  };
  const outline: P2[] = [];
  for (let i = 0; i <= SEG; i++) outline.push(side(i / SEG, 1.15));
  for (let i = SEG; i >= 0; i--) outline.push(side(i / SEG, -1.15));
  for (let k = 3; k >= 0; k--) {
    polygon(c, outline.map(([x, y], i) => [x + Math.sin(time * 2 + i * 0.9 + k) * k * 1.6 + k * 4, y + k * 11] as P2));
    c.fillStyle = `rgba(6,40,66,${0.24 - k * 0.045})`;
    c.fill();
  }
  // тёплое дрожащее отражение паруса
  const [mx, my] = f.at(MAST[0], MAST[1], 0);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = `rgba(250,226,186,${0.17 * (1 - i / 10)})`;
    c.beginPath();
    c.ellipse(mx + 26 + Math.sin(time * 2.4 + i) * 7, my + 52 + i * 9, 40 - i * 2.6, 2.6, 0, 0, TAU);
    c.fill();
  }
}

export function drawShip(c: CanvasRenderingContext2D, pose: ShipPose, time: number, calm: number, crew: (f: Frame) => DeckItem[]) {
  const f = frameOf(pose);
  c.lineJoin = "round";
  // перо руля
  line(c, f, [[STERN - 8, 0, 30], [STERN - 16, 0, 2]], "#4f2a14", 7);
  hullSide(c, f, -1);
  deck(c, f);
  innerSide(c, f, -1);
  gunwale(c, f, -1);
  transom(c, f);
  const items: DeckItem[] = [
    { u: -76, v: -24, draw: () => barrel(c, f, -76, -24, 14, 34) },
    { u: -97, v: -8, draw: () => barrel(c, f, -97, -8, 12, 28) },
    { u: -48, v: -28, draw: () => { crate(c, f, -48, -28, 28); crate(c, f, -50, -28, 19, DECK_Z + 28); } },
    { u: -84, v: 18, draw: () => sack(c, f, -84, 18, 13) },
    { u: -68, v: 30, draw: () => sack(c, f, -68, 30, 10) },
    { u: 46, v: -24, draw: () => crate(c, f, 46, -24, 22) },
    { u: 68, v: -14, draw: () => barrel(c, f, 68, -14, 10, 24) },
    { u: 94, v: -1, draw: () => coil(c, f, 92, -1) },
    { u: MAST[0], v: MAST[1], draw: () => mast(c, f, time, calm) },
    { u: -108, v: 26, draw: () => lantern(c, f, time, calm) },
    ...crew(f),
  ];
  items.sort((a, b) => f.depth(a.u, a.v) - f.depth(b.u, b.v)).forEach((i) => i.draw());
  innerSide(c, f, 1);
  hullSide(c, f, 1);
  gunwale(c, f, 1);
  stem(c, f);
}

/** Пена вдоль бортов, усы от носа и кильватерный след. */
export function drawWake(c: CanvasRenderingContext2D, pose: ShipPose, time: number, speed: number) {
  const f = frameOf({ ...pose, heave: 0, roll: 0, pitch: 0 });
  /** Мазок пены, вытянутый по ходу судна. */
  const dash = (u: number, v: number, len: number, width: number, a: number) => line(c, f, [[u - len / 2, v, 1], [u + len / 2, v, 1]], `rgba(236,252,255,${clamp01(a)})`, width);
  // след за кормой: светлая вода и пенные прожилки, расходящиеся назад
  for (let k = 0; k < 3; k++) {
    const far = 130 + k * 95, half = 24 + k * 20;
    polygon(c, [f.at(STERN, -16, 0), f.at(STERN - far, -half - 20, 0), f.at(STERN - far - 30, 0, 0), f.at(STERN - far, half + 20, 0), f.at(STERN, 16, 0)]);
    c.fillStyle = `rgba(170,232,238,${(0.13 - k * 0.03) * speed})`;
    c.fill();
  }
  for (let i = 0; i < 130; i++) {
    const age = (i / 130 + time * 0.16) % 1;
    const off = hash(i, 5) * 2 - 1;
    const v = off * (15 + age * 80) + Math.sin(time * 2 + i) * 2.5;
    dash(STERN - 4 - age * 340, v, 5 + hash(i, 9) * 20 * (1 - age * 0.4), 1.2 + hash(i, 2) * 3.4 * (1 - age), (1 - age) ** 1.5 * 0.7 * speed);
  }
  for (const side of [-1, 1]) {
    // расходящиеся волны
    for (let k = 0; k < 3; k++) {
      const start = (time * 0.35 + k / 3) % 1;
      const pts: V3[] = [];
      for (let i = 0; i <= 10; i++) {
        const d = i / 10;
        pts.push([BOW - 4 - d * (90 + start * 190), side * (6 + d * (40 + start * 90)) + Math.sin(d * 9 + time * 3) * 1.6, 0]);
      }
      line(c, f, pts, `rgba(225,250,255,${0.3 * (1 - start) * speed})`, 3 - start * 2);
    }
    // лента пены с рваным краем прямо у борта
    for (const [reach, alpha] of [[15, 0.3], [7, 0.72]]) {
      const inner: P2[] = [], outer: P2[] = [];
      for (let i = 0; i <= 34; i++) {
        const s = i / 34;
        const [u, v] = hull(s, 0, side);
        const wave = Math.sin(time * 4.4 - i * 0.9 + side) * 0.35 + hash(i, side + 4) * 0.8;
        inner.push(f.at(u, v * 0.92, 1));
        outer.push(f.at(u + (s > 0.96 ? 6 : 0), v + side * (2 + reach * (0.45 + wave * 0.7) * (0.7 + s * 0.6)), 1));
      }
      polygon(c, [...inner, ...outer.reverse()]);
      c.fillStyle = `rgba(240,253,255,${alpha * (0.45 + speed * 0.55)})`;
      c.fill();
    }
  }
  for (let i = 0; i < 16; i++) {
    const k = (time * 1.4 + i / 16) % 1;
    const side = i % 2 ? 1 : -1;
    const [x, y] = f.at(BOW - 8 - k * 30, side * (8 + k * 24), Math.sin(k * Math.PI) * 17);
    c.fillStyle = `rgba(255,255,255,${(1 - k) * 0.85 * speed})`;
    c.beginPath();
    c.arc(x, y, 2.4 * (1 - k * 0.5), 0, TAU);
    c.fill();
  }
}
