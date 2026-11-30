import type { Skin, SkinDeco } from "./flockSkins";
import { disc, fluff, fluffPath, lin, sparkle } from "./flockLegendaryDeco";

/**
 * «Святкові» скіни (12 штук, статичні, за рубіни): ялинка, пряник, льодяник, подарунок, крижинка, омела з дзвіночком, олень,
 * золота зірка, ангел, нічне небо, вінок, сніговик.
 *
 * Малюються кодом у тому самому кеш-спрайті, що й решта скінів (жодного shadowBlur і нічого на кадр). Як і «Легендарні»,
 * вівця тут повністю «своя» (вовна + візерунок + прикраси), а мордочка, очі й вушка малюються поверх звичайним кодом `drawCreature`.
 * Координати - в «опорній» системі: радіус тіла = 1, мордочка дивиться у правий нижній кут (45°), «верх» вівці - це -y;
 * перед малюванням систему повертають так, щоб цей кут збігався з напрямком руху.
 */
export const FESTIVE_DECOS: readonly SkinDeco[] = [
  "fvTree",
  "fvGinger",
  "fvCandy",
  "fvGift",
  "fvIce",
  "fvHolly",
  "fvDeer",
  "fvStar",
  "fvAngel",
  "fvNight",
  "fvWreath",
  "fvSnow",
];

export const isFestiveDeco = (d: SkinDeco | undefined): boolean => !!d && FESTIVE_DECOS.includes(d);

/** Половина сторони спрайта в радіусах тіла (зірка, роги, німб, крила, циліндр, кристали виступають за вовну). */
export function festiveExtent(skin: Skin): number {
  switch (skin.deco) {
    case "fvTree":
    case "fvStar":
    case "fvHolly":
      return 1.5;
    case "fvCandy":
    case "fvGift":
    case "fvWreath":
      return 1.55;
    case "fvAngel":
      return 1.6;
    case "fvIce":
      return 1.65;
    case "fvDeer":
      return 1.75;
    case "fvSnow":
      return 1.7;
    default:
      return 1.35;
  }
}

const TAU = Math.PI * 2;
const REF_ANG = Math.PI / 4;

// ---------- примітиви ----------

/** Контур зірки з `points` променями (промінь №0 вгору). */
function starPath(c: CanvasRenderingContext2D, x: number, y: number, R: number, points = 5, inner = 0.45) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const rr = i % 2 === 0 ? R : R * inner;
    if (i === 0) c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

/** Зірка із заливкою й тонким контуром. */
function star(c: CanvasRenderingContext2D, x: number, y: number, R: number, fill: string | CanvasGradient, edge: string, points = 5, inner = 0.45) {
  starPath(c, x, y, R, points, inner);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = edge;
  c.lineWidth = 0.03;
  c.lineJoin = "round";
  c.stroke();
}

/** Куля-прикраса з бліком. */
function bauble(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, shine = "rgba(255,255,255,0.7)") {
  disc(c, x, y, r, fill);
  disc(c, x - r * 0.3, y - r * 0.32, r * 0.3, shine);
}

/** Листок: основа (x, y), кінчик на довжину `len` у напрямку `rot`, посередині жилка. */
function leaf(c: CanvasRenderingContext2D, x: number, y: number, rot: number, len: number, wid: number, fill: string, vein?: string) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.25, -wid, len * 0.75, -wid, len, 0);
  c.bezierCurveTo(len * 0.75, wid, len * 0.25, wid, 0, 0);
  c.fillStyle = fill;
  c.fill();
  if (vein) {
    c.strokeStyle = vein;
    c.lineWidth = 0.022;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(len * 0.06, 0);
    c.lineTo(len * 0.9, 0);
    c.stroke();
  }
  c.restore();
}

/** Бант: дві петлі й вузол в (x, y), два хвостики вниз; `s` - масштаб. */
function bow(c: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string, dark: string, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.lineJoin = "round";
  c.lineWidth = 0.035;
  c.strokeStyle = dark;
  c.fillStyle = fill;
  for (const side of [-1, 1]) {
    // хвостик
    c.beginPath();
    c.moveTo(0, 0.05 * s);
    c.lineTo(side * 0.5 * s, 0.78 * s);
    c.lineTo(side * 0.18 * s, 0.7 * s);
    c.lineTo(side * 0.04 * s, 0.95 * s);
    c.closePath();
    c.fill();
    c.stroke();
  }
  for (const side of [-1, 1]) {
    // петля
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(side * 0.3 * s, -0.62 * s, side * 1.0 * s, -0.55 * s, side * 0.92 * s, 0.02 * s);
    c.bezierCurveTo(side * 0.98 * s, 0.55 * s, side * 0.3 * s, 0.5 * s, 0, 0);
    c.fill();
    c.stroke();
    // світла смужка на петлі
    c.save();
    c.globalAlpha = 0.35;
    c.strokeStyle = "#ffffff";
    c.lineWidth = 0.04 * s + 0.01;
    c.beginPath();
    c.moveTo(side * 0.28 * s, -0.12 * s);
    c.quadraticCurveTo(side * 0.55 * s, -0.3 * s, side * 0.78 * s, -0.12 * s);
    c.stroke();
    c.restore();
  }
  disc(c, 0, 0, 0.2 * s, fill);
  c.beginPath();
  c.arc(0, 0, 0.2 * s, 0, TAU);
  c.stroke();
  c.restore();
}

/** Сніжинка: три промені крізь центр із «ялинковими» засічками. */
function flake(c: CanvasRenderingContext2D, x: number, y: number, r: number, col = "#ffffff", w = 0.034) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    c.save();
    c.rotate((i * Math.PI) / 3);
    c.beginPath();
    c.moveTo(-r, 0);
    c.lineTo(r, 0);
    for (const sx of [-1, 1]) {
      c.moveTo(sx * r * 0.62, 0);
      c.lineTo(sx * r * 0.82, -r * 0.2);
      c.moveTo(sx * r * 0.62, 0);
      c.lineTo(sx * r * 0.82, r * 0.2);
    }
    c.stroke();
    c.restore();
  }
  c.restore();
}

/** Загальна основа: кучерява вовна з градієнтом, ободком і світлим бліком. */
function wool(c: CanvasRenderingContext2D, a: string, b: string, rim: string, glow = 0.32) {
  fluff(c, lin(c, -1, -1, 1, 1, [[0, a], [1, b]]), rim, 0.045);
  c.save();
  fluffPath(c);
  c.clip();
  c.globalAlpha = glow;
  disc(c, -0.28, -0.32, 0.55, "#ffffff");
  c.globalAlpha = 1;
  c.restore();
}

/** Кліп по контуру вовни (для візерунків, що не мають виходити за тіло). */
function clipWool(c: CanvasRenderingContext2D) {
  fluffPath(c);
  c.clip();
}

// ---------- 1. Ялинка ----------
function drawTree(c: CanvasRenderingContext2D) {
  wool(c, "#58b863", "#2f8a3d", "#1f6a2c");
  c.save();
  clipWool(c);
  c.lineCap = "round";
  c.lineWidth = 0.065;
  c.strokeStyle = "#f4c734";
  for (const [x0, y0, cx, cy, x1, y1] of [
    [-0.98, 0.05, -0.5, 0.62, 0.18, 0.22],
    [-0.8, -0.62, -0.28, -0.02, 0.34, -0.55],
    [-0.25, 1.0, 0.3, 0.76, 0.95, 0.5],
  ] as const) {
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(cx, cy, x1, y1);
    c.stroke();
  }
  bauble(c, -0.56, 0.4, 0.1, "#e0352b");
  bauble(c, -0.78, -0.02, 0.09, "#f6c43a");
  bauble(c, -0.02, -0.42, 0.09, "#e0352b");
  bauble(c, 0.56, -0.62, 0.085, "#f6c43a");
  bauble(c, 0.88, 0.42, 0.09, "#e0352b");
  bauble(c, -0.3, 0.86, 0.08, "#f6c43a");
  c.restore();
  // зірка на верхівці
  star(c, -0.08, -1.02, 0.33, lin(c, 0, -1.35, 0, -0.7, [[0, "#ffe680"], [1, "#f1b21d"]]), "#c98a14");
}

// ---------- 2. Пряник ----------
function drawGinger(c: CanvasRenderingContext2D) {
  wool(c, "#dca468", "#bf8244", "#8c5a2a", 0.28);
  c.save();
  clipWool(c);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = "#fffaf0";
  c.lineWidth = 0.055;
  c.beginPath();
  c.moveTo(-0.92, -0.05);
  c.quadraticCurveTo(-0.74, -0.58, -0.32, -0.36);
  c.quadraticCurveTo(0.02, -0.18, -0.02, -0.68);
  c.stroke();
  c.beginPath();
  c.moveTo(-0.62, 0.36);
  c.quadraticCurveTo(-0.95, 0.66, -0.55, 0.82);
  c.stroke();
  // завиток-«С» зверху
  c.beginPath();
  c.arc(-0.1, -0.78, 0.2, 0.35 * Math.PI, 1.75 * Math.PI);
  c.stroke();
  for (const [x, y, rr] of [
    [-0.42, 0.12, 0.045],
    [-0.74, -0.38, 0.04],
    [0.46, -0.58, 0.04],
    [-0.3, 0.58, 0.04],
    [0.7, 0.05, 0.035],
    [-0.62, 0.62, 0.035],
  ] as const) {
    disc(c, x, y, rr, "#fffaf0");
  }
  c.restore();
  bow(c, 0.14, 0.88, 0.3, "#e03a3a", "#9a1f24", 0.25);
}

// ---------- 3. Льодяник ----------
function drawCandy(c: CanvasRenderingContext2D) {
  fluff(c, lin(c, -1, -1, 1, 1, [[0, "#fffaf2"], [1, "#f1dccb"]]), "#d8b6a0", 0.045);
  c.save();
  clipWool(c);
  // червона спіраль: 8 закручених променів
  c.fillStyle = "#d21f35";
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * TAU;
    const twist = 1.15;
    const wedge = 0.42;
    c.beginPath();
    c.moveTo(0, 0);
    for (let s = 1; s <= 12; s++) {
      const rho = (s / 12) * 1.35;
      c.lineTo(Math.cos(a0 + rho * twist) * rho, Math.sin(a0 + rho * twist) * rho);
    }
    for (let s = 12; s >= 1; s--) {
      const rho = (s / 12) * 1.35;
      c.lineTo(Math.cos(a0 + wedge + rho * twist) * rho, Math.sin(a0 + wedge + rho * twist) * rho);
    }
    c.closePath();
    c.fill();
  }
  c.globalAlpha = 0.12;
  disc(c, -0.3, -0.34, 0.55, "#ffffff");
  c.globalAlpha = 1;
  c.restore();
  // м'ятний льодяник з бантом
  c.save();
  c.translate(-0.42, -0.86);
  disc(c, 0, 0, 0.27, "#ffffff");
  c.save();
  c.beginPath();
  c.arc(0, 0, 0.27, 0, TAU);
  c.clip();
  c.fillStyle = "#d9323f";
  for (let k = 0; k < 6; k++) {
    const a0 = (k / 6) * TAU;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 0.4, a0, a0 + TAU / 12);
    c.closePath();
    c.fill();
  }
  c.restore();
  c.strokeStyle = "#b72532";
  c.lineWidth = 0.03;
  c.beginPath();
  c.arc(0, 0, 0.27, 0, TAU);
  c.stroke();
  bow(c, 0, 0.02, 0.26, "#d9323f", "#8f1a26", -0.1);
  c.restore();
}

// ---------- 4. Подарунок ----------
function drawGift(c: CanvasRenderingContext2D) {
  wool(c, "#ec5646", "#c42e25", "#9a1f1a", 0.26);
  c.save();
  clipWool(c);
  const g = lin(c, -0.45, 0, -0.05, 0, [[0, "#e8a91c"], [0.5, "#f8d24a"], [1, "#e8a91c"]]);
  c.fillStyle = g;
  c.fillRect(-0.45, -1.2, 0.4, 2.4);
  c.fillStyle = "rgba(0,0,0,0.12)";
  c.fillRect(-0.05, -1.2, 0.03, 2.4);
  c.restore();
  bow(c, -0.25, -0.92, 0.58, "#f6c43a", "#b9810f", -0.08);
}

// ---------- 5. Крижинка ----------
/** Кристал льоду: основа в (x, y), довжина `len` у напрямку `rot`. */
function iceCrystal(c: CanvasRenderingContext2D, x: number, y: number, rot: number, len: number, wid: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const shape = (k: number) => {
    c.beginPath();
    c.moveTo(0, -wid * k);
    c.lineTo(len * 0.72, -wid * k);
    c.lineTo(len, 0);
    c.lineTo(len * 0.72, wid * k);
    c.lineTo(0, wid * k);
    c.closePath();
  };
  shape(1);
  c.fillStyle = lin(c, 0, -wid, 0, wid, [[0, "#d6efff"], [1, "#8fc6ee"]]);
  c.fill();
  c.strokeStyle = "#6fa8d6";
  c.lineWidth = 0.03;
  c.lineJoin = "round";
  c.stroke();
  // світла грань
  c.beginPath();
  c.moveTo(0, -wid);
  c.lineTo(len * 0.72, -wid);
  c.lineTo(len, 0);
  c.lineTo(len * 0.1, 0);
  c.closePath();
  c.fillStyle = "rgba(255,255,255,0.5)";
  c.fill();
  c.restore();
}

function drawIce(c: CanvasRenderingContext2D) {
  // кристали позаду (зліва-вгорі)
  iceCrystal(c, -0.5, -0.4, -2.35, 0.9, 0.17);
  iceCrystal(c, -0.3, -0.62, -1.95, 1.0, 0.2);
  iceCrystal(c, -0.72, -0.05, -2.85, 0.72, 0.15);
  iceCrystal(c, -0.1, -0.78, -1.62, 0.62, 0.13);
  wool(c, "#d5ecfb", "#a9d3f0", "#86b6dd", 0.4);
  c.save();
  clipWool(c);
  flake(c, -0.42, 0.14, 0.26);
  flake(c, -0.66, 0.52, 0.14);
  flake(c, -0.2, -0.42, 0.12);
  flake(c, 0.5, -0.58, 0.1);
  flake(c, 0.78, 0.38, 0.09);
  c.restore();
  sparkle(c, -0.85, -0.7, 0.1, "#ffffff");
}

// ---------- 6. Омела з дзвіночком ----------
function drawHolly(c: CanvasRenderingContext2D) {
  wool(c, "#fbdc62", "#ecb92f", "#c99a22", 0.34);
  c.save();
  clipWool(c);
  // червоний комір
  c.lineCap = "round";
  c.strokeStyle = "#d6342c";
  c.lineWidth = 0.15;
  c.beginPath();
  c.moveTo(-0.9, 0.3);
  c.quadraticCurveTo(-0.55, 0.98, 0.2, 0.94);
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.3)";
  c.lineWidth = 0.03;
  c.beginPath();
  c.moveTo(-0.84, 0.24);
  c.quadraticCurveTo(-0.52, 0.88, 0.16, 0.86);
  c.stroke();
  c.restore();
  // дзвіночок
  c.save();
  c.translate(-0.22, 1.0);
  disc(c, 0, 0, 0.19, lin(c, -0.2, -0.2, 0.2, 0.2, [[0, "#ffe27a"], [1, "#d99a14"]]));
  c.strokeStyle = "#a8720c";
  c.lineWidth = 0.028;
  c.beginPath();
  c.arc(0, 0, 0.19, 0, TAU);
  c.stroke();
  c.beginPath();
  c.moveTo(-0.17, 0.08);
  c.lineTo(0.17, 0.08);
  c.stroke();
  disc(c, 0, 0.12, 0.034, "#7a4f08");
  c.restore();
  // листя й ягоди омели
  leaf(c, -0.5, -0.82, -2.35, 0.62, 0.16, "#2f8f3f", "#1d6a2a");
  leaf(c, -0.4, -0.78, -0.75, 0.6, 0.16, "#3aa04a", "#1d6a2a");
  bauble(c, -0.52, -0.84, 0.1, "#d6262d");
  bauble(c, -0.38, -0.78, 0.095, "#e03a3a");
  bauble(c, -0.47, -0.69, 0.09, "#d6262d");
}

// ---------- 7. Олень ----------
function antler(c: CanvasRenderingContext2D, x: number, y: number, mirror: number) {
  c.save();
  c.translate(x, y);
  c.scale(mirror, 1);
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const [w, col] of [
    [0.13, "#a06f22"],
    [0.085, "#e0b04e"],
  ] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(0.04, -0.4, -0.1, -0.78);
    c.moveTo(0.01, -0.3);
    c.lineTo(0.36, -0.46);
    c.moveTo(-0.04, -0.55);
    c.lineTo(-0.34, -0.7);
    c.moveTo(-0.1, -0.78);
    c.lineTo(-0.04, -0.98);
    c.stroke();
  }
  c.restore();
}

function drawDeer(c: CanvasRenderingContext2D) {
  antler(c, -0.62, -0.62, -1);
  antler(c, 0.0, -0.82, 1);
  wool(c, "#c9895a", "#a8683a", "#744522", 0.28);
  c.save();
  clipWool(c);
  c.lineCap = "round";
  c.strokeStyle = "#d6342c";
  c.lineWidth = 0.13;
  c.beginPath();
  c.moveTo(-0.9, 0.34);
  c.quadraticCurveTo(-0.5, 0.98, 0.28, 0.92);
  c.stroke();
  for (const [x, y] of [
    [-0.7, 0.58],
    [-0.46, 0.76],
    [-0.2, 0.86],
    [0.06, 0.92],
  ] as const) {
    bauble(c, x, y, 0.062, "#f4c734", "rgba(255,255,255,0.8)");
  }
  c.restore();
}

// ---------- 8. Золота зірка ----------
function drawStar(c: CanvasRenderingContext2D) {
  wool(c, "#fff7e6", "#f6e2bd", "#e2c58d", 0.4);
  sparkle(c, -0.72, -0.12, 0.23, "#f2b21f");
  sparkle(c, -0.36, 0.5, 0.15, "#f6cc62");
  sparkle(c, 0.82, -0.58, 0.14, "#f2b21f");
  sparkle(c, -0.78, -0.68, 0.1, "#f6cc62");
  const g = lin(c, 0, -1.4, 0, -0.65, [[0, "#ffe680"], [1, "#f1a91a"]]);
  star(c, -0.1, -1.02, 0.4, g, "#c98a14", 8, 0.45);
  starPath(c, -0.1, -1.02, 0.2, 8, 0.45);
  c.fillStyle = "rgba(255,255,255,0.5)";
  c.fill();
}

// ---------- 9. Ангел ----------
function wing(c: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-0.3, -0.62, -0.95, -0.7, -1.08, -0.24);
  c.bezierCurveTo(-0.95, -0.14, -0.86, -0.06, -0.8, 0.04);
  c.bezierCurveTo(-0.78, 0.2, -0.64, 0.22, -0.52, 0.28);
  c.bezierCurveTo(-0.42, 0.36, -0.2, 0.32, 0, 0.2);
  c.closePath();
  c.fillStyle = lin(c, -1, -0.6, 0, 0.3, [[0, "#ffffff"], [1, "#e4e8fa"]]);
  c.fill();
  c.strokeStyle = "#bfc6ec";
  c.lineWidth = 0.04;
  c.lineJoin = "round";
  c.stroke();
  c.strokeStyle = "#d5daf3";
  c.lineWidth = 0.03;
  c.beginPath();
  c.moveTo(-0.35, -0.1);
  c.quadraticCurveTo(-0.7, -0.3, -0.9, -0.2);
  c.moveTo(-0.3, 0.06);
  c.quadraticCurveTo(-0.6, -0.06, -0.78, 0.04);
  c.stroke();
  c.restore();
}

function drawAngel(c: CanvasRenderingContext2D) {
  wing(c, -0.62, 0.1, 0.0, 0.95);
  wing(c, -0.55, -0.45, -0.65, 0.8);
  wool(c, "#ffffff", "#eef1fa", "#c9d1ea", 0.5);
  sparkle(c, -0.4, 0.1, 0.2, "#f0b32e");
  sparkle(c, -0.12, 0.58, 0.14, "#f6cc62");
  sparkle(c, -0.56, -0.44, 0.12, "#f6cc62");
  sparkle(c, 0.5, -0.58, 0.1, "#f0b32e");
  // німб
  c.strokeStyle = "#e9a82c";
  c.lineWidth = 0.09;
  c.beginPath();
  c.ellipse(-0.12, -1.0, 0.4, 0.12, 0, 0, TAU);
  c.stroke();
  c.strokeStyle = "#ffe27a";
  c.lineWidth = 0.035;
  c.beginPath();
  c.ellipse(-0.12, -1.02, 0.4, 0.12, 0, Math.PI * 1.05, Math.PI * 1.9);
  c.stroke();
}

// ---------- 10. Нічне небо ----------
function drawNight(c: CanvasRenderingContext2D) {
  wool(c, "#2f3f94", "#222e74", "#141c4a", 0.14);
  c.save();
  clipWool(c);
  star(c, -0.18, -0.12, 0.17, "#ffd96a", "#d19a1d");
  star(c, -0.66, 0.36, 0.13, "#ffd96a", "#d19a1d");
  star(c, 0.34, -0.66, 0.1, "#ffd96a", "#d19a1d");
  sparkle(c, -0.86, 0.02, 0.1, "#fff3b8");
  sparkle(c, -0.3, 0.74, 0.1, "#fff3b8");
  for (const [x, y] of [
    [0.1, -0.3],
    [-0.5, 0.0],
    [0.62, -0.28],
    [-0.12, 0.45],
    [0.8, 0.1],
  ] as const) {
    disc(c, x, y, 0.025, "#ffffff");
  }
  c.restore();
  // півмісяць
  c.save();
  c.translate(-0.46, -0.58);
  // серп = диск мінус зсунутий диск: кліп «усе, крім внутрішнього кола» (evenodd), потім заливка зовнішнього
  c.beginPath();
  c.rect(-1, -1, 2, 2);
  c.arc(0.14, -0.07, 0.25, 0, TAU);
  c.clip("evenodd");
  disc(c, 0, 0, 0.3, lin(c, -0.3, -0.3, 0.3, 0.3, [[0, "#ffe98a"], [1, "#f1b82a"]]));
  c.restore();
}

// ---------- 11. Вінок ----------
function drawWreath(c: CanvasRenderingContext2D) {
  wool(c, "#4fae5a", "#2f8a3d", "#1f6a2c", 0.26);
  c.save();
  clipWool(c);
  // дрібне хвойне листя
  for (let i = 0; i < 22; i++) {
    const a = i * 2.399;
    const d = 0.15 + ((i * 0.37) % 0.8);
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    leaf(c, x, y, a + 1.2, 0.26, 0.07, i % 3 === 0 ? "#5cbd66" : "#2a7a34");
  }
  for (const [x, y] of [
    [-0.78, 0.14],
    [-0.62, 0.54],
    [0.8, -0.36],
    [-0.12, 0.84],
    [0.5, -0.8],
  ] as const) {
    bauble(c, x, y, 0.07, "#d92f2f");
    bauble(c, x + 0.1, y + 0.06, 0.06, "#e84040");
    bauble(c, x + 0.03, y + 0.14, 0.06, "#c82424");
  }
  c.restore();
  bow(c, -0.16, -0.92, 0.6, "#dc2a31", "#8f1219", 0.05);
}

// ---------- 12. Сніговик ----------
function drawSnow(c: CanvasRenderingContext2D) {
  wool(c, "#f3f9ff", "#d6e7f6", "#a9c4de", 0.4);
  c.save();
  clipWool(c);
  // шарф: червона смуга з білими рисками
  c.lineCap = "round";
  c.strokeStyle = "#d6342c";
  c.lineWidth = 0.22;
  c.beginPath();
  c.moveTo(-0.74, 0.5);
  c.quadraticCurveTo(-0.2, 1.05, 0.48, 0.72);
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.85)";
  c.lineWidth = 0.035;
  for (const t of [0.15, 0.35, 0.55, 0.75]) {
    const u = 1 - t;
    const x = u * u * -0.74 + 2 * u * t * -0.2 + t * t * 0.48;
    const y = u * u * 0.5 + 2 * u * t * 1.05 + t * t * 0.72;
    c.beginPath();
    c.moveTo(x - 0.05, y - 0.1);
    c.lineTo(x + 0.05, y + 0.1);
    c.stroke();
  }
  disc(c, -0.62, 0.08, 0.06, "#23232b");
  disc(c, -0.54, 0.3, 0.06, "#23232b");
  c.restore();
  // хвостик шарфа
  c.beginPath();
  c.moveTo(-0.62, 0.78);
  c.lineTo(-0.88, 1.1);
  c.lineTo(-0.68, 1.16);
  c.lineTo(-0.44, 0.9);
  c.closePath();
  c.fillStyle = "#d6342c";
  c.fill();
  c.strokeStyle = "#a02420";
  c.lineWidth = 0.025;
  c.stroke();
  // циліндр з омелою
  c.save();
  c.translate(-0.16, -0.9);
  c.rotate(-0.12);
  c.fillStyle = lin(c, -0.28, 0, 0.28, 0, [[0, "#2a2a33"], [1, "#16161c"]]);
  c.fillRect(-0.27, -0.55, 0.54, 0.55);
  c.beginPath();
  c.ellipse(0, -0.55, 0.27, 0.07, 0, 0, TAU);
  c.fillStyle = "#3a3a45";
  c.fill();
  c.beginPath();
  c.ellipse(0, 0, 0.43, 0.11, 0, 0, TAU);
  c.fillStyle = "#1c1c23";
  c.fill();
  c.fillStyle = "#d6342c";
  c.fillRect(-0.27, -0.22, 0.54, 0.14);
  leaf(c, 0.12, -0.15, -0.6, 0.2, 0.06, "#2f8f3f");
  leaf(c, 0.12, -0.15, -2.4, 0.2, 0.06, "#3aa04a");
  bauble(c, 0.12, -0.14, 0.045, "#e0352b");
  bauble(c, 0.2, -0.12, 0.04, "#d6262d");
  c.restore();
}

// ---------- вхід ----------
interface FestiveDef {
  draw: (c: CanvasRenderingContext2D) => void;
  /** Колір вушок (світліший за чорну мордочку, під колір скіна). */
  ear: string;
}

const FESTIVE: Partial<Record<SkinDeco, FestiveDef>> = {
  fvTree: { draw: drawTree, ear: "#2f8a3d" },
  fvGinger: { draw: drawGinger, ear: "#a96a31" },
  fvCandy: { draw: drawCandy, ear: "#f2b7bf" },
  fvGift: { draw: drawGift, ear: "#b72a22" },
  fvIce: { draw: drawIce, ear: "#9fcdf0" },
  fvHolly: { draw: drawHolly, ear: "#e3b93a" },
  fvDeer: { draw: drawDeer, ear: "#f1d9bd" },
  fvStar: { draw: drawStar, ear: "#f0d19a" },
  fvAngel: { draw: drawAngel, ear: "#e5ecfa" },
  fvNight: { draw: drawNight, ear: "#1d2766" },
  fvWreath: { draw: drawWreath, ear: "#2f7a39" },
  fvSnow: { draw: drawSnow, ear: "#cfe0f1" },
};

/** Вся «вовна» святкової вівці з прикрасами; мордочку й очі малює `drawCreature` поверх. */
export function drawFestiveBody(c: CanvasRenderingContext2D, skin: Skin, r: number, ang: number) {
  const def = skin.deco ? FESTIVE[skin.deco] : undefined;
  if (!def) return;
  c.save();
  // м'яка тінь, як у решти скінів
  c.fillStyle = "rgba(0,0,0,0.16)";
  c.beginPath();
  c.arc(r * 0.05, r * 0.07, r * 0.98, 0, TAU);
  c.fill();
  c.rotate(ang - REF_ANG);
  c.scale(r, r);
  def.draw(c);
  c.restore();
}

/** Вушка поверх чорних (ті самі місця, що й у звичайних скінів). */
export function drawFestiveEars(c: CanvasRenderingContext2D, skin: Skin, r: number, ang: number) {
  const def = skin.deco ? FESTIVE[skin.deco] : undefined;
  if (!def) return;
  c.fillStyle = def.ear;
  for (const side of [-1, 1]) {
    const a = ang + side * 1.75;
    c.beginPath();
    c.ellipse(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * 0.25, r * 0.15, a, 0, TAU);
    c.fill();
  }
}

/** Для тестів: усі святкові прикраси мають малюнок. */
export const festiveDecoHasArt = (d: SkinDeco): boolean => !!FESTIVE[d];
