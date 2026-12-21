/**
 * Алмазные врата в мировой изометрии: массивная каменная арка на восточной границе острова логова.
 * Объём - призмы (колонны, притолок, цоколь), фасад смотрит на +x (его всегда видит камера); резьба, двери и гнёзда рисуются в
 * координатах фасада (v - вдоль стены, h - высота), поэтому не выходят за колонны. Вокруг: тропа от логова, корни, папоротники, камни, светлячки.
 * Без аллокаций на кадр (кроме градиентов), детерминировано.
 */
import { prism, poly, ell, type Piece, type PieceEnv, type Cols } from "./kingdomFort";
import { ISO_X, ISO_Y, SECRET } from "./kingdomMap";
import { drawKeyIcon } from "./kingdomSecret";

const TAU = Math.PI * 2;
const BLUE = "92,200,255";
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const STONE: Cols = { l: "#585b62", r: "#41444c", t: "#747880", line: "rgba(8,12,20,0.45)" };
const STONE_DK: Cols = { l: "#4b4e56", r: "#363940", t: "#62666e", line: "rgba(8,12,20,0.45)" };
/** Глубина арки по x и положение фасада (фасад на +x). */
const DEPTH = 44;
const HALF = 80;
const PILLAR_W = 38;
const PILLAR_H = 140;
const LINTEL_H = 52;
const OPEN_H = 98;
const ARCH_TOP = 137;
const OPEN_V = HALF - PILLAR_W;

function glow(c: CanvasRenderingContext2D, X: number, Y: number, rx: number, ry: number, a: number) {
  if (a <= 0.004) return;
  c.save();
  c.translate(X, Y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(${BLUE},${a})`);
  g.addColorStop(1, `rgba(${BLUE},0)`);
  c.fillStyle = g;
  c.fillRect(-rx, -rx, rx * 2, rx * 2);
  c.restore();
}

/** Контур проёма арки в координатах фасада: прямые бока до OPEN_H и дуга до ARCH_TOP. */
function archPath(c: CanvasRenderingContext2D, inset = 0) {
  const w = OPEN_V - inset;
  c.beginPath();
  c.moveTo(-w, 0);
  c.lineTo(-w, OPEN_H);
  c.bezierCurveTo(-w, ARCH_TOP - inset * 0.5, -w * 0.45, ARCH_TOP - inset, 0, ARCH_TOP - inset);
  c.bezierCurveTo(w * 0.45, ARCH_TOP - inset, w, ARCH_TOP - inset * 0.5, w, OPEN_H);
  c.lineTo(w, 0);
  c.closePath();
}

function runeAt(c: CanvasRenderingContext2D, v: number, h: number, kind: number, s: number) {
  c.beginPath();
  if (kind === 0) {
    c.moveTo(v - s, h);
    c.lineTo(v + s, h);
    c.moveTo(v, h - s);
    c.lineTo(v, h + s);
  } else if (kind === 1) {
    c.moveTo(v - s, h - s);
    c.lineTo(v + s, h + s);
    c.moveTo(v + s, h - s);
    c.lineTo(v, h);
  } else {
    c.moveTo(v - s, h - s);
    c.lineTo(v, h + s);
    c.lineTo(v + s, h - s);
  }
  c.stroke();
}

interface GateCtx {
  c: CanvasRenderingContext2D;
  z: number;
  now: number;
  open: boolean;
  ease: number;
  pulse: number;
  keys: number;
}

/** Фасад: преобразование (v, h) -> экран на плоскости x = xf. */
function onFacade(e: PieceEnv, xf: number, fn: () => void) {
  const o = e.P(xf, SECRET.gate.y);
  const { c, z } = e;
  c.save();
  c.translate(o.X, o.Y);
  c.transform(-ISO_X * z, ISO_Y * z, 0, -z, 0, 0);
  fn();
  c.restore();
}

function mossPatch(c: CanvasRenderingContext2D, v: number, h: number, rv: number, rh: number, seed: number) {
  c.fillStyle = "rgba(74,110,56,0.8)";
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.ellipse(v + (hash(seed + i) - 0.5) * rv * 1.4, h + (hash(seed + i * 3) - 0.5) * rh, rv * (0.35 + hash(seed + i * 5) * 0.4), rh * (0.4 + hash(seed + i * 7) * 0.4), 0, 0, TAU);
    c.fill();
  }
  c.fillStyle = "rgba(112,150,78,0.5)";
  c.beginPath();
  c.ellipse(v, h + rh * 0.2, rv * 0.5, rh * 0.28, 0, 0, TAU);
  c.fill();
}

/** Кладка и трещины на фасаде колонны (границы - строго внутри колонны). */
function pillarFace(g: GateCtx, v0: number, v1: number, seed: number) {
  const { c, now, pulse, keys } = g;
  // швы кладки: ряды со сдвигом
  c.strokeStyle = "rgba(10,14,22,0.42)";
  c.lineWidth = 1.1;
  c.beginPath();
  const rows = 7;
  for (let i = 1; i < rows; i++) {
    const h = (PILLAR_H * i) / rows;
    c.moveTo(v0, h);
    c.lineTo(v1, h);
    const mid = v0 + (v1 - v0) * (0.3 + hash(seed + i) * 0.4);
    c.moveTo(mid, h);
    c.lineTo(mid, h - PILLAR_H / rows);
  }
  c.stroke();
  // трещины и сколы
  c.strokeStyle = "rgba(6,8,14,0.65)";
  c.lineWidth = 1.5;
  c.beginPath();
  const cv = v0 + (v1 - v0) * (0.3 + hash(seed) * 0.4);
  c.moveTo(cv, 28 + hash(seed + 2) * 20);
  c.lineTo(cv + 5, 52);
  c.lineTo(cv - 3, 70);
  c.lineTo(cv + 4, 88);
  c.moveTo(cv + 5, 52);
  c.lineTo(cv + 12, 60);
  c.stroke();
  c.fillStyle = "rgba(20,22,30,0.55)";
  c.beginPath();
  c.moveTo(v1 - 9, PILLAR_H);
  c.lineTo(v1, PILLAR_H);
  c.lineTo(v1, PILLAR_H - 13);
  c.lineTo(v1 - 4, PILLAR_H - 8);
  c.closePath();
  c.fill();
  // руны: узкий столбец по центру колонны, не шире колонны
  const cx = (v0 + v1) / 2;
  const k = g.open ? 1 : 0.22 + pulse * 0.12 + keys * 0.18;
  c.strokeStyle = `rgba(${BLUE},${0.28 + 0.62 * k})`;
  c.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) runeAt(c, cx, 26 + i * 18, Math.floor(hash(seed * 3 + i) * 3), 4.2);
  if (k > 0.5) {
    c.shadowColor = `rgba(${BLUE},1)`;
    c.shadowBlur = 5 * k * (0.8 + Math.sin(now / 300) * 0.2);
    for (let i = 0; i < 5; i++) runeAt(c, cx, 26 + i * 18, Math.floor(hash(seed * 3 + i) * 3), 4.2);
    c.shadowBlur = 0;
  }
  mossPatch(c, v0 + (v1 - v0) * 0.45, 10, (v1 - v0) * 0.5, 9, seed);
  mossPatch(c, v1 - 6, PILLAR_H - 22, 8, 10, seed + 9);
}

function door(g: GateCtx, side: -1 | 1, off: number) {
  const { c } = g;
  const w = OPEN_V;
  const ww = w + 30;
  const v0 = side < 0 ? -ww - off : off;
  const v1 = v0 + ww;
  const grad = c.createLinearGradient(0, 0, 0, ARCH_TOP);
  grad.addColorStop(0, "#30333b");
  grad.addColorStop(1, "#3d4048");
  c.fillStyle = grad;
  c.fillRect(v0, -10, ww, ARCH_TOP + 30);
  // каменные плиты двери: крупные блоки, швы, выбоины
  c.strokeStyle = "rgba(6,8,14,0.6)";
  c.lineWidth = 1.4;
  c.beginPath();
  for (let i = 1; i < 6; i++) {
    c.moveTo(v0, (ARCH_TOP * i) / 6);
    c.lineTo(v1, (ARCH_TOP * i) / 6);
  }
  c.moveTo((v0 + v1) / 2, 0);
  c.lineTo((v0 + v1) / 2, ARCH_TOP);
  c.stroke();
  c.fillStyle = "rgba(0,0,0,0.22)";
  for (let i = 0; i < 6; i++) c.fillRect(v0 + 3 + hash(i + side * 9) * (w - 12), 8 + i * 22, 6 + hash(i * 5) * 8, 3);
  // знак на створке
  const gl = g.open ? 0.4 + g.ease * 0.6 : 0.22 + g.pulse * 0.12 + g.keys * 0.12;
  c.strokeStyle = `rgba(${BLUE},${gl})`;
  c.lineWidth = 1.8;
  const cx = side < 0 ? -w * 0.5 - off : w * 0.5 + off;
  c.beginPath();
  c.moveTo(cx, 46);
  c.lineTo(cx + 8, 68);
  c.lineTo(cx, 90);
  c.lineTo(cx - 8, 68);
  c.closePath();
  c.stroke();
}

/** Корни, папоротники и мелкие камни у основания (мировые координаты, перед фасадом и по бокам). */
function groundClutter(e: PieceEnv) {
  const { c, P, z } = e;
  const g = SECRET.gate;
  c.lineCap = "round";
  // корни: от колонн по земле
  c.strokeStyle = "#3a2a1c";
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    const y0 = g.y + side * (PILLAR_W / 2 + OPEN_V / 2 + 4 + (i >> 1) * 5);
    const a = P(g.x + DEPTH / 2 - 4, y0);
    const b = P(g.x + DEPTH / 2 + 14 + hash(i) * 14, y0 + side * (10 + hash(i + 3) * 16));
    const m = P(g.x + DEPTH / 2 + 6, y0 + side * 8);
    c.lineWidth = (3.6 - (i >> 1)) * z;
    c.beginPath();
    c.moveTo(a.X, a.Y);
    c.quadraticCurveTo(m.X, m.Y - 6 * z, b.X, b.Y);
    c.stroke();
  }
  // папоротники
  for (let i = 0; i < 7; i++) {
    const wx = g.x - 24 + hash(i * 3) * 70;
    const wy = g.y + (hash(i * 5 + 1) - 0.5) * 190;
    if (Math.abs(wy - g.y) < OPEN_V + 6 && wx < g.x + DEPTH / 2) continue;
    const q = P(wx, wy);
    c.strokeStyle = i % 2 ? "#4f8a48" : "#3b7040";
    c.lineWidth = 1.7 * z;
    for (let k = -3; k <= 3; k++) {
      c.beginPath();
      c.moveTo(q.X, q.Y);
      c.quadraticCurveTo(q.X + k * 4 * z, q.Y - 12 * z, q.X + k * 7.5 * z, q.Y - (10 + 4 * (3 - Math.abs(k))) * z);
      c.stroke();
    }
  }
  // камни
  const stones: [number, number, number][] = [[g.x + 20, g.y - 104, 9], [g.x + 10, g.y + 112, 11], [g.x - 30, g.y + 70, 6], [g.x + 40, g.y + 96, 5], [g.x - 18, g.y - 92, 7]];
  for (const [sx, sy, r] of stones) {
    const q = P(sx, sy);
    ell(c, q.X, q.Y + 1 * z, r * 1.35 * z, r * 0.55 * z, "rgba(0,0,0,0.3)");
    poly(c, [{ X: q.X - r * z, Y: q.Y }, { X: q.X - r * 0.6 * z, Y: q.Y - r * 0.9 * z }, { X: q.X + r * 0.5 * z, Y: q.Y - r * 0.8 * z }, { X: q.X + r * z, Y: q.Y }], "#4a4d55");
    poly(c, [{ X: q.X + r * 0.5 * z, Y: q.Y - r * 0.8 * z }, { X: q.X + r * z, Y: q.Y }, { X: q.X + r * 0.1 * z, Y: q.Y + r * 0.2 * z }], "#383a41");
  }
}

function fireflies(e: PieceEnv, base: { X: number; Y: number }, open: boolean) {
  const { c, z, now } = e;
  const n = 6;
  const night = 0.35 + e.night * 0.65;
  for (let i = 0; i < n; i++) {
    const ph = now / (2600 + i * 260) + i * 1.7;
    const x = base.X + Math.cos(ph) * (60 + (i % 3) * 22) * z;
    const y = base.Y - (30 + (i * 17) % 90) * z + Math.sin(ph * 1.7) * 14 * z;
    const a = (0.35 + 0.65 * Math.abs(Math.sin(now / 700 + i * 2.1))) * night * (open ? 1.25 : 1);
    glow(c, x, y, 7 * z, 7 * z, Math.min(0.9, a));
    c.fillStyle = `rgba(210,245,255,${Math.min(1, a)})`;
    c.fillRect(x - 0.9, y - 0.9, 1.8 * z, 1.8 * z);
  }
}

export function drawGate(e: PieceEnv) {
  const { c, P, z, world, now } = e;
  const g0 = SECRET.gate;
  const open = world.secretOpen;
  const fx = world.secretFx;
  const t = open ? (fx.openAt > 0 ? now - fx.openAt : 1e9) : -1;
  const slide = open ? clamp01(t / 3500) : 0;
  const ease = slide * slide * (3 - 2 * slide);
  const pulse = 0.5 + Math.sin(now / 900) * 0.5;
  const keys = world.keysPlaced() + (open ? 0 : 0);
  const g: GateCtx = { c, z, now, open, ease, pulse, keys };
  const shake = open && t >= 0 && t < 2000 ? (1 - t / 2000) * 2.4 : 0;
  const ox = shake ? Math.sin(now / 23) * shake * z : 0;
  const oy = shake ? Math.cos(now / 31) * shake * 0.6 * z : 0;
  const base = P(g0.x + DEPTH / 2, g0.y);
  // мягкое свечение земли и ночью (в отдельном проходе света)
  const glowA = (0.09 + pulse * 0.05 + keys * 0.03 + world.nightK * 0.12) * (open ? 1.5 : 1);
  glow(c, base.X, base.Y - 30 * z, 130 * z, 70 * z, glowA);
  if (e.night > 0.15) {
    const bx = base.X;
    const by = base.Y - 70 * z;
    const k = e.night * (0.3 + keys * 0.08 + pulse * 0.1) * (open ? 1.5 : 1);
    e.lights.push(() => glow(c, bx, by, 170 * z, 120 * z, Math.min(0.55, k)));
  }
  c.save();
  c.translate(ox, oy);
  const x0 = g0.x;
  const x1 = g0.x + DEPTH;
  // тень и цоколь
  const sh = P(x0 + DEPTH / 2, g0.y);
  ell(c, sh.X + 6 * z, sh.Y + 2 * z, 112 * z, 34 * z, "rgba(8,10,14,0.38)");
  prism(c, P, z, x0 - 6, g0.y - HALF - 8, x1 + 8, g0.y + HALF + 8, 0, 7, STONE_DK, 0);
  // колонны и притолок (объём)
  const yl = g0.y - HALF;
  const yr = g0.y + HALF;
  prism(c, P, z, x0, yl, x1, yl + PILLAR_W, 0, PILLAR_H, STONE, 6);
  prism(c, P, z, x0, yr - PILLAR_W, x1, yr, 0, PILLAR_H, STONE, 6);
  prism(c, P, z, x0 - 3, yl - 3, x1 + 3, yl + PILLAR_W + 3, PILLAR_H - 2, 5, STONE_DK);
  prism(c, P, z, x0 - 3, yr - PILLAR_W - 3, x1 + 3, yr + 3, PILLAR_H - 2, 5, STONE_DK);
  // перемычка над проёмом и притолок
  prism(c, P, z, x0 - 2, yl + PILLAR_W, x1 + 2, yr - PILLAR_W, OPEN_H, PILLAR_H - OPEN_H + 6, STONE, 1);
  prism(c, P, z, x0 - 4, yl - 4, x1 + 4, yr + 4, PILLAR_H + 3, LINTEL_H, STONE, 1);
  prism(c, P, z, x0 - 8, yl - 8, x1 + 8, yr + 8, PILLAR_H + 3 + LINTEL_H, 6, STONE_DK);
  // проём: контур арки на фасаде обрезает тёмную глубину и створки, утопленные внутрь (параллакс)
  c.save();
  const baseT = c.getTransform();
  const fo0 = P(x1 + 2, g0.y);
  c.translate(fo0.X, fo0.Y);
  c.transform(-ISO_X * z, ISO_Y * z, 0, -z, 0, 0);
  archPath(c);
  c.clip();
  c.setTransform(baseT);
  onFacade(e, x1 - 8, () => {
    archPath(c, -30);
    const pg = c.createLinearGradient(0, 0, 0, ARCH_TOP);
    pg.addColorStop(0, open ? `rgba(70,150,225,${0.35 + 0.4 * ease})` : "#0a1220");
    pg.addColorStop(1, open ? "#0d2442" : "#0c1626");
    c.fillStyle = pg;
    c.fillRect(-OPEN_V - 40, -10, OPEN_V * 2 + 80, ARCH_TOP + 30);
    if (open) {
      c.fillStyle = `rgba(${BLUE},${0.08 + 0.22 * ease})`;
      c.fillRect(-OPEN_V * 0.4, 0, OPEN_V * 0.8, ARCH_TOP + 20);
    }
    const off = ease * OPEN_V * 0.94;
    door(g, -1, off);
    door(g, 1, off);
  });
  c.restore();
  // дуга проёма поверх фасада: вырез в перемычке и кольцо замковых камней
  onFacade(e, x1 + 2, () => {
    // кольцо замковых камней
    c.lineWidth = 7;
    c.strokeStyle = "#6a6e77";
    archPath(c, -3);
    c.stroke();
    c.lineWidth = 1.2;
    c.strokeStyle = "rgba(8,10,18,0.6)";
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * (i / 12);
      const rv = Math.cos(a) * (OPEN_V + 3);
      const rh = OPEN_H + Math.sin(a) * (ARCH_TOP - OPEN_H + 3);
      c.beginPath();
      c.moveTo(rv, rh);
      c.lineTo(Math.cos(a) * (OPEN_V + 11), OPEN_H + Math.sin(a) * (ARCH_TOP - OPEN_H + 11));
      c.stroke();
    }
    // кладка и резьба колонн (строго внутри колонн: v в пределах ширины колонны)
    pillarFace(g, -HALF + 3, -OPEN_V - 3, 11);
    pillarFace(g, OPEN_V + 3, HALF - 3, 29);
    // притолок: сколы, мох, трещины
    c.strokeStyle = "rgba(6,8,14,0.6)";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-20, PILLAR_H + 6);
    c.lineTo(-14, PILLAR_H + 20);
    c.lineTo(-22, PILLAR_H + 34);
    c.moveTo(46, PILLAR_H + 38);
    c.lineTo(40, PILLAR_H + 26);
    c.stroke();
    mossPatch(c, -48, PILLAR_H + LINTEL_H - 4, 22, 6, 41);
    mossPatch(c, 54, PILLAR_H + LINTEL_H - 3, 14, 5, 63);
    c.strokeStyle = `rgba(${BLUE},${0.18 + keys * 0.1 + (open ? 0.3 : 0)})`;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-HALF + 8, PILLAR_H + 29);
    c.lineTo(HALF - 8, PILLAR_H + 29);
    c.stroke();
    // три гнезда ключей в притолке: порядок бит 1, 2, 4
    for (let i = 0; i < 3; i++) {
      const bit = 1 << i;
      const sv = (i - 1) * 30;
      const sh2 = PILLAR_H + 29;
      const has = (world.secret.i & bit) !== 0 || open;
      c.fillStyle = "#171a22";
      c.beginPath();
      c.arc(sv, sh2, 9, 0, TAU);
      c.fill();
      c.strokeStyle = "#868a93";
      c.lineWidth = 1.8;
      c.stroke();
      if (!has) {
        c.strokeStyle = "rgba(70,100,140,0.5)";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(sv, sh2, 4, 0, TAU);
        c.stroke();
      }
    }
  });
  c.restore();
  // ключи и свечение гнёзд (экранные координаты: считаем центр гнезда через проекцию фасада)
  const fo = P(x1 + 2, g0.y);
  for (let i = 0; i < 3; i++) {
    const bit = 1 << i;
    const has = (world.secret.i & bit) !== 0 || open;
    if (!has) continue;
    const sv = (i - 1) * 30;
    const sx = fo.X - ISO_X * z * sv + ox;
    const sy = fo.Y + ISO_Y * z * sv - (PILLAR_H + 29) * z + oy;
    const since = now - (fx.putAt[bit] ?? -1e9);
    const flash = since >= 0 && since < 700 ? 1 - since / 700 : 0;
    const a = open ? 0.75 + Math.sin(now / 200 + i) * 0.25 : 0.7;
    glow(c, sx, sy, (22 + flash * 20) * z, (22 + flash * 20) * z, 0.38 * a + flash * 0.6);
    drawKeyIcon(c, sx, sy, 15 * z, bit, now);
  }
  groundClutter(e);
  fireflies(e, base, open);
}

/** Тропа от логова к вратам: плоские плиты на земле (глубина минимальна, чтобы не перекрывать игроков). */
export function drawGatePath(e: PieceEnv) {
  const { c, P, z } = e;
  const pts = SECRET.path;
  let n = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    for (let d = 0; d < len; d += 22) {
      const k = d / len;
      const j = hash(n * 3.1);
      const wx = ax + (bx - ax) * k + (hash(n + 7) - 0.5) * 16;
      const wy = ay + (by - ay) * k + (hash(n + 3) - 0.5) * 18;
      const rw = 8 + j * 5;
      const q = P(wx, wy);
      const tone = 0.5 + hash(n * 1.7) * 0.25;
      c.fillStyle = `rgba(${Math.round(92 * tone + 30)},${Math.round(94 * tone + 30)},${Math.round(100 * tone + 28)},0.92)`;
      c.beginPath();
      c.ellipse(q.X, q.Y, rw * 1.45 * z, rw * 0.7 * z, 0, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(10,12,18,0.4)";
      c.lineWidth = z;
      c.stroke();
      if (hash(n * 5.3) > 0.7) {
        c.fillStyle = "rgba(80,120,60,0.6)";
        c.beginPath();
        c.ellipse(q.X - rw * 0.4 * z, q.Y, rw * 0.5 * z, rw * 0.2 * z, 0, 0, TAU);
        c.fill();
      }
      n++;
    }
  }
}

export function gatePieces(): Piece[] {
  const g = SECRET.gate;
  const p = SECRET.path[1];
  return [
    { d: p[0] + p[1] - 400, x: p[0], y: p[1], ch: 13, terr: g.territory, margin: 260, draw: drawGatePath },
    { d: g.x + g.y + 34, x: g.x, y: g.y, ch: 13, terr: g.territory, margin: 190, draw: drawGate },
  ];
}
