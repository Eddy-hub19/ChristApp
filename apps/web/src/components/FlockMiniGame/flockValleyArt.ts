/**
 * «Рождественская история»: графика карты. Всё рисуется кодом теми же приёмами, что и остальные карты Отары: снежная земля
 * и забор - общие (pastureTile / drawFence), домики и дым - из «Снежной деревни», ели - «куст» fir, сугробы и снегопад - flockSnow.
 * Здесь только своё: замёрзшее озеро с островом, мостики, большая ёлка и праздничный декор. Объекты кешируются в спрайты.
 * На физику декор не влияет: непроходимы только препятствия из welcome.valley.
 */
import { drawCottage, drawCottageSmoke, moundSprite } from "./flockSnow";
import { drawFir } from "./flockSprites";
import { valleyIciness, valleyShoreR, type ValleyCfg } from "./flockValley";

/** Виды препятствий (зеркало VALLEY_OBSTACLE сервера). */
const OB = { tree: 0, houseBig: 1, rock: 3, fire: 4, sled: 5, snowman: 6, houseMid: 7, houseSmall: 8, sign: 11, gifts: 12 } as const;

const TAU = Math.PI * 2;
type C2D = CanvasRenderingContext2D;

export interface ValleyView {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const near = (b: ValleyView, x: number, y: number, r: number) => x + r > b.x0 && x - r < b.x1 && y + r > b.y0 && y - r < b.y1;

function seeded(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function oval(c: C2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
  c.fill();
}

const dot = (c: C2D, x: number, y: number, r: number, fill: string) => oval(c, x, y, r, r, fill);

function box(c: C2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

function line(c: C2D, x1: number, y1: number, x2: number, y2: number, width: number, color: string) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

// ---------- кеш спрайтов ----------
/** Пикселей спрайта на единицу мира: с запасом под ретину, чтобы ничего не мылилось. */
const RES = 2;
interface Sprite {
  cv: HTMLCanvasElement;
  half: number;
}
const sprites = new Map<string, Sprite>();

/** Спрайт с началом координат в центре объекта; `half` - половина стороны в единицах мира. */
function sprite(key: string, half: number, draw: (c: C2D) => void): Sprite {
  let hit = sprites.get(key);
  if (!hit) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = Math.ceil(half * 2 * RES);
    const c = cv.getContext("2d");
    if (c) {
      c.scale(RES, RES);
      c.translate(half, half);
      draw(c);
    }
    hit = { cv, half };
    sprites.set(key, hit);
  }
  return hit;
}

const put = (c: C2D, s: Sprite, x: number, y: number) => c.drawImage(s.cv, x - s.half, y - s.half, s.half * 2, s.half * 2);

// ---------- объекты ----------

const LIGHTS = ["#ffd24a", "#ff5a5a", "#5ad1ff", "#7ee06a"];

/** Гирлянда: шнур с провисом и лампочки. */
function garland(c: C2D, x1: number, y1: number, x2: number, y2: number, sag: number, size: number) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + sag * 2;
  c.strokeStyle = "#2f5d3c";
  c.lineWidth = size * 0.7;
  c.beginPath();
  c.moveTo(x1, y1);
  c.quadraticCurveTo(mx, my, x2, y2);
  c.stroke();
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / (size * 4)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const x = u * u * x1 + 2 * u * t * mx + t * t * x2;
    const y = u * u * y1 + 2 * u * t * my + t * t * y2;
    dot(c, x, y + size * 0.5, size, LIGHTS[i % LIGHTS.length]);
    dot(c, x - size * 0.3, y + size * 0.2, size * 0.35, "#ffffff");
  }
}

/** Домик «Снежной деревни» с гирляндой по свесу крыши и венком над дверью. */
function house(r: number) {
  const k = r * 1.3;
  return sprite(`house:${r}`, k * 1.25, (c) => {
    drawCottage(c, k);
    const w = k * 1.3;
    const y = k * 0.98 * 0.38 - k * 0.04;
    garland(c, -w * 0.52, y, 0, y, k * 0.04, k * 0.035);
    garland(c, 0, y, w * 0.52, y, k * 0.04, k * 0.035);
    c.strokeStyle = "#2f7a4d";
    c.lineWidth = k * 0.05;
    c.beginPath();
    c.arc(0, y + k * 0.16, k * 0.07, 0, TAU);
    c.stroke();
    dot(c, 0, y + k * 0.23, k * 0.028, "#e2384a");
  });
}

/** Звезда на макушке. */
function starShape(c: C2D, x: number, y: number, r: number) {
  c.fillStyle = "#ffd94a";
  c.strokeStyle = "#b9821a";
  c.lineWidth = Math.max(1, r * 0.1);
  c.lineJoin = "round";
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.46 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
  c.fill();
  c.stroke();
}

/** Большая ёлка: та же ель, что и кусты карты, только крупная и наряженная. */
const bigTree = (r: number) =>
  sprite(`tree:${r}`, r * 1.62, (c) => {
    const k = r * 1.42;
    oval(c, k * 0.1, k * 0.14, k * 0.98, k * 0.92, "rgba(70,96,140,0.28)");
    drawFir(c, k);
    // нити гирлянд кольцами и шары на ярусах
    for (const [ring, n] of [[0.66, 9], [0.4, 6]] as const) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring;
        const b = ((i + 1) / n) * TAU + ring;
        garland(c, Math.cos(a) * k * ring, Math.sin(a) * k * ring, Math.cos(b) * k * ring, Math.sin(b) * k * ring, k * 0.025, k * 0.022);
      }
    }
    const rnd = seeded(25);
    const colors = ["#e2384a", "#f4b83c", "#3f9be8", "#b65be0"];
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + rnd() * 0.3;
      const d = k * (0.22 + 0.62 * ((i * 7) % 18) / 18);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      dot(c, x + k * 0.012, y + k * 0.018, k * 0.052, "rgba(8,30,20,0.4)");
      dot(c, x, y, k * 0.052, colors[i % colors.length]);
      dot(c, x - k * 0.016, y - k * 0.018, k * 0.016, "#ffffff");
    }
    starShape(c, 0, 0, k * 0.2);
  });

const snowman = (r: number) =>
  sprite(`snowman:${r}`, r * 2.2, (c) => {
    const k = r / 36;
    c.scale(k, k);
    oval(c, 6, 30, 34, 13, "rgba(70,96,140,0.3)");
    for (const [y, rad] of [[12, 27], [-20, 20], [-45, 14]] as const) {
      dot(c, 0, y, rad + 1.5, "#a9bedb");
      dot(c, 0, y, rad, "#f6faff");
      oval(c, rad * 0.3, y + rad * 0.34, rad * 0.55, rad * 0.4, "rgba(190,212,240,0.6)");
    }
    line(c, -18, -22, -38, -38, 3, "#6e4528");
    line(c, 18, -22, 38, -34, 3, "#6e4528");
    box(c, -15, -36, 30, 8, 4, "#e2384a");
    box(c, 6, -34, 8, 18, 3, "#c62c3f");
    for (const y of [-18, -8]) dot(c, 0, y, 2.6, "#2b3346");
    for (const x of [-5, 5]) dot(c, x, -49, 2.2, "#2b3346");
    c.fillStyle = "#f08a2a";
    c.beginPath();
    c.moveTo(-1, -47);
    c.lineTo(16, -43);
    c.lineTo(-1, -41);
    c.closePath();
    c.fill();
    box(c, -15, -60, 30, 5, 2, "#2b3346");
    box(c, -10, -74, 20, 16, 3, "#2b3346");
    box(c, -10, -64, 20, 4, 0, "#e2384a");
  });

/** Подарок: крышка сверху и передняя стенка, как у домиков. */
function gift(c: C2D, x: number, y: number, s: number, body: string, shade: string, ribbon: string) {
  oval(c, x + s * 0.12, y + s * 0.55, s * 0.75, s * 0.24, "rgba(70,96,140,0.3)");
  box(c, x - s / 2, y - s * 0.1, s, s * 0.62, s * 0.08, shade);
  box(c, x - s * 0.56, y - s * 0.55, s * 1.12, s * 0.55, s * 0.1, body);
  box(c, x - s * 0.09, y - s * 0.55, s * 0.18, s * 1.07, 0, ribbon);
  box(c, x - s * 0.56, y - s * 0.34, s * 1.12, s * 0.13, 0, ribbon);
  for (const side of [-1, 1]) oval(c, x + side * s * 0.17, y - s * 0.6, s * 0.18, s * 0.11, ribbon, side * 0.5);
  dot(c, x, y - s * 0.57, s * 0.08, ribbon);
}

const giftPile = (r: number) =>
  sprite(`gifts:${r}`, r * 1.8, (c) => {
    gift(c, -r * 0.45, -r * 0.1, r * 0.85, "#e2384a", "#a92334", "#ffd24a");
    gift(c, r * 0.5, 0, r * 0.7, "#3f9be8", "#2a6fae", "#ffffff");
    gift(c, r * 0.02, r * 0.45, r * 0.6, "#3fae5c", "#2a7a40", "#ff6d6d");
  });

const rocks = (r: number) =>
  sprite(`rock:${r}`, r * 1.7, (c) => {
    oval(c, r * 0.1, r * 0.35, r * 1.1, r * 0.7, "rgba(70,96,140,0.28)");
    for (const [x, y, s] of [[-0.4, 0.1, 0.68], [0.42, 0.2, 0.56], [0.05, -0.2, 0.78]] as const) {
      oval(c, x * r, y * r, s * r, s * r * 0.82, "#6b7590");
      oval(c, x * r - s * r * 0.1, y * r - s * r * 0.08, s * r * 0.86, s * r * 0.66, "#8c97b0");
      oval(c, x * r - s * r * 0.08, y * r - s * r * 0.36, s * r * 0.74, s * r * 0.4, "#f6faff");
    }
  });

/** Кострище: камни по кругу и поленья; само пламя - живое. */
const firePit = (r: number) =>
  sprite(`fire:${r}`, r * 2, (c) => {
    oval(c, 0, 0, r * 1.45, r * 1.2, "rgba(150,170,200,0.45)");
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      dot(c, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.65, r * 0.24, "#6b7590");
      dot(c, Math.cos(a) * r * 0.85 - r * 0.05, Math.sin(a) * r * 0.65 - r * 0.07, r * 0.15, "#a7b1c8");
    }
    for (const a of [-0.55, 0.55]) {
      c.save();
      c.rotate(a);
      box(c, -r * 0.6, -r * 0.13, r * 1.2, r * 0.26, r * 0.12, "#7a4a2c");
      dot(c, r * 0.52, 0, r * 0.1, "#d9a066");
      c.restore();
    }
  });

const sled = (r: number) =>
  sprite(`sled:${r}`, r * 1.8, (c) => {
    oval(c, r * 0.1, r * 0.35, r * 1.15, r * 0.5, "rgba(70,96,140,0.28)");
    for (const y of [-r * 0.45, r * 0.45]) {
      line(c, -r, y, r * 0.8, y, r * 0.14, "#8a96ab");
      line(c, r * 0.8, y, r * 1.08, y - r * 0.24, r * 0.14, "#8a96ab");
    }
    for (let i = 0; i < 5; i++) box(c, -r * 0.82 + i * r * 0.32, -r * 0.42, r * 0.27, r * 0.84, r * 0.06, i % 2 ? "#c98245" : "#b46f36");
    gift(c, -r * 0.3, -r * 0.05, r * 0.6, "#e2384a", "#a92334", "#ffffff");
  });

const lantern = () =>
  sprite("lantern", 48, (c) => {
    oval(c, 5, 30, 17, 7, "rgba(70,96,140,0.3)");
    box(c, -4, -12, 8, 42, 3, "#4a3a34");
    box(c, -13, -34, 26, 26, 6, "#2b3346");
    box(c, -9, -30, 18, 18, 4, "#ffd98a");
    line(c, 0, -30, 0, -12, 2, "#c98a2e");
    box(c, -15, -41, 30, 9, 4, "#f6faff");
    dot(c, 11, -5, 6, "#2f7a4d");
    dot(c, -11, -5, 6, "#2f7a4d");
    dot(c, 0, -6, 4.5, "#e2384a");
  });

function obstacleSprite(kind: number, r: number): Sprite | null {
  switch (kind) {
    case OB.tree:
      return bigTree(r);
    case OB.houseBig:
    case OB.houseMid:
    case OB.houseSmall:
      return house(r);
    case OB.rock:
      return rocks(r);
    case OB.fire:
      return firePit(r);
    case OB.sled:
      return sled(r);
    case OB.snowman:
      return snowman(r);
    case OB.gifts:
      return giftPile(r);
    case OB.sign:
      return lantern();
    default:
      return null;
  }
}

// ---------- расклад декора (сид фиксирован) ----------

interface Decor {
  mounds: { x: number; y: number; w: number }[];
  forest: { x: number; y: number; r: number }[];
  lanterns: [number, number][];
  small: { s: () => Sprite; x: number; y: number }[];
}

/** Расстояние от центра до концов мостов по диагонали. */
const bridgeSpan = (v: ValleyCfg) => [v.islandR - 50, valleyShoreR(v, Math.PI / 4) + 60] as const;

const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

let decorFor: { cfg: ValleyCfg; decor: Decor } | null = null;

function decorOf(v: ValleyCfg, world: number): Decor {
  if (decorFor?.cfg === v) return decorFor.decor;
  const rnd = seeded(1225);
  const clear = (x: number, y: number, pad: number) =>
    Math.hypot(x - v.cx, y - v.cy) > valleyShoreR(v, Math.atan2(y - v.cy, x - v.cx)) + pad && !v.obstacles.some(([ox, oy, or]) => Math.hypot(x - ox, y - oy) < or + pad);

  const mounds: Decor["mounds"] = [];
  for (let i = 0; i < 160 && mounds.length < 40; i++) {
    const x = 60 + rnd() * (world - 120);
    const y = 60 + rnd() * (world - 120);
    const w = 110 + rnd() * 120;
    if (clear(x, y, w * 0.6)) mounds.push({ x, y, w });
  }

  // лес за забором: два неровных ряда с каждой стороны
  const forest: Decor["forest"] = [];
  for (let t = -240; t <= world + 240; t += 125) {
    for (const off of [170, 310]) {
      for (const [x, y] of [[t, -off], [t, world + off], [-off, t], [world + off, t]]) {
        forest.push({ x: x + (rnd() - 0.5) * 80, y: y + (rnd() - 0.5) * 70, r: 58 + rnd() * 34 });
      }
    }
  }
  forest.sort((a, b) => a.y - b.y);

  // фонари: по паре у обоих концов каждого моста и у домиков
  const lanterns: Decor["lanterns"] = [];
  const [from, to] = bridgeSpan(v);
  for (const [dx, dy] of CORNERS) {
    for (const d of [from + 20, to - 10]) {
      for (const side of [-1, 1]) {
        const off = (v.bridgeHalf + 24) * side;
        lanterns.push([v.cx + (dx * d - dy * off) * Math.SQRT1_2, v.cy + (dy * d + dx * off) * Math.SQRT1_2]);
      }
    }
  }
  for (const [x, y, r, kind] of v.obstacles) {
    if (kind === OB.houseBig || kind === OB.houseMid || kind === OB.houseSmall) lanterns.push([x + r * 1.45, y + r * 0.75]);
  }

  // подарки у ёлки (вплотную к стволу - овечки туда почти не заходят)
  const small: Decor["small"] = [];
  for (const a of [0.5, 1.7, 2.7, 3.9, 5.4]) {
    const tree = v.obstacles.find((o) => o[3] === OB.tree);
    if (!tree) break;
    small.push({ s: () => giftPile(28), x: tree[0] + Math.cos(a) * tree[2] * 1.42, y: tree[1] + Math.sin(a) * tree[2] * 1.42 });
  }
  const decor = { mounds, forest, lanterns, small };
  decorFor = { cfg: v, decor };
  return decor;
}

// ---------- озеро и мосты ----------

/** Контур берега: клевер с лёгкой неровностью. */
function shorePath(c: C2D, v: ValleyCfg, grow: number) {
  c.beginPath();
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * TAU;
    const r = valleyShoreR(v, a) + grow + Math.sin(a * 17) * 8 + Math.sin(a * 7 + 2) * 6;
    c.lineTo(v.cx + Math.cos(a) * r, v.cy + Math.sin(a) * r);
  }
  c.closePath();
}

function islandPath(c: C2D, v: ValleyCfg, grow: number) {
  c.beginPath();
  for (let i = 0; i <= 80; i++) {
    const a = (i / 80) * TAU;
    const r = v.islandR + grow + Math.sin(a * 9) * 9 + Math.sin(a * 4 + 1) * 6;
    c.lineTo(v.cx + Math.cos(a) * r, v.cy + Math.sin(a) * r);
  }
  c.closePath();
}

interface Crack {
  x: number;
  y: number;
  points: [number, number][];
  streak: boolean;
}
let cracks: { cfg: ValleyCfg; list: Crack[] } | null = null;

function cracksOf(v: ValleyCfg): Crack[] {
  if (cracks?.cfg === v) return cracks.list;
  const rnd = seeded(53);
  const list: Crack[] = [];
  for (let i = 0; i < 120; i++) {
    const a = rnd() * TAU;
    const d = v.islandR + 60 + rnd() * Math.max(0, valleyShoreR(v, a) - v.islandR - 120);
    const x = v.cx + Math.cos(a) * d;
    const y = v.cy + Math.sin(a) * d;
    const streak = i % 2 === 0;
    const points: [number, number][] = [[x, y]];
    if (streak) points.push([x + 26 + rnd() * 34, y - 16 - rnd() * 20]);
    else {
      let px = x;
      let py = y;
      let dir = rnd() * TAU;
      for (let k = 0; k < 3; k++) {
        dir += (rnd() - 0.5) * 1.4;
        px += Math.cos(dir) * (18 + rnd() * 26);
        py += Math.sin(dir) * (18 + rnd() * 26);
        points.push([px, py]);
      }
    }
    list.push({ x, y, points, streak });
  }
  cracks = { cfg: v, list };
  return list;
}

/** Лёд и остров: чистые векторные заливки с обводкой, как катки и реки на других картах. */
function drawLake(c: C2D, v: ValleyCfg, b: ValleyView) {
  if (!near(b, v.cx, v.cy, v.lakeR + 80)) return;
  c.lineJoin = "round";
  shorePath(c, v, 34);
  c.fillStyle = "#ffffff";
  c.fill();
  c.strokeStyle = "rgba(160,190,225,0.6)";
  c.lineWidth = 6;
  c.stroke();
  shorePath(c, v, 6);
  c.fillStyle = "#7fa9d6";
  c.fill();
  c.save();
  c.translate(0, 9);
  shorePath(c, v, -6);
  c.fillStyle = "#bfe3fb";
  c.fill();
  c.restore();
  shorePath(c, v, -44);
  c.fillStyle = "#aedaf8";
  c.fill();
  c.lineCap = "round";
  for (const k of cracksOf(v)) {
    if (!near(b, k.x, k.y, 110)) continue;
    c.strokeStyle = k.streak ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.55)";
    c.lineWidth = k.streak ? 5 : 2;
    c.beginPath();
    for (const [x, y] of k.points) c.lineTo(x, y);
    c.stroke();
  }
  // остров: та же снежная кромка изнутри озера
  c.save();
  c.translate(0, 12);
  islandPath(c, v, 6);
  c.fillStyle = "#7fa9d6";
  c.fill();
  c.restore();
  islandPath(c, v, 4);
  c.fillStyle = "#ffffff";
  c.fill();
  c.strokeStyle = "rgba(160,190,225,0.6)";
  c.lineWidth = 5;
  c.stroke();
  islandPath(c, v, -34);
  c.fillStyle = "#eaf3fc";
  c.fill();
}

/** Четыре деревянных мостика по диагоналям: доски, перила и снег на них. */
function drawBridges(c: C2D, v: ValleyCfg, b: ValleyView) {
  const [from, to] = bridgeSpan(v);
  const half = v.bridgeHalf;
  for (const [dx, dy] of CORNERS) {
    const mid = ((from + to) / 2) * Math.SQRT1_2;
    if (!near(b, v.cx + dx * mid, v.cy + dy * mid, (to - from) / 2 + half)) continue;
    c.save();
    c.translate(v.cx, v.cy);
    c.rotate(Math.atan2(dy, dx));
    box(c, from + 6, -half + 18, to - from, half * 2, 14, "rgba(40,80,130,0.28)");
    box(c, from, -half, to - from, half * 2, 12, "#7a4a2c");
    for (let x = from + 6, i = 0; x < to - 24; x += 30, i++) {
      box(c, x, -half + 8, 26, half * 2 - 16, 5, i % 2 ? "#c98a52" : "#b97a44");
      line(c, x + 7, -half + 22, x + 7, -half + 52 + (i % 3) * 12, 2, "rgba(90,50,20,0.35)");
    }
    for (const side of [-1, 1]) {
      const y = side * half;
      box(c, from - 4, y - 9, to - from + 8, 18, 8, "#8a5a38");
      box(c, from, y - 9, to - from, 9, 5, "#f6faff");
      for (let x = from + 12; x <= to; x += (to - from - 24) / 4) {
        dot(c, x, y, 13, "#6e4528");
        dot(c, x - 2, y - 4, 9, "#ffffff");
      }
    }
    c.restore();
  }
}

/** Всё неподвижное под овечками: озеро, мостики, сугробы и препятствия. */
export function drawValleyGround(ctx: C2D, v: ValleyCfg, world: number, b: ValleyView) {
  const d = decorOf(v, world);
  const mound = moundSprite();
  for (const m of d.mounds) if (near(b, m.x, m.y, m.w)) ctx.drawImage(mound, m.x - m.w / 2, m.y - m.w / 3, m.w, m.w * (2 / 3));
  drawLake(ctx, v, b);
  drawBridges(ctx, v, b);
  for (const [x, y, r, kind] of v.obstacles) {
    if (!near(b, x, y, r * 2.4)) continue;
    const s = obstacleSprite(kind, r);
    if (s) put(ctx, s, x, y);
  }
  for (const item of d.small) if (near(b, item.x, item.y, 60)) put(ctx, item.s(), item.x, item.y);
  const lamp = lantern();
  for (const [x, y] of d.lanterns) if (near(b, x, y, 60)) put(ctx, lamp, x, y);
}

/** Ели за забором (рисуются после загорожи). */
export function drawValleyForest(ctx: C2D, v: ValleyCfg, world: number, b: ValleyView) {
  const s = sprite("forest-fir", 92, (c) => {
    oval(c, 10, 16, 72, 62, "rgba(70,96,140,0.28)");
    drawFir(c, 80);
  });
  for (const f of decorOf(v, world).forest) {
    if (!near(b, f.x, f.y, f.r * 1.3)) continue;
    const half = s.half * (f.r / 80);
    ctx.drawImage(s.cv, f.x - half, f.y - half, half * 2, half * 2);
  }
}

// ---------- следы и снежные брызги ----------

interface Print {
  x: number;
  y: number;
  angle: number;
  size: number;
  ice: boolean;
  at: number;
}

const PRINT_MS = 6000;
const trails = new Map<number, { sx: number; sy: number; at: number; side: number }>();
const prints: Print[] = [];

export interface ValleyCell {
  id: number;
  x: number;
  y: number;
  mass: number;
}

type RadiusOf = (mass: number) => number;

function drawTrails(ctx: C2D, v: ValleyCfg, cells: Iterable<ValleyCell>, radiusOf: RadiusOf, b: ValleyView, now: number, lowFx: boolean) {
  const max = lowFx ? 60 : 160;
  for (const cell of cells) {
    if (!near(b, cell.x, cell.y, 100)) continue;
    const t = trails.get(cell.id);
    if (!t || now - t.at > 500) {
      trails.set(cell.id, { sx: cell.x, sy: cell.y, at: now, side: 1 });
      continue;
    }
    t.at = now;
    const r = radiusOf(cell.mass);
    if (Math.hypot(cell.x - t.sx, cell.y - t.sy) < Math.max(18, r * 0.55)) continue;
    const angle = Math.atan2(cell.y - t.sy, cell.x - t.sx);
    t.sx = cell.x;
    t.sy = cell.y;
    t.side = -t.side;
    if (prints.length >= max) prints.shift();
    const off = r * 0.35 * t.side;
    prints.push({ x: cell.x - Math.sin(angle) * off, y: cell.y + Math.cos(angle) * off, angle, size: Math.min(r, 70), ice: valleyIciness(v, cell.x, cell.y) > 0.5, at: now });
  }
  while (prints.length && now - prints[0].at > PRINT_MS) prints.shift();
  for (const p of prints) {
    ctx.globalAlpha = 1 - (now - p.at) / PRINT_MS;
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    if (p.ice) {
      // на льду - светлый росчерк вдоль движения
      line(ctx, p.x, p.y, p.x - cos * p.size * 0.9, p.y - sin * p.size * 0.9, Math.max(2, p.size * 0.08), "rgba(255,255,255,0.85)");
    } else {
      for (const side of [-1, 1]) oval(ctx, p.x - sin * p.size * 0.09 * side, p.y + cos * p.size * 0.09 * side, p.size * 0.16, p.size * 0.075, "rgba(140,170,205,0.55)", p.angle);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- живые эффекты ----------

/** Мягкое свечение спрайтом: вместо градиента на каждом кадре. */
const halo = (rgb: string) =>
  sprite(`halo:${rgb}`, 32, (c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 32);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(-32, -32, 64, 64);
  });

function drawHalo(c: C2D, x: number, y: number, r: number, rgb: string, a: number) {
  c.globalAlpha = a;
  c.drawImage(halo(rgb).cv, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}

/** Следы, свет фонарей и ёлки, пламя и дым из труб. `time` - секунды, `now` - мс. */
export function drawValleyLive(ctx: C2D, v: ValleyCfg, world: number, b: ValleyView, cells: Iterable<ValleyCell>, radiusOf: RadiusOf, time: number, now: number, lowFx: boolean, reduce: boolean) {
  const t = reduce ? 0 : time;
  drawTrails(ctx, v, cells, radiusOf, b, now, lowFx);
  decorOf(v, world).lanterns.forEach(([x, y], i) => {
    if (near(b, x, y, 90)) drawHalo(ctx, x, y - 21, 56, "255,200,100", 0.38 + 0.1 * Math.sin(t * 1.8 + i));
  });
  const houses: { id: number; x: number; y: number; mass: number }[] = [];
  v.obstacles.forEach(([x, y, r, kind], i) => {
    if (!near(b, x, y, r * 3)) return;
    if (kind === OB.tree) {
      drawHalo(ctx, x, y, r * 0.6, "255,225,130", 0.45 + 0.2 * Math.sin(t * 1.6));
      for (let n = 0; n < 12; n++) {
        const a = n * 2.4;
        const d = r * (0.35 + (n % 4) * 0.2);
        drawHalo(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, 14, "255,240,190", Math.max(0, Math.sin(t * 2.4 + n * 1.7)) * 0.9);
      }
    } else if (kind === OB.houseBig || kind === OB.houseMid || kind === OB.houseSmall) {
      houses.push({ id: i, x, y, mass: r * 1.2 });
    } else if (kind === OB.fire) {
      drawHalo(ctx, x, y - 10, r * 2.6, "255,170,70", 0.32 + 0.1 * Math.sin(t * 9) * Math.sin(t * 5.3));
      for (const [color, k, dx] of [["#f0662a", 1, 0], ["#ffa53a", 0.7, -3], ["#ffe27a", 0.42, 2]] as const) {
        const h = r * 1.15 * k * (1 + 0.14 * Math.sin(t * 11 + dx));
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x + dx - r * 0.4 * k, y);
        ctx.quadraticCurveTo(x + dx - r * 0.45 * k, y - h * 0.5, x + dx + Math.sin(t * 7 + k) * 4, y - h);
        ctx.quadraticCurveTo(x + dx + r * 0.45 * k, y - h * 0.5, x + dx + r * 0.4 * k, y);
        ctx.quadraticCurveTo(x + dx, y + r * 0.25 * k, x + dx - r * 0.4 * k, y);
        ctx.fill();
      }
    }
  });
  if (!lowFx) drawCottageSmoke(ctx, houses, (mass) => mass, t, b.x0, b.x1, b.y0, b.y1);
}

// ---------- еда ----------

const foodCache = new Map<number, HTMLCanvasElement>();

/** Зимние угощения в духе травы Отары (контур + блик): мандарин, пряник, леденец, ягоды, конфета, печенье-звезда. */
export function valleyFoodSprite(variant: number): HTMLCanvasElement {
  const hit = foodCache.get(variant);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 96;
  const c = cv.getContext("2d");
  if (!c) return cv;
  // система координат еды - 40×40, центр в (0,0), как у drawGroundFood
  c.scale(96 / 40, 96 / 40);
  c.translate(20, 20);
  c.lineCap = "round";
  c.lineJoin = "round";
  const ink = (width: number, color: string) => {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  };
  const ball = (x: number, y: number, r: number, fill: string, edge: string) => {
    dot(c, x, y, r, fill);
    ink(2, edge);
    dot(c, x - r * 0.35, y - r * 0.35, r * 0.28, "rgba(255,255,255,0.85)");
  };
  if (variant === 0) {
    ball(0, 2, 12, "#ff9a2e", "#a8520c");
    oval(c, 5, -11, 7, 3.6, "#3f9a4c", -0.5);
    ink(1.5, "#1f5a2c");
    dot(c, 0, -9, 2, "#6e4528");
  } else if (variant === 1) {
    c.beginPath();
    c.arc(0, -7, 6.5, 0, TAU);
    c.roundRect(-13, -2, 26, 7, 3.5);
    c.roundRect(-6, -3, 12, 13, 4);
    c.roundRect(-10, 6, 8, 10, 3.5);
    c.roundRect(2, 6, 8, 10, 3.5);
    ink(4, "#7a4418");
    c.fillStyle = "#d18a42";
    c.fill();
    for (const x of [-2.4, 2.4]) dot(c, x, -8, 1.2, "#3a2010");
    line(c, -2.5, -4.5, 2.5, -4.5, 1.2, "#ffffff");
    for (const y of [2, 7]) dot(c, 0, y, 1.6, "#ffffff");
  } else if (variant === 2) {
    c.beginPath();
    c.moveTo(5, 14);
    c.lineTo(5, -6);
    c.arc(-2, -6, 7, 0, Math.PI, true);
    ink(9, "#8a1f30");
    ink(6.4, "#ffffff");
    c.setLineDash([4, 5]);
    c.lineCap = "butt";
    ink(6.4, "#e2384a");
    c.setLineDash([]);
  } else if (variant === 3) {
    for (const [x, rot] of [[-8, -0.5], [8, 0.5]] as const) {
      oval(c, x, -6, 9, 5, "#2f7a4d", rot);
      ink(1.5, "#16402b");
    }
    for (const [x, y] of [[-6, 4], [6, 4], [0, -2]] as const) ball(x, y, 7, "#e2384a", "#7c1634");
  } else if (variant === 4) {
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(side * 7, 0);
      c.lineTo(side * 17, -8);
      c.lineTo(side * 17, 8);
      c.closePath();
      c.fillStyle = "#4fb0ee";
      c.fill();
      ink(2, "#1f5f96");
    }
    ball(0, 0, 10, "#f04468", "#8a1f48");
  } else {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const q = i % 2 ? 8 : 16;
      c.lineTo(Math.cos(a) * q, Math.sin(a) * q + 1);
    }
    c.closePath();
    ink(4, "#8a5a14");
    c.fillStyle = "#f2bd58";
    c.fill();
    dot(c, 0, 1, 4, "#ffffff");
    dot(c, 0, 1, 1.8, "#e2384a");
  }
  foodCache.set(variant, cv);
  return cv;
}

// ---------- мини-карта и картинка для справки ----------

export function drawValleyMinimap(ctx: C2D, v: ValleyCfg, size: number, world: number) {
  const k = size / world;
  ctx.fillStyle = "rgba(232,242,252,0.92)";
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.scale(k, k);
  shorePath(ctx, v, 0);
  ctx.fillStyle = "#8cc4ee";
  ctx.fill();
  islandPath(ctx, v, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  const [from, to] = bridgeSpan(v);
  for (const [dx, dy] of CORNERS) line(ctx, v.cx + dx * from * Math.SQRT1_2, v.cy + dy * from * Math.SQRT1_2, v.cx + dx * to * Math.SQRT1_2, v.cy + dy * to * Math.SQRT1_2, v.bridgeHalf * 1.3, "#b97a44");
  ctx.restore();
  for (const [x, y, r, kind] of v.obstacles) {
    const color = kind === OB.tree ? "#1f7a4c" : kind === OB.fire ? "#ff9a40" : kind === OB.houseBig || kind === OB.houseMid || kind === OB.houseSmall ? "#8a5a38" : "#7c88a8";
    dot(ctx, x * k, y * k, Math.max(1.5, r * k), color);
  }
}

/** Геометрия по умолчанию - только для картинки карточки (в игре она приходит с сервера в welcome.valley). */
const PREVIEW: ValleyCfg = {
  cx: 1700,
  cy: 1700,
  islandR: 400,
  lakeR: 940,
  bridgeHalf: 110,
  edge: 70,
  snowRate: 16,
  iceAccel: 3.2,
  iceBrake: 1.7,
  pushCap: 80,
  pushK: 0.7,
  obstacles: [
    [1700, 1700, 170, 0],
    [580, 620, 105, 1],
    [1030, 340, 90, 7],
    [330, 1010, 80, 8],
    [770, 960, 36, 6],
    [2800, 340, 105, 1],
    [3060, 830, 90, 7],
    [2300, 260, 55, 3],
    [3190, 1200, 60, 3],
    [720, 2720, 50, 4],
    [430, 2450, 80, 8],
    [2780, 1150, 42, 5],
    [2900, 2450, 30, 11],
    [3130, 2640, 50, 12],
    [2430, 2420, 36, 6],
  ],
  forest: { x: 2720, y: 2720, r: 560 },
};

/** Картинка карты для справки - тем же рисовальщиком, что и в игре. */
export function paintValleyPreview(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const world = 3400;
  const scale = Math.max(canvas.width, canvas.height) / world;
  c.fillStyle = "#e6eff9";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(scale, 0, 0, scale, (canvas.width - world * scale) / 2, (canvas.height - world * scale) / 2);
  drawValleyGround(c, PREVIEW, world, { x0: 0, y0: 0, x1: world, y1: world });
  c.setTransform(1, 0, 0, 1, 0, 0);
}

/** Освободить память карты (после матча / при уходе на другую карту). */
export function releaseValley() {
  sprites.clear();
  foodCache.clear();
  decorFor = null;
  cracks = null;
  trails.clear();
  prints.length = 0;
}
