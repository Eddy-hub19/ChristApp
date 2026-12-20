/**
 * Секретная ветка «Алмазные врата»: врата, древнее дерево, странный камень, место рыбалки, иконка ключа,
 * алмазный страж, энергокристалл арены и интерьер святилища. Всё рисуется процедурно на Canvas, без аллокаций на кадр (кроме градиентов).
 */
import { prism, poly, ell, type Piece, type PieceEnv, type Cols, type Proj } from "./kingdomFort";
import { ISO_X, ISO_Y, SECRET, SECRET_KEY_FISH, SECRET_KEY_ROCK, SECRET_KEY_TREE, type InteriorDef, type Rect } from "./kingdomMap";
import type { BeastView, CaveMobView, KingdomWorld } from "./kingdomWorld";
import type { MineLight } from "./kingdomMine";

const TAU = Math.PI * 2;
/** Круг радиуса R в мире на экране - эллипс с этими полуосями (на единицу R). */
const EX = ISO_X * Math.SQRT2;
const EY = ISO_Y * Math.SQRT2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const BLUE = "92,200,255";

/** Мягкое пятно: радиальный градиент от цвета к прозрачному. */
function blob(c: CanvasRenderingContext2D, X: number, Y: number, rx: number, ry: number, rgb: string, a: number) {
  if (a <= 0.004 || rx < 1) return;
  c.save();
  c.translate(X, Y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(-rx, -rx, rx * 2, rx * 2);
  c.restore();
}

/** Четырёхконечная искра. */
function sparkle(c: CanvasRenderingContext2D, X: number, Y: number, s: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(X, Y - s);
  c.quadraticCurveTo(X, Y, X + s, Y);
  c.quadraticCurveTo(X, Y, X, Y + s);
  c.quadraticCurveTo(X, Y, X - s, Y);
  c.quadraticCurveTo(X, Y, X, Y - s);
  c.fill();
}

function pts(c: CanvasRenderingContext2D, p: number[][], fill: string | CanvasGradient, stroke?: string) {
  c.fillStyle = fill;
  c.beginPath();
  p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.stroke();
  }
}

/** Кристальный осколок: острая призма от основания (x,y) вверх на h, наклон lean. */
function shard(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lean: number, lit: number) {
  const tx = x + lean;
  const ty = y - h;
  pts(c, [[x - w, y], [tx - w * 0.25, ty + h * 0.18], [tx, ty], [x, y]], `rgba(${lit > 0.6 ? "120,215,255" : "70,150,225"},0.95)`);
  pts(c, [[x, y], [tx, ty], [tx + w * 0.3, ty + h * 0.2], [x + w, y]], `rgba(${lit > 0.6 ? "190,240,255" : "110,180,245"},0.95)`);
  c.fillStyle = `rgba(255,255,255,${0.25 + lit * 0.4})`;
  c.fillRect(tx - 0.8, ty + h * 0.2, 1.6, h * 0.3);
}

// ---------------------------------------------------------------------------------------------- иконка ключа

const KEY_TINT: Record<number, [string, string]> = { 1: ["#8cf0cf", "#2fb59a"], 2: ["#a8e0ff", "#3a9ae8"], 4: ["#c4b8ff", "#6a5ae0"] };

/** Маленький кристальный ключ с центром в (x, y). */
export function drawKeyIcon(c: CanvasRenderingContext2D, x: number, y: number, size: number, bit: number, now: number): void {
  const [hi, lo] = KEY_TINT[bit] ?? KEY_TINT[2];
  const s = size / 20;
  const pulse = 0.85 + Math.sin(now / 260 + bit) * 0.15;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.shadowColor = hi;
  c.shadowBlur = 8 * pulse * Math.min(1, s * 2);
  c.fillStyle = lo;
  c.fillRect(-1.4, -2, 2.8, 12);
  c.fillRect(1.4, 5, 3.5, 2);
  c.fillRect(1.4, 8.5, 2.5, 2);
  pts(c, [[0, -10], [6, -5], [0, 1], [-6, -5]], lo);
  pts(c, [[0, -10], [6, -5], [0, -4]], hi);
  pts(c, [[0, -10], [-6, -5], [0, -4]], "rgba(255,255,255,0.85)");
  c.shadowBlur = 0;
  c.restore();
}

// ---------------------------------------------------------------------------------------------- ворота

const GATE_STONE: Cols = { l: "#5f6269", r: "#484b54", t: "#767a82", line: "rgba(10,14,24,0.4)" };

/** Резные символы на столбе: сегменты, светятся синим с силой k. */
function runes(c: CanvasRenderingContext2D, x: number, y0: number, n: number, k: number, now: number) {
  c.strokeStyle = `rgba(${BLUE},${0.25 + 0.65 * k})`;
  c.lineWidth = 1.6;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const y = y0 + i * 14;
    const v = Math.floor(hash(i * 7.3 + x) * 3);
    if (v === 0) {
      c.moveTo(x - 4, y);
      c.lineTo(x + 4, y);
      c.moveTo(x, y - 4);
      c.lineTo(x, y + 4);
    } else if (v === 1) {
      c.moveTo(x - 4, y - 4);
      c.lineTo(x + 4, y + 4);
      c.moveTo(x + 4, y - 4);
      c.lineTo(x, y);
    } else {
      c.moveTo(x - 4, y + 4);
      c.lineTo(x, y - 4);
      c.lineTo(x + 4, y + 4);
    }
  }
  c.stroke();
  if (k > 0.3) {
    c.shadowColor = `rgba(${BLUE},1)`;
    c.shadowBlur = 6 * k * (0.8 + Math.sin(now / 300) * 0.2);
    c.stroke();
    c.shadowBlur = 0;
  }
}

function moss(c: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number) {
  c.fillStyle = "rgba(78,112,58,0.85)";
  for (let i = 0; i < 4; i++) {
    const mx = x + (hash(seed + i) - 0.5) * w;
    ell(c, mx, y + hash(seed + i * 3) * 10, 4 + hash(seed + i * 5) * 5, 2.2, "rgba(86,120,62,0.85)");
  }
}

function drawGate(e: PieceEnv) {
  const { c, P, z, world, now } = e;
  const g = SECRET.gate;
  const open = world.secretOpen;
  const fx = world.secretFx;
  const t = open ? (fx.openAt > 0 ? now - fx.openAt : 1e9) : -1;
  const slide = open ? clamp01(t / 3500) : 0;
  const ease = slide * slide * (3 - 2 * slide);
  const base = P(g.x, g.y);
  const shake = open && t >= 0 && t < 2000 ? (1 - t / 2000) * 3 : 0;
  const ox = shake ? Math.sin(now / 23) * shake : 0;
  const oy = shake ? Math.cos(now / 31) * shake * 0.6 : 0;
  const pulse = 0.5 + Math.sin(now / 900) * 0.5;
  const glowA = (0.1 + pulse * 0.08 + world.nightK * 0.18) * (open ? 1.6 : 1);
  // подсветка земли и ночное свечение
  blob(c, base.X, base.Y - 40 * z, 120 * z, 70 * z, BLUE, glowA);
  if (e.night > 0.15) {
    const bx = base.X;
    const by = base.Y - 60 * z;
    const k = e.night * (0.35 + pulse * 0.2) * (open ? 1.5 : 1);
    e.lights.push(() => blob(c, bx, by, 150 * z, 110 * z, BLUE, Math.min(0.6, k)));
  }
  c.save();
  c.translate(base.X + ox * z, base.Y + oy * z);
  c.scale(z, z);
  ell(c, 0, 4, 78, 18, "rgba(10,14,20,0.38)");
  // проход за дверями
  const pw = 34;
  const px = -pw;
  const py = -128;
  const ph = 128;
  const pg = c.createLinearGradient(0, py, 0, py + ph);
  pg.addColorStop(0, open ? "#102a4a" : "#0b1424");
  pg.addColorStop(1, open ? `rgba(60,140,220,${0.55 * (0.4 + ease)})` : "#101a2c");
  c.fillStyle = pg;
  c.fillRect(px, py, pw * 2, ph);
  if (open) {
    c.fillStyle = `rgba(${BLUE},${0.1 + 0.2 * ease})`;
    c.fillRect(-pw * 0.4, py, pw * 0.8, ph);
  }
  // створки: сдвигаются в стороны
  const off = ease * pw * 0.92;
  c.save();
  c.beginPath();
  c.rect(px, py, pw * 2, ph);
  c.clip();
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -pw - off : off;
    pts(c, [[x0, py], [x0 + pw, py], [x0 + pw, 0], [x0, 0]], "#2d3038", "rgba(5,8,16,0.6)");
    c.strokeStyle = "rgba(0,0,0,0.35)";
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 1; i < 5; i++) {
      c.moveTo(x0, py + (ph * i) / 5);
      c.lineTo(x0 + pw, py + (ph * i) / 5);
    }
    c.stroke();
    // знак на створке
    const gl = open ? 0.4 + ease * 0.6 : 0.25 + pulse * 0.1;
    c.strokeStyle = `rgba(${BLUE},${gl})`;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x0 + pw / 2, py + 40);
    c.lineTo(x0 + pw / 2 + 9, py + 62);
    c.lineTo(x0 + pw / 2, py + 84);
    c.lineTo(x0 + pw / 2 - 9, py + 62);
    c.closePath();
    c.stroke();
  }
  c.restore();
  // столбы
  const symK = open ? 1 : 0.2 + pulse * 0.15;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -66 : 40;
    pts(c, [[x0, 0], [x0 + 26, 0], [x0 + 24, -152], [x0 + 2, -152]], "#5a5d66", "rgba(10,14,24,0.5)");
    pts(c, [[x0 + 17, 0], [x0 + 26, 0], [x0 + 24, -152], [x0 + 17, -152]], "#454851");
    pts(c, [[x0 - 4, 0], [x0 + 30, 0], [x0 + 30, -8], [x0 - 4, -8]], "#6a6d76");
    c.strokeStyle = "rgba(0,0,0,0.4)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x0 + 6, -40);
    c.lineTo(x0 + 11, -58);
    c.lineTo(x0 + 8, -74);
    c.moveTo(x0 + 18, -112);
    c.lineTo(x0 + 13, -126);
    c.stroke();
    runes(c, x0 + 12, -30, 8, symK, now);
    moss(c, x0 + 13, -4, 26, s * 11);
    moss(c, x0 + 12, -90, 14, s * 5 + 40);
  }
  // притолок
  pts(c, [[-76, -146], [76, -146], [72, -126], [-72, -126]], "#666a73", "rgba(10,14,24,0.5)");
  pts(c, [[-70, -164], [70, -164], [76, -146], [-76, -146]], "#7a7e87", "rgba(10,14,24,0.5)");
  moss(c, -40, -164, 60, 91);
  moss(c, 44, -163, 40, 17);
  c.strokeStyle = `rgba(${BLUE},${0.2 + symK * 0.4})`;
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-64, -155);
  c.lineTo(64, -155);
  c.stroke();
  // три гнезда ключей: порядок бит 1, 2, 4
  for (let i = 0; i < 3; i++) {
    const bit = 1 << i;
    const sx = (i - 1) * 24;
    const sy = -136;
    const has = (world.secret.i & bit) !== 0 || open;
    const since = now - (fx.putAt[bit] ?? -1e9);
    const flash = since >= 0 && since < 700 ? 1 - since / 700 : 0;
    ell(c, sx, sy, 8.5, 8.5, "#1a1d26");
    c.strokeStyle = "#8b8f98";
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(sx, sy, 8.5, 0, TAU);
    c.stroke();
    if (has) {
      const a = open ? 0.75 + Math.sin(now / 200 + i) * 0.25 : 0.7;
      blob(c, sx, sy, 20 + flash * 18, 20 + flash * 18, BLUE, 0.35 * a + flash * 0.6);
      drawKeyIcon(c, sx, sy, 15, bit, now);
    } else {
      c.strokeStyle = "rgba(70,100,140,0.5)";
      c.lineWidth = 1;
      c.beginPath();
      c.arc(sx, sy, 4, 0, TAU);
      c.stroke();
    }
  }
  c.restore();
}

// ---------------------------------------------------------------------------------------------- вспомогательное для объектов с ударами

function hitInfo(world: KingdomWorld, bit: number, now: number) {
  const h = world.secretFx.hit[bit];
  if (!h) return { shake: 0, dmg: 0, recent: 0 };
  const dt = now - h.at;
  const shake = dt >= 0 && dt < 260 ? (1 - dt / 260) * Math.sin(dt / 17) : 0;
  const recent = dt >= 0 && dt < 2000 ? 1 - Math.max(0, dt - 1500) / 500 : 0;
  return { shake, dmg: clamp01(1 - h.left / Math.max(1, h.max)), recent, left: h.left, max: h.max };
}

function hpPips(c: CanvasRenderingContext2D, X: number, Y: number, z: number, left: number, max: number, a: number) {
  const w = 44 * z;
  c.fillStyle = `rgba(10,16,28,${0.7 * a})`;
  c.fillRect(X - w / 2 - 1, Y - 1, w + 2, 6 * z + 2);
  c.fillStyle = `rgba(${BLUE},${a})`;
  c.fillRect(X - w / 2, Y, w * clamp01(left / Math.max(1, max)), 6 * z);
}

// ---------------------------------------------------------------------------------------------- древнее дерево

function drawTree(e: PieceEnv) {
  const { c, P, z, world, now } = e;
  const o = SECRET.tree;
  const p = P(o.x, o.y);
  if (world.secret.k & SECRET_KEY_TREE) {
    c.save();
    c.translate(p.X, p.Y);
    c.scale(z, z);
    ell(c, 0, 2, 24, 8, "rgba(10,14,20,0.3)");
    pts(c, [[-20, 0], [-16, -12], [-6, -16], [8, -14], [18, -9], [22, 0]], "#5a4026", "rgba(20,12,6,0.5)");
    ell(c, 0, -14, 14, 5, "#7a5a38");
    const a = 0.25 + Math.sin(now / 700) * 0.12;
    sparkle(c, 6, -18, 3.5, `rgba(${BLUE},${a + 0.2})`);
    c.restore();
    return;
  }
  const h = hitInfo(world, SECRET_KEY_TREE, now);
  c.save();
  c.translate(p.X, p.Y);
  c.scale(z, z);
  ell(c, 0, 4, 70, 22, "rgba(10,14,20,0.35)");
  // корни
  c.strokeStyle = "#4a321c";
  c.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1;
    const k = i % 3;
    c.lineWidth = 11 - k * 2;
    c.beginPath();
    c.moveTo(s * 10, -14);
    c.bezierCurveTo(s * (26 + k * 10), -20 + k * 6, s * (34 + k * 14), 6 - k * 4, s * (56 + k * 8), 4 + k * 3);
    c.stroke();
  }
  c.lineCap = "butt";
  // ствол
  pts(c, [[-30, -6], [-24, -60], [-26, -120], [-18, -150], [20, -150], [28, -118], [24, -60], [32, -4]], "#5b3e22", "rgba(20,12,6,0.55)");
  pts(c, [[10, -8], [14, -60], [12, -120], [20, -148], [26, -118], [22, -60], [30, -4]], "#3f2a16");
  c.strokeStyle = "rgba(20,12,6,0.45)";
  c.lineWidth = 1.5;
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const x = -18 + i * 7;
    c.moveTo(x, -8);
    c.quadraticCurveTo(x + (i % 2 ? 4 : -4), -60, x + 1, -140);
  }
  c.stroke();
  // дупло
  c.fillStyle = "#0b0907";
  c.beginPath();
  c.ellipse(-3, -62, 11, 19, 0.1, 0, TAU);
  c.fill();
  c.strokeStyle = "#2c1d0f";
  c.lineWidth = 2.5;
  c.stroke();
  blob(c, -3, -58, 16, 20, BLUE, 0.12 + world.nightK * 0.12);
  // крона: дрожит после удара
  const sx = h.shake * 4;
  c.save();
  c.translate(sx, 0);
  const crown: [number, number, number, string][] = [[-34, -150, 40, "#1f4a2a"], [30, -154, 38, "#1c4426"], [0, -186, 48, "#255a31"], [-10, -138, 40, "#194021"], [34, -126, 26, "#1f4a2a"]];
  const shrink = 1 - h.dmg * 0.25;
  for (const [x, y, r, col] of crown) ell(c, x, y, r * shrink, r * 0.72 * shrink, col);
  ell(c, -6, -196, 24 * shrink, 14 * shrink, "rgba(110,170,110,0.22)");
  c.restore();
  // повреждения
  if (h.dmg > 0) {
    c.strokeStyle = "rgba(15,8,2,0.8)";
    c.lineWidth = 2;
    const n = Math.ceil(h.dmg * 6);
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const y = -20 - i * 18;
      const x = -14 + hash(i * 3.3) * 28;
      c.moveTo(x - 5, y);
      c.lineTo(x + 2, y - 7);
      c.lineTo(x - 1, y - 14);
    }
    c.stroke();
    if (h.dmg > 0.35) pts(c, [[16, -90], [26, -84], [24, -66], [15, -72]], "#c7a06c");
    if (h.dmg > 0.65) pts(c, [[-26, -110], [-17, -118], [-14, -96], [-24, -92]], "#c7a06c");
  }
  // светлячки
  const night = world.nightK;
  for (let i = 0; i < 9; i++) {
    if (i >= 3 && night < 0.2) continue;
    const a = (i < 3 ? 0.45 : 0.9) * (i < 3 ? 1 : clamp01((night - 0.15) * 1.6));
    const fx = Math.sin(now / (1700 + i * 230) + i * 2.1) * (60 + i * 5);
    const fy = -70 - i * 10 + Math.cos(now / (1300 + i * 170) + i) * 34;
    const tw = 0.55 + Math.sin(now / 240 + i * 1.7) * 0.45;
    blob(c, fx, fy, 7, 7, BLUE, 0.35 * a * tw);
    c.fillStyle = `rgba(210,240,255,${a * tw})`;
    c.fillRect(fx - 1, fy - 1, 2, 2);
  }
  c.restore();
  if (h.recent > 0 && h.left !== undefined && h.max !== undefined) hpPips(c, p.X, p.Y - 218 * z, z, h.left, h.max, h.recent);
}

// ---------------------------------------------------------------------------------------------- странный камень

function drawRock(e: PieceEnv) {
  const { c, P, z, world, now } = e;
  const o = SECRET.rock;
  const p = P(o.x, o.y);
  const found = (world.secret.k & SECRET_KEY_ROCK) !== 0;
  c.save();
  c.translate(p.X, p.Y);
  c.scale(z, z);
  if (found) {
    ell(c, 0, 2, 40, 13, "rgba(10,14,20,0.3)");
    for (let i = 0; i < 7; i++) {
      const x = (hash(i * 2.1) - 0.5) * 56;
      const y = -hash(i * 5.3) * 10;
      const r = 5 + hash(i * 9.7) * 8;
      pts(c, [[x - r, y], [x - r * 0.4, y - r * 0.8], [x + r * 0.5, y - r * 0.7], [x + r, y]], i % 2 ? "#4c4a52" : "#3a3840");
    }
    sparkle(c, -8, -12, 3, `rgba(${BLUE},${0.3 + Math.sin(now / 600) * 0.15})`);
    c.restore();
    return;
  }
  const h = hitInfo(world, SECRET_KEY_ROCK, now);
  const sc = 1 - h.dmg * 0.35;
  const pulse = 0.55 + Math.sin(now / 700) * 0.35;
  blob(c, 0, -26, 90, 50, BLUE, 0.1 + pulse * 0.08 + world.nightK * 0.1);
  ell(c, 0, 3, 58 * sc, 18 * sc, "rgba(10,14,20,0.38)");
  c.translate(h.shake * 3, 0);
  c.scale(sc, sc);
  pts(c, [[-48, 0], [-52, -26], [-34, -58], [-6, -72], [26, -62], [48, -34], [52, -4], [30, 6], [-20, 6]], "#3c3a44", "rgba(8,8,14,0.6)");
  pts(c, [[-6, -72], [26, -62], [48, -34], [52, -4], [30, 6], [4, 4], [8, -30]], "#2c2a34");
  pts(c, [[-34, -58], [-6, -72], [6, -50], [-22, -40]], "#55535e");
  // жилы
  c.strokeStyle = `rgba(${BLUE},${0.5 + pulse * 0.5})`;
  c.lineWidth = 2.4;
  c.shadowColor = `rgba(${BLUE},1)`;
  c.shadowBlur = 8 * pulse;
  c.beginPath();
  c.moveTo(-40, -8);
  c.lineTo(-22, -30);
  c.lineTo(-26, -50);
  c.moveTo(-22, -30);
  c.lineTo(2, -38);
  c.lineTo(14, -60);
  c.moveTo(2, -38);
  c.lineTo(20, -22);
  c.lineTo(40, -26);
  c.stroke();
  c.shadowBlur = 0;
  // торчащие кристаллы
  shard(c, 18, -52, 5, 22, 5, pulse);
  shard(c, -4, -66, 4, 16, -3, pulse);
  shard(c, 36, -30, 4, 15, 6, pulse);
  // трещины от ударов
  if (h.dmg > 0) {
    c.strokeStyle = "rgba(0,0,0,0.75)";
    c.lineWidth = 1.8;
    c.beginPath();
    const n = Math.ceil(h.dmg * 5);
    for (let i = 0; i < n; i++) {
      const x = -30 + i * 14;
      c.moveTo(x, -50 + (i % 2) * 18);
      c.lineTo(x + 6, -34 + (i % 2) * 14);
      c.lineTo(x - 2, -18);
    }
    c.stroke();
    if (h.dmg > 0.5) {
      c.fillStyle = `rgba(200,240,255,${0.5 * pulse})`;
      c.fillRect(-2, -34, 4, 14);
    }
  }
  c.restore();
  if (h.recent > 0 && h.left !== undefined && h.max !== undefined) hpPips(c, p.X, p.Y - 96 * z, z, h.left, h.max, h.recent);
}

// ---------------------------------------------------------------------------------------------- место рыбалки

function drawFish(e: PieceEnv) {
  const { c, P, z, world, now } = e;
  const o = SECRET.fish;
  const p = P(o.x, o.y);
  const found = (world.secret.k & SECRET_KEY_FISH) !== 0;
  const kk = found ? 0.12 : 1;
  const R = o.r;
  if (!found) blob(c, p.X, p.Y, R * EX * z * 0.9, R * EY * z * 0.9, "70,170,255", 0.28 + Math.sin(now / 800) * 0.06);
  // расходящиеся круги
  c.lineWidth = Math.max(1, 1.6 * z);
  for (let i = 0; i < 4; i++) {
    const k = (now / 3200 + i / 4) % 1;
    const a = (1 - k) * 0.55 * kk;
    c.strokeStyle = `rgba(150,215,255,${a})`;
    c.beginPath();
    c.ellipse(p.X, p.Y, (14 + k * R * 0.85) * EX * z, (14 + k * R * 0.85) * EY * z, 0, 0, TAU);
    c.stroke();
  }
  if (found) return;
  // редкие алмазные блики
  const slot = Math.floor(now / 1100);
  const into = (now % 1100) / 1100;
  for (let j = 0; j < 2; j++) {
    const n = slot - j;
    if (hash(n * 1.7) < 0.35) continue;
    const age = (into + j) * 1100;
    if (age > 320) continue;
    const ang = hash(n * 3.1) * TAU;
    const rr = hash(n * 5.9) * R * 0.6;
    const k = Math.sin((age / 320) * Math.PI);
    sparkle(c, p.X + Math.cos(ang) * rr * EX * z, p.Y + Math.sin(ang) * rr * EY * z, (3 + 7 * k) * z, `rgba(225,248,255,${0.4 + 0.6 * k})`);
  }
}

// ---------------------------------------------------------------------------------------------- список кусочков

let cached: Piece[] | null = null;

/** Уличные кусочки секретной ветки (строятся один раз). Каждый сам проверяет состояние мира. */
export function secretPieces(): Piece[] {
  if (cached) return cached;
  const g = SECRET.gate;
  const t = SECRET.tree;
  const r = SECRET.rock;
  const f = SECRET.fish;
  cached = [
    { d: g.x + g.y + 0.02, x: g.x, y: g.y, ch: 1, terr: 0, margin: 160, draw: drawGate },
    { d: t.x + t.y + 0.02, x: t.x, y: t.y, ch: 23, terr: t.territory, margin: 160, draw: drawTree },
    { d: r.x + r.y + 0.02, x: r.x, y: r.y, ch: 15, terr: r.territory, margin: 120, draw: drawRock },
    { d: f.x + f.y + 0.02, x: f.x, y: f.y, ch: 17, terr: 0, margin: 180, draw: drawFish },
  ];
  return cached;
}

// ---------------------------------------------------------------------------------------------- ключ найден

/** Эффект находки ключа: кристальный ключ взлетает над местом (или над игроком) с искрами и лучом. */
export function drawKeyFound(c: CanvasRenderingContext2D, P: Proj, z: number, world: KingdomWorld, now: number): void {
  const k = world.secretFx.key;
  if (!k) return;
  const age = now - k.at;
  if (age < 0 || age >= 2600) return;
  const pl = world.players[k.slot];
  const p = P(pl ? pl.x : k.x, pl ? pl.y : k.y);
  const t = age / 2600;
  const fade = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
  const rise = (1 - Math.pow(1 - Math.min(1, age / 1400), 3)) * 70 * z;
  const bob = Math.sin(now / 220) * 3 * z;
  const Y = p.Y - 50 * z - rise + bob;
  c.save();
  c.globalAlpha = fade;
  if (age < 800) {
    const b = age / 800;
    const gr = c.createLinearGradient(0, p.Y - 220 * z, 0, p.Y);
    gr.addColorStop(0, `rgba(${BLUE},0)`);
    gr.addColorStop(1, `rgba(${BLUE},${0.5 * (1 - b)})`);
    c.fillStyle = gr;
    c.fillRect(p.X - 16 * z * (1 - b * 0.4), p.Y - 220 * z, 32 * z * (1 - b * 0.4), 220 * z);
    c.strokeStyle = `rgba(190,235,255,${0.8 * (1 - b)})`;
    c.lineWidth = 2 * z;
    c.beginPath();
    c.ellipse(p.X, p.Y, (10 + b * 60) * z, (5 + b * 30) * z, 0, 0, TAU);
    c.stroke();
  }
  blob(c, p.X, Y, 46 * z, 46 * z, BLUE, 0.55);
  drawKeyIcon(c, p.X, Y, 38 * z, k.bit, now);
  for (let i = 0; i < 6; i++) {
    const a = now / 420 + (i * TAU) / 6;
    sparkle(c, p.X + Math.cos(a) * 26 * z, Y + Math.sin(a) * 12 * z, (2.5 + (i % 2) * 1.5) * z, "rgba(225,248,255,0.95)");
  }
  c.restore();
}

// ---------------------------------------------------------------------------------------------- алмазный страж

/** Алмазный страж (босс, тип 4): каменный голем с кристаллами и алмазным сердцем. */
export function drawDiamondGuardian(c: CanvasRenderingContext2D, X: number, Y: number, z: number, b: BeastView, now: number): void {
  const face = Math.cos(b.ang) - Math.sin(b.ang) >= 0 ? 1 : -1;
  const stride = Math.sin(b.walk / 18);
  const wind = b.atk ? clamp01((now - b.atk.from) / Math.max(1, b.atk.until - b.atk.from)) : 0;
  const dying = b.dyingAt ? Math.min(1, (now - b.dyingAt) / 1100) : 0;
  const rage = b.phase === 3;
  const shielded = !!b.wards;
  const hit = now - b.hitAt < 120 ? 1 - (now - b.hitAt) / 120 : 0;
  const flick = rage ? 0.8 + Math.sin(now / 55) * 0.15 + Math.sin(now / 31) * 0.05 : 0.9 + Math.sin(now / 420) * 0.1;
  const heart = (rage ? 1 : b.phase === 2 ? (shielded ? 0.22 : 0.55) : 0.5) * flick;
  const plate = (p: number[][], fill: string | CanvasGradient) => {
    c.lineWidth = 2.4;
    c.strokeStyle = "#1c2230";
    pts(c, p, fill, "#1c2230");
  };
  c.save();
  c.translate(X, Y);
  c.scale(z * 1.12 * face, z * 1.12);
  c.globalAlpha = 1 - dying;
  ell(c, 0, 0, 64, 24, "rgba(8,12,22,0.55)");
  c.translate(0, 22 * dying);
  for (const side of [-1, 1]) {
    const x = side * 19 + stride * side * 8;
    plate([[x - 11, -53], [x + 11, -51], [x + 13, -8], [x + 20, 1], [x - 14, 1], [x - 12, -18]], "#575d6c");
  }
  const body = c.createLinearGradient(-38, -80, 33, -43);
  body.addColorStop(0, "#7d8496");
  body.addColorStop(0.5, "#5a6174");
  body.addColorStop(1, "#3c4254");
  plate([[-42, -95], [-23, -113], [25, -113], [43, -94], [33, -65], [22, -43], [-22, -43], [-34, -62]], body);
  // кристаллы на спине и плечах
  c.lineWidth = 1;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    plate([[23, -110], [44, -113], [60, -97], [51, -74], [30, -79]], "#7a8296");
    plate([[42, -80], [55, -77], [56, -53], [46, -44], [37, -53]], "#5e6578");
    shard(c, 44, -108, 7, 34, 7, heart + 0.2);
    shard(c, 33, -108, 5, 22, -4, heart + 0.1);
    c.restore();
  }
  shard(c, -10, -112, 6, 28, -5, heart + 0.2);
  shard(c, 12, -112, 5, 20, 5, heart + 0.1);
  // рука с кулаком-кристаллом
  c.save();
  c.translate(47, -59);
  c.rotate(b.atk?.code === 7 ? -1.45 * Math.sin(wind * Math.PI) : -0.25 + stride * 0.06);
  plate([[-8, 14], [8, 14], [10, -10], [8, -60], [-6, -64], [-10, -20]], "#848ca0");
  plate([[-14, -58], [14, -58], [16, -80], [0, -92], [-14, -80]], "#6a7288");
  shard(c, 0, -80, 6, 26, 2, heart + 0.2);
  c.restore();
  // голова
  plate([[-20, -145], [-8, -157], [13, -155], [24, -142], [21, -121], [11, -113], [-12, -117], [-24, -127]], "#5d6579");
  plate([[-17, -141], [17, -143], [18, -128], [-16, -128]], "#12161f");
  c.shadowColor = rage ? "#ffa25a" : "#7fd8ff";
  c.shadowBlur = 11;
  c.fillStyle = rage ? "#ffd2a0" : "#aeeaff";
  c.fillRect(-12, -137, 8, 3);
  c.fillRect(5, -137, 8, 3);
  // алмазное сердце: октаэдр
  const hc = rage ? "255,236,205" : "170,230,255";
  c.shadowColor = rage ? "#ffa25a" : "#6cd0ff";
  c.shadowBlur = 8 + heart * 22;
  pts(c, [[0, -104], [15, -82], [0, -60], [-15, -82]], `rgba(${hc},${0.35 + heart * 0.6})`, `rgba(235,250,255,${0.5 + heart * 0.5})`);
  c.shadowBlur = 0;
  pts(c, [[0, -104], [15, -82], [0, -82]], `rgba(255,255,255,${0.25 + heart * 0.5})`);
  pts(c, [[0, -82], [-15, -82], [0, -60]], `rgba(80,160,230,${0.2 + heart * 0.4})`);
  c.strokeStyle = `rgba(255,255,255,${0.4 + heart * 0.4})`;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-15, -82);
  c.lineTo(15, -82);
  c.stroke();
  blob(c, 0, -82, 36, 36, rage ? "255,170,100" : BLUE, 0.18 + heart * 0.35);
  // трещины: в третьей фазе из них бьёт оранжево-белый свет
  c.strokeStyle = rage ? "#ffc58a" : "#1e2532";
  c.lineWidth = rage ? 2.6 : 1.7;
  if (rage) {
    c.shadowColor = "#ff9a50";
    c.shadowBlur = 8;
  }
  for (const [x, y] of [[-31, -90], [15, -57], [38, -100], [-7, -148]]) {
    c.beginPath();
    c.moveTo(x - 6, y - 5);
    c.lineTo(x + 3, y);
    c.lineTo(x, y + 7);
    c.lineTo(x + 12, y + 11);
    c.stroke();
  }
  c.shadowBlur = 0;
  if (hit > 0) {
    c.globalCompositeOperation = "lighter";
    ell(c, 0, -84, 50, 76, `rgba(200,235,255,${0.35 * hit})`);
    c.globalCompositeOperation = "source-over";
  }
  if (shielded) {
    c.strokeStyle = "#6de5e2";
    c.lineWidth = 3;
    c.setLineDash([13, 8]);
    c.lineDashOffset = -now / 24;
    c.beginPath();
    c.ellipse(0, -76, 78, 104, 0, 0, TAU);
    c.stroke();
    c.setLineDash([]);
    for (let i = 0; i < 2; i++) {
      const k = (now / 1400 + i / 2) % 1;
      c.strokeStyle = `rgba(109,229,226,${0.5 * (1 - k)})`;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(0, -76, 78 + k * 22, 104 + k * 22, 0, 0, TAU);
      c.stroke();
    }
    c.fillStyle = "rgba(109,229,226,0.08)";
    c.beginPath();
    c.ellipse(0, -76, 78, 104, 0, 0, TAU);
    c.fill();
  }
  if (b.atk || b.walk > 0) {
    for (let i = 0; i < 8; i++) {
      const k = (now / 600 + i / 8) % 1;
      const a = i * 2.4;
      c.fillStyle = rage ? `rgba(255,190,130,${0.6 * (1 - k)})` : `rgba(160,215,255,${0.45 * (1 - k)})`;
      c.fillRect(Math.cos(a) * (17 + k * 32), Math.sin(a) * 13 - k * 28, 4, 3);
    }
  }
  c.restore();
}

// ---------------------------------------------------------------------------------------------- энергокристалл арены

/** Энергокристалл (пещерный моб, вид 6): парящий кристалл на постаменте с лучом вверх. */
export function drawEnergyCrystal(c: CanvasRenderingContext2D, X: number, Y: number, z: number, m: CaveMobView, now: number): void {
  const hit = now - m.hitAt < 140 ? 1 - (now - m.hitAt) / 140 : 0;
  const pulse = 0.6 + Math.sin(now / 380 + m.id) * 0.3;
  const bob = Math.sin(now / 600 + m.id) * 3;
  c.save();
  c.translate(X + (hit ? Math.sin(now / 14) * 3 * hit * z : 0), Y);
  c.scale(z, z);
  ell(c, 0, 0, 30, 11, "rgba(8,12,22,0.5)");
  // постамент
  pts(c, [[-24, 0], [-20, -12], [20, -12], [24, 0]], "#4b505c", "#1c2230");
  pts(c, [[-20, -12], [-16, -18], [16, -18], [20, -12]], "#6a7080", "#1c2230");
  // луч вверх
  const bg = c.createLinearGradient(0, -80, 0, -300);
  bg.addColorStop(0, `rgba(${BLUE},${0.35 * pulse})`);
  bg.addColorStop(1, `rgba(${BLUE},0)`);
  c.fillStyle = bg;
  c.fillRect(-2, -300, 4, 220);
  blob(c, 0, -62 + bob, 54, 54, BLUE, 0.3 + pulse * 0.22 + hit * 0.4);
  // кристалл
  c.shadowColor = `rgba(${BLUE},1)`;
  c.shadowBlur = 10 * pulse;
  const col = hit ? "#e6f8ff" : "#5cc8ff";
  pts(c, [[0, -112 + bob], [17, -84 + bob], [11, -50 + bob], [0, -40 + bob], [-11, -50 + bob], [-17, -84 + bob]], col, "#1c4a78");
  c.shadowBlur = 0;
  pts(c, [[0, -112 + bob], [17, -84 + bob], [0, -80 + bob]], hit ? "#fff" : "#a8e6ff");
  pts(c, [[0, -80 + bob], [-17, -84 + bob], [-11, -50 + bob], [0, -40 + bob]], "rgba(40,110,190,0.55)");
  sparkle(c, -6, -96 + bob, 3, `rgba(255,255,255,${0.5 + pulse * 0.4})`);
  // полоска здоровья
  const mx = m.maxHp ?? m.hp;
  const w = 40;
  c.fillStyle = "rgba(10,16,28,0.75)";
  c.fillRect(-w / 2 - 1, -132, w + 2, 6);
  c.fillStyle = "#5cc8ff";
  c.fillRect(-w / 2, -131, w * clamp01(m.hp / Math.max(1, mx)), 4);
  c.restore();
}

// ---------------------------------------------------------------------------------------------- святилище: пол

const SANCT_FLOOR = "#232a3a";

function rectQuad(P: Proj, r: Rect) {
  return [P(r.x0, r.y0), P(r.x1, r.y0), P(r.x1, r.y1), P(r.x0, r.y1)];
}

function pool(c: CanvasRenderingContext2D, P: Proj, z: number, x: number, y: number, r: number, now: number) {
  const p = P(x, y);
  ell(c, p.X, p.Y, r * EX * z * 1.08, r * EY * z * 1.08, "#3a4254");
  ell(c, p.X, p.Y, r * EX * z, r * EY * z, "#15304e");
  blob(c, p.X, p.Y, r * EX * z, r * EY * z, BLUE, 0.3 + Math.sin(now / 900 + x) * 0.08);
  c.strokeStyle = `rgba(190,235,255,${0.25 + Math.sin(now / 700 + y) * 0.1})`;
  c.lineWidth = Math.max(1, z);
  const k = (now / 2600 + x * 0.01) % 1;
  c.beginPath();
  c.ellipse(p.X, p.Y, r * 0.8 * k * EX * z, r * 0.8 * k * EY * z, 0, 0, TAU);
  c.stroke();
}

/** Пол святилища: три прямоугольника тёмного сине-серого камня, швы, лужицы и руническое кольцо арены. */
export function drawSanctumFloor(c: CanvasRenderingContext2D, P: Proj, z: number, world: KingdomWorld, def: InteriorDef, now: number): void {
  const walk = def.sections[0].walk;
  for (const r of walk) poly(c, rectQuad(P, r), SANCT_FLOOR);
  // швы плит: один путь на все прямоугольники
  c.strokeStyle = "rgba(8,12,22,0.5)";
  c.lineWidth = Math.max(1, z * 1.1);
  c.beginPath();
  for (const r of walk) {
    for (let x = r.x0; x <= r.x1; x += 40) {
      const a = P(x, r.y0);
      const b = P(x, r.y1);
      c.moveTo(a.X, a.Y);
      c.lineTo(b.X, b.Y);
    }
    for (let y = r.y0; y <= r.y1; y += 40) {
      const a = P(r.x0, y);
      const b = P(r.x1, y);
      c.moveTo(a.X, a.Y);
      c.lineTo(b.X, b.Y);
    }
  }
  c.stroke();
  // рамки (кромки) и центральная дорожка
  c.strokeStyle = "rgba(120,140,175,0.35)";
  c.lineWidth = Math.max(1.4, z * 2);
  for (const r of walk) {
    const q = rectQuad(P, r);
    c.beginPath();
    q.forEach((p, i) => (i ? c.lineTo(p.X, p.Y) : c.moveTo(p.X, p.Y)));
    c.closePath();
    c.stroke();
  }
  const a = P(9420, 1055);
  const b = P(10150, 1055);
  c.strokeStyle = "rgba(60,80,120,0.55)";
  c.lineWidth = 16 * z * 0.6;
  c.beginPath();
  c.moveTo(a.X, a.Y);
  c.lineTo(b.X, b.Y);
  c.stroke();
  // пятна (потёртости)
  for (let i = 0; i < 14; i++) {
    const r = walk[i % 3];
    const p = P(r.x0 + hash(i * 2.7) * (r.x1 - r.x0), r.y0 + hash(i * 4.1) * (r.y1 - r.y0));
    ell(c, p.X, p.Y, (14 + hash(i) * 20) * z, (6 + hash(i) * 9) * z, "rgba(12,16,28,0.28)");
  }
  // трещины
  c.strokeStyle = "rgba(6,8,16,0.6)";
  c.lineWidth = Math.max(1, z);
  c.beginPath();
  for (let i = 0; i < 9; i++) {
    const r = walk[i % 3];
    const x = r.x0 + 20 + hash(i * 6.1) * (r.x1 - r.x0 - 40);
    const y = r.y0 + 20 + hash(i * 8.3) * (r.y1 - r.y0 - 40);
    const p0 = P(x, y);
    const p1 = P(x + 22, y + 8);
    const p2 = P(x + 30, y + 30);
    c.moveTo(p0.X, p0.Y);
    c.lineTo(p1.X, p1.Y);
    c.lineTo(p2.X, p2.Y);
  }
  c.stroke();
  pool(c, P, z, 9860, 960, 26, now);
  pool(c, P, z, 9860, 1150, 26, now);
  pool(c, P, z, 10120, 850, 24, now);
  pool(c, P, z, 10120, 1260, 24, now);
  // рунический круг арены
  const o = P(SECRET.center.x, SECRET.center.y);
  const fight = world.beast?.type === 4;
  const k = world.secretWon ? 0.85 : fight ? 0.5 : 0.28;
  const pulse = 0.75 + Math.sin(now / 800) * 0.25;
  blob(c, o.X, o.Y, 150 * EX * z, 150 * EY * z, BLUE, 0.12 * k * 2 * pulse);
  c.strokeStyle = `rgba(${BLUE},${k * pulse})`;
  c.lineWidth = Math.max(1.5, 2.6 * z);
  c.beginPath();
  c.ellipse(o.X, o.Y, 150 * EX * z, 150 * EY * z, 0, 0, TAU);
  c.stroke();
  c.lineWidth = Math.max(1, 1.6 * z);
  c.setLineDash([10 * z, 8 * z]);
  c.lineDashOffset = -now / 60;
  c.beginPath();
  c.ellipse(o.X, o.Y, 110 * EX * z, 110 * EY * z, 0, 0, TAU);
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const an = (i * TAU) / 8 + now / 9000;
    const q0 = P(SECRET.center.x + Math.cos(an) * 80, SECRET.center.y + Math.sin(an) * 80);
    const q1 = P(SECRET.center.x + Math.cos(an) * 150, SECRET.center.y + Math.sin(an) * 150);
    c.moveTo(q0.X, q0.Y);
    c.lineTo(q1.X, q1.Y);
  }
  c.stroke();
}

// ---------------------------------------------------------------------------------------------- святилище: предметы

const SPIECE = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: 1, terr: -1, margin, draw });
const PILLAR: Cols = { l: "#6a7388", r: "#4d5568", t: "#8790a6", line: "rgba(8,12,24,0.4)" };
const WALL: Cols = { l: "#505870", r: "#3a4156", t: "#69718a", line: "rgba(8,12,24,0.4)" };

function pillar(x: number, y: number, h: number, broken: boolean): Piece {
  return SPIECE(x, y, 90, (e) => {
    const { c, P, z } = e;
    const p = P(x, y);
    ell(c, p.X, p.Y, 20 * z, 8 * z, "rgba(6,10,20,0.35)");
    prism(c, P, z, x - 10, y - 10, x + 10, y + 10, 0, 6, WALL);
    prism(c, P, z, x - 7, y - 7, x + 7, y + 7, 6, h, PILLAR, 2);
    if (broken) {
      for (let i = 0; i < 3; i++) prism(c, P, z, x + 12 + i * 5, y + 8 - i * 7, x + 19 + i * 5, y + 14 - i * 7, 0, 5 + i * 2, PILLAR);
    } else {
      prism(c, P, z, x - 10, y - 10, x + 10, y + 10, 6 + h, 6, WALL);
    }
  });
}

function wallSeg(x0: number, y0: number, x1: number, y1: number, h: number): Piece {
  return SPIECE((x0 + x1) / 2, (y0 + y1) / 2, 80, (e) => prism(e.c, e.P, e.z, x0, y0, x1, y1, 0, h, WALL, 1));
}

function crystalPiece(x: number, y: number, s: number, seed: number): Piece {
  return SPIECE(x, y, 100, (e) => {
    const { c, P, z, now } = e;
    const p = P(x, y);
    const lit = 0.55 + Math.sin(now / 700 + seed) * 0.35;
    ell(c, p.X, p.Y, 16 * s * z, 6 * s * z, "rgba(6,10,20,0.4)");
    blob(c, p.X, p.Y - 10 * s * z, 40 * s * z, 26 * s * z, BLUE, 0.2 * lit);
    c.save();
    c.translate(p.X, p.Y);
    c.scale(z * s, z * s);
    shard(c, -8, 0, 5, 26, -4, lit);
    shard(c, 6, 1, 6, 38, 3, lit);
    shard(c, 0, 3, 5, 20, 1, lit);
    shard(c, 14, 0, 4, 16, 6, lit);
    c.restore();
  });
}

function statue(x: number, y: number, flip: number): Piece {
  return SPIECE(x, y, 100, (e) => {
    const { c, P, z, now } = e;
    const p = P(x, y);
    c.save();
    c.translate(p.X, p.Y);
    c.scale(z * flip, z);
    ell(c, 0, 2, 28, 10, "rgba(6,10,20,0.4)");
    pts(c, [[-22, 0], [-18, -10], [22, -10], [26, 0]], "#4d5568", "#1c2230");
    // коленопреклонённый страж: колено, торс, склонённая голова, щит у ног
    pts(c, [[-14, -10], [-16, -30], [-6, -50], [10, -52], [18, -34], [14, -10]], "#717a90", "#1c2230");
    pts(c, [[-6, -50], [4, -64], [16, -60], [14, -48], [4, -44]], "#8089a0", "#1c2230");
    pts(c, [[16, -34], [30, -24], [28, -12], [14, -14]], "#5a6278", "#1c2230");
    c.strokeStyle = "rgba(5,8,16,0.6)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-8, -26);
    c.lineTo(-2, -36);
    c.lineTo(-6, -46);
    c.stroke();
    // слабый символ на груди
    sparkle(c, 4, -34, 3.5, `rgba(${BLUE},${0.3 + Math.sin(now / 900 + x) * 0.15})`);
    c.restore();
  });
}

function exitMark(def: InteriorDef): Piece {
  const { x, y } = def.exit;
  return SPIECE(x, y, 120, (e) => {
    const { c, P, z, now } = e;
    const p = P(x, y);
    blob(c, p.X, p.Y - 30 * z, 60 * z, 50 * z, "150,210,255", 0.22 + Math.sin(now / 1000) * 0.05);
    c.save();
    c.translate(p.X, p.Y);
    c.scale(z, z);
    pts(c, [[-34, 0], [-34, -64], [-20, -86], [0, -94], [20, -86], [34, -64], [34, 0], [22, 0], [22, -60], [10, -76], [0, -80], [-10, -76], [-22, -60], [-22, 0]], "#59627a", "#1c2230");
    pts(c, [[-22, 0], [-22, -60], [-10, -76], [0, -80], [10, -76], [22, -60], [22, 0]], "rgba(160,210,255,0.35)");
    c.restore();
  }, -30);
}

function chestPiece(): Piece {
  const { x, y } = SECRET.chest;
  return SPIECE(x, y, 140, (e) => {
    const { c, P, z, world, now } = e;
    const p = P(x, y);
    const won = world.secretWon;
    const open = world.secretClaimed;
    const pulse = 0.6 + Math.sin(now / 500) * 0.3;
    ell(c, p.X, p.Y, 36 * z, 13 * z, "rgba(6,10,20,0.45)");
    if (won && !open) blob(c, p.X, p.Y - 20 * z, 80 * z, 50 * z, "255,225,150", 0.22 * pulse + 0.1);
    const body: Cols = { l: "#59627a", r: "#434a5f", t: "#747d96", line: "rgba(8,12,24,0.4)" };
    prism(c, P, z, x - 22, y - 16, x + 22, y + 16, 0, 22, body, 1);
    const metal: Cols = won ? { l: "#d9b45c", r: "#a98a3e", t: "#f0d27c", line: "rgba(60,40,0,0.4)" } : { l: "#3d4256", r: "#2e3244", t: "#505670", line: "rgba(8,12,24,0.4)" };
    prism(c, P, z, x - 23, y - 3, x + 23, y + 3, 4, 3, metal);
    if (!open) {
      prism(c, P, z, x - 22, y - 16, x + 22, y + 16, 22, 10, body, 0);
      prism(c, P, z, x - 3, y - 17, x + 3, y + 17, 22, 10, metal);
      const lk = P(x, y + 17);
      c.fillStyle = won ? `rgba(255,230,160,${0.7 + pulse * 0.3})` : "rgba(120,140,190,0.5)";
      c.fillRect(lk.X - 3 * z, lk.Y - 22 * z, 6 * z, 7 * z);
      if (won) sparkle(c, p.X + 14 * z, p.Y - 40 * z, (3 + pulse * 2) * z, "rgba(255,245,200,0.9)");
    } else {
      // крышка откинута назад, лучи света
      const top = P(x, y - 16);
      pts(c, [[top.X - 24 * z, top.Y - 22 * z], [top.X + 24 * z, top.Y - 22 * z], [top.X + 20 * z, top.Y - 54 * z], [top.X - 20 * z, top.Y - 54 * z]], "#4a526a", "#1c2230");
      c.save();
      c.globalCompositeOperation = "lighter";
      for (let i = -2; i <= 2; i++) {
        const a = -Math.PI / 2 + i * 0.3 + Math.sin(now / 1100 + i) * 0.05;
        c.strokeStyle = `rgba(190,230,255,${0.16 - Math.abs(i) * 0.025})`;
        c.lineWidth = 5 * z;
        c.beginPath();
        c.moveTo(p.X, p.Y - 20 * z);
        c.lineTo(p.X + Math.cos(a) * 80 * z, p.Y - 20 * z + Math.sin(a) * 80 * z);
        c.stroke();
      }
      c.restore();
    }
  });
}

const sanctPieceCache = new Map<number, Piece[]>();

/** Кусочки святилища: колонны, обломки стен, статуи, кристаллы, выход и древний сундук. Кэш по (победа, награда забрана). */
export function sanctumPieces(world: KingdomWorld, def: InteriorDef): Piece[] {
  const key = (world.secretWon ? 1 : 0) | (world.secretClaimed ? 2 : 0);
  const hit = sanctPieceCache.get(key);
  if (hit) return hit;
  const out: Piece[] = [exitMark(def)];
  // колонны вдоль зала и края арены (часть сломана)
  for (let i = 0; i < 4; i++) {
    out.push(pillar(9740 + i * 76, 910, 62 - (i === 2 ? 30 : 0), i === 2));
    out.push(pillar(9740 + i * 76, 1200, 62 - (i === 1 ? 34 : 0), i === 1));
  }
  for (const y of [850, 1260]) out.push(pillar(10040, y, 70, false));
  out.push(pillar(10270, 850, 66, false), pillar(10270, 1260, 40, true));
  // низкие стены по внешним краям
  for (let x = 9400; x < 9700; x += 60) {
    if (x === 9520) continue;
    out.push(wallSeg(x, 996, x + 56, 1004, 26 + hash(x) * 8), wallSeg(x, 1106, x + 56, 1114, 24 + hash(x + 1) * 8));
  }
  for (let x = 9700; x < 10000; x += 60) {
    if (x === 9820) continue;
    out.push(wallSeg(x, 872, x + 56, 880, 30 + hash(x) * 10), wallSeg(x, 1230, x + 56, 1238, 28 + hash(x + 2) * 10));
  }
  for (let x = 9990; x < 10320; x += 60) {
    if (x === 10170) continue;
    out.push(wallSeg(x, 802, x + 56, 810, 34 + hash(x) * 12), wallSeg(x, 1300, x + 56, 1308, 30 + hash(x + 3) * 12));
  }
  for (let y = 810; y < 1300; y += 60) {
    if (y >= 1020 && y <= 1080) continue;
    out.push(wallSeg(10316, y, 10324, y + 56, 40 + hash(y) * 14));
  }
  // статуи и кристаллы
  out.push(statue(def.points[0].x, def.points[0].y, 1), statue(def.points[1].x, def.points[1].y, -1));
  const crystals: [number, number, number][] = [[9460, 1010, 0.7], [9650, 1100, 0.6], [9770, 890, 1], [9780, 1215, 0.9], [9970, 1010, 0.8], [10050, 820, 1.1], [10060, 1285, 1.1], [10300, 900, 0.9], [10300, 1210, 1], [10200, 835, 0.7]];
  crystals.forEach(([x, y, s], i) => out.push(crystalPiece(x, y, s, i * 1.9)));
  out.push(chestPiece());
  sanctPieceCache.set(key, out);
  return out;
}

// ---------------------------------------------------------------------------------------------- святилище: свет

const LIGHT_SPOTS: [number, number, number, number][] = [
  [9460, 1055, 140, 0.6], [9650, 1055, 120, 0.55], [9860, 960, 150, 0.7], [9860, 1150, 150, 0.7],
  [9770, 890, 130, 0.6], [9780, 1215, 130, 0.6], [10050, 820, 150, 0.65], [10060, 1285, 150, 0.65],
  [10120, 850, 140, 0.7], [10120, 1260, 140, 0.7], [10300, 900, 130, 0.6], [10300, 1210, 130, 0.6],
];
const lightCache = new Map<number, MineLight[]>();

/** Мягкие синие светильники святилища; центр арены ярче, пока идёт бой, и после победы. */
export function sanctumLights(world: KingdomWorld, _def: InteriorDef): MineLight[] {
  const fight = world.beast?.type === 4 && !world.secretWon;
  const key = (fight ? 1 : 0) | (world.secretWon ? 2 : 0) | (world.secretClaimed ? 4 : 0);
  const hit = lightCache.get(key);
  if (hit) return hit;
  const out: MineLight[] = LIGHT_SPOTS.map(([x, y, r, k]) => ({ x, y, r, k, tint: "rgba(110,180,255,0.18)" }));
  out.push({ x: SECRET.center.x, y: SECRET.center.y, r: 220, k: fight ? 0.9 : world.secretWon ? 0.8 : 0.6, tint: fight ? "rgba(130,200,255,0.26)" : "rgba(110,180,255,0.18)" });
  if (world.secretWon) out.push({ x: SECRET.chest.x, y: SECRET.chest.y, r: 150, k: 0.85, tint: world.secretClaimed ? "rgba(170,225,255,0.2)" : "rgba(255,225,150,0.24)" });
  lightCache.set(key, out);
  return out;
}
