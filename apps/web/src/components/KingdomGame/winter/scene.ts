/** Зимние предметы мира: ель, лестница, украшения, снеговики, сани, долина. Всё рисуется кодом в стиле игры. */
import { ISO_X, ISO_Y } from "../kingdomMap";
import { CABIN_CHIMNEY, CABIN_WINDOWS, cabinSprite, type Layer, type Sprite } from "../kingdomSprites";
import { BRANCH_SLOTS, GARLANDS, GIFTS, ORNAMENTS, ROUTE_COLORS, SKI_LINES, TRACK_LENGTH, TREE_DONE, TREE_LADDER, VALLEY, heightAt, trackAt } from "./config";
import { BRIDGES, DRIFTS, EXTRAS, FOREST, PATHS, ROCKS, streamX, type ExtraKind } from "./resort";
import { noise } from "./snow";
import { treeCard, type TreeState } from "./state";

const TAU = Math.PI * 2;
type C = CanvasRenderingContext2D;

export interface Env {
  c: C;
  z: number;
  now: number;
  night: number;
  /** Свечение поверх ночной тьмы. */
  glow(x: number, y: number, r: number, rgb: string, a: number): void;
}

const ell = (c: C, x: number, y: number, rx: number, ry: number, fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
};
const poly = (c: C, pts: number[], fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
};
const line = (c: C, pts: number[], color: string, width: number) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
};

const COLORS = ["#e24b4b", "#f2b731", "#3f86e0", "#8e5bd6", "#35a86b", "#f07fb2"];
export const ornamentColor = (variant: number) => COLORS[Math.floor(variant / 4) % COLORS.length];

/** Игрушка: шар, звёздочка, колокольчик или сердечко. */
export function ornament(c: C, x: number, y: number, r: number, variant: number) {
  const color = ornamentColor(variant);
  const shape = variant % 4;
  c.fillStyle = color;
  c.beginPath();
  if (shape === 0) c.arc(x, y, r, 0, TAU);
  else if (shape === 1) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const k = i % 2 ? r * 0.55 : r * 1.25;
      c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
  } else if (shape === 2) {
    c.moveTo(x - r, y + r * 0.8);
    c.quadraticCurveTo(x - r * 0.8, y - r * 1.3, x, y - r * 1.1);
    c.quadraticCurveTo(x + r * 0.8, y - r * 1.3, x + r, y + r * 0.8);
  } else {
    c.moveTo(x, y + r);
    c.bezierCurveTo(x - r * 1.9, y - r * 0.3, x - r * 0.7, y - r * 1.5, x, y - r * 0.45);
    c.bezierCurveTo(x + r * 0.7, y - r * 1.5, x + r * 1.9, y - r * 0.3, x, y + r);
  }
  c.closePath();
  c.fill();
  ell(c, x - r * 0.3, y - r * 0.35, r * 0.28, r * 0.28, "rgba(255,255,255,0.8)");
  c.fillStyle = "#e8c66a";
  c.fillRect(x - r * 0.22, y - r * 1.45, r * 0.44, r * 0.4);
}

/** Значок ресурса: бревно (w), камень (s), слиток (i), яблоко (f). */
export function resource(c: C, x: number, y: number, r: number, code: string, turn: number) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  if (code === "w") {
    line(c, [-r, 0, r * 0.7, 0], "#8a5f3b", r * 1.1);
    ell(c, r * 0.7, 0, r * 0.35, r * 0.55, "#d9ad74");
  } else if (code === "s") {
    poly(c, [-r, r * 0.4, -r * 0.6, -r * 0.6, r * 0.3, -r * 0.85, r, 0, r * 0.6, r * 0.7], "#9aa3ae");
    poly(c, [-r * 0.6, -r * 0.6, r * 0.3, -r * 0.85, r * 0.1, -r * 0.1], "#c6cdd6");
  } else if (code === "i") {
    poly(c, [-r, r * 0.5, -r * 0.6, -r * 0.4, r * 0.6, -r * 0.4, r, r * 0.5], "#7f8b9a");
    poly(c, [-r * 0.6, -r * 0.4, -r * 0.35, -r * 0.65, r * 0.35, -r * 0.65, r * 0.6, -r * 0.4], "#dfe6ee");
  } else {
    ell(c, 0, r * 0.1, r * 0.8, r * 0.75, "#e2574c");
    ell(c, -r * 0.25, -r * 0.15, r * 0.22, r * 0.2, "rgba(255,255,255,0.6)");
    line(c, [0, -r * 0.6, r * 0.2, -r], "#5c7a32", r * 0.22);
  }
  c.restore();
}

export function star(c: C, x: number, y: number, r: number) {
  c.fillStyle = "#ffd54a";
  c.strokeStyle = "#e09a1f";
  c.lineWidth = r * 0.12;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.45 : r;
    c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.closePath();
  c.fill();
  c.stroke();
}

export function gift(c: C, x: number, y: number, s: number, i: number) {
  const body = COLORS[i % COLORS.length];
  const ribbon = i % 2 ? "#fff4d0" : "#ffd54a";
  poly(c, [x - s, y - s * 1.3, x, y - s * 0.8, x, y + s * 0.4, x - s, y - s * 0.1], body);
  poly(c, [x + s, y - s * 1.3, x, y - s * 0.8, x, y + s * 0.4, x + s, y - s * 0.1], body);
  poly(c, [x + s, y - s * 1.3, x, y - s * 0.8, x, y + s * 0.4, x + s, y - s * 0.1], "rgba(0,0,0,0.18)");
  poly(c, [x - s, y - s * 1.3, x, y - s * 1.8, x + s, y - s * 1.3, x, y - s * 0.8], body);
  poly(c, [x - s, y - s * 1.3, x, y - s * 1.8, x + s, y - s * 1.3, x, y - s * 0.8], "rgba(255,255,255,0.25)");
  line(c, [x - s * 0.5, y - s * 1.55, x + s * 0.5, y - s * 1.05, x + s * 0.5, y + s * 0.15], ribbon, s * 0.22);
  ell(c, x - s * 0.22, y - s * 1.82, s * 0.26, s * 0.18, ribbon);
  ell(c, x + s * 0.22, y - s * 1.82, s * 0.26, s * 0.18, ribbon);
}

/* ---------- Ель ---------- */

export const TREE_H = 250;
/** Высота подъёма овечки на ступенях лестницы (экранные единицы). */
export const LADDER_LIFT = [0, 56, 118, 182, 238];
/** Лестница в мере ели: высота и наклон к стволу. */
const LADDER_H = 258;
const LADDER_LEAN = 40;
/** Насколько лестница уходит вбок на высоте `lift`. */
export const ladderLean = (lift: number) => (-LADDER_LEAN * lift) / LADDER_H;
const BRANCH_H = [52, 112, 170];
const halfAt = (h: number) => 108 * (1 - h / (TREE_H + 22));

/** Где висит игрушка относительно основания ели. */
export function branchSpot(level: number, slot: number): [number, number] {
  const n = BRANCH_SLOTS[level];
  const k = n > 1 ? slot / (n - 1) - 0.5 : 0;
  return [k * halfAt(BRANCH_H[level]) * 1.6, -BRANCH_H[level] - (slot % 2) * 17 + Math.abs(k) * 12];
}
const giftSpot = (i: number): [number, number] => [(i - 2) * 30, 34 - Math.abs(i - 2) * 6];

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => 1 - (1 - n) * (1 - n);

/** Ствол с корнями: светлый бок слева, тёмный справа. Растёт снизу вверх до высоты `top`. */
function trunk(g: C, top: number) {
  if (top <= 0) return;
  g.save();
  g.beginPath();
  g.rect(-40, -top, 80, top + 14);
  g.clip();
  poly(g, [-26, 8, -16, -2, -13, -44, -10, -110, -4, -215, 4, -215, 10, -110, 13, -44, 16, -2, 26, 8, 9, 5, 0, 10, -9, 5], "#6b472b");
  poly(g, [-26, 8, -16, -2, -13, -44, -10, -110, -4, -215, -1, -215, -3, -44, -5, 6, -9, 5], "#9a6d47");
  poly(g, [4, -215, 10, -110, 13, -44, 16, -2, 26, 8, 8, 4, 5, -44, 3, -110, 1, -215], "#4c311d");
  for (const [x, y] of [[-8, -6], [2, -16], [-2, 2], [9, -2], [-4, -74], [3, -128], [-2, -172]]) line(g, [x, y, x + 1, y - 11], "#4c311d", 1.6);
  g.restore();
  // свежий спил, пока ствол не достроен
  if (top < 215) ell(g, 0, -top, top < 110 ? 13 - top * 0.03 : Math.max(4, 16 - top * 0.056), 3.5, "#d9ad74");
}

// ярусы снизу вверх: высота, ширина, рост
const TIERS: [number, number, number][] = [[32, 112, 78], [68, 94, 76], [108, 76, 72], [150, 58, 62], [188, 40, 56]];
/** Какие ярусы входят в нижние, средние, верхние ветви и верхушку. */
const TIER_GROUPS = [[0, 1], [2], [3], [4]];

/** Один ярус веток со своей тенью и снегом по зубцам; `q` 0..1 - насколько он разросся. */
function tier(g: C, t: number, q: number) {
  if (q <= 0) return;
  const [h, w, tall] = TIERS[t];
  const teeth = 9 - t;
  g.save();
  g.translate(0, -h);
  g.scale(0.3 + 0.7 * ease(q), 0.5 + 0.5 * ease(q));
  g.translate(0, h);
  g.globalAlpha = Math.min(1, q * 1.6);
  const shape = (dy: number, color: string, k = 1) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, -h - tall);
    g.quadraticCurveTo(w * 0.35 * k, -h - tall * 0.45, w * k, -h + dy);
    for (let i = teeth; i > 0; i--) {
      const x = -w * k + (2 * w * k * (i - 0.5)) / teeth;
      g.quadraticCurveTo(x + (w * k) / teeth / 2, -h + dy - 3, x, -h + dy + 9);
      g.quadraticCurveTo(x - (w * k) / teeth / 2, -h + dy - 3, -w * k + (2 * w * k * (i - 1)) / teeth, -h + dy);
    }
    g.quadraticCurveTo(-w * 0.35 * k, -h - tall * 0.45, 0, -h - tall);
    g.fill();
  };
  shape(12, "rgba(6,28,20,0.34)", 0.94); // тень яруса на ветвях под ним
  shape(3, "#1d5138");
  shape(-2, "#2a7049", 0.95);
  // объём: свет слева, тень справа - только внутри яруса
  const side = g.createLinearGradient(-w, 0, w, 0);
  side.addColorStop(0, "rgba(190,240,200,0.2)");
  side.addColorStop(0.5, "rgba(0,0,0,0)");
  side.addColorStop(1, "rgba(3,20,26,0.42)");
  g.save();
  g.clip();
  g.fillStyle = side;
  g.fillRect(-w, -h - tall, w * 2, tall + 14);
  g.restore();
  g.save();
  g.globalAlpha *= 0.45;
  shape(-14, "#3b8a57", 0.66);
  g.restore();
  for (let i = 0; i < teeth; i++) {
    const x = -w + (2 * w * (i + 0.5)) / teeth;
    ell(g, x * 0.92, -h + 1, (w / teeth) * 0.62, 4.5, "#eef7ff");
  }
  ell(g, 0, -h - tall + 14, 9 + w * 0.08, 5, "#f7fbff");
  g.restore();
}

/** Деревянное основание: крестовина с железным обручем. */
function base(g: C, k: number) {
  if (k <= 0) return;
  const q = ease(clamp01(k / 0.7));
  for (const [ax, ay, bx, by] of [[-44, 10, 44, -14], [-44, -14, 44, 10]]) {
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    const p = [mx + (ax - mx) * q, my + (ay - my) * q, mx + (bx - mx) * q, my + (by - my) * q];
    line(g, p, "#6d4527", 15);
    line(g, [p[0], p[1] - 3, p[2], p[3] - 3], "#a9764a", 8);
  }
  const up = clamp01((k - 0.6) / 0.4);
  if (up <= 0) return;
  const top = -2 - 22 * up;
  poly(g, [-17, -2, 17, -2, 14, top, -14, top], "#8a5b34");
  ell(g, 0, top, 14, 6, "#4b4f55");
  ell(g, 0, top, 8, 3.4, "#2b2018");
}

/** Пока ветвей нет: пунктирный силуэт будущей ели со звездой и сложенные материалы. */
function silhouette(g: C, materials: boolean) {
  g.save();
  g.setLineDash([7, 6]);
  g.lineWidth = 2.5;
  g.lineJoin = "round";
  g.strokeStyle = "rgba(255,255,255,0.95)";
  g.fillStyle = "rgba(60,150,100,0.16)";
  g.beginPath();
  g.moveTo(0, -TREE_H - 2);
  for (const [x, y] of [[34, -196], [20, -192], [56, -146], [38, -142], [80, -96], [60, -92], [100, -44], [14, -36]]) g.lineTo(x, y);
  g.lineTo(14, -12);
  g.lineTo(-14, -12);
  for (const [x, y] of [[-14, -36], [-100, -44], [-60, -92], [-80, -96], [-38, -142], [-56, -146], [-20, -192], [-34, -196]]) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
  g.save();
  g.globalAlpha = 0.75;
  star(g, 0, -TREE_H - 10, 17);
  g.restore();
  if (!materials) return;
  // брёвна и камень для основания
  for (const [x, y] of [[-62, 18], [-40, 25], [-51, 8]]) {
    line(g, [x - 20, y, x + 16, y], "#8a5f3b", 11);
    ell(g, x - 20, y, 4.5, 5.5, "#d0a06c");
    ell(g, x - 2, y - 5, 13, 2.4, "#f2f8ff");
  }
  for (const [x, y, r] of [[46, 22, 11], [62, 18, 9], [55, 10, 8]]) {
    ell(g, x, y, r, r * 0.75, "#8c95a1");
    ell(g, x - 2, y - 3, r * 0.6, r * 0.35, "#eef4fb");
  }
}

/** Гирлянда на ярусе: рисуется слева направо на долю `q`. */
function garland(g: C, i: number, q: number) {
  if (q <= 0) return;
  const h = BRANCH_H[i] - 24;
  const w = halfAt(h) * 0.94;
  g.strokeStyle = "#e8c66a";
  g.lineWidth = 2.4;
  g.beginPath();
  for (let k = 0; k <= 20; k++) {
    const u = (k / 20) * q;
    const x = (u * 2 - 1) * w;
    const y = (1 - u) * (1 - u) * (-h - 8) + 2 * u * (1 - u) * (-h + 26) + u * u * (-h - 20);
    g[k ? "lineTo" : "moveTo"](x, y);
  }
  g.stroke();
}

/** Сколько гирлянд уже висит при прогрессе стройки `p`. */
export const garlandsAt = (p: number) => Math.floor(clamp01(p - TREE_LADDER) * GARLANDS + 0.001);

function tree(g: C, p: number, orn: number[][]) {
  const part = (i: number) => clamp01(p - i);
  if (p < 3) silhouette(g, p < 1);
  base(g, part(0));
  trunk(g, 110 * part(1) + 105 * part(2));
  TIER_GROUPS.forEach((group, i) => group.forEach((t, j) => tier(g, t, clamp01(part(3 + i) * group.length - j))));
  // доски будущей лестницы
  if (p >= 7 && p < TREE_LADDER) for (let i = 0; i < 4; i++) line(g, [64, 26 - i * 5, 108, 12 - i * 5], i % 2 ? "#a87a4c" : "#8a5f3b", 4);
  // убранство: на местах без своих игрушек появляются готовые
  const trim = part(TREE_LADDER);
  let n = 0;
  BRANCH_SLOTS.forEach((slots, level) => {
    for (let slot = 0; slot < slots; slot++, n++) {
      const own = orn.find((o) => o[0] === level && o[1] === slot);
      if (!own && trim * 15 <= n) continue;
      const [x, y] = branchSpot(level, slot);
      line(g, [x, y - 9, x, y - 14], "#d8c48a", 1.2);
      ornament(g, x, y, 7, own ? own[2] : (level * 7 + slot * 5) % ORNAMENTS);
    }
  });
  for (let i = 0; i < GARLANDS; i++) garland(g, i, clamp01(trim * GARLANDS - i));
  const crown = part(TREE_DONE - 1);
  if (crown > 0) star(g, 0, -TREE_H - 6, 20 * ease(crown));
  for (let i = 0; i < GIFTS; i++) if (trim * GIFTS > i + 0.5) gift(g, ...giftSpot(i), 13, i);
}

/** Высота, на которой сейчас идёт работа, по номеру части. */
const WORK_H = [12, 60, 165, 70, 125, 170, 215, 100, 115, 256];
export const workHeight = (stage: number) => WORK_H[Math.min(WORK_H.length - 1, Math.max(0, stage))];

/** Неподвижная часть ели: перерисовывается, пока растёт стройка или меняются игрушки. */
export class TreeCache {
  private cv: HTMLCanvasElement | null = null;
  private key = "";
  /** Показанный прогресс в частях: плавно догоняет присланный сервером. */
  shown = -1;
  private at = 0;
  /** Когда достроилась очередная часть. */
  private doneAt = -1e9;

  private advance(t: TreeState, now: number) {
    const target = t.stage >= TREE_DONE ? TREE_DONE : t.stage + treeCard(t).part * 0.96;
    const dt = Math.min(0.1, Math.max(0, (now - this.at) / 1000));
    this.at = now;
    // при входе в игру и после долгого отсутствия стройка не проигрывается заново
    // без времени (неподвижный кадр большой карты) показываем как есть
    if (!now || this.shown < 0 || target < this.shown || target - this.shown > 2.5) this.shown = target;
    else {
      const was = Math.floor(this.shown);
      this.shown = Math.min(target, this.shown + dt * 0.9);
      if (Math.floor(this.shown) > was) this.doneAt = now;
    }
    return target;
  }

  draw(c: C, X: number, Y: number, z: number, t: TreeState, now: number) {
    const target = this.advance(t, now);
    const res = z > 1.3 ? 3 : 2;
    const key = `${this.shown.toFixed(2)}:${t.orn.length}:${res}`;
    const W = 260, H = 330, ox = 130, oy = 290;
    if (!this.cv || key !== this.key) {
      this.key = key;
      const cv = (this.cv ??= document.createElement("canvas"));
      if (cv.width !== W * res) {
        cv.width = W * res;
        cv.height = H * res;
      }
      const g = cv.getContext("2d")!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      g.setTransform(res, 0, 0, res, ox * res, oy * res);
      ell(g, 0, 6, 104, 44, "rgba(40,70,110,0.22)");
      tree(g, this.shown, t.orn);
    }
    c.drawImage(this.cv, X - ox * z, Y - oy * z, W * z, H * z);
    this.works(c, X, Y, z, now, target - this.shown > 0.002);
  }

  /** Стружка и искры, пока часть растёт, и облачка, когда она готова. */
  private works(c: C, X: number, Y: number, z: number, now: number, busy: boolean) {
    const y = Y - workHeight(Math.floor(this.shown)) * z;
    if (busy) for (let i = 0; i < 12; i++) {
      const k = (now / 850 + noise(i * 3)) % 1;
      const x = X + (noise(i * 7) - 0.5) * 120 * z;
      c.globalAlpha = 1 - k;
      ell(c, x, y + (noise(i * 11) - 0.5) * 36 * z - k * 26 * z, (1.4 + noise(i) * 1.6) * z, (1.4 + noise(i) * 1.6) * z, ["#ffe27a", "#ffffff", "#c99a62"][i % 3]);
      c.globalAlpha = 1;
    }
    const age = now - this.doneAt;
    if (age >= 700) return;
    const top = Y - workHeight(Math.floor(this.shown) - 1) * z;
    for (let i = -1; i <= 1; i++) puff(c, X + i * 44 * z, top + Math.abs(i) * 10 * z, z, age / 700, 26 * z);
  }
}

/** Огоньки на гирляндах; `lit` 0..1 - волна зажжения снизу вверх. */
export function treeLights(e: Env, X: number, Y: number, progress: number, lit: number) {
  const { c, z, now } = e;
  for (let i = 0; i < garlandsAt(progress); i++) {
    const h = BRANCH_H[i] - 24;
    const w = halfAt(h) * 0.94;
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const x = X + (u * 2 - 1) * w * z;
      const y = Y + ((1 - u) * (1 - u) * (-h - 8) + 2 * u * (1 - u) * (-h + 26) + u * u * (-h - 20)) * z;
      const on = lit > (h + k) / TREE_H;
      const color = on ? ["255,214,90", "255,110,100", "120,190,255"][(k + i) % 3] : "130,120,100";
      ell(c, x, y, 2.6 * z, 2.6 * z, `rgb(${color})`);
      if (on) e.glow(x, y, (9 + 3 * Math.sin(now / 320 + k * 1.7 + i)) * z, color, 0.55);
    }
  }
  if (progress >= TREE_DONE && lit >= 1) e.glow(X, Y - (TREE_H + 6) * z, (62 + 6 * Math.sin(now / 500)) * z, "255,220,110", 0.8);
}

/** `k` 0..1 - насколько лестница собрана: боковины растут, ступени прибавляются. */
export function ladder(c: C, X: number, Y: number, z: number, k = 1) {
  const topX = X - LADDER_LEAN * k * z;
  const topY = Y - LADDER_H * k * z;
  for (const d of [-13, 13]) {
    line(c, [X + d * z, Y + 4 * z, topX + d * 0.8 * z, topY], "#7a5434", 4.5 * z);
    line(c, [X + (d - 1) * z, Y + 2 * z, topX + (d * 0.8 - 1) * z, topY], "#b98a58", 2 * z);
  }
  for (let i = 1; i < 15 * k; i++) {
    const u = i / (15 * k);
    const x = X + (topX - X) * u;
    const y = Y + (topY - Y) * u;
    line(c, [x - 12 * z, y, x + 12 * z, y], "#a87a4c", 3.4 * z);
  }
}

/* ---------- Украшения королевства и снеговики ---------- */

export function lantern(e: Env, X: number, Y: number, seed: number) {
  const { c, z, now } = e;
  ell(c, X, Y + 2 * z, 14 * z, 5.5 * z, "rgba(40,70,110,0.22)");
  ell(c, X, Y, 8 * z, 3.6 * z, "#eef6ff");
  // кованый столб: светлая и тёмная грани
  line(c, [X, Y, X, Y - 40 * z], "#3d2f22", 5 * z);
  line(c, [X - 1.4 * z, Y - 2 * z, X - 1.4 * z, Y - 38 * z], "#7a6248", 1.6 * z);
  poly(c, [X - 10 * z, Y - 39 * z, X + 10 * z, Y - 39 * z, X + 7 * z, Y - 43 * z, X - 7 * z, Y - 43 * z], "#3d2f22");
  // фонарь из двух стеклянных граней в раме
  poly(c, [X - 8 * z, Y - 43 * z, X, Y - 41 * z, X, Y - 57 * z, X - 7 * z, Y - 58 * z], "#ffe2a0");
  poly(c, [X, Y - 41 * z, X + 8 * z, Y - 43 * z, X + 7 * z, Y - 58 * z, X, Y - 57 * z], "#f0b254");
  ell(c, X, Y - 49 * z, 3 * z, 4.6 * z, "#fff8dc");
  for (const [dx, top] of [[-7.6, -58], [0, -57], [7.6, -58]]) line(c, [X + dx * z, Y - 42 * z, X + dx * 0.92 * z, Y + top * z], "#3d2f22", 1.5 * z);
  poly(c, [X - 11 * z, Y - 57 * z, X, Y - 54 * z, X + 11 * z, Y - 57 * z, X, Y - 69 * z], "#4a3a2a");
  // снежная шапка
  poly(c, [X - 9 * z, Y - 59 * z, X - 3 * z, Y - 57 * z, X + 3 * z, Y - 58.5 * z, X + 9 * z, Y - 59 * z, X, Y - 69.5 * z], "#f7fbff");
  ell(c, X, Y - 70 * z, 2 * z, 2 * z, "#3d2f22");
  if (e.night > 0.1) e.glow(X, Y - 50 * z, (42 + 3 * Math.sin(now / 400 + seed)) * z, "255,196,110", 0.55 * e.night);
}

/** 0 - стойка с гирляндой, 1 - венок, 2 - ёлочка, 3 - подарки, 4 - фонарь. */
export function decorItem(e: Env, type: number, X: number, Y: number, id: number) {
  const { c, z, now } = e;
  ell(c, X, Y + 2 * z, 18 * z, 7 * z, "rgba(40,70,110,0.2)");
  if (type === 4) return lantern(e, X, Y, id);
  if (type === 5) {
    line(c, [X, Y, X, Y - 26 * z], "#7a5434", 3 * z);
    ornament(c, X, Y - 32 * z, 9 * z, id % 24);
    return;
  }
  if (type === 6) {
    line(c, [X, Y, X, Y - 30 * z], "#7a5434", 3 * z);
    star(c, X, Y - 38 * z, 11 * z);
    if (e.night > 0.1) e.glow(X, Y - 38 * z, 26 * z, "255,220,110", 0.5 * e.night);
    return;
  }
  if (type === 3) {
    gift(c, X - 9 * z, Y, 9 * z, id);
    gift(c, X + 10 * z, Y + 3 * z, 7 * z, id + 1);
    gift(c, X + 1 * z, Y + 9 * z, 6 * z, id + 3);
    return;
  }
  if (type === 2) {
    line(c, [X, Y, X, Y - 10 * z], "#7a5434", 5 * z);
    for (let i = 0; i < 3; i++) {
      const y = Y - (8 + i * 13) * z;
      const w = (19 - i * 4) * z;
      poly(c, [X - w, y, X + w, y, X, y - 22 * z], "#2a7049");
      ell(c, X, y - 1 * z, w * 0.7, 2.6 * z, "#eef7ff");
      ornament(c, X + (i % 2 ? 6 : -6) * z, y - 7 * z, 2.8 * z, id * 4 + i * 5);
    }
    star(c, X, Y - 56 * z, 5 * z);
    return;
  }
  line(c, [X, Y, X, Y - 34 * z], "#7a5434", 4 * z);
  if (type === 1) {
    c.strokeStyle = "#2a7049";
    c.lineWidth = 7 * z;
    c.beginPath();
    c.arc(X, Y - 36 * z, 11 * z, 0, TAU);
    c.stroke();
    for (let i = 0; i < 5; i++) ell(c, X + Math.cos(i * 1.3) * 11 * z, Y - 36 * z + Math.sin(i * 1.3) * 11 * z, 2.4 * z, 2.4 * z, "#e24b4b");
    poly(c, [X - 7 * z, Y - 22 * z, X, Y - 26 * z, X + 7 * z, Y - 22 * z, X + 3 * z, Y - 29 * z, X - 3 * z, Y - 29 * z], "#e24b4b");
    return;
  }
  line(c, [X - 26 * z, Y - 2 * z, X - 26 * z, Y - 34 * z], "#7a5434", 4 * z);
  line(c, [X - 26 * z, Y - 33 * z, X - 13 * z, Y - 22 * z, X, Y - 33 * z], "#2a7049", 5 * z);
  for (let i = 1; i < 6; i++) {
    const u = i / 6;
    const x = X - 26 * z * (1 - u);
    const y = Y - (33 - Math.sin(u * Math.PI) * 11) * z;
    const color = ["255,214,90", "255,110,100", "120,190,255"][i % 3];
    ell(c, x, y, 2.4 * z, 2.4 * z, `rgb(${color})`);
    if (e.night > 0.1) e.glow(x, y, (7 + Math.sin(now / 300 + i) * 2) * z, color, 0.5 * e.night);
  }
}

/** Снеговик по частям: 3 кома, морковка, руки, шарф или шляпа; `variant` - наряд. */
export function snowman(c: C, X: number, Y: number, z: number, parts: number, variant: number) {
  ell(c, X, Y + 2 * z, 20 * z, 8 * z, "rgba(40,70,110,0.22)");
  const ball = (y: number, r: number) => {
    ell(c, X, y, r, r, "#cfe0f2");
    ell(c, X - r * 0.12, y - r * 0.12, r * 0.86, r * 0.86, "#ffffff");
  };
  if (parts >= 1) ball(Y - 14 * z, 17 * z);
  if (parts >= 2) ball(Y - 36 * z, 12.5 * z);
  if (parts >= 3) {
    ball(Y - 55 * z, 9.5 * z);
    ell(c, X - 3.5 * z, Y - 58 * z, 1.5 * z, 1.5 * z, "#33404c");
    ell(c, X + 3.5 * z, Y - 58 * z, 1.5 * z, 1.5 * z, "#33404c");
    for (let i = 0; i < 3; i++) ell(c, X, Y - (41 - i * 6) * z, 1.7 * z, 1.7 * z, "#33404c");
  }
  if (parts >= 4) poly(c, [X - 1 * z, Y - 56 * z, X + 14 * z, Y - 53 * z, X - 1 * z, Y - 51.5 * z], "#f08a2e");
  if (parts >= 5)
    for (const s of [-1, 1]) line(c, [X + s * 11 * z, Y - 38 * z, X + s * 25 * z, Y - 49 * z, X + s * 29 * z, Y - 46 * z], "#7a5434", 2.4 * z);
  if (parts >= 6) {
    const color = COLORS[variant % COLORS.length];
    // шарф
    line(c, [X - 10 * z, Y - 47 * z, X, Y - 45 * z, X + 10 * z, Y - 47 * z], color, 5 * z);
    line(c, [X + 5 * z, Y - 46 * z, X + 9 * z, Y - 33 * z], color, 4.6 * z);
    // головной убор: цилиндр или колпак с помпоном
    if (variant % 2) {
      poly(c, [X - 9 * z, Y - 62 * z, X + 9 * z, Y - 62 * z, X + 4 * z, Y - 80 * z], color);
      line(c, [X - 10 * z, Y - 62 * z, X + 10 * z, Y - 62 * z], "#f4f9ff", 4 * z);
      ell(c, X + 4 * z, Y - 81 * z, 3.4 * z, 3.4 * z, "#f4f9ff");
    } else {
      poly(c, [X - 7 * z, Y - 63 * z, X + 7 * z, Y - 63 * z, X + 6 * z, Y - 76 * z, X - 6 * z, Y - 76 * z], "#39424e");
      line(c, [X - 11 * z, Y - 63 * z, X + 11 * z, Y - 63 * z], "#39424e", 3 * z);
      line(c, [X - 6.6 * z, Y - 66 * z, X + 6.6 * z, Y - 66 * z], color, 3 * z);
    }
  }
}

/** Снежные хлопья: разлетаются при ударе и пока катают ком; `k` 0..1 - время разлёта. */
export function puff(c: C, X: number, Y: number, z: number, k: number, r: number) {
  c.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - k).toFixed(2)})`;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const d = r * (0.3 + k) * (0.6 + noise(i) * 0.6);
    const x = X + Math.cos(a) * d;
    const y = Y + Math.sin(a) * d * 0.6 + k * k * 18 * z;
    const s = (1.8 + noise(i + 7) * 2.6) * z * (1 - k * 0.5);
    c.moveTo(x + s, y);
    c.arc(x, y, Math.max(0.3, s), 0, TAU);
  }
  c.fill();
}

/** Снежок: комок с голубой тенью. */
export function snowball(c: C, X: number, Y: number, r: number) {
  ell(c, X, Y, r, r, "#cfe0f2");
  ell(c, X - r * 0.15, Y - r * 0.15, r * 0.82, r * 0.82, "#ffffff");
}

/** Сани; `dir` - экранный угол хода. */
export function sled(c: C, X: number, Y: number, z: number, dir: number, index: number) {
  const ux = Math.cos(dir), uy = Math.sin(dir) * 0.6;
  const len = 24 * z;
  for (const s of [-1, 1]) {
    const ox = -uy * s * 16 * z, oy = ux * s * 11 * z;
    line(c, [X - ux * len + ox, Y - uy * len + oy, X + ux * len + ox, Y + uy * len + oy, X + ux * (len + 9 * z) + ox, Y + uy * (len + 9 * z) + oy - 9 * z], "#8a939c", 3 * z);
  }
  const body = index ? "#3f86e0" : "#d4483f";
  poly(c, [
    X - ux * len + uy * 14 * z, Y - uy * len - ux * 9 * z - 8 * z,
    X + ux * len + uy * 14 * z, Y + uy * len - ux * 9 * z - 8 * z,
    X + ux * len - uy * 14 * z, Y + uy * len + ux * 9 * z - 8 * z,
    X - ux * len - uy * 14 * z, Y - uy * len + ux * 9 * z - 8 * z,
  ], body);
  line(c, [X - ux * len * 0.8, Y - uy * len * 0.8 - 8 * z, X + ux * len * 0.8, Y + uy * len * 0.8 - 8 * z], "#ffe3a3", 3 * z);
}

/** Лыжи под копытцами и палки. */
export function skis(c: C, X: number, Y: number, z: number, dir: number, moving: boolean, phase: number, painted = false) {
  const ux = Math.cos(dir), uy = Math.sin(dir) * 0.6;
  for (const s of [-1, 1]) {
    const ox = -uy * s * 10 * z, oy = ux * s * 7 * z;
    const push = moving ? Math.sin(phase + (s > 0 ? Math.PI : 0)) * 5 * z : 0;
    const x = X + ox + ux * push, y = Y + oy + uy * push + 9 * z;
    line(c, [x - ux * 26 * z, y - uy * 26 * z, x + ux * 24 * z, y + uy * 24 * z, x + ux * 30 * z, y + uy * 30 * z - 5 * z], painted ? "#e2b23c" : s > 0 ? "#d4483f" : "#b83a33", 3.6 * z);
    if (painted) line(c, [x - ux * 14 * z, y - uy * 14 * z, x + ux * 12 * z, y + uy * 12 * z], "#2f7a55", 1.6 * z);
    // палки: замах вперёд с подъёмом, толчок назад
    const swing = moving ? Math.sin(phase * 0.55 + (s > 0 ? 0 : 0.5)) : -0.3;
    const tx = X + s * 25 * z + ux * swing * 17 * z;
    const ty = Y + 10 * z + uy * swing * 17 * z - Math.max(0, swing) * 9 * z;
    line(c, [X + s * 19 * z, Y - 10 * z, tx, ty], "#6b5440", 2 * z);
    ell(c, tx, ty - 2 * z, 3.2 * z, 1.5 * z, "#39424e");
  }
}

/** Брызги снега из-под саней и лыж. */
export function spray(c: C, X: number, Y: number, z: number, dir: number, power: number, now: number) {
  c.fillStyle = "rgba(255,255,255,0.9)";
  c.beginPath();
  for (let i = 0; i < 14 * power; i++) {
    const age = (now / 260 + noise(i)) % 1;
    const side = (i % 2 ? 1 : -1) * (8 + noise(i + 3) * 18);
    const x = X - Math.cos(dir) * (16 + age * 40) * z - Math.sin(dir) * side * age * z;
    const y = Y - Math.sin(dir) * (16 + age * 40) * 0.6 * z + Math.cos(dir) * side * age * 0.5 * z - Math.sin(age * Math.PI) * 12 * z;
    const r = (3.2 - age * 2.4) * z;
    c.moveTo(x + r, y);
    c.arc(x, y, Math.max(0.3, r), 0, TAU);
  }
  c.fill();
}

/* ---------- Снежная долина ---------- */

const iso = (x: number, y: number): [number, number] => [(x - y) * ISO_X, (x + y) * ISO_Y - heightAt(x, y)];
export const LAKE = { x: -470, y: 420, r: 190 };
export const CABIN = { x: -1330, y: 1230 };
export const MEADOW = { x: -360, y: 1020 };
/** Пешая лестница-тропа от подножия к вершине. */
const STAIRS: [number, number][] = [[-720, 250], [-930, 190], [-1130, 215], [-1330, 260]];

export interface Prop {
  kind: "cabin" | "man" | "rail" | "fir" | ExtraKind;
  x: number;
  y: number;
  v: number;
  /** Размер ели. */
  size?: number;
  /** Номер ели в общем с сервером списке (`FIR_TREES`). */
  fir?: number;
}
/** Восточная, старая часть долины: её деревья и блёстки не переезжают при расширении. */
const OLD = { x0: -1560, y0: 100, x1: -200, y1: 1460 };
/** Неподвижные предметы долины (трассу и подход не перекрывают). */
export const PROPS: Prop[] = (() => {
  const out: Prop[] = [];
  const track: { x: number; y: number }[] = [];
  for (let s = 0; s <= TRACK_LENGTH; s += 60) track.push(trackAt(s));
  const clear = (x: number, y: number, r: number) => track.every((p) => Math.hypot(p.x - x, p.y - y) > r);
  // снежный лес по краям
  for (let i = 0; i < 260 && out.length < 70; i++) {
    const x = OLD.x0 + 40 + noise(i) * (OLD.x1 - OLD.x0 - 80);
    const y = OLD.y0 + 40 + noise(i + 500) * (OLD.y1 - OLD.y0 - 80);
    const edge = x < -1330 || y < 210 || y > 1320 || (x < -1150 && y > 850);
    if (!edge || !clear(x, y, 150) || Math.hypot(x - CABIN.x, y - CABIN.y) < 170 || Math.hypot(x - LAKE.x, y - LAKE.y) < LAKE.r + 40) continue;
    out.push({ kind: "fir", x, y, v: i % 3, size: 0.75 + noise(i + 77) * 0.4 });
  }
  out.push({ kind: "cabin", x: CABIN.x, y: CABIN.y, v: 0 });
  for (const [i, [x, y]] of ([[-300, 750], [-520, 830], [-760, 960], [-1000, 1080], [-1200, 1180], [-440, 1290], [-690, 320]] as const).entries())
    out.push({ kind: "lantern", x, y, v: i });
  out.push({ kind: "man", x: MEADOW.x, y: MEADOW.y, v: 1 }, { kind: "man", x: MEADOW.x - 90, y: MEADOW.y + 70, v: 2 });
  for (const x of [-190, -90, 10]) out.push({ kind: "rail", x, y: VALLEY.bridge.y0 - 4, v: 0 }, { kind: "rail", x, y: VALLEY.bridge.y1 + 4, v: 0 });
  for (const f of FOREST) out.push({ kind: "fir", x: f.x, y: f.y, v: f.v, size: f.size });
  out.push(...EXTRAS);
  let firs = 0;
  return out.map((p) => (p.kind === "fir" ? { ...p, fir: firs++ } : p));
})();
/** Все ели долины по порядку: тот же список (`kingdom.firs.ts`) сервер использует для рубки и столкновений. */
export const FIR_TREES = PROPS.filter((p) => p.kind === "fir").map((p) => [Math.round(p.x), Math.round(p.y), Math.round((p.size ?? 1) * 100)] as const);

type Pt = [number, number];
/** Окно в экранных (изометрических) единицах. */
interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export const VALLEY_BOX: Box = {
  x0: (VALLEY.rect.x0 - VALLEY.rect.y1) * ISO_X - 20,
  x1: (VALLEY.rect.x1 - VALLEY.rect.y0) * ISO_X + 120,
  y0: (VALLEY.rect.x0 + VALLEY.rect.y0) * ISO_Y - 380,
  y1: (VALLEY.rect.x1 + VALLEY.rect.y1) * ISO_Y + 140,
};
const flat = (x: number, y: number): Pt => [(x - y) * ISO_X, (x + y) * ISO_Y];

interface Quad extends Box {
  pts: Pt[];
  fill: string;
}
let quads: Quad[] | null = null;
/** Плитки рельефа и обрывы: считаются один раз на всё время. */
function terrainQuads(): Quad[] {
  if (quads) return quads;
  const R = VALLEY.rect;
  const S = 40;
  const out: Quad[] = [];
  const quad = (pts: Pt[], fill: string) => {
    const xs = pts.map((q) => q[0]);
    const ys = pts.map((q) => q[1]);
    out.push({ pts, fill, x0: Math.min(...xs) - 2, x1: Math.max(...xs) + 2, y0: Math.min(...ys) - 2, y1: Math.max(...ys) + 2 });
  };
  // обрывы под ближними краями
  for (let x = R.x0; x < R.x1; x += S) {
    const a = iso(x, R.y1), b = iso(Math.min(R.x1, x + S), R.y1);
    quad([a, b, [b[0], b[1] + 46], [a[0], a[1] + 46]], "#8fa3bd");
  }
  for (let y = R.y0; y < R.y1; y += S) {
    const a = iso(R.x1, y), b = iso(R.x1, Math.min(R.y1, y + S));
    quad([a, b, [b[0], b[1] + 46], [a[0], a[1] + 46]], "#7890ac");
  }
  for (let y = R.y0; y < R.y1; y += S)
    for (let x = R.x0; x < R.x1; x += S) {
      const x1 = Math.min(R.x1, x + S), y1 = Math.min(R.y1, y + S);
      const h = heightAt(x + S / 2, y + S / 2);
      // свет с северо-запада: склон к свету белее, от света - голубее
      const lit = Math.max(-1, Math.min(1, (heightAt(x + S, y + S) - heightAt(x, y)) / 22));
      // мягкие пятна: снег не выглядит ровной площадкой
      const soft = Math.sin(x / 190 + Math.sin(y / 140)) * Math.sin(y / 230) * 1.8;
      const l = 93 + lit * 9 + h / 90 + soft + (noise(x * 7 + y) - 0.5) * 1.6;
      quad([iso(x, y), iso(x1, y), iso(x1, y1), iso(x, y1)], `hsl(211, ${48 - lit * 8}%, ${Math.max(76, Math.min(99, l))}%)`);
    }
  return (quads = out);
}

/** Нарисовать ту часть долины, что попала в окно. */
function paintValley(g: C, box: Box) {
  const R = VALLEY.rect;
  const seen = (x: number, y: number, pad: number) => x > box.x0 - pad && x < box.x1 + pad && y > box.y0 - pad && y < box.y1 + pad;
  g.lineCap = "butt";
  g.lineJoin = "miter";
  for (const q of terrainQuads()) {
    if (q.x1 < box.x0 || q.x0 > box.x1 || q.y1 < box.y0 || q.y0 > box.y1) continue;
    poly(g, q.pts.flat(), q.fill);
    g.strokeStyle = q.fill;
    g.lineWidth = 1.4;
    g.stroke();
  }
  g.lineCap = g.lineJoin = "round";
  // замёрзший ручей
  const stream: number[] = [];
  for (let y = R.y0; y <= R.y1; y += 30) stream.push(...iso(streamX(y), y));
  line(g, stream, "#ffffff", 62);
  line(g, stream, "#a9d4ee", 44);
  line(g, stream, "rgba(255,255,255,0.35)", 12);
  // утоптанные дорожки
  for (const path of PATHS) {
    const pts: number[] = [];
    for (let i = 0; i + 1 < path.length; i++) {
      const [ax, ay] = path[i], [bx, by] = path[i + 1];
      for (let j = 0; j < 8; j++) pts.push(...iso(ax + ((bx - ax) * j) / 8, ay + ((by - ay) * j) / 8));
    }
    pts.push(...iso(...(path[path.length - 1] as Pt)));
    line(g, pts, "rgba(140,172,214,0.38)", 40);
    line(g, pts, "rgba(232,240,250,0.8)", 24);
  }
  // лыжни с цветными флажками
  SKI_LINES.forEach((route, r) => {
    const pts = route.flatMap((q) => iso(q.x, q.y));
    line(g, pts, "rgba(150,186,228,0.34)", 70);
    line(g, pts, "rgba(255,255,255,0.4)", 46);
    let next = 90 + r * 30;
    for (let i = 1, n = 0; i < route.length; i++) {
      const a = route[i - 1], q = route[i];
      if (q.s < next) continue;
      next += 150;
      const len = q.s - a.s || 1;
      const side = n++ % 2 ? 1 : -1;
      const [x, y] = iso(q.x - ((q.y - a.y) / len) * 56 * side, q.y + ((q.x - a.x) / len) * 56 * side);
      if (!seen(x, y, 40)) continue;
      line(g, [x, y, x, y - 30], "#7a5434", 3);
      poly(g, [x, y - 30, x + 16, y - 25, x, y - 20], ROUTE_COLORS[r]);
    }
  });
  // мостики через ручей
  for (const b of BRIDGES) {
    const at = (u: number, v: number) => iso(b.x + b.dx * u - b.dy * v, b.y + b.dy * u + b.dx * v);
    if (!seen(...at(0, 0), 140)) continue;
    poly(g, [...at(-60, -48), ...at(60, -48), ...at(60, 48), ...at(-60, 48)], "#b98a58");
    for (let u = -48; u <= 48; u += 16) line(g, [...at(u, -48), ...at(u, 48)], "#8a5f3b", 2.6);
    for (const v of [-48, 48]) {
      for (const u of [-58, 0, 58]) {
        const [x, y] = at(u, v);
        line(g, [x, y, x, y - 18], "#7a5434", 4);
      }
      const [ax, ay] = at(-58, v), [bx, by] = at(58, v);
      line(g, [ax, ay - 17, bx, by - 17], "#a87a4c", 4);
      line(g, [ax, ay - 20, bx, by - 20], "#f2f8ff", 2.4);
    }
  }
  // сугробы и заснеженные камни
  for (const d of DRIFTS) {
    const [x, y] = iso(d.x, d.y);
    if (!seen(x, y, 90)) continue;
    const r = 18 + d.k * 46;
    ell(g, x + 4, y + r * 0.14, r, r * 0.36, "rgba(140,174,220,0.34)");
    ell(g, x - 3, y - r * 0.06, r * 0.86, r * 0.33, "#fbfdff");
  }
  for (const d of ROCKS) {
    const [x, y] = iso(d.x, d.y);
    if (!seen(x, y, 60)) continue;
    const r = 8 + d.k * 16;
    ell(g, x + 3, y + 3, r * 1.2, r * 0.45, "rgba(40,70,110,0.2)");
    poly(g, [x - r, y + 2, x - r * 0.7, y - r * 0.8, x - r * 0.1, y - r * 1.05, x + r * 0.8, y - r * 0.6, x + r, y + 2, x, y + r * 0.3], "#8c95a1");
    ell(g, x - r * 0.1, y - r * 0.82, r * 0.68, r * 0.34, "#f4f9ff");
  }
  // замёрзшее озеро
  g.save();
  const [lx, ly] = iso(LAKE.x, LAKE.y);
  ell(g, lx, ly, LAKE.r * 1.16, LAKE.r * 0.58, "#ffffff");
  ell(g, lx, ly + 3, LAKE.r * 1.04, LAKE.r * 0.52, "#a9d4ee");
  ell(g, lx - 30, ly - 14, LAKE.r * 0.6, LAKE.r * 0.24, "#c4e4f6");
  for (let i = 0; i < 9; i++) {
    const x = lx + (noise(i) - 0.5) * LAKE.r * 1.5;
    const y = ly + (noise(i + 9) - 0.5) * LAKE.r * 0.6;
    line(g, [x, y, x + 26 + noise(i + 3) * 30, y - 9], "rgba(255,255,255,0.75)", 1.6);
  }
  g.restore();
  // трасса спуска: укатанная колея с бортиками
  const rows: [number, number][] = [], left: [number, number][] = [], right: [number, number][] = [];
  for (let s = 0; s <= TRACK_LENGTH; s += 24) {
    const p = trackAt(s);
    rows.push(iso(p.x, p.y));
    left.push(iso(p.x - p.dy * 62, p.y + p.dx * 62));
    right.push(iso(p.x + p.dy * 62, p.y - p.dx * 62));
  }
  g.lineCap = g.lineJoin = "round";
  line(g, rows.flat(), "rgba(140,180,225,0.45)", 86);
  line(g, rows.flat(), "rgba(255,255,255,0.35)", 44);
  line(g, left.flat(), "#ffffff", 13);
  line(g, right.flat(), "#ffffff", 13);
  for (let i = 3; i < left.length; i += 7)
    for (const [x, y] of [left[i], right[i]]) {
      line(g, [x, y, x, y - 26], "#7a5434", 3);
      poly(g, [x, y - 26, x + 13, y - 21, x, y - 17], i % 2 ? "#d4483f" : "#3f86e0");
    }
  // деревянные ступени наверх
  for (let i = 0; i + 1 < STAIRS.length; i++) {
    const [ax, ay] = STAIRS[i], [bx, by] = STAIRS[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 26);
    for (let j = 0; j < n; j++) {
      const x = ax + ((bx - ax) * j) / n, y = ay + ((by - ay) * j) / n;
      const [X, Y] = iso(x, y);
      line(g, [X - 15, Y + 7, X + 15, Y - 7], "#8a5f3b", 8);
      line(g, [X - 14, Y + 4, X + 14, Y - 9], "#e9f4ff", 3);
    }
  }
  // деревянный мост на главный остров
  const B = VALLEY.bridge;
  poly(g, [flat(B.x0, B.y0), flat(B.x1, B.y0), flat(B.x1, B.y1), flat(B.x0, B.y1)].flat(), "#b98a58");
  for (let x = B.x0; x <= B.x1; x += 22) line(g, [...flat(x, B.y0), ...flat(x, B.y1)], "#8a5f3b", 3);
  line(g, [...flat(B.x0, B.y0), ...flat(B.x1, B.y0)], "#f2f8ff", 7);
  line(g, [...flat(B.x0, B.y1), ...flat(B.x1, B.y1)], "#f2f8ff", 7);
  // сугробы и блёстки
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 2600; i++) {
    const [x, y] = iso(R.x0 + noise(i + 70) * (R.x1 - R.x0), R.y0 + noise(i + 990) * (R.y1 - R.y0));
    if (seen(x, y, 4)) g.fillRect(x, y, 2.4, 2.4);
  }
}

/** Кусок долины на своём холсте; `px` - его размер, `k` - единиц изометрии на пиксель. */
function valleyPiece(sx0: number, sy0: number, w: number, h: number, k: number): Layer {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  g.setTransform(1 / k, 0, 0, 1 / k, -sx0 / k, -sy0 / k);
  paintValley(g, { x0: sx0, y0: sy0, x1: sx0 + w * k, y1: sy0 + h * k });
  return { cv, sx0, sy0, k };
}

/** Вся долина одним грубым слоем - для карты кампании. */
export function valleyLayer(): Layer {
  const k = 3.2;
  const B = VALLEY_BOX;
  return valleyPiece(B.x0, B.y0, Math.ceil((B.x1 - B.x0) / k), Math.ceil((B.y1 - B.y0) / k), k);
}

const TILE = 512;
const TILE_K = 1.15;
const SPAN = TILE * TILE_K;
const KEEP = 24;

/** Рельеф в игре: куски рисуются по мере появления в кадре, давно не виденные освобождаются. */
export class ValleyTiles {
  private tiles = new Map<string, Layer>();

  /** `view` - видимое окно в изометрических единицах. */
  draw(view: Box, layer: (L: Layer) => void) {
    const B = VALLEY_BOX;
    const from = (v: number, o: number) => Math.max(0, Math.floor((v - o) / SPAN));
    const to = (v: number, o: number, end: number) => Math.min(Math.ceil((end - o) / SPAN) - 1, Math.floor((v - o) / SPAN));
    let shown = 0;
    for (let j = from(view.y0, B.y0); j <= to(view.y1, B.y0, B.y1); j++)
      for (let i = from(view.x0, B.x0); i <= to(view.x1, B.x0, B.x1); i++) {
        const key = `${i}:${j}`;
        let t = this.tiles.get(key);
        // +2 пикселя внахлёст: без швов между кусками
        if (t) this.tiles.delete(key);
        else t = valleyPiece(B.x0 + i * SPAN, B.y0 + j * SPAN, TILE + 2, TILE + 2, TILE_K);
        this.tiles.set(key, t);
        layer(t);
        shown++;
      }
    for (const [key, t] of this.tiles) {
      if (this.tiles.size <= Math.max(KEEP, shown)) break;
      t.cv.width = t.cv.height = 0;
      this.tiles.delete(key);
    }
  }

  clear() {
    for (const t of this.tiles.values()) t.cv.width = t.cv.height = 0;
    this.tiles.clear();
  }
}

let cabinArt: Sprite | null = null;

/** Бревенчатый домик: спрайт печётся один раз, в кадре - тёплые окна ночью и дым из трубы. */
export function cabin(e: Env, X: number, Y: number) {
  const { c, z, now } = e;
  const art = (cabinArt ??= cabinSprite());
  c.drawImage(art.cv, X - art.ax * z, Y - art.ay * z, art.cv.width * art.k * z, art.cv.height * art.k * z);
  if (e.night > 0.1) {
    const flicker = 0.94 + 0.06 * Math.sin(now / 310 + X * 0.01);
    for (const win of CABIN_WINDOWS) {
      c.globalAlpha = Math.min(1, e.night * 1.6) * flicker;
      poly(c, win.flatMap(([x, y]) => [X + x * z, Y + y * z]), "#ffd57e");
      c.globalAlpha = 1;
      e.glow(X + ((win[0][0] + win[2][0]) / 2) * z, Y + ((win[0][1] + win[2][1]) / 2) * z, 42 * z, "255,196,110", 0.5 * e.night * flicker);
    }
  }
  for (let i = 0; i < 5; i++) {
    const age = (now / 3200 + i / 5) % 1;
    ell(c, X + (CABIN_CHIMNEY[0] + Math.sin(age * 5 + i) * 6 + age * 16) * z, Y + (CABIN_CHIMNEY[1] - 6 - age * 74) * z, (5 + age * 10) * z, (4.4 + age * 9) * z, `rgba(206,214,226,${(0.5 * (1 - age)).toFixed(2)})`);
  }
}

/** Гость на празднике: маленькая овечка. */
export function guest(c: C, X: number, Y: number, z: number, i: number, now: number, happy: boolean) {
  const hop = happy ? Math.abs(Math.sin(now / 200 + i * 1.3)) * 11 * z : Math.abs(Math.sin(now / 130 + i)) * 2 * z;
  ell(c, X, Y + 2 * z, 13 * z, 5 * z, "rgba(40,70,110,0.25)");
  const y = Y - 14 * z - hop;
  for (const [dx, dy] of [[-9, 2], [9, 2], [-5, -7], [5, -7], [0, 4]]) ell(c, X + dx * z, y + dy * z, 8.5 * z, 8.5 * z, "#fbf7ef");
  ell(c, X, y - 2 * z, 7 * z, 8 * z, "#4a3b35");
  ell(c, X - 2.6 * z, y - 4 * z, 1.5 * z, 1.5 * z, "#fff");
  ell(c, X + 2.6 * z, y - 4 * z, 1.5 * z, 1.5 * z, "#fff");
  line(c, [X - 8 * z, y + 7 * z, X + 8 * z, y + 7 * z], COLORS[i % COLORS.length], 3.4 * z);
}

export function rail(c: C, X: number, Y: number, z: number) {
  line(c, [X, Y, X, Y - 20 * z], "#7a5434", 5 * z);
  line(c, [X - 40 * z, Y - 37 * z, X + 40 * z, Y + 3 * z], "#a87a4c", 3.5 * z);
  ell(c, X, Y - 22 * z, 6 * z, 3 * z, "#fff");
}
