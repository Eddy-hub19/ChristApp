/** Аксессуары, качели, танец, инструменты и ковёр-самолёт: константы (как на сервере, kingdom.fun.ts) и отрисовка. */
import { makeCanvas } from "./kingdomBuild";
import { ISO_X, ISO_Y } from "./kingdomMap";

export const FUN_IDS = ["scarf", "glasses", "cape", "patch", "swing", "dance", "guitar", "flute"] as const;
export type FunId = (typeof FUN_IDS)[number];
export const funBit = (id: FunId) => 1 << FUN_IDS.indexOf(id);
export const hasFun = (mask: number, id: FunId) => (mask & funBit(id)) !== 0;
export const WEAR_IDS = ["scarf", "glasses", "cape", "patch"] as const;
export const funMask = (ids: readonly string[]) => FUN_IDS.reduce((m, id) => (ids.includes(id) ? m | funBit(id) : m), 0);

export const SWING = { cost: 8, max: 4, reach: 120, ahead: 90, seat: 26 } as const;
export const SWING_SIT = 1_000_000;
export const ACT = { dance: 1, guitar: 2, flute: 3 } as const;
export const MUSIC = { barMs: 2400, beatMs: 600, tunes: 3, range: 900 } as const;
export const CARPET = { seat: 20, warnMs: 10_000 } as const;

export interface SwingView {
  id: number;
  x: number;
  y: number;
  rotation: number;
}
export interface CarpetView {
  owner: number;
  guest: number;
  pilot: number;
  /** Позиция на экране (сглаженная) и последняя с сервера. */
  x: number;
  y: number;
  tx: number;
  ty: number;
  ang: number;
  /** 1 приглашение, 2 взлёт, 3 полёт, 4 заход на посадку, 5 опускается. */
  phase: number;
  left: number;
  at: number;
  since: number;
  ask: boolean;
}

const TAU = Math.PI * 2;

/**
 * Надетые вещи поверх тела. Вызывается в системе координат овечки (центр тела, морда по +x после поворота на `ang`),
 * поэтому всё поворачивается вместе с ней и подходит любым скинам и телосложениям.
 */
export function drawWear(c: CanvasRenderingContext2D, mask: number, r: number, ang: number, phase: number, wobble: number, time: number, moving: boolean) {
  if (!mask) return;
  c.save();
  c.rotate(Math.sin(phase) * 0.07 * wobble);
  c.rotate(ang);
  c.scale(r, r);
  c.lineJoin = c.lineCap = "round";
  // ветер и шаг: в покое ткань лежит, на ходу колышется
  const wave = (k: number) => Math.sin(time * (moving ? 9 : 2) + k) * (moving ? 0.16 : 0.035);
  if (hasFun(mask, "cape")) {
    const tail = moving ? -1.42 : -1.1;
    c.fillStyle = "#3f6b4a";
    c.strokeStyle = "#24402c";
    c.lineWidth = 0.06;
    c.beginPath();
    c.moveTo(0.3, -0.42);
    c.quadraticCurveTo(-0.45, -0.82 + wave(1), tail, -0.56 + wave(2));
    c.quadraticCurveTo(tail + 0.18 + wave(0), 0, tail, 0.56 + wave(3));
    c.quadraticCurveTo(-0.45, 0.82 + wave(4), 0.3, 0.42);
    c.quadraticCurveTo(0.08, 0, 0.3, -0.42);
    c.fill();
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.16)";
    c.beginPath();
    c.moveTo(0.05, -0.1);
    c.quadraticCurveTo(-0.55, -0.22 + wave(2), tail + 0.3, -0.25 + wave(3));
    c.stroke();
  }
  if (hasFun(mask, "scarf")) {
    c.strokeStyle = "#c33a32";
    c.lineWidth = 0.2;
    c.beginPath();
    c.moveTo(0.34, -0.42);
    c.quadraticCurveTo(0.2, 0, 0.34, 0.42);
    c.stroke();
    c.lineWidth = 0.13;
    for (const [dy, k] of [[0.34, 0], [0.46, 2]] as const) {
      c.beginPath();
      c.moveTo(0.3, dy * 0.8);
      c.quadraticCurveTo(-0.05, dy + 0.14 + wave(k), moving ? -0.55 : -0.25, dy + 0.3 + wave(k + 1));
      c.stroke();
    }
  }
  if (hasFun(mask, "patch")) {
    c.strokeStyle = "#1d1a1f";
    c.lineWidth = 0.055;
    c.beginPath();
    c.moveTo(0.98, -0.02);
    c.quadraticCurveTo(0.72, -0.36, 0.42, -0.34);
    c.stroke();
    c.fillStyle = "#1d1a1f";
    c.beginPath();
    c.ellipse(0.86, -0.17, 0.13, 0.12, 0, 0, TAU);
    c.fill();
  }
  if (hasFun(mask, "glasses")) {
    c.strokeStyle = "#2b2420";
    c.lineWidth = 0.045;
    for (const y of hasFun(mask, "patch") ? [0.17] : [-0.17, 0.17]) {
      c.fillStyle = "rgba(190,228,255,0.3)";
      c.beginPath();
      c.arc(0.88, y, 0.13, 0, TAU);
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.moveTo(0.9, -0.05);
    c.lineTo(0.9, 0.05);
    c.stroke();
  }
  c.restore();
}

/** Танец: прыжки, покачивания и повороты. `t` - мс от начала. */
export function dancePose(t: number, r: number) {
  const beat = t / MUSIC.beatMs;
  return {
    dy: -Math.abs(Math.sin(beat * Math.PI)) * r * 0.3,
    tilt: Math.sin(beat * Math.PI) * 0.16,
    turn: Math.sin((beat / 4) * Math.PI) * 1.1,
  };
}

/** Гитара или флейта в лапках, в координатах экрана. */
export function drawInstrument(c: CanvasRenderingContext2D, kind: number, X: number, Y: number, r: number, side: number, t: number) {
  c.save();
  c.lineCap = c.lineJoin = "round";
  if (kind === ACT.guitar) {
    c.translate(X + side * r * 0.12, Y + r * 0.42);
    c.scale(side, 1);
    c.rotate(-0.32);
    c.fillStyle = "#b9793e";
    c.strokeStyle = "#5d3a1d";
    c.lineWidth = Math.max(1, r * 0.06);
    for (const [x, rr] of [[-r * 0.28, r * 0.34], [r * 0.1, r * 0.25]] as const) {
      c.beginPath();
      c.arc(x, 0, rr, 0, TAU);
      c.fill();
      c.stroke();
    }
    c.fillStyle = "#3a2413";
    c.beginPath();
    c.arc(-r * 0.12, 0, r * 0.09, 0, TAU);
    c.fill();
    c.fillRect(r * 0.3, -r * 0.055, r * 0.55, r * 0.11);
    c.fillRect(r * 0.82, -r * 0.09, r * 0.17, r * 0.18);
    // лапка перебирает струны
    c.fillStyle = "#3b3034";
    c.beginPath();
    c.arc(-r * 0.12, Math.sin(t / 95) * r * 0.16, r * 0.1, 0, TAU);
    c.fill();
  } else {
    c.translate(X + side * r * 0.5, Y + r * 0.12);
    c.scale(side, 1);
    c.rotate(0.2 + Math.sin(t / 420) * 0.05);
    c.strokeStyle = "#8a5a2c";
    c.lineWidth = Math.max(2, r * 0.17);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(r * 0.95, 0);
    c.stroke();
    c.fillStyle = "#3a2413";
    for (let i = 1; i <= 4; i++) {
      c.beginPath();
      c.arc(r * (0.22 + i * 0.13), 0, r * 0.035, 0, TAU);
      c.fill();
    }
    c.fillStyle = "#3b3034";
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      c.arc(r * (0.4 + i * 0.3), r * 0.1 - Math.max(0, Math.sin(t / 150 + i * 3)) * r * 0.08, r * 0.09, 0, TAU);
      c.fill();
    }
  }
  c.restore();
}

/** Качели: стойки и перекладина кешируются, сиденья и верёвки качаются. */
const frames: HTMLCanvasElement[] = [];
const FRAME = { w: 170, h: 130, ox: 85, oy: 100, top: 74, half: 56 } as const;
const axis = (rotation: number): [number, number] => (rotation ? [-ISO_X, ISO_Y] : [ISO_X, ISO_Y]);

function frameSprite(rotation: number): HTMLCanvasElement {
  const cached = frames[rotation];
  if (cached) return cached;
  const { cv, g } = makeCanvas(FRAME.w, FRAME.h);
  const [ax, ay] = axis(rotation);
  g.translate(FRAME.ox, FRAME.oy);
  g.fillStyle = "rgba(45,36,26,0.2)";
  g.beginPath();
  g.ellipse(0, 6, 62, 15, Math.atan2(ay, ax), 0, TAU);
  g.fill();
  g.lineCap = "round";
  const post = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    g.strokeStyle = "#6d4424";
    g.lineWidth = w + 2.5;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.strokeStyle = "#b07a46";
    g.lineWidth = w;
    g.stroke();
  };
  for (const s of [-1, 1]) {
    const x = s * FRAME.half * ax;
    const y = s * FRAME.half * ay;
    for (const spread of [-13, 13]) post(x - spread * ay * 1.6, y + spread * ax * 0.5, x, y - FRAME.top, 6);
  }
  post(-FRAME.half * ax, -FRAME.half * ay - FRAME.top, FRAME.half * ax, FRAME.half * ay - FRAME.top, 7);
  return (frames[rotation] = cv);
}

/** Смещение сиденья на экране (без масштаба) для размаха `amp` 0..3 через `t` мс после начала. */
export function swingOffset(rotation: number, amp: number, t: number) {
  const a = Math.sin((t / 1800) * TAU) * amp * 0.2;
  const [ax, ay] = axis(rotation);
  const len = 56;
  return { dx: -ay * Math.sin(a) * len * 1.3, dy: ax * Math.sin(a) * len * 0.5 + (1 - Math.cos(a)) * -len, a };
}

export function drawSwing(c: CanvasRenderingContext2D, X: number, Y: number, z: number, rotation: number, seats: readonly { dx: number; dy: number }[]) {
  c.drawImage(frameSprite(rotation), X - FRAME.ox * z, Y - FRAME.oy * z, FRAME.w * z, FRAME.h * z);
  const [ax, ay] = axis(rotation);
  c.save();
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    const bx = X + s * SWING.seat * ax * z;
    const by = Y + s * SWING.seat * ay * z;
    const sx = bx + seats[i].dx * z;
    const sy = by - 17 * z + seats[i].dy * z;
    c.strokeStyle = "#cbb489";
    c.lineWidth = 1.6 * z;
    for (const e of [-1, 1]) {
      c.beginPath();
      c.moveTo(bx + e * 11 * ax * z, by - FRAME.top * z + e * 11 * ay * z);
      c.lineTo(sx + e * 11 * ax * z, sy + e * 11 * ay * z);
      c.stroke();
    }
    c.strokeStyle = "#8a5a2c";
    c.lineWidth = 6 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(sx - 13 * ax * z, sy - 13 * ay * z);
    c.lineTo(sx + 13 * ax * z, sy + 13 * ay * z);
    c.stroke();
  }
  c.restore();
}

/** Узор ковра кешируется один раз; волна - сдвигом вертикальных полос. */
let rug: HTMLCanvasElement | null = null;
function rugSprite() {
  if (rug) return rug;
  const { cv, g } = makeCanvas(220, 130);
  g.fillStyle = "#7d1f2e";
  g.fillRect(6, 6, 208, 118);
  g.strokeStyle = "#e3b552";
  g.lineWidth = 6;
  g.strokeRect(12, 12, 196, 106);
  g.lineWidth = 2;
  g.strokeRect(22, 22, 176, 86);
  g.fillStyle = "#e3b552";
  for (let x = 32; x < 200; x += 16) for (const y of [29, 101]) {
    g.beginPath();
    g.moveTo(x, y - 4);
    g.lineTo(x + 4, y);
    g.lineTo(x, y + 4);
    g.lineTo(x - 4, y);
    g.fill();
  }
  // два места пассажиров
  for (const x of [68, 152]) {
    g.fillStyle = "#94303c";
    g.beginPath();
    g.ellipse(x, 65, 31, 29, 0, 0, TAU);
    g.fill();
    g.stroke();
  }
  g.fillStyle = "#f2cf78";
  g.beginPath();
  g.moveTo(110, 45);
  g.lineTo(122, 65);
  g.lineTo(110, 85);
  g.lineTo(98, 65);
  g.fill();
  return (rug = cv);
}

/** Ковёр в точке (X, Y) на высоте `lift` пикселей; `ang` - курс на экране. */
export function drawCarpet(c: CanvasRenderingContext2D, X: number, Y: number, z: number, ang: number, lift: number, t: number, flying: boolean) {
  const s = rugSprite();
  const w = 104 * z;
  const h = 46 * z;
  c.save();
  if (lift > 1) {
    c.fillStyle = "rgba(20,30,20,0.22)";
    c.beginPath();
    c.ellipse(X, Y + 6 * z, w * 0.44, h * 0.34, 0, 0, TAU);
    c.fill();
  }
  if (flying) {
    for (let i = 1; i <= 9; i++) {
      const k = ((t / 700 + i / 9) % 1);
      c.globalAlpha = (1 - k) * 0.8;
      c.fillStyle = "#ffd978";
      c.beginPath();
      c.arc(X - Math.cos(ang) * (w * 0.5 + k * 70 * z) + Math.sin(i * 7) * 14 * z, Y - lift - Math.sin(ang) * (h * 0.5 + k * 40 * z) + Math.cos(i * 5 + t / 300) * 7 * z, (2.6 - k * 1.8) * z, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  c.translate(X, Y - lift + Math.sin(t / 420) * (flying ? 2.6 : 0.6) * z);
  c.rotate(Math.sin(t / 900) * 0.03);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const wave = Math.sin(t / 190 - i * 0.7) * (flying ? 3.2 : 0.8) * z;
    c.drawImage(s, (i * s.width) / n, 0, s.width / n, s.height, -w / 2 + (i * w) / n, -h / 2 + wave, w / n + 0.6, h);
  }
  // кисточки по углам
  c.strokeStyle = "#e3b552";
  c.lineWidth = 2 * z;
  c.lineCap = "round";
  for (const [dx, dy, i] of [[-1, -1, 0], [1, -1, n - 1], [-1, 1, 0], [1, 1, n - 1]] as const) {
    const wave = Math.sin(t / 190 - i * 0.7) * (flying ? 3.2 : 0.8) * z;
    const x = (dx * w) / 2;
    const y = (dy * h) / 2 + wave;
    for (const k of [-1, 0, 1]) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + dx * 6 * z + k * 2 * z, y + 8 * z + Math.sin(t / 160 + k + i) * 2 * z);
      c.stroke();
    }
  }
  c.restore();
}
