/**
 * Курочки и король курочек: собственные Canvas-модели (перья, гребешок, клюв, лапки), ходьба, клевание, сон (закрытые глаза и «z»), испуг.
 * Только рисунок: позиции считает kingdomHenLayout.ts, сервер курочек не знает. Без случайных чисел и без состояния: поза зависит от параметров и времени.
 */
import { ell } from "./kingdomFort";

export interface HenSkin {
  body: string;
  belly: string;
  wing: string;
  tail: string;
  /** Крапинки (0 - нет). */
  speck: number;
}
export const HEN_SKINS: readonly HenSkin[] = [
  { body: "#f7f1df", belly: "#fffaf0", wing: "#e4d8bc", tail: "#cdbf9d", speck: 0 },
  { body: "#c98a4b", belly: "#dba868", wing: "#a56a31", tail: "#5f3a1b", speck: 0 },
  { body: "#e6d6b4", belly: "#f3e8cd", wing: "#8c6f48", tail: "#5a4a35", speck: 1 },
  { body: "#4e423b", belly: "#665850", wing: "#352c27", tail: "#1d6b5a", speck: 0 },
  { body: "#e0aa3c", belly: "#f0c668", wing: "#b8842a", tail: "#7a4f17", speck: 0 },
];

export interface HenLook {
  skin: number;
  /** Смотрит вправо по экрану. */
  right: boolean;
  /** Фаза шага (рад), идёт ли. */
  walk: number;
  moving: boolean;
  /** Клюёт: 0..1 (голова вниз). */
  peck: number;
  sleeping: boolean;
  /** Испуг 0..1: бежит, крылья вверх, клюв открыт. */
  fear: number;
  /** Масштаб тела (0.9..1.1). */
  scale: number;
  /** Моргание (закрытый глаз на кадр). */
  blink: boolean;
  /** Радость 0..1: подпрыгивает, машет крылом. */
  joy: number;
  /** Время для мелких движений (мс). */
  now: number;
}

function comb(c: CanvasRenderingContext2D, x: number, y: number, s: number, bumps: number, dir: number, big = 1) {
  c.fillStyle = "#d9352b";
  for (let i = 0; i < bumps; i++) {
    const t = bumps === 1 ? 0 : i / (bumps - 1) - 0.5;
    c.beginPath();
    c.arc(x + t * 6.4 * s * big - dir * 0.5 * s, y - 4.6 * s * big + Math.abs(t) * 1.4 * s - (i % 2 ? 0 : 0.6 * s * big), (1.9 + (i === (bumps >> 1) ? 0.5 : 0)) * s * big, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = "#b8261f";
  c.beginPath();
  c.ellipse(x - dir * 0.4 * s, y - 3.4 * s * big, 3.4 * s * big, 1.5 * s * big, 0, 0, Math.PI * 2);
  c.fill();
}

/** Курочка: ноги стоят на (X, Y). `z` - масштаб кадра. */
export function drawHen(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: HenLook) {
  const s = z * o.scale;
  const pal = HEN_SKINS[o.skin % HEN_SKINS.length];
  const dir = o.right ? 1 : -1;
  const hop = o.joy > 0 ? Math.abs(Math.sin(o.now / 140)) * 3.5 * o.joy * s : 0;
  const run = o.fear > 0.05 ? Math.abs(Math.sin(o.walk * 1.4)) * 2.2 * s : o.moving ? Math.abs(Math.sin(o.walk)) * 1.1 * s : 0;
  const sit = o.sleeping ? 5 * s : 0;
  const Yb = Y - hop - run;
  ell(c, X, Y + 1 * s, (o.sleeping ? 12 : 10.5) * s, 3.6 * s, "rgba(30,20,10,0.24)");
  // лапки
  if (!o.sleeping) {
    const ph = o.moving || o.fear > 0.05 ? Math.sin(o.walk * (o.fear > 0.05 ? 1.4 : 1)) * 3.6 * s : 0;
    c.strokeStyle = "#e0912b";
    c.lineWidth = 1.7 * s;
    c.lineCap = "round";
    for (const k of [-1, 1]) {
      const fx = X + dir * k * 0.6 * s + (k === 1 ? ph : -ph) * dir;
      const fy = Y - (k === 1 ? Math.max(0, ph) * 0.4 : Math.max(0, -ph) * 0.4);
      c.beginPath();
      c.moveTo(X - dir * 0.5 * s + k * 1.2 * s, Yb - 7.5 * s);
      c.lineTo(fx, fy);
      c.lineTo(fx + dir * 2.6 * s, fy);
      c.stroke();
    }
  }
  const by = Yb - 12.5 * s + sit;
  // хвостовые перья веером
  for (let k = -1; k <= 1; k++) {
    c.save();
    c.translate(X - dir * 9 * s, by - 1.5 * s);
    c.rotate(dir * (-0.5 - k * 0.38 + (o.fear > 0.05 ? -0.35 : 0)));
    c.fillStyle = k === 0 ? pal.tail : pal.wing;
    c.beginPath();
    c.ellipse(-dir * 4.4 * s, 0, 6.2 * s, 2.3 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // тело и брюшко
  c.fillStyle = pal.body;
  c.beginPath();
  c.ellipse(X, by, 11 * s, o.sleeping ? 8.4 * s : 8 * s, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = pal.belly;
  c.beginPath();
  c.ellipse(X + dir * 2 * s, by + 3.2 * s, 7.8 * s, 4.3 * s, 0, 0, Math.PI * 2);
  c.fill();
  if (pal.speck) {
    c.fillStyle = "rgba(70,50,30,0.5)";
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.arc(X + Math.cos(i * 2.4) * 6 * s, by + Math.sin(i * 1.9) * 4.5 * s, 0.9 * s, 0, Math.PI * 2);
      c.fill();
    }
  }
  // крыло: пёрышки, при испуге и радости машет
  const flap = o.fear > 0.05 ? Math.sin(o.now / 55) * 0.7 * o.fear - 0.5 * o.fear : o.joy > 0 ? Math.sin(o.now / 90) * 0.5 * o.joy : 0;
  c.save();
  c.translate(X - dir * 1.5 * s, by - 0.5 * s);
  c.rotate(dir * (-0.28 + flap));
  c.fillStyle = pal.wing;
  c.beginPath();
  c.ellipse(0, 0, 7 * s, 4.6 * s, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "rgba(60,40,20,0.28)";
  c.lineWidth = 0.9 * s;
  for (let i = -1; i <= 1; i++) {
    c.beginPath();
    c.moveTo(-5 * s * dir, i * 1.6 * s);
    c.lineTo(3.4 * s * dir, i * 1.9 * s + 1 * s);
    c.stroke();
  }
  c.restore();
  // шея и голова
  const peck = o.sleeping ? 0 : o.peck;
  let hx = X + dir * (10.5 + peck * 4) * s;
  const hy = by - (o.sleeping ? 5.5 : 10.5 - peck * 12) * s;
  if (o.sleeping) hx = X + dir * 7 * s;
  c.fillStyle = pal.body;
  c.beginPath();
  c.ellipse((X + hx) / 2 + dir * 1 * s, (by + hy) / 2 + 1 * s, 4.1 * s, Math.max(4.5 * s, Math.abs(by - hy) / 2 + 2 * s), dir * 0.25, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(hx, hy, 5.1 * s, 0, Math.PI * 2);
  c.fill();
  if (!o.sleeping) comb(c, hx, hy, s, 3, dir);
  else comb(c, hx, hy, s, 2, dir, 0.8);
  // клюв и серёжка
  if (!o.sleeping) {
    const open = o.fear > 0.05 ? 1.6 * s * o.fear : 0;
    c.fillStyle = "#f0a23a";
    c.beginPath();
    c.moveTo(hx + dir * 4.4 * s, hy - 1.2 * s - open * 0.4);
    c.lineTo(hx + dir * 9.2 * s, hy + 0.4 * s - open * 0.5);
    c.lineTo(hx + dir * 4.4 * s, hy + 1.4 * s);
    c.closePath();
    c.fill();
    if (open > 0.4) {
      c.fillStyle = "#c97a1f";
      c.beginPath();
      c.moveTo(hx + dir * 4.4 * s, hy + 1.4 * s);
      c.lineTo(hx + dir * 8 * s, hy + (0.8 + open * 0.8) * s);
      c.lineTo(hx + dir * 4.4 * s, hy + 2.8 * s);
      c.closePath();
      c.fill();
    }
    c.fillStyle = "#d9352b";
    c.beginPath();
    c.ellipse(hx + dir * 3.8 * s, hy + 3.5 * s + open * 0.4, 1.3 * s, 2 * s, 0, 0, Math.PI * 2);
    c.fill();
  } else {
    c.fillStyle = "#f0a23a";
    c.beginPath();
    c.ellipse(hx + dir * 4.6 * s, hy + 1.4 * s, 2.4 * s, 1.2 * s, 0, 0, Math.PI * 2);
    c.fill();
  }
  // глаз: открытый, моргнул или закрыт во сне
  const ex = hx + dir * 1.6 * s;
  const ey = hy - 0.9 * s;
  if (o.sleeping || o.blink) {
    c.strokeStyle = "#2b1d12";
    c.lineWidth = 1.2 * s;
    c.beginPath();
    c.arc(ex, ey + 0.3 * s, 1.5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    c.stroke();
  } else {
    if (o.fear > 0.4) {
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(ex, ey, 2.2 * s, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#1f140c";
    c.beginPath();
    c.arc(ex, ey, (o.fear > 0.4 ? 1.1 : 1.4) * s, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(ex + 0.5 * s, ey - 0.5 * s, 0.45 * s, 0, Math.PI * 2);
    c.fill();
  }
  // румяная щека
  c.fillStyle = "rgba(235,120,90,0.28)";
  c.beginPath();
  c.arc(hx - dir * 0.6 * s, hy + 1.8 * s, 1.5 * s, 0, Math.PI * 2);
  c.fill();
}

/** Символы «z» над спящей: поднимаются и бледнеют (фаза от id, без случайности). */
export function drawSleepZ(c: CanvasRenderingContext2D, X: number, Y: number, z: number, now: number, seed: number) {
  c.save();
  c.fillStyle = "#5a4a8a";
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let k = 0; k < 3; k++) {
    const ph = ((now / 2400 + k / 3 + seed * 0.137) % 1 + 1) % 1;
    c.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
    c.font = `bold ${Math.round((9 + k * 3) * z)}px system-ui, sans-serif`;
    c.fillText("z", X + (6 + ph * 14 + k * 2) * z, Y - (6 + ph * 26) * z);
  }
  c.restore();
}

export interface KingLook {
  right: boolean;
  now: number;
  /** Радость 0..1 (поставки): улыбается и поднимает жезл. */
  joy: number;
  /** Тревога 0..1: нападение волков, король хмурится. */
  alarm: number;
}

/** Король курочек: золотая корона с камнями, красная мантия с горностаевой опушкой, большой гребешок, жезл. Крупнее курочки в 1.7 раза. */
export function drawHenKing(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: KingLook) {
  const s = z * 1.7;
  const dir = o.right ? 1 : -1;
  const breathe = Math.sin(o.now / 900) * 0.6 * s;
  const by = Y - 13 * s;
  ell(c, X, Y + 1.5 * s, 15 * s, 5 * s, "rgba(30,20,10,0.3)");
  // мантия: ниспадает с плеч до земли, складки
  c.fillStyle = "#b3262c";
  c.beginPath();
  c.moveTo(X - 9 * s, by - 7 * s);
  c.quadraticCurveTo(X - 17 * s, by + 4 * s, X - 15 * s, Y + 0.5 * s);
  c.lineTo(X + 15 * s, Y + 0.5 * s);
  c.quadraticCurveTo(X + 17 * s, by + 4 * s, X + 9 * s, by - 7 * s);
  c.closePath();
  c.fill();
  c.strokeStyle = "rgba(60,8,14,0.4)";
  c.lineWidth = 1 * s;
  for (const t of [-0.55, -0.1, 0.35]) {
    c.beginPath();
    c.moveTo(X + t * 9 * s, by - 3 * s);
    c.lineTo(X + t * 15 * s, Y - 0.5 * s);
    c.stroke();
  }
  // подол с золотой каймой
  c.fillStyle = "#e8c050";
  c.fillRect(X - 15 * s, Y - 2.4 * s, 30 * s, 2.2 * s);
  // ноги
  c.strokeStyle = "#e0912b";
  c.lineWidth = 2 * s;
  c.lineCap = "round";
  for (const k of [-1, 1]) {
    c.beginPath();
    c.moveTo(X + k * 3.4 * s, Y - 5 * s);
    c.lineTo(X + k * 3.8 * s, Y);
    c.lineTo(X + k * 3.8 * s + dir * 3 * s, Y);
    c.stroke();
  }
  // тело
  c.fillStyle = "#f9f1d8";
  c.beginPath();
  c.ellipse(X, by + breathe, 10.6 * s, 8.8 * s, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#fffaf0";
  c.beginPath();
  c.ellipse(X + dir * 2 * s, by + 3 * s + breathe, 7 * s, 4.5 * s, 0, 0, Math.PI * 2);
  c.fill();
  // мантия поверх плеч и горностаевый воротник
  c.fillStyle = "#c92e33";
  c.beginPath();
  c.moveTo(X - 10 * s, by - 3 * s);
  c.quadraticCurveTo(X, by - 11 * s, X + 10 * s, by - 3 * s);
  c.lineTo(X + 8 * s, by + 3 * s);
  c.lineTo(X - 8 * s, by + 3 * s);
  c.closePath();
  c.fill();
  c.fillStyle = "#fffdf5";
  c.beginPath();
  c.ellipse(X, by - 4.4 * s, 10.5 * s, 3.4 * s, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#2b2430";
  for (const dx of [-7, -3.5, 0, 3.5, 7]) {
    c.beginPath();
    c.ellipse(X + dx * s, by - 4 * s + Math.abs(dx) * 0.05 * s, 0.9 * s, 1.5 * s, 0, 0, Math.PI * 2);
    c.fill();
  }
  // золотая застёжка
  c.fillStyle = "#e8c050";
  c.beginPath();
  c.arc(X, by - 1.4 * s, 1.8 * s, 0, Math.PI * 2);
  c.fill();
  // голова
  const hx = X + dir * 3 * s;
  const hy = by - 17 * s + breathe;
  c.fillStyle = "#f9f1d8";
  c.beginPath();
  c.ellipse(X + dir * 1.5 * s, by - 10 * s + breathe, 4.6 * s, 7 * s, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(hx, hy, 6.2 * s, 0, Math.PI * 2);
  c.fill();
  // большой гребешок позади короны
  comb(c, hx, hy - 1.5 * s, s, 5, dir, 1.35);
  // клюв, серёжка, щека
  const open = o.joy > 0.2 ? 1.2 * s : o.alarm > 0.3 ? 1.5 * s : 0;
  c.fillStyle = "#f0a23a";
  c.beginPath();
  c.moveTo(hx + dir * 5.2 * s, hy - 1.3 * s);
  c.lineTo(hx + dir * 11 * s, hy + 0.5 * s - open * 0.3);
  c.lineTo(hx + dir * 5.2 * s, hy + 1.6 * s);
  c.closePath();
  c.fill();
  if (open > 0) {
    c.fillStyle = "#a8641a";
    c.beginPath();
    c.moveTo(hx + dir * 5.2 * s, hy + 1.6 * s);
    c.lineTo(hx + dir * 9.4 * s, hy + (1 + open * 0.5) * s);
    c.lineTo(hx + dir * 5.2 * s, hy + 3 * s);
    c.closePath();
    c.fill();
  }
  c.fillStyle = "#d9352b";
  c.beginPath();
  c.ellipse(hx + dir * 4.4 * s, hy + 4.4 * s, 1.5 * s, 2.5 * s, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(235,120,90,0.3)";
  c.beginPath();
  c.arc(hx - dir * 0.6 * s, hy + 2.2 * s, 1.8 * s, 0, Math.PI * 2);
  c.fill();
  // глаз и бровь: хмурится при тревоге
  const ex = hx + dir * 1.8 * s;
  const ey = hy - 1 * s;
  c.fillStyle = "#1f140c";
  c.beginPath();
  c.arc(ex, ey, 1.5 * s, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(ex + 0.5 * s, ey - 0.5 * s, 0.5 * s, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#7a5a30";
  c.lineWidth = 1.1 * s;
  c.beginPath();
  c.moveTo(ex - 2.2 * s * dir, ey - (2.4 + o.alarm * 0.4) * s);
  c.lineTo(ex + 2.4 * s * dir, ey - (3.1 - o.alarm * 1.8) * s);
  c.stroke();
  // золотая корона: обод, три зубца с камнями
  const cy = hy - 6.2 * s;
  c.fillStyle = "#e8c050";
  c.beginPath();
  c.moveTo(hx - 5.6 * s, cy + 2.6 * s);
  c.lineTo(hx - 6.2 * s, cy - 3 * s);
  c.lineTo(hx - 3 * s, cy - 0.6 * s);
  c.lineTo(hx, cy - 4.4 * s);
  c.lineTo(hx + 3 * s, cy - 0.6 * s);
  c.lineTo(hx + 6.2 * s, cy - 3 * s);
  c.lineTo(hx + 5.6 * s, cy + 2.6 * s);
  c.closePath();
  c.fill();
  c.fillStyle = "#b8902c";
  c.fillRect(hx - 5.7 * s, cy + 1.4 * s, 11.4 * s, 1.5 * s);
  for (const [gx, gy, col] of [[-6.2, -3, "#2f6fb5"], [0, -4.4, "#d9352b"], [6.2, -3, "#2f6fb5"]] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(hx + gx * s, cy + gy * s - 0.6 * s, 1.1 * s, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = "#3aa86b";
  c.beginPath();
  c.arc(hx, cy + 1.6 * s, 0.9 * s, 0, Math.PI * 2);
  c.fill();
  // жезл в крыле: золотой стержень с рубином
  const lift = o.joy * 4 * s;
  const sx = X + dir * 12.5 * s;
  c.strokeStyle = "#c79a3a";
  c.lineWidth = 2 * s;
  c.beginPath();
  c.moveTo(sx, Y - 0.5 * s);
  c.lineTo(sx + dir * 1.5 * s, by - 17 * s - lift);
  c.stroke();
  c.fillStyle = "#e8c050";
  c.beginPath();
  c.arc(sx + dir * 1.5 * s, by - 19 * s - lift, 3 * s, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#d9352b";
  c.beginPath();
  c.arc(sx + dir * 1.5 * s, by - 19 * s - lift, 1.6 * s, 0, Math.PI * 2);
  c.fill();
  // крыло, держащее жезл
  c.fillStyle = "#e6dcbf";
  c.beginPath();
  c.ellipse(X + dir * 8 * s, by + 1 * s + breathe, 4.2 * s, 6 * s, dir * -0.4, 0, Math.PI * 2);
  c.fill();
}
