/**
 * «Рождественская история»: все объекты карты, нарисованные кодом (Canvas 2D, картинок нет).
 * Как в «Королевстве»: объект один раз рисуется в offscreen-canvas с точкой привязки (основание на земле),
 * в кадре остаются drawImage кеша и лёгкие эффекты по точкам из `Sprite` (огни, дым, пламя).
 * Свет везде слева сверху, контур тёмно-лиловый, тени холодные.
 */

import { makeCanvas, poly, seeded, type Ctx, type Pt } from "../KingdomGame/kingdomBuild";

export const TAU = Math.PI * 2;
const INK = "#2c2455";

export interface Sprite {
  cv: HTMLCanvasElement;
  /** Размер и точка привязки в единицах мира. */
  w: number;
  h: number;
  ax: number;
  ay: number;
  /** Огоньки гирлянд (мерцают), [x, y, радиус] от точки привязки. */
  bulbs: [number, number, number][];
  /** Тёплые источники света (окна, фонари), [x, y, радиус]. */
  lamps: [number, number, number][];
  smoke?: Pt;
  star?: Pt;
}

type Fx = Pick<Sprite, "bulbs" | "lamps" | "smoke" | "star">;

function sprite(w: number, h: number, ax: number, ay: number, paint: (g: Ctx, fx: Fx) => void): Sprite {
  const { cv, g } = makeCanvas(w, h);
  g.translate(ax, ay);
  g.lineJoin = "round";
  g.lineCap = "round";
  const fx: Fx = { bulbs: [], lamps: [] };
  paint(g, fx);
  return { cv, w, h, ax, ay, ...fx };
}

// ---------- кисти ----------

export function oval(g: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, rot = 0) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fill();
}

export function glow(g: Ctx, x: number, y: number, r: number, rgb: string, a: number) {
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, `rgba(${rgb},${a})`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Мягкая холодная тень на снегу. */
export function softShadow(g: Ctx, x: number, y: number, rx: number, ry: number, a = 0.42) {
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  glow(g, 0, 0, rx, "70,72,160", a);
  g.restore();
}

function vgrad(g: Ctx, y0: number, y1: number, ...stops: string[]): CanvasGradient {
  const grd = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => grd.addColorStop(i / Math.max(1, stops.length - 1), s));
  return grd;
}

function paint(g: Ctx, fill: string | CanvasGradient, line = 3, ink = INK) {
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.strokeStyle = ink;
    g.lineWidth = line;
    g.stroke();
  }
}

function stroke(g: Ctx, color: string, w: number) {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}

function line(g: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, w: number) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  stroke(g, color, w);
}

function box(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/**
 * Пласт снега: верхняя кромка - плавная кривая по точкам `top`, нижняя свисает округлыми наплывами.
 * Объём дают холодная полоса снизу и блик сверху.
 */
function snowSlab(g: Ctx, top: Pt[], thick: number, drips: number, seed: number) {
  const rnd = seeded(seed);
  const at = (t: number): Pt => {
    const k = t * (top.length - 1);
    const i = Math.min(top.length - 2, Math.floor(k));
    const f = k - i;
    return [top[i][0] + (top[i + 1][0] - top[i][0]) * f, top[i][1] + (top[i + 1][1] - top[i][1]) * f];
  };
  const edge: Pt[] = [];
  for (let i = 0; i <= drips; i++) {
    const [x, y] = at(i / drips);
    edge.push([x, y + thick * (0.8 + rnd() * 0.35)]);
  }
  g.beginPath();
  g.moveTo(top[0][0], top[0][1]);
  for (let i = 1; i < top.length; i++) g.lineTo(...top[i]);
  g.quadraticCurveTo(top[top.length - 1][0] + thick * 0.4, top[top.length - 1][1] + thick * 0.5, ...edge[drips]);
  for (let i = drips - 1; i >= 0; i--) {
    const [x, y] = edge[i];
    const [px, py] = edge[i + 1];
    g.quadraticCurveTo((x + px) / 2, (y + py) / 2 + thick * (0.35 + rnd() * 0.5), x, y);
  }
  g.quadraticCurveTo(top[0][0] - thick * 0.4, top[0][1] + thick * 0.5, top[0][0], top[0][1]);
  g.closePath();
  const ys = top.map((p) => p[1]);
  paint(g, vgrad(g, Math.min(...ys), Math.max(...ys) + thick * 1.3, "#ffffff", "#f1f2ff", "#bfc4f5"), 2.5, "#6d6fb4");
  g.beginPath();
  g.moveTo(top[0][0] + 5, top[0][1] + thick * 0.28);
  for (let i = 1; i < top.length; i++) g.lineTo(top[i][0] - 3, top[i][1] + thick * 0.26);
  stroke(g, "rgba(255,255,255,0.95)", Math.max(2, thick * 0.2));
}

/** Округлая снежная шапка (на камнях, столбах, бочках). */
function snowCap(g: Ctx, x: number, y: number, rx: number, ry: number) {
  g.beginPath();
  g.moveTo(x - rx, y);
  g.bezierCurveTo(x - rx, y - ry * 1.5, x + rx, y - ry * 1.5, x + rx, y);
  g.bezierCurveTo(x + rx * 0.75, y + ry * 0.75, x + rx * 0.45, y + ry * 0.1, x + rx * 0.2, y + ry * 0.5);
  g.bezierCurveTo(x - rx * 0.05, y + ry * 0.95, x - rx * 0.35, y + ry * 0.1, x - rx * 0.6, y + ry * 0.45);
  g.bezierCurveTo(x - rx * 0.8, y + ry * 0.7, x - rx, y + ry * 0.3, x - rx, y);
  g.closePath();
  paint(g, vgrad(g, y - ry, y + ry, "#ffffff", "#eef0ff", "#bcc1f3"), 2.5, "#6d6fb4");
  oval(g, x - rx * 0.3, y - ry * 0.55, rx * 0.38, ry * 0.2, "#ffffff", -0.18);
}

/** Висящий огонёк гирлянды: нарисован в кеше, мерцание - эффектом по `bulbs`. */
function bulb(g: Ctx, fx: Fx, x: number, y: number, r: number, color = "#ffd45a") {
  glow(g, x, y, r * 3.4, "255,200,90", 0.55);
  oval(g, x, y, r, r * 1.15, color);
  oval(g, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.4, "#fffbe8");
  fx.bulbs.push([x, y, r * 4]);
}

/** Провисающая гирлянда между двумя точками. */
function garland(g: Ctx, fx: Fx, x0: number, y0: number, x1: number, y1: number, sag: number, n: number, r: number) {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2 + sag;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(mx, my, x1, y1);
  stroke(g, "#33472f", 3);
  const colors = ["#ffd45a", "#ffb347", "#ffe27a", "#ff8c6b"];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    bulb(g, fx, u * u * x0 + 2 * u * t * mx + t * t * x1, u * u * y0 + 2 * u * t * my + t * t * y1 + r, r, colors[i % colors.length]);
  }
}

// ---------- ели ----------

/** Ярус ветвей: вершина (0, top), ширина half у подола, зубчатый свисающий край, снег по кончикам. */
function tier(g: Ctx, top: number, base: number, half: number, tips: number, seed: number, shade: number) {
  const rnd = seeded(seed);
  const h = base - top;
  const pts: Pt[] = [];
  for (let i = 0; i <= tips; i++) {
    const t = i / tips;
    const x = -half + half * 2 * t;
    // края яруса опущены, середина ближе к зрителю тоже провисает
    const y = base - h * 0.05 + Math.sin(t * Math.PI) * h * 0.16 + (rnd() - 0.5) * h * 0.08;
    pts.push([x * (0.94 + rnd() * 0.1), y]);
  }
  g.beginPath();
  g.moveTo(0, top);
  g.bezierCurveTo(-half * 0.18, top + h * 0.42, -half * 0.55, base - h * 0.34, pts[0][0], pts[0][1]);
  for (let i = 1; i <= tips; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    g.quadraticCurveTo((px + x) / 2, (py + y) / 2 - h * 0.2, x, y);
  }
  g.bezierCurveTo(half * 0.55, base - h * 0.34, half * 0.18, top + h * 0.42, 0, top);
  g.closePath();
  const greens = [
    ["#4f9a63", "#1f6149", "#163f3f"],
    ["#5cab6a", "#2a7350", "#1a4a44"],
  ][shade % 2];
  paint(g, vgrad(g, top, base + h * 0.2, ...greens), 3, "#14323a");
  // пряди хвои
  g.save();
  g.clip();
  for (let i = 0; i < tips * 3; i++) {
    const x = (rnd() - 0.5) * half * 1.7;
    const y = top + h * (0.45 + rnd() * 0.6);
    const lean = x < 0 ? -1 : 1;
    line(g, x, y, x + lean * half * 0.07, y + h * 0.1, i % 3 ? "rgba(14,52,52,0.45)" : "rgba(150,215,140,0.45)", 2.5);
  }
  oval(g, half * 0.42, base - h * 0.2, half * 0.5, h * 0.5, "rgba(16,30,70,0.2)");
  g.restore();
  // снежные шапки на кончиках и пласт под верхним ярусом
  for (let i = 0; i <= tips; i++) {
    const [x, y] = pts[i];
    const k = i === 0 || i === tips ? 0.8 : 1;
    snowCap(g, x * 0.88, y - h * 0.13, (half / tips) * 0.82 * k, h * 0.1 * k);
  }
  snowSlab(
    g,
    [
      [-half * 0.3, top + h * 0.45],
      [-half * 0.08, top + h * 0.2],
      [half * 0.06, top + h * 0.18],
      [half * 0.24, top + h * 0.38],
    ],
    h * 0.1,
    4,
    seed + 7,
  );
}

function trunk(g: Ctx, w: number, top: number, bottom: number) {
  g.beginPath();
  g.moveTo(-w * 0.42, top);
  g.lineTo(w * 0.42, top);
  g.quadraticCurveTo(w * 0.45, bottom - 8, w * 0.72, bottom);
  g.quadraticCurveTo(0, bottom + 8, -w * 0.72, bottom);
  g.quadraticCurveTo(-w * 0.45, bottom - 8, -w * 0.42, top);
  g.closePath();
  const grd = g.createLinearGradient(-w * 0.6, 0, w * 0.6, 0);
  grd.addColorStop(0, "#a9693f");
  grd.addColorStop(1, "#5b3326");
  paint(g, grd);
}

/** Лесная ель: точка привязки - низ ствола. Три варианта по высоте и числу ярусов. */
export function firSprite(variant: number): Sprite {
  const tiers = [4, 3, 5][variant];
  const H = [270, 215, 320][variant];
  const W = [190, 170, 200][variant];
  return sprite(W + 60, H + 60, (W + 60) / 2, H + 30, (g) => {
    softShadow(g, 14, -2, W * 0.55, W * 0.18);
    trunk(g, W * 0.14, -H * 0.3, 0);
    const span = H * 0.84;
    for (let i = 0; i < tiers; i++) {
      // снизу вверх: каждый следующий уже и выше
      const k = i / tiers;
      const base = -H * 0.17 - span * k * 0.82;
      const top = base - span * (0.34 - k * 0.04);
      tier(g, top, base, (W / 2) * (1 - k * 0.66), 6 - Math.min(2, i), variant * 31 + i * 5 + 1, i);
    }
    snowCap(g, 0, -H * 0.17 - span * ((tiers - 1) / tiers) * 0.82 - span * (0.3 - ((tiers - 1) / tiers) * 0.04), W * 0.05, W * 0.05);
  });
}

function bauble(g: Ctx, x: number, y: number, r: number, light: string, dark: string) {
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grd.addColorStop(0, "#ffffff");
  grd.addColorStop(0.25, light);
  grd.addColorStop(1, dark);
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  paint(g, grd, 2);
  box(g, x - r * 0.28, y - r * 1.35, r * 0.56, r * 0.45, 2);
  paint(g, "#ffd86b", 1.5);
}

function star(g: Ctx, x: number, y: number, r: number, inner: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
}

function giftBox(g: Ctx, x: number, y: number, w: number, h: number, color: string, shade: string, ribbon: string) {
  const d = w * 0.28;
  poly(g, [[x + w / 2, y - h], [x + w / 2 + d, y - h - d * 0.6], [x + w / 2 + d, y - d * 0.6], [x + w / 2, y]]);
  paint(g, shade);
  box(g, x - w / 2, y - h, w, h, 3);
  paint(g, vgrad(g, y - h, y, color, shade));
  poly(g, [[x - w / 2, y - h], [x - w / 2 + d, y - h - d * 0.6], [x + w / 2 + d, y - h - d * 0.6], [x + w / 2, y - h]]);
  paint(g, color);
  g.fillStyle = ribbon;
  g.fillRect(x - w * 0.09, y - h, w * 0.18, h - 2);
  for (const side of [-1, 1]) {
    g.beginPath();
    g.ellipse(x + d * 0.4 + side * w * 0.17, y - h - d * 0.55, w * 0.18, w * 0.1, side * 0.45, 0, TAU);
    paint(g, ribbon, 2);
  }
  oval(g, x + d * 0.4, y - h - d * 0.45, w * 0.08, w * 0.08, ribbon);
}

/** Большая рождественская ёлка с подарками: точка привязки - центр препятствия. */
export function greatTreeSprite(): Sprite {
  return sprite(520, 780, 260, 620, (g, fx) => {
    softShadow(g, 20, 72, 240, 90);
    trunk(g, 70, -40, 80);
    const tiers: [number, number, number, number][] = [
      // top, base, half, tips
      [-150, 24, 208, 9],
      [-225, -62, 178, 8],
      [-295, -142, 146, 7],
      [-358, -220, 114, 6],
      [-412, -292, 80, 5],
      [-458, -356, 52, 4],
    ];
    tiers.forEach(([top, base, half, tips], i) => {
      tier(g, top, base, half, tips, 101 + i * 13, i);
      garland(g, fx, -half * 0.72, base - (base - top) * 0.3, half * 0.74, base - (base - top) * 0.12, (base - top) * 0.3, Math.max(3, tips - 1), 6);
    });
    const balls: [number, number, number][] = [
      [-128, -8, 0],
      [-40, 16, 1],
      [116, -2, 2],
      [-88, -92, 2],
      [62, -74, 0],
      [-18, -160, 1],
      [86, -168, 3],
      [-62, -240, 3],
      [34, -252, 2],
      [-18, -334, 0],
      [34, -378, 1],
    ];
    const colors = [
      ["#ff8a80", "#b3122f"],
      ["#8fd6ff", "#1c5fae"],
      ["#ffe58a", "#c98206"],
      ["#e4a6ff", "#6e2fa8"],
    ];
    for (const [x, y, c] of balls) bauble(g, x, y, 14, colors[c][0], colors[c][1]);
    // красный бант
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -98);
      g.bezierCurveTo(side * 26, -128, side * 58, -112, side * 40, -86);
      g.quadraticCurveTo(side * 22, -78, 0, -98);
      paint(g, vgrad(g, -122, -80, "#ff6a6a", "#b91530"));
      poly(g, [[side * 4, -94], [side * 30, -50], [side * 18, -52], [side * 14, -40], [0, -92]]);
      paint(g, "#cf1f39");
    }
    oval(g, 0, -96, 11, 11, "#e73a4c");
    // звезда
    glow(g, 0, -466, 90, "255,222,110", 0.75);
    star(g, 0, -466, 44, 0.46);
    paint(g, vgrad(g, -508, -430, "#fff6ba", "#ffc52e"), 3, "#a4660a");
    star(g, -5, -472, 17, 0.46);
    g.fillStyle = "rgba(255,255,255,0.75)";
    g.fill();
    fx.star = [0, -466];
    giftBox(g, -138, 92, 62, 52, "#e4485a", "#9b1f3d", "#ffd86b");
    giftBox(g, -74, 108, 48, 40, "#ffb23e", "#c66a12", "#e0243f");
    giftBox(g, 96, 104, 66, 56, "#d9364b", "#8f1732", "#f7f4ff");
    giftBox(g, 150, 76, 42, 40, "#4a9be0", "#23589b", "#ffe27a");
    giftBox(g, 30, 118, 40, 30, "#57b872", "#27744b", "#ffffff");
  });
}

// ---------- дерево: стены, заборы, мелочи ----------

function woodPanel(g: Ctx, pts: Pt[], light: string, dark: string, logs: number) {
  const ys = pts.map((p) => p[1]);
  const xs = pts.map((p) => p[0]);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  poly(g, pts);
  paint(g, vgrad(g, y0, y1, light, dark), 0);
  g.save();
  g.clip();
  const step = (y1 - y0) / logs;
  for (let i = 1; i <= logs; i++) {
    const y = y0 + i * step;
    line(g, Math.min(...xs), y, Math.max(...xs), y, "rgba(50,20,24,0.55)", 3);
    line(g, Math.min(...xs), y + 3, Math.max(...xs), y + 3, "rgba(255,210,160,0.28)", 2);
  }
  g.restore();
  poly(g, pts);
  stroke(g, INK, 3);
}

function beam(g: Ctx, x0: number, y0: number, x1: number, y1: number, w: number) {
  line(g, x0, y0, x1, y1, INK, w + 5);
  line(g, x0, y0, x1, y1, "#8a4f31", w);
  line(g, x0 - w * 0.2, y0, x1 - w * 0.2, y1, "rgba(255,205,150,0.45)", w * 0.3);
}

function windowPane(g: Ctx, fx: Fx, x: number, y: number, w: number, h: number) {
  glow(g, x, y, w * 1.9, "255,190,80", 0.5);
  box(g, x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12, 6);
  paint(g, "#7a4028");
  box(g, x - w / 2, y - h / 2, w, h, 3);
  paint(g, vgrad(g, y - h / 2, y + h / 2, "#fff3b0", "#ffc247", "#ff9d2e"), 2);
  line(g, x, y - h / 2, x, y + h / 2, "#7a4028", 4);
  line(g, x - w / 2, y, x + w / 2, y, "#7a4028", 4);
  snowCap(g, x, y + h / 2 + 7, w / 2 + 9, 6);
  fx.lamps.push([x, y, w * 1.6]);
}

/** Деревянный домик: боковая стена слева, фронтон с дверью справа. Точка привязки - центр препятствия. */
export function houseSprite(size: 0 | 1 | 2): Sprite {
  const k = [1.24, 1, 0.84][size];
  return sprite(520 * k, 520 * k, 260 * k, 370 * k, (g, fx) => {
    g.scale(k, k);
    softShadow(g, 14, 78, 225, 78);
    woodPanel(g, [[-160, -88], [8, -56], [8, 96], [-160, 50]], "#a8663d", "#6e3a2c", 6);
    woodPanel(g, [[8, -56], [82, -170], [168, -74], [168, 60], [8, 96]], "#c88350", "#8a4b30", 8);
    beam(g, 8, -56, 8, 96, 12);
    beam(g, 168, -74, 168, 60, 12);
    beam(g, -160, -88, -160, 50, 12);
    beam(g, 8, -56, 168, -74, 9);
    // каменный цоколь
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      oval(g, -158 + 164 * t, 50 + 46 * t, 14, 9, i % 2 ? "#8c8ab0" : "#a3a0c2");
      if (i < 10) oval(g, 14 + 154 * t, 96 - 36 * t, 13, 9, i % 2 ? "#777598" : "#8c8ab0");
    }
    // дверь с венком
    g.beginPath();
    g.moveTo(56, 84);
    g.lineTo(56, 12);
    g.quadraticCurveTo(92, -24, 128, 4);
    g.lineTo(128, 68);
    g.closePath();
    paint(g, vgrad(g, -10, 84, "#8d4a2c", "#5a2c22"));
    for (const x of [74, 92, 110]) line(g, x, 0, x, 76, "rgba(40,14,18,0.6)", 2.5);
    g.beginPath();
    g.arc(92, 24, 17, 0, TAU);
    stroke(g, "#2f7d4f", 9);
    for (let i = 0; i < 7; i++) oval(g, 92 + Math.cos(i * 0.9) * 17, 24 + Math.sin(i * 0.9) * 17, 3.4, 3.4, "#e5334b");
    oval(g, 116, 42, 4.5, 4.5, "#ffd86b");
    fx.lamps.push([92, 70, 90]);
    windowPane(g, fx, 86, -74, 46, 44);
    windowPane(g, fx, -112, -20, 38, 44);
    windowPane(g, fx, -42, -4, 38, 44);
    // ступенька
    poly(g, [[48, 86], [132, 68], [152, 84], [62, 106]]);
    paint(g, "#eef0ff", 2.5, "#6d6fb4");
    // скат крыши
    poly(g, [[82, -186], [-106, -214], [-186, -88], [10, -46]]);
    paint(g, "#5b2f38");
    snowSlab(g, [[-112, -224], [-20, -214], [82, -196]], 30, 5, 3 + size);
    g.beginPath();
    g.moveTo(-112, -222);
    g.quadraticCurveTo(-30, -224, 82, -194);
    g.quadraticCurveTo(40, -110, 12, -56);
    g.bezierCurveTo(-12, -36, -28, -68, -52, -58);
    g.bezierCurveTo(-78, -46, -92, -86, -118, -76);
    g.bezierCurveTo(-148, -62, -180, -74, -188, -90);
    g.quadraticCurveTo(-158, -176, -112, -222);
    g.closePath();
    paint(g, vgrad(g, -224, -50, "#ffffff", "#eceeff", "#b7bcf1"), 3, "#6d6fb4");
    oval(g, -100, -156, 40, 13, "rgba(255,255,255,0.9)", -0.75);
    // труба
    box(g, -82, -268, 46, 72, 4);
    paint(g, vgrad(g, -268, -196, "#b06a5c", "#6f3f4a"));
    for (const [bx, by] of [[-74, -250], [-54, -232], [-72, -214]]) line(g, bx, by, bx + 18, by, "rgba(50,20,30,0.55)", 3);
    snowCap(g, -59, -270, 32, 13);
    fx.smoke = [-59 * k, -286 * k];
    // фронтонные доски под снегом
    beam(g, 82, -180, 6, -54, 14);
    beam(g, 82, -180, 178, -70, 14);
    snowSlab(g, [[-4, -52], [44, -138], [82, -196]], 22, 5, 11);
    snowSlab(g, [[82, -196], [132, -136], [190, -74]], 22, 5, 19);
    // сосульки и гирлянды
    for (const [x, y, len] of [[-168, -78, 24], [-132, -62, 16], [-70, -50, 22], [-6, -40, 14], [172, -48, 20]]) {
      poly(g, [[x - 5, y], [x + 5, y], [x, y + len]]);
      paint(g, "#cfeaff", 1.5, "#7ea6d8");
    }
    garland(g, fx, -176, -74, -84, -58, 18, 4, 5);
    garland(g, fx, -84, -58, 4, -34, 18, 4, 5);
    garland(g, fx, 10, -42, 80, -156, 8, 4, 5);
    garland(g, fx, 86, -156, 176, -50, 8, 4, 5);
    // дальше точки эффектов переводим в единицы мира (bulb и windowPane пишут в координатах рисунка)
    fx.bulbs = fx.bulbs.map(([x, y, r]) => [x * k, y * k, r * k]);
    fx.lamps = fx.lamps.map(([x, y, r]) => [x * k, y * k, r * k]);
  });
}

function lanternHead(g: Ctx, fx: Fx, x: number, y: number, s: number) {
  glow(g, x, y, 64 * s, "255,196,90", 0.6);
  box(g, x - 15 * s, y - 18 * s, 30 * s, 36 * s, 5 * s);
  paint(g, vgrad(g, y - 18 * s, y + 18 * s, "#fff6bd", "#ffc247", "#ff9a2a"), 3);
  line(g, x, y - 18 * s, x, y + 18 * s, "#6a3624", 3 * s);
  box(g, x - 19 * s, y + 16 * s, 38 * s, 7 * s, 3);
  paint(g, "#6a3624", 2);
  poly(g, [[x - 23 * s, y - 17 * s], [x, y - 36 * s], [x + 23 * s, y - 17 * s]]);
  paint(g, "#7a4028", 2.5);
  snowCap(g, x, y - 29 * s, 17 * s, 8 * s);
  fx.lamps.push([x, y, 58 * s]);
}

export function lanternSprite(): Sprite {
  return sprite(150, 230, 75, 190, (g, fx) => {
    softShadow(g, 6, 2, 46, 16);
    beam(g, 0, 0, 0, -108, 13);
    snowCap(g, 0, 0, 22, 9);
    lanternHead(g, fx, 0, -124, 1);
  });
}

/** Звено забора с уклоном: две жерди и два столбика со снегом. */
export function fenceSprite(rise: -1 | 0 | 1): Sprite {
  return sprite(260, 220, 130, 150, (g) => {
    const dy = rise * 36;
    softShadow(g, 0, 4, 120, 26, 0.3);
    for (const h of [-52, -26]) {
      beam(g, -92, h + dy, 92, h - dy, 9);
      line(g, -88, h + dy - 6, 88, h - dy - 6, "#f4f5ff", 4);
    }
    for (const [x, y] of [[-92, dy], [0, 0], [92, -dy]]) {
      beam(g, x, y, x, y - 66, 15);
      snowCap(g, x, y - 68, 13, 9);
    }
  });
}

export function bannerSprite(): Sprite {
  return sprite(140, 260, 60, 220, (g) => {
    softShadow(g, 8, 2, 46, 15);
    beam(g, 0, 0, 0, -186, 11);
    beam(g, -6, -174, 56, -168, 8);
    g.beginPath();
    g.moveTo(8, -170);
    g.lineTo(54, -166);
    g.lineTo(52, -74);
    g.lineTo(31, -94);
    g.lineTo(10, -76);
    g.closePath();
    paint(g, vgrad(g, -170, -76, "#e8495a", "#9c1c3c"));
    emblem(g, 31, -130, 13);
    snowCap(g, 0, -188, 12, 9);
  });
}

/** Овечка-герб на флагах и палатке. */
function emblem(g: Ctx, x: number, y: number, r: number) {
  for (let i = 0; i < 7; i++) oval(g, x + Math.cos((i / 7) * TAU) * r * 0.7, y + Math.sin((i / 7) * TAU) * r * 0.5, r * 0.5, r * 0.5, "#fff4ee");
  oval(g, x, y, r * 0.8, r * 0.6, "#fff4ee");
  oval(g, x + r * 0.95, y + r * 0.2, r * 0.45, r * 0.4, "#ffe0d6");
  oval(g, x + r * 1.05, y + r * 0.12, r * 0.08, r * 0.08, INK);
}

function barrel(g: Ctx, x: number, y: number, r: number) {
  g.beginPath();
  g.moveTo(x - r, y - r * 1.8);
  g.quadraticCurveTo(x - r * 1.3, y - r * 0.9, x - r, y);
  g.quadraticCurveTo(x, y + r * 0.45, x + r, y);
  g.quadraticCurveTo(x + r * 1.3, y - r * 0.9, x + r, y - r * 1.8);
  g.closePath();
  const grd = g.createLinearGradient(x - r, 0, x + r, 0);
  grd.addColorStop(0, "#c07d48");
  grd.addColorStop(1, "#6f3b2a");
  paint(g, grd);
  for (const h of [0.4, 1.35]) {
    g.beginPath();
    g.moveTo(x - r * 1.14, y - r * h);
    g.quadraticCurveTo(x, y - r * h + r * 0.4, x + r * 1.14, y - r * h);
    stroke(g, "#4d4468", 5);
  }
  snowCap(g, x, y - r * 1.85, r * 1.05, r * 0.42);
}

export function barrelsSprite(): Sprite {
  return sprite(160, 160, 80, 110, (g) => {
    softShadow(g, 6, 12, 70, 24);
    barrel(g, -22, 4, 26);
    barrel(g, 28, 18, 21);
  });
}

export function logSprite(flip: boolean): Sprite {
  return sprite(180, 130, 90, 75, (g) => {
    if (flip) g.scale(-1, 1);
    softShadow(g, 4, 18, 80, 28);
    g.rotate(0.42);
    box(g, -62, -22, 118, 42, 16);
    paint(g, vgrad(g, -22, 20, "#b9774a", "#6b3928"));
    for (const [x, y, len] of [[-44, -6, 30], [-4, 8, 36], [10, -10, 24]]) line(g, x, y, x + len, y, "rgba(55,22,20,0.5)", 3);
    g.beginPath();
    g.ellipse(56, -1, 13, 21, 0, 0, TAU);
    paint(g, "#f0bc7e");
    g.beginPath();
    g.ellipse(56, -1, 6, 11, 0, 0, TAU);
    stroke(g, "#a8683c", 2.5);
    snowSlab(g, [[-56, -26], [-10, -29], [38, -25]], 9, 4, 41);
  });
}

export function stumpSprite(): Sprite {
  return sprite(120, 110, 60, 70, (g) => {
    softShadow(g, 4, 14, 52, 20);
    trunk(g, 56, -18, 12);
    g.beginPath();
    g.ellipse(0, -18, 25, 12, 0, 0, TAU);
    paint(g, "#f0bc7e");
    snowCap(g, -4, -21, 22, 9);
  });
}

export function hollySprite(): Sprite {
  return sprite(150, 120, 75, 70, (g) => {
    softShadow(g, 4, 14, 62, 22);
    const rnd = seeded(77);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      g.save();
      g.translate(Math.cos(a) * 30 + (rnd() - 0.5) * 12, Math.sin(a) * 17 - 6 + (rnd() - 0.5) * 8);
      g.rotate(a + (rnd() - 0.5) * 0.6);
      g.beginPath();
      g.moveTo(-20, 0);
      g.quadraticCurveTo(-8, -16, 0, -6);
      g.quadraticCurveTo(10, -16, 24, 0);
      g.quadraticCurveTo(10, 16, 0, 6);
      g.quadraticCurveTo(-8, 16, -20, 0);
      paint(g, i % 2 ? "#2f8055" : "#3f9a62", 2, "#14323a");
      line(g, -14, 0, 18, 0, "rgba(190,240,190,0.5)", 1.5);
      g.restore();
    }
    snowCap(g, -8, -22, 24, 9);
    for (const [x, y] of [[-10, -2], [6, 4], [8, -12], [24, 0], [-24, 8]]) bauble(g, x, y, 7.5, "#ff7b7b", "#b3122f");
  });
}

export function giftsSprite(): Sprite {
  return sprite(200, 180, 100, 120, (g) => {
    softShadow(g, 8, 22, 88, 30);
    giftBox(g, 14, -2, 56, 58, "#d9364b", "#8f1732", "#f7f4ff");
    giftBox(g, -38, 26, 64, 46, "#d79a4e", "#8d5a2c", "#2f8055");
    giftBox(g, 46, 30, 42, 36, "#4a9be0", "#23589b", "#ffe27a");
    snowCap(g, -58, 26, 16, 7);
  });
}

// ---------- камни, кристаллы, горы ----------

/** Гранёный валун со светлой левой гранью и снежной шапкой. */
function boulder(g: Ctx, x: number, y: number, r: number, seed: number) {
  const rnd = seeded(seed);
  const pts: Pt[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    const d = r * (0.86 + rnd() * 0.3);
    pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.95]);
  }
  pts.push([x + r * 0.78, y + r * 0.3], [x, y + r * 0.44], [x - r * 0.8, y + r * 0.28]);
  poly(g, pts);
  paint(g, vgrad(g, y - r, y + r * 0.45, "#9c98c4", "#716c9f", "#4f4a7c"));
  g.save();
  g.clip();
  poly(g, [pts[0], pts[1], pts[2], pts[3], [x - r * 0.15, y - r * 0.15], [x - r * 0.45, y + r * 0.45], [x - r, y + r * 0.4]]);
  g.fillStyle = "rgba(225,222,255,0.3)";
  g.fill();
  poly(g, [pts[5], pts[6], pts[7], pts[8], [x + r, y + r * 0.5], [x + r * 0.25, y + r * 0.45], [x + r * 0.38, y - r * 0.2]]);
  g.fillStyle = "rgba(34,26,82,0.32)";
  g.fill();
  line(g, x - r * 0.15, y - r * 0.15, x + r * 0.05, y + r * 0.42, "rgba(34,26,82,0.35)", 3);
  g.restore();
  snowSlab(g, [pts[1], pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]], r * 0.2, 6, seed + 3);
}

export function rockSprite(variant: number): Sprite {
  return sprite(320, 280, 160, 180, (g) => {
    softShadow(g, 14, 42, 140, 50);
    const v = variant % 3;
    boulder(g, [-34, 40, -8][v], [-16, -26, -34][v], [70, 62, 80][v], 201 + v);
    boulder(g, [48, -48, 58][v], [14, 8, 16][v], [56, 58, 46][v], 207 + v);
    boulder(g, [-58, 30, -56][v], [26, 30, 22][v], [34, 38, 36][v], 213 + v);
  });
}

function crystal(g: Ctx, x: number, y: number, w: number, h: number, lean: number) {
  const top: Pt = [x + lean, y - h];
  poly(g, [[x - w / 2, y], [x - w / 2 + lean * 0.7, y - h * 0.72], top, [x + w / 2 + lean * 0.7, y - h * 0.7], [x + w / 2, y]]);
  paint(g, vgrad(g, y - h, y, "#e9ffff", "#7fe0ff", "#3d8fe0"), 2.5, "#2a5ea8");
  poly(g, [top, [x + w * 0.08 + lean * 0.7, y - h * 0.68], [x + w * 0.1, y], [x + w / 2, y], [x + w / 2 + lean * 0.7, y - h * 0.7]]);
  g.fillStyle = "rgba(30,80,180,0.28)";
  g.fill();
  line(g, x - w * 0.26, y - h * 0.08, x - w * 0.26 + lean * 0.65, y - h * 0.68, "rgba(255,255,255,0.85)", 3);
}

export function crystalSprite(): Sprite {
  return sprite(200, 220, 100, 165, (g, fx) => {
    glow(g, 0, -52, 98, "120,220,255", 0.65);
    softShadow(g, 8, 6, 68, 24, 0.3);
    crystal(g, -34, 4, 28, 72, -20);
    crystal(g, 34, 8, 26, 64, 20);
    crystal(g, 0, 6, 40, 124, 4);
    crystal(g, 16, 18, 22, 44, 10);
    snowCap(g, -12, 14, 40, 11);
    fx.lamps.push([0, -60, 90]);
  });
}

/** Водопад в скалах: струи оживают эффектом. */
export function waterfallSprite(): Sprite {
  return sprite(600, 600, 300, 380, (g) => {
    softShadow(g, 10, 140, 260, 80);
    for (const [x, y, r, s] of [[-150, -150, 92, 1], [150, -160, 96, 2], [-175, -20, 88, 3], [180, -10, 84, 4], [0, -205, 90, 5]]) boulder(g, x, y, r, 300 + s);
    g.beginPath();
    g.moveTo(-66, -226);
    g.quadraticCurveTo(0, -250, 66, -226);
    g.bezierCurveTo(80, -120, 70, -30, 92, 52);
    g.lineTo(-92, 52);
    g.bezierCurveTo(-70, -30, -82, -120, -66, -226);
    paint(g, vgrad(g, -240, 52, "#d8f8ff", "#6fd0f5", "#3b8fd8", "#8fdcff"), 3, "#2a5ea8");
    for (const [x, w] of [[-40, 12], [-8, 7], [28, 15], [50, 6]]) line(g, x, -222, x * 1.2, 40, "rgba(255,255,255,0.45)", w);
    g.beginPath();
    g.ellipse(0, 84, 186, 74, 0, 0, TAU);
    paint(g, vgrad(g, 10, 158, "#8fe0ff", "#3f86cc"), 4, "#d9dcff");
    for (let i = 0; i < 16; i++) {
      const x = -96 + i * 12.8;
      oval(g, x, 50 + Math.sin(i * 2.2) * 9, 17 - Math.abs(x) * 0.08, 12, "rgba(255,255,255,0.93)");
    }
    boulder(g, -168, 92, 58, 331);
    boulder(g, 176, 88, 62, 337);
    boulder(g, -72, -224, 40, 341);
    boulder(g, 80, -222, 44, 347);
  });
}

export function caveSprite(): Sprite {
  return sprite(520, 460, 260, 300, (g, fx) => {
    softShadow(g, 16, 92, 230, 76);
    boulder(g, -112, -6, 100, 401);
    boulder(g, 116, -2, 104, 409);
    boulder(g, 0, -56, 148, 419);
    g.beginPath();
    g.moveTo(-72, 96);
    g.lineTo(-70, -4);
    g.bezierCurveTo(-62, -86, 62, -86, 70, -4);
    g.lineTo(72, 96);
    g.closePath();
    paint(g, vgrad(g, -70, 96, "#171033", "#3a2752", "#8a5236"), 4);
    beam(g, -74, 98, -72, -22, 20);
    beam(g, 74, 98, 72, -22, 20);
    beam(g, -92, -34, 92, -34, 22);
    snowSlab(g, [[-98, -54], [-30, -60], [40, -58], [98, -52]], 13, 7, 431);
    garland(g, fx, -82, -28, 82, -28, 22, 6, 5);
    for (const x of [-102, 102]) lanternHead(g, fx, x, 18, 0.8);
  });
}

// ---------- стоянка, деревня, реквизит ----------

/** Каменный круг и поленья; пламя рисуется эффектом. */
export function campfireSprite(): Sprite {
  return sprite(300, 220, 150, 120, (g, fx) => {
    glow(g, 0, 10, 140, "255,170,70", 0.6);
    softShadow(g, 6, 34, 108, 46, 0.3);
    const ring = (from: number, to: number) => {
      for (let i = from; i < to; i++) {
        const a = (i / 12) * TAU + Math.PI;
        const x = Math.cos(a) * 76;
        const y = Math.sin(a) * 40 + 20;
        g.beginPath();
        g.ellipse(x, y, 21, 16, a * 0.2, 0, TAU);
        paint(g, vgrad(g, y - 16, y + 16, "#b9b4d6", "#625b8c"));
        oval(g, x - 4, y - 7, 11, 5, "rgba(255,255,255,0.7)");
      }
    };
    ring(0, 6);
    oval(g, 0, 20, 62, 30, "#4a2430");
    oval(g, 0, 18, 40, 19, "#ff8a2a");
    for (const [x0, y0, x1, y1] of [[-48, 34, 30, 2], [48, 34, -30, 2], [-6, 42, 8, -2]]) {
      beam(g, x0, y0, x1, y1, 17);
      oval(g, x0, y0, 9, 9, "#f0b070");
    }
    ring(6, 12);
    fx.lamps.push([0, -6, 130]);
  });
}

export function tentSprite(): Sprite {
  return sprite(380, 340, 190, 230, (g, fx) => {
    softShadow(g, 14, 74, 170, 56);
    poly(g, [[-140, 46], [-96, -64], [26, -150], [-4, 92]]);
    paint(g, vgrad(g, -150, 90, "#b07048", "#66352c"));
    poly(g, [[-4, 92], [26, -150], [146, 58]]);
    paint(g, "#5a2b35");
    poly(g, [[14, 90], [28, -112], [110, 66]]);
    paint(g, vgrad(g, -110, 90, "#ee5563", "#a11d3e"));
    line(g, 28, -112, 58, 78, "rgba(80,10,35,0.45)", 4);
    emblem(g, 54, 16, 21);
    beam(g, -6, 96, 30, -156, 13);
    beam(g, 154, 62, 20, -154, 13);
    snowSlab(g, [[-150, 24], [-108, -72], [22, -164]], 30, 6, 501);
    snowSlab(g, [[22, -164], [86, -68], [150, 38]], 20, 6, 507);
    garland(g, fx, -138, 44, -12, 84, 20, 5, 5);
  });
}

export function sledSprite(): Sprite {
  return sprite(240, 170, 120, 100, (g) => {
    softShadow(g, 6, 26, 100, 32);
    for (const [dx, dy] of [[24, -16], [-10, 16]]) {
      g.beginPath();
      g.moveTo(-72 + dx, 18 + dy);
      g.lineTo(54 + dx, 2 + dy);
      g.quadraticCurveTo(96 + dx, -4 + dy, 78 + dx, -30 + dy);
      stroke(g, INK, 12);
      stroke(g, "#e8a13c", 7);
      line(g, -44 + dx, 14 + dy, -40 + dx, -8 + dy, "#8a4f31", 9);
      line(g, 28 + dx, 5 + dy, 30 + dx, -18 + dy, "#8a4f31", 9);
    }
    poly(g, [[-66, 4], [40, -12], [66, -40], [-40, -26]]);
    paint(g, vgrad(g, -40, 4, "#f15d5d", "#b12038"));
    for (const t of [0.3, 0.55, 0.8]) line(g, -66 + 106 * t, 4 - 16 * t, -40 + 106 * t, -26 - 14 * t, "#ffd86b", 4);
    beam(g, -40, -28, 66, -42, 8);
  });
}

export function snowmanSprite(): Sprite {
  return sprite(200, 240, 100, 185, (g) => {
    softShadow(g, 10, 20, 70, 24);
    const ball = (x: number, y: number, r: number) => {
      const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
      grd.addColorStop(0, "#ffffff");
      grd.addColorStop(0.6, "#eceeff");
      grd.addColorStop(1, "#a9aee8");
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      paint(g, grd, 3, "#585a9c");
    };
    for (const side of [-1, 1]) {
      line(g, side * 38, -50, side * 78, -74, "#6b3b28", 6);
      line(g, side * 64, -65, side * 66, -88, "#6b3b28", 4);
    }
    ball(0, -26, 48);
    ball(0, -94, 34);
    // шарф
    g.beginPath();
    g.moveTo(-30, -74);
    g.quadraticCurveTo(0, -52, 30, -74);
    stroke(g, INK, 17);
    stroke(g, "#d92f45", 12);
    poly(g, [[-20, -66], [-4, -62], [-10, -22], [-28, -28]]);
    paint(g, "#c4243c");
    for (const y of [-40, -18]) oval(g, 6, y, 5.5, 5.5, INK);
    for (const x of [-12, 12]) oval(g, x, -102, 5, 5.5, INK);
    poly(g, [[0, -95], [36, -88], [0, -85]]);
    paint(g, "#ff8c2b", 2);
    for (let i = -2; i <= 2; i++) oval(g, i * 6, -77 - Math.abs(i) * 2, 2.2, 2.2, INK);
    // цилиндр
    g.beginPath();
    g.ellipse(0, -122, 33, 9, -0.08, 0, TAU);
    paint(g, "#3d3566");
    box(g, -21, -160, 40, 38, 5);
    paint(g, vgrad(g, -160, -122, "#5a4d86", "#2e2752"));
    g.fillStyle = "#d92f45";
    g.fillRect(-20, -136, 38, 9);
    snowCap(g, -3, -161, 20, 7);
  });
}

export function signSprite(): Sprite {
  return sprite(200, 220, 100, 170, (g) => {
    softShadow(g, 8, 4, 66, 22);
    beam(g, 0, 8, 0, -124, 17);
    box(g, -68, -118, 136, 66, 10);
    paint(g, vgrad(g, -118, -52, "#c98a56", "#8a4f31"));
    line(g, -62, -84, 62, -84, "rgba(60,26,20,0.45)", 3);
    emblem(g, -6, -84, 20);
    snowSlab(g, [[-72, -126], [-24, -132], [28, -130], [72, -124]], 11, 6, 601);
    snowCap(g, 0, 8, 26, 10);
  });
}

// ---------- перила мостов ----------

/**
 * Кусок перил: столбики на концах и две жерди; (dx, dy) - вектор куска по земле, z0/z1 - подъём настила
 * на концах (арка), точка привязки - середина куска. Фонарь на конце `lamp`.
 */
export function railSprite(dx: number, dy: number, z0: number, z1: number, lamp: -1 | 0 | 1): Sprite {
  const w = Math.abs(dx) + 110;
  const h = Math.abs(dy) + 230;
  return sprite(w, h, w / 2, Math.abs(dy) / 2 + 180, (g, fx) => {
    const a: Pt = [-dx / 2, -dy / 2 - z0];
    const b: Pt = [dx / 2, dy / 2 - z1];
    for (const lift of [50, 26]) {
      beam(g, a[0], a[1] - lift, b[0], b[1] - lift, lift > 40 ? 10 : 7);
    }
    line(g, a[0], a[1] - 57, b[0], b[1] - 57, "#f4f5ff", 5);
    for (const [[x, y], end] of [[a, -1], [b, 1]] as const) {
      beam(g, x, y + 4, x, y - 62, 14);
      if (lamp === end) lanternHead(g, fx, x, y - 86, 0.66);
      else snowCap(g, x, y - 64, 12, 9);
    }
  });
}

// ---------- кусты-укрытия ----------

export const BUSH_R = 100;

/** Заснеженный еловый куст радиуса BUSH_R: в нём прячутся овечки. Точка привязки - центр. */
export function bushSprite(variant: number): Sprite {
  return sprite(300, 300, 150, 160, (g) => {
    softShadow(g, 10, 62, 122, 46);
    const rnd = seeded(900 + variant);
    const bunch = (x: number, y: number, k: number, seed: number) => {
      g.save();
      g.translate(x, y);
      tier(g, -74 * k, 4 * k, 62 * k, 5, seed, 0);
      tier(g, -112 * k, -38 * k, 40 * k, 4, seed + 3, 1);
      g.restore();
    };
    bunch(-42, 2, 0.95, 11 + variant);
    bunch(44, 6, 0.9, 23 + variant);
    bunch(0, -18, 1.08, 37 + variant);
    bunch(-28, 56, 0.86, 41 + variant);
    bunch(34, 58, 0.82, 53 + variant);
    for (let i = 0; i < 5; i++) bauble(g, (rnd() - 0.5) * 120, rnd() * 80 - 30, 6, "#ff7b7b", "#b3122f");
  });
}

// ---------- угощения ----------

/** Канва 96×96: мандарины, пряник, леденец, ягоды, конфета, печенье-звезда. */
export function paintFood(variant: number): HTMLCanvasElement {
  const { cv, g } = makeCanvas(48, 48);
  g.scale(0.5, 0.5);
  g.lineJoin = "round";
  g.lineCap = "round";
  glow(g, 48, 50, 46, "255,246,215", 0.85);
  if (variant === 0) {
    const fruit = (x: number, y: number, r: number) => {
      const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 2, x, y, r);
      grd.addColorStop(0, "#ffd27a");
      grd.addColorStop(0.45, "#ff9420");
      grd.addColorStop(1, "#d95a0a");
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      paint(g, grd, 4, "#7a2e12");
      for (let i = 0; i < 7; i++) oval(g, x + Math.cos(i * 2.4) * r * 0.55, y + Math.sin(i * 2.4) * r * 0.55, 1.4, 1.4, "rgba(150,60,0,0.45)");
      oval(g, x - r * 0.35, y - r * 0.45, r * 0.26, r * 0.16, "rgba(255,255,255,0.8)", -0.6);
    };
    fruit(62, 48, 21);
    fruit(38, 58, 25);
    g.beginPath();
    g.moveTo(44, 32);
    g.quadraticCurveTo(60, 10, 80, 18);
    g.quadraticCurveTo(68, 36, 44, 32);
    paint(g, "#3f9a4f", 3, "#14432c");
  } else if (variant === 1) {
    g.beginPath();
    g.arc(48, 26, 18, 0, TAU);
    paint(g, "#c87a35", 8, "#6e3512");
    for (const [x0, y0, x1, y1] of [[48, 48, 18, 44], [48, 48, 78, 44], [48, 56, 32, 82], [48, 56, 64, 82], [48, 42, 48, 62]]) {
      line(g, x0, y0, x1, y1, "#6e3512", 25);
    }
    for (const [x0, y0, x1, y1] of [[48, 48, 18, 44], [48, 48, 78, 44], [48, 56, 32, 82], [48, 56, 64, 82], [48, 42, 48, 62]]) {
      line(g, x0, y0, x1, y1, "#d68a3f", 18);
    }
    oval(g, 48, 26, 17, 17, "#d68a3f");
    for (const [x, y] of [[41, 23], [55, 23]]) oval(g, x, y, 3, 3.5, "#3d1a0a");
    g.beginPath();
    g.arc(48, 29, 7, 0.2, Math.PI - 0.2);
    stroke(g, "#fff", 3);
    for (const y of [50, 62]) oval(g, 48, y, 4, 4, "#e5334b");
    for (const [x, y] of [[20, 44], [76, 44], [33, 80], [63, 80]]) line(g, x - 4, y - 5, x + 4, y + 5, "#fff", 3.5);
  } else if (variant === 2) {
    g.beginPath();
    g.moveTo(58, 82);
    g.lineTo(58, 36);
    g.bezierCurveTo(58, 12, 24, 14, 26, 40);
    stroke(g, "#7a1028", 22);
    stroke(g, "#ffffff", 16);
    g.setLineDash([9, 10]);
    g.lineCap = "butt";
    stroke(g, "#e5233f", 16);
    g.setLineDash([]);
    g.lineCap = "round";
    line(g, 53, 40, 53, 76, "rgba(255,255,255,0.75)", 3);
  } else if (variant === 3) {
    for (const [x, y, rot] of [[30, 38, -2.5], [66, 36, -0.6], [50, 26, -1.6]]) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.beginPath();
      g.moveTo(-6, 0);
      g.quadraticCurveTo(10, -18, 30, 0);
      g.quadraticCurveTo(10, 18, -6, 0);
      paint(g, "#2f8a52", 3, "#14432c");
      g.restore();
    }
    for (const [x, y, r] of [[36, 56, 17], [62, 54, 16], [50, 70, 17]]) bauble(g, x, y, r, "#ff6d7d", "#a80f2c");
  } else if (variant === 4) {
    for (const side of [-1, 1]) {
      poly(g, [[48 + side * 18, 50], [48 + side * 42, 32], [48 + side * 36, 50], [48 + side * 42, 68]]);
      paint(g, "#ff8aa8", 4, "#7a1a4a");
    }
    const grd = g.createRadialGradient(40, 40, 3, 48, 50, 26);
    grd.addColorStop(0, "#ffd9e4");
    grd.addColorStop(0.45, "#f0487a");
    grd.addColorStop(1, "#a91854");
    g.beginPath();
    g.arc(48, 50, 24, 0, TAU);
    paint(g, grd, 4, "#7a1a4a");
    g.beginPath();
    g.arc(48, 50, 13, -0.6, 2.1);
    stroke(g, "#fff", 6);
  } else {
    star(g, 48, 52, 40, 0.52);
    paint(g, vgrad(g, 12, 90, "#ffd27a", "#d68a2a"), 6, "#7a3f10");
    star(g, 48, 52, 25, 0.54);
    stroke(g, "#fff8ec", 5);
    oval(g, 48, 52, 7, 7, "#e5334b");
  }
  return cv;
}
