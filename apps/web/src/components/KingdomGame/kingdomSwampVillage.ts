/**
 * Крупные постройки и жители болот (глава 14): жабы, их хижины на сваях, травница с хижиной, три травы и башня в тумане.
 * Всё рисуется кодом; `clean` - болото уже очищено.
 */
import { ell, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import { mk } from "./kingdomThemeKit";

type C = CanvasRenderingContext2D;

export interface ToadLook {
  /** Травница: платок, шаль и посох. */
  elder?: boolean;
  /** Напуганная: прижалась и озирается. */
  shy?: boolean;
  seed: number;
}

export function drawToad(c: C, x: number, ground: number, z: number, now: number, { elder, shy, seed }: ToadLook) {
  const t = now / 1000 + seed * 1.7;
  const hop = shy || elder ? 0 : Math.max(0, Math.sin(t * 1.4)) ** 6 * 12 * z;
  const y = ground - hop;
  const breathe = Math.sin(t * 2.6) * 0.6 * z;
  const skin = elder ? "#7d8f4a" : seed % 2 ? "#5aa04a" : "#6a9a3c";
  ell(c, x, ground + z, 13 * z, 4 * z, "rgba(0,0,0,0.3)");
  for (const side of [-1, 1]) {
    ell(c, x + side * 10 * z, y - 2 * z, 6 * z, 3.5 * z, skin);
    ell(c, x + side * 6 * z, y, 3 * z, 1.8 * z, skin);
  }
  ell(c, x, y - 9 * z, 11 * z, (shy ? 7.5 : 9.5) * z + breathe, skin);
  ell(c, x, y - 6 * z, 7 * z, 5 * z + breathe, "#d5e59a");
  const look = shy ? Math.sin(t * 0.9) * 1.6 * z : 0;
  const blink = Math.sin(t * 0.7) > 0.96 ? 0.2 : 1;
  for (const side of [-1, 1]) {
    ell(c, x + side * 5.5 * z, y - (shy ? 15 : 18) * z, 4 * z, 4 * z, skin);
    ell(c, x + side * 5.5 * z, y - (shy ? 15.5 : 18.5) * z, 2.8 * z, 2.8 * z * blink, "#f2f6c0");
    ell(c, x + side * 5.5 * z + look, y - (shy ? 15.5 : 18.5) * z, 1.1 * z, 1.9 * z * blink, "#14180c");
  }
  c.strokeStyle = "#2c4a1e";
  c.lineWidth = 1.2 * z;
  c.beginPath();
  c.moveTo(x - 6 * z, y - 10.5 * z);
  c.quadraticCurveTo(x, y - (shy ? 11.5 : 8) * z, x + 6 * z, y - 10.5 * z);
  c.stroke();
  if (!elder) return;
  poly(c, [{ X: x - 11 * z, Y: y - 9 * z }, { X: x, Y: y - 3 * z }, { X: x + 11 * z, Y: y - 9 * z }, { X: x, Y: y - 12 * z }], "#7a4b7e");
  poly(c, [{ X: x - 11 * z, Y: y - 20 * z }, { X: x, Y: y - 31 * z }, { X: x + 11 * z, Y: y - 20 * z }], "#a5607a");
  c.strokeStyle = "#5a3b28";
  c.lineWidth = 2.4 * z;
  c.beginPath();
  c.moveTo(x + 17 * z, ground);
  c.lineTo(x + 14 * z, ground - 34 * z);
  c.stroke();
  ell(c, x + 14 * z, ground - 37 * z, 3.4 * z, 3.4 * z, "#9be06a");
}

export const toadPiece = (x: number, y: number, look: ToadLook): Piece =>
  mk(x, y, 70, ({ c, P, z, now }) => {
    const p = P(x, y);
    drawToad(c, p.X, p.Y, z, now, look);
  });

/** Хижина на сваях с крышей из камыша. Покинутая - окно темно, крыша провалена; ожившая - свет и дымок. */
export function toadHut(x: number, y: number, clean: boolean, seed: number): Piece {
  return mk(x, y, 180, ({ c, P, z, now }) => {
    for (const [dx, dy] of [[-30, -18], [30, -18], [-30, 18], [30, 18]] as const) post(c, P, z, x + dx, y + dy, 0, 20, 2.5, WOOD);
    prism(c, P, z, x - 36, y - 24, x + 36, y + 24, 20, 5, WOOD, 1);
    const wall = clean ? { l: "#a88a52", r: "#85693a", t: "#b89a60", line: "#3a2a14" } : { l: "#5e5a3e", r: "#444229", t: "#6c684a", line: "#1c1a10" };
    prism(c, P, z, x - 26, y - 18, x + 26, y + 18, 25, 30, wall, 2);
    const p = P(x, y);
    const roof = clean ? "#c9a447" : "#6a5c32";
    poly(c, [{ X: p.X - 50 * z, Y: p.Y - 52 * z }, { X: p.X, Y: p.Y - 98 * z }, { X: p.X + 50 * z, Y: p.Y - 52 * z }, { X: p.X, Y: p.Y - 36 * z }], roof);
    poly(c, [{ X: p.X, Y: p.Y - 98 * z }, { X: p.X + 50 * z, Y: p.Y - 52 * z }, { X: p.X, Y: p.Y - 36 * z }], "rgba(0,0,0,0.22)");
    if (!clean) poly(c, [{ X: p.X - 22 * z, Y: p.Y - 66 * z }, { X: p.X - 6 * z, Y: p.Y - 58 * z }, { X: p.X - 18 * z, Y: p.Y - 52 * z }], "#17150c");
    const q = P(x - 6, y + 18);
    ell(c, q.X, q.Y - 40 * z, 7 * z, 8 * z, clean ? "#ffd76a" : "#14130d");
    if (clean) for (let i = 0; i < 3; i++) {
      const k = (now / 1400 + i / 3 + seed) % 1;
      ell(c, p.X + 20 * z + Math.sin(k * 5 + seed) * 5 * z, p.Y - (90 + k * 42) * z, (3 + k * 5) * z, (3 + k * 4) * z, `rgba(235,240,230,${0.35 * (1 - k)})`);
    }
  });
}

/** Три разные травы: клюковница (красные ягоды), лунный колокольчик (синий) и солнечный корень (жёлтый зонтик). */
export function drawHerb(c: C, x: number, ground: number, z: number, now: number, kind: number, picked: boolean) {
  const sway = Math.sin(now / 700 + kind * 2) * 2 * z;
  ell(c, x, ground, 15 * z, 5.5 * z, "#33381e");
  c.lineCap = "round";
  const stem = (dx: number, h: number) => {
    c.strokeStyle = "#4fa03a";
    c.lineWidth = 2 * z;
    c.beginPath();
    c.moveTo(x + dx * z * 0.4, ground);
    c.quadraticCurveTo(x + dx * z * 0.6, ground - h * z * 0.6, x + dx * z + sway, ground - h * z);
    c.stroke();
  };
  for (const side of [-1, 1]) ell(c, x + side * 8 * z, ground - 5 * z, 8 * z, 3 * z, "#5f9a42");
  if (picked) {
    for (const dx of [-5, 0, 5]) stem(dx, 8);
    return;
  }
  for (const [dx, h] of [[-9, 22], [1, 30], [10, 19]] as const) {
    stem(dx, h);
    const px = x + dx * z + sway;
    const py = ground - h * z;
    if (kind === 0) for (const [ox, oy] of [[-3, 0], [3, 1], [0, -4]] as const) ell(c, px + ox * z, py + oy * z, 3 * z, 3 * z, "#e5483d");
    else if (kind === 1) {
      poly(c, [{ X: px - 5 * z, Y: py + 6 * z }, { X: px - 3 * z, Y: py - 2 * z }, { X: px, Y: py - 4 * z }, { X: px + 3 * z, Y: py - 2 * z }, { X: px + 5 * z, Y: py + 6 * z }], "#4aa3f0");
      ell(c, px, py + 6 * z, 1.6 * z, 1.6 * z, "#eaf6ff");
    } else {
      for (let i = 0; i < 5; i++) ell(c, px + (i - 2) * 3.2 * z, py - (2 - Math.abs(i - 2)) * 2.2 * z, 2.2 * z, 2.2 * z, "#f0d24a");
    }
  }
}

/** Башня в тумане: камень, мох, зеркальный фонарь наверху; лучи от него - когда обе стелы настроены. */
export function towerPiece(x: number, y: number, lit: () => boolean): Piece {
  const stone = { l: "#55665c", r: "#3a4840", t: "#6f8276", line: "#131a16" };
  return mk(x, y, 320, ({ c, P, z, now }) => {
    prism(c, P, z, x - 34, y - 26, x + 34, y + 26, 0, 70, stone, 4);
    prism(c, P, z, x - 26, y - 20, x + 26, y + 20, 70, 66, stone, 4);
    prism(c, P, z, x - 32, y - 24, x + 32, y + 24, 136, 10, stone, 1);
    const p = P(x, y);
    const on = lit();
    ell(c, p.X, p.Y - 160 * z, 13 * z, 13 * z, on ? "#fff2b0" : "#27342e");
    for (const dx of [-22, 22]) post(c, P, z, x + dx * 0.7, y - dx * 0.7, 146, 30, 2, WOOD);
    poly(c, [{ X: p.X - 30 * z, Y: p.Y - 174 * z }, { X: p.X, Y: p.Y - 198 * z }, { X: p.X + 30 * z, Y: p.Y - 174 * z }], "#2f3b32");
    ell(c, p.X - 14 * z, p.Y - 44 * z, 12 * z, 6 * z, "rgba(110,160,80,0.55)");
    if (!on) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 3; i++) {
      const a = now / 2600 + (i * Math.PI * 2) / 3;
      poly(c, [{ X: p.X, Y: p.Y - 160 * z }, { X: p.X + Math.cos(a - 0.1) * 300 * z, Y: p.Y - 160 * z + Math.sin(a - 0.1) * 130 * z }, { X: p.X + Math.cos(a + 0.1) * 300 * z, Y: p.Y - 160 * z + Math.sin(a + 0.1) * 130 * z }], "rgba(255,236,150,0.13)");
    }
    c.restore();
  });
}

/** Кувшинка на воде, с цветком на очищенном болоте. */
export function lilyPiece(x: number, y: number, seed: number): Piece {
  return mk(x, y, 40, ({ c, P, z, now }) => {
    const p = P(x, y);
    const bob = Math.sin(now / 800 + seed) * 1.5 * z;
    ell(c, p.X, p.Y + bob, 14 * z, 6 * z, "#4f9a46");
    poly(c, [{ X: p.X, Y: p.Y + bob }, { X: p.X + 14 * z, Y: p.Y - 3 * z + bob }, { X: p.X + 14 * z, Y: p.Y + 3 * z + bob }], "#2f6a58");
    if (seed % 2) return;
    for (let i = 0; i < 5; i++) ell(c, p.X + Math.cos((i * Math.PI * 2) / 5) * 4 * z, p.Y - 4 * z + bob + Math.sin((i * Math.PI * 2) / 5) * 2.4 * z, 3 * z, 2.2 * z, "#ffd3e4");
    ell(c, p.X, p.Y - 5 * z + bob, 2 * z, 1.6 * z, "#ffd75e");
  });
}
