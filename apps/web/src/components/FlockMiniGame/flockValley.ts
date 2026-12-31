/**
 * «Морозная долина»: физика льда (зеркало backend/src/flock/flock.valley.ts) и вся графика карты.
 * Статика (снег, озеро, мосты, дома, скалы, ёлка, замок) рисуется один раз в тайлы и кешируется; каждый кадр - только
 * огоньки, огонь, дым, качающиеся ёлки, следы и частицы в видимой области. Ничего из декора по сети не передаётся.
 */

export const VALLEY_MAP_ID = 16;

const OB = { tree: 0, house: 1, peak: 2, rock: 3, fire: 4, sleigh: 5, snowman: 6 } as const;

export interface ValleyCfg {
  cx: number;
  cy: number;
  islandR: number;
  lakeR: number;
  bridgeHalf: number;
  edge: number;
  snowRate: number;
  iceAccel: number;
  iceBrake: number;
  pushCap: number;
  pushK: number;
  obstacles: [number, number, number, number][];
  forest: { x: number; y: number; r: number };
}

export interface GlideBody {
  x: number;
  y: number;
  gx?: number;
  gy?: number;
}

// ---------- физика (формулы сервера) ----------

export function valleyIciness(v: ValleyCfg, x: number, y: number): number {
  const dx = x - v.cx;
  const dy = y - v.cy;
  const d = Math.hypot(dx, dy);
  const ring = Math.min(d - v.islandR, v.lakeR - d);
  const bridge = Math.min(Math.abs(dx), Math.abs(dy)) - v.bridgeHalf;
  return Math.max(0, Math.min(1, Math.min(ring, bridge) / v.edge));
}

export function valleyGlide(v: ValleyCfg, c: GlideBody, tx: number, ty: number, dt: number): [number, number] {
  const ice = valleyIciness(v, c.x, c.y);
  const gx = c.gx ?? tx;
  const gy = c.gy ?? ty;
  const braking = Math.hypot(tx, ty) < Math.hypot(gx, gy) * 0.6;
  const rate = v.snowRate + ((braking ? v.iceBrake : v.iceAccel) - v.snowRate) * ice;
  const k = 1 - Math.exp(-rate * dt);
  c.gx = gx + (tx - gx) * k;
  c.gy = gy + (ty - gy) * k;
  return [c.gx, c.gy];
}

export function valleyPushOut(v: ValleyCfg, c: GlideBody, radius: number): void {
  for (const [ox, oy, or] of v.obstacles) {
    const lim = or + Math.min(radius, v.pushCap) * v.pushK;
    const dx = c.x - ox;
    const dy = c.y - oy;
    const d = Math.hypot(dx, dy);
    if (d >= lim) continue;
    const nx = d > 0.001 ? dx / d : 1;
    const ny = d > 0.001 ? dy / d : 0;
    c.x = ox + nx * lim;
    c.y = oy + ny * lim;
    const into = (c.gx ?? 0) * nx + (c.gy ?? 0) * ny;
    if (into < 0) {
      c.gx = (c.gx ?? 0) - into * nx;
      c.gy = (c.gy ?? 0) - into * ny;
    }
  }
}

// ---------- общие помощники рисования ----------

const TAU = Math.PI * 2;
type C2D = CanvasRenderingContext2D;

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dot(c: C2D, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function oval(c: C2D, x: number, y: number, rx: number, ry: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

function poly(c: C2D, pts: number[], fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
}

function glow(c: C2D, x: number, y: number, r: number, rgb: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return cv;
}

// ---------- декор: один расклад на сессию (сид фиксирован) ----------

interface Decor {
  firs: { x: number; y: number; s: number; phase: number }[];
  drifts: { x: number; y: number; rx: number; ry: number }[];
  crystals: { x: number; y: number; s: number; phase: number }[];
  lamps: { x: number; y: number }[];
  gifts: { x: number; y: number; s: number; color: string }[];
  outer: { x: number; y: number; s: number }[];
}

let decorFor: { cfg: ValleyCfg; world: number; decor: Decor } | null = null;

function decorOf(v: ValleyCfg, world: number): Decor {
  if (decorFor && decorFor.cfg === v && decorFor.world === world) return decorFor.decor;
  const rnd = seeded(1225);
  const free = (x: number, y: number, pad: number) =>
    Math.hypot(x - v.cx, y - v.cy) > v.lakeR + pad && !v.obstacles.some(([ox, oy, or]) => Math.hypot(x - ox, y - oy) < or + pad);
  const scatter = (n: number, pad: number, pick: () => { x: number; y: number }) => {
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < n * 6 && out.length < n; i++) {
      const p = pick();
      // дорожки от мостов к краям остаются чистыми
      if (Math.min(Math.abs(p.x - v.cx), Math.abs(p.y - v.cy)) < v.bridgeHalf) continue;
      if (p.x > 0 && p.y > 0 && p.x < world && p.y < world && free(p.x, p.y, pad)) out.push(p);
    }
    return out;
  };
  const anywhere = () => ({ x: rnd() * world, y: rnd() * world });
  const inForest = () => {
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * v.forest.r * 1.2;
    return { x: v.forest.x + Math.cos(a) * d, y: v.forest.y + Math.sin(a) * d };
  };
  const firs = [...scatter(34, 30, inForest), ...scatter(26, 50, anywhere)].map((p) => ({ ...p, s: 34 + rnd() * 46, phase: rnd() * TAU }));
  firs.sort((a, b) => a.y - b.y);
  const drifts = scatter(70, 0, anywhere).map((p) => ({ ...p, rx: 50 + rnd() * 110, ry: 22 + rnd() * 40 }));
  const crystals = scatter(16, 10, () => ({ x: world * (0.68 + rnd() * 0.3), y: world * (0.04 + rnd() * 0.3) })).map((p) => ({ ...p, s: 20 + rnd() * 26, phase: rnd() * TAU }));
  const lamps: Decor["lamps"] = [];
  for (const [ax, ay] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    for (const along of [v.islandR, (v.islandR + v.lakeR) / 2, v.lakeR]) {
      for (const side of [-1, 1]) {
        const off = side * (v.bridgeHalf - 8);
        lamps.push({ x: v.cx + ax * along + ay * off, y: v.cy + ay * along + ax * off });
      }
    }
  }
  const colors = ["#e0435a", "#2f9e6f", "#f2b63d", "#4a7fe0", "#a45ad1"];
  const gifts = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * TAU + rnd() * 0.25;
    const d = 165 + rnd() * 80;
    return { x: v.cx + Math.cos(a) * d, y: v.cy + Math.sin(a) * d, s: 20 + rnd() * 18, color: colors[i % colors.length] };
  });
  const outer: Decor["outer"] = [];
  for (let i = 0; i < 260; i++) {
    const x = -620 + rnd() * (world + 1240);
    const y = -40 + rnd() * (world + 660);
    if (x > -30 && x < world + 30 && y < world + 30) continue;
    outer.push({ x, y, s: 40 + rnd() * 70 });
  }
  outer.sort((a, b) => a.y - b.y);
  const decor = { firs, drifts, crystals, lamps, gifts, outer };
  decorFor = { cfg: v, world, decor };
  return decor;
}

// ---------- спрайты ----------

const sprites = new Map<string, HTMLCanvasElement>();

function cached(key: string, w: number, h: number, paint: (c: C2D) => void): HTMLCanvasElement {
  let s = sprites.get(key);
  if (!s) {
    s = makeCanvas(w, h);
    paint(s.getContext("2d")!);
    sprites.set(key, s);
  }
  return s;
}

/** Ёлка со снежными шапками, основание - в (64, 118) спрайта 128×128. */
function firSprite(): HTMLCanvasElement {
  return cached("fir", 128, 128, (c) => {
    oval(c, 70, 114, 40, 12, "rgba(40,45,110,0.28)");
    c.fillStyle = "#4a3428";
    c.fillRect(58, 100, 12, 18);
    for (let i = 0; i < 3; i++) {
      const top = 6 + i * 26;
      const half = 26 + i * 12;
      const bottom = top + 46;
      poly(c, [64, top, 64 + half, bottom, 64 - half, bottom], ["#2d6a5c", "#27594f", "#214a46"][i]);
      poly(c, [64, top, 64 + half * 0.55, top + 25, 64 + 7, top + 19, 64 - 6, top + 27, 64 - half * 0.55, top + 25], "#eef3ff");
    }
  });
}

/** Мягкое свечение: вместо градиента на каждом кадре. */
function halo(rgb: string): HTMLCanvasElement {
  return cached(`halo-${rgb}`, 64, 64, (c) => glow(c, 32, 32, 32, rgb, 1));
}

function drawHalo(c: C2D, x: number, y: number, r: number, rgb: string, a: number) {
  c.globalAlpha = a;
  c.drawImage(halo(rgb), x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}

// ---------- еда ----------

/** Шесть праздничных видов: мандарин, пряничный человечек, леденец, ягоды, конфета, печенье-звезда. */
export function valleyFoodSprite(variant: number): HTMLCanvasElement {
  return cached(`food-${variant}`, 64, 64, (c) => {
    glow(c, 32, 32, 31, "255,240,200", 0.75);
    c.translate(32, 32);
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = "rgba(40,30,80,0.75)";
    c.lineWidth = 3;
    const ball = (x: number, y: number, r: number, fill: string) => {
      dot(c, x, y, r, fill);
      c.stroke();
    };
    if (variant === 0) {
      ball(0, 3, 17, "#ff8c1a");
      dot(c, -6, -3, 5, "rgba(255,230,170,0.8)");
      oval(c, 7, -15, 8, 4, "#2f8f4e");
    } else if (variant === 1) {
      c.strokeStyle = "rgba(40,30,80,0.75)";
      for (const [w, color] of [
        [15, "rgba(40,30,80,0.75)"],
        [10, "#b8692f"],
      ] as const) {
        c.lineWidth = w;
        c.strokeStyle = color;
        c.beginPath();
        c.moveTo(-15, -2);
        c.lineTo(15, -2);
        c.moveTo(-9, 19);
        c.lineTo(0, 4);
        c.lineTo(9, 19);
        c.moveTo(0, -6);
        c.lineTo(0, 6);
        c.stroke();
      }
      dot(c, 0, -13, 10, "#b8692f");
      dot(c, -4, -15, 1.8, "#fff");
      dot(c, 4, -15, 1.8, "#fff");
      dot(c, 0, 0, 2.2, "#e0435a");
      dot(c, 0, 6, 2.2, "#2f9e6f");
    } else if (variant === 2) {
      const cane = () => {
        c.beginPath();
        c.moveTo(7, 20);
        c.lineTo(7, -8);
        c.arc(-3, -8, 10, 0, Math.PI, true);
        c.stroke();
      };
      c.lineWidth = 12;
      cane();
      c.lineWidth = 8;
      c.strokeStyle = "#fff";
      cane();
      c.strokeStyle = "#e0435a";
      c.lineCap = "butt";
      c.setLineDash([6, 6]);
      cane();
    } else if (variant === 3) {
      oval(c, -2, -13, 11, 5, "#2f8f4e");
      ball(-9, 4, 9, "#d7263d");
      ball(9, 6, 9, "#c01f36");
      ball(1, -5, 9, "#e8455a");
      dot(c, -2, -8, 2.4, "#ffd7dd");
    } else if (variant === 4) {
      poly(c, [-10, 0, -23, -10, -23, 10], "#3fb7d9");
      poly(c, [10, 0, 23, -10, 23, 10], "#3fb7d9");
      ball(0, 0, 13, "#a44fd0");
      c.strokeStyle = "#ffe27a";
      c.beginPath();
      c.arc(0, 0, 7, -0.6, 2.2);
      c.stroke();
    } else {
      const pts: number[] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2;
        const r = i % 2 ? 10 : 21;
        pts.push(Math.cos(a) * r, Math.sin(a) * r);
      }
      poly(c, pts, "#f2b23d");
      c.stroke();
      dot(c, 0, 0, 5, "#fff6e8");
    }
  });
}

// ---------- статика (тайлы) ----------

const TILE = 680;
const MARGIN = 680;
const MAX_TILES = 16;
const tiles = new Map<string, HTMLCanvasElement>();
let tilesFor: ValleyCfg | null = null;

/** Освободить память карты (после матча / при уходе на другую карту). */
export function releaseValley() {
  tiles.clear();
  sprites.clear();
  tilesFor = null;
  decorFor = null;
  trails.clear();
  prints.length = 0;
  puffs.length = 0;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const near = (b: Box, x: number, y: number, r: number) => x + r > b.x0 && x - r < b.x1 && y + r > b.y0 && y - r < b.y1;

function paintSkyAndSurroundings(c: C2D, v: ValleyCfg, world: number, b: Box) {
  c.fillStyle = "#59629f";
  c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
  if (b.y0 < 0) {
    const sky = c.createLinearGradient(0, -MARGIN, 0, 0);
    sky.addColorStop(0, "#070a26");
    sky.addColorStop(0.6, "#1a2257");
    sky.addColorStop(1, "#3b3f86");
    c.fillStyle = sky;
    c.fillRect(b.x0, -MARGIN, b.x1 - b.x0, MARGIN);
    const rnd = seeded(7);
    for (let i = 0; i < 260; i++) {
      const x = -MARGIN + rnd() * (world + MARGIN * 2);
      const y = -MARGIN + rnd() * 480;
      const r = 0.8 + rnd() * 2;
      if (near(b, x, y, r)) dot(c, x, y, r, `rgba(255,255,245,${0.35 + rnd() * 0.6})`);
    }
    // луна
    const mx = v.cx - 900;
    if (near(b, mx, -420, 200)) {
      glow(c, mx, -420, 200, "200,215,255", 0.35);
      dot(c, mx, -420, 62, "#f6f4dc");
      dot(c, mx + 20, -434, 12, "rgba(190,190,170,0.45)");
      dot(c, mx - 18, -402, 9, "rgba(190,190,170,0.4)");
    }
    // горы на горизонте
    const m = seeded(31);
    for (let x = -MARGIN; x < world + MARGIN; x += 270) {
      const h = 170 + m() * 170;
      const px = x + m() * 120;
      if (!near(b, px, -h / 2, 320)) continue;
      poly(c, [px - 270, 20, px, -h, px + 270, 20], "#3a417c");
      poly(c, [px - 80, -h * 0.7, px, -h, px + 85, -h * 0.69, px + 30, -h * 0.74, px - 20, -h * 0.66], "#c9d3fb");
    }
    // далёкий замок
    const kx = v.cx + 650;
    if (near(b, kx, -240, 220)) {
      glow(c, kx, -190, 190, "255,196,110", 0.28);
      c.fillStyle = "#262a5c";
      c.fillRect(kx - 90, -190, 180, 110);
      for (const [dx, w, h] of [
        [-105, 36, 190],
        [-45, 30, 150],
        [0, 44, 250],
        [55, 30, 170],
        [105, 36, 200],
      ]) {
        c.fillStyle = "#2c3168";
        c.fillRect(kx + dx - w / 2, -80 - h, w, h);
        poly(c, [kx + dx - w * 0.7, -80 - h, kx + dx, -80 - h - w * 1.4, kx + dx + w * 0.7, -80 - h], "#8d97d8");
        c.fillStyle = "#ffd27a";
        c.fillRect(kx + dx - 3, -50 - h, 6, 11);
        c.fillRect(kx + dx - 3, -20 - h, 6, 11);
      }
      oval(c, kx, -55, 250, 55, "#4a5190");
    }
  }
}

function paintOuterForest(c: C2D, d: Decor, b: Box) {
  const fir = firSprite();
  for (const t of d.outer) {
    const size = t.s * 1.8;
    if (near(b, t.x, t.y, size)) c.drawImage(fir, t.x - size / 2, t.y - size * 0.92, size, size);
  }
}

function paintSnow(c: C2D, v: ValleyCfg, world: number, d: Decor, b: Box) {
  const g = c.createLinearGradient(0, 0, world, world);
  g.addColorStop(0, "#b7c2ee");
  g.addColorStop(0.5, "#c3d0f4");
  g.addColorStop(1, "#a9aee4");
  c.fillStyle = g;
  c.fillRect(0, 0, world, world);
  // искры и тени снега
  const rnd = seeded(99);
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * world;
    const y = rnd() * world;
    const bright = rnd() < 0.55;
    const r = bright ? 1.4 + rnd() * 2 : 5 + rnd() * 12;
    if (near(b, x, y, r)) dot(c, x, y, r, bright ? "rgba(255,255,255,0.8)" : "rgba(108,108,190,0.14)");
  }
  // тропинки от мостов к краям долины
  c.lineCap = "round";
  for (const [ax, ay] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const sx = v.cx + ax * v.lakeR;
    const sy = v.cy + ay * v.lakeR;
    c.strokeStyle = "rgba(232,226,246,0.75)";
    c.lineWidth = v.bridgeHalf * 1.3;
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(v.cx + ax * (world / 2 - 60), v.cy + ay * (world / 2 - 60));
    c.stroke();
  }
  // деревенская площадь и поляна костра
  for (const [x, y, r] of [
    [760, 620, 420],
    [800, 2720, 330],
  ]) {
    if (near(b, x, y, r)) glow(c, x, y, r, "235,224,240", 0.8);
  }
  for (const s of d.drifts) {
    if (!near(b, s.x, s.y, s.rx)) continue;
    oval(c, s.x + 8, s.y + 12, s.rx, s.ry, "rgba(94,88,170,0.22)");
    oval(c, s.x, s.y, s.rx, s.ry, "#cfd9fa");
    oval(c, s.x - s.rx * 0.18, s.y - s.ry * 0.28, s.rx * 0.6, s.ry * 0.5, "#eef2ff");
  }
}

function paintLake(c: C2D, v: ValleyCfg, b: Box) {
  if (!near(b, v.cx, v.cy, v.lakeR + 60)) return;
  dot(c, v.cx, v.cy, v.lakeR + 26, "#dfe5ff");
  const g = c.createRadialGradient(v.cx, v.cy, v.islandR, v.cx, v.cy, v.lakeR);
  g.addColorStop(0, "#7fc4ea");
  g.addColorStop(0.55, "#4f8fd0");
  g.addColorStop(1, "#5a6fc4");
  dot(c, v.cx, v.cy, v.lakeR, "#5a6fc4");
  c.fillStyle = g;
  c.beginPath();
  c.arc(v.cx, v.cy, v.lakeR, 0, TAU);
  c.fill();
  const rnd = seeded(53);
  c.lineCap = "round";
  for (let i = 0; i < 170; i++) {
    const a = rnd() * TAU;
    const dist = v.islandR + rnd() * (v.lakeR - v.islandR);
    const x = v.cx + Math.cos(a) * dist;
    const y = v.cy + Math.sin(a) * dist;
    const len = 26 + rnd() * 80;
    const tilt = rnd() < 0.7 ? -0.6 : 0.9 + rnd();
    if (!near(b, x, y, len)) continue;
    c.strokeStyle = `rgba(230,248,255,${0.12 + rnd() * 0.3})`;
    c.lineWidth = 1.5 + rnd() * 4;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(tilt) * len * 0.5, y + Math.sin(tilt) * len * 0.5);
    c.lineTo(x + Math.cos(tilt + 0.3) * len, y + Math.sin(tilt + 0.3) * len);
    c.stroke();
  }
  // центральный остров
  dot(c, v.cx + 8, v.cy + 16, v.islandR + 6, "rgba(30,45,110,0.35)");
  dot(c, v.cx, v.cy, v.islandR + 4, "#eef1ff");
  dot(c, v.cx, v.cy, v.islandR - 24, "#cdd5f6");
  glow(c, v.cx, v.cy, v.islandR, "255,200,120", 0.45);
}

function paintBridges(c: C2D, v: ValleyCfg, d: Decor, b: Box) {
  const from = v.islandR - 40;
  const to = v.lakeR + 40;
  const w = v.bridgeHalf;
  for (let q = 0; q < 4; q++) {
    if (!near(b, v.cx + Math.cos((q * Math.PI) / 2) * ((from + to) / 2), v.cy + Math.sin((q * Math.PI) / 2) * ((from + to) / 2), (to - from) / 2 + w)) continue;
    c.save();
    c.translate(v.cx, v.cy);
    c.rotate((q * Math.PI) / 2);
    c.fillStyle = "rgba(25,35,90,0.35)";
    c.fillRect(from, -w + 16, to - from, w * 2);
    c.fillStyle = "#8a5a3c";
    c.fillRect(from, -w, to - from, w * 2);
    for (let x = from, i = 0; x < to; x += 34, i++) {
      c.fillStyle = i % 2 ? "#99663f" : "#a97549";
      c.fillRect(x + 2, -w + 10, 30, w * 2 - 20);
    }
    c.fillStyle = "#5d3a2a";
    c.fillRect(from, -w - 6, to - from, 16);
    c.fillRect(from, w - 10, to - from, 16);
    c.fillStyle = "#eef2ff";
    c.fillRect(from, -w - 9, to - from, 7);
    c.fillRect(from, w + 2, to - from, 7);
    c.restore();
  }
  for (const l of d.lamps) {
    if (!near(b, l.x, l.y, 90)) continue;
    glow(c, l.x, l.y, 90, "255,190,90", 0.4);
    dot(c, l.x, l.y, 11, "#3b2a3a");
    dot(c, l.x, l.y, 7, "#ffd98a");
  }
}

function paintHouse(c: C2D, x: number, y: number, r: number, variant: number) {
  const roof = ["#a8405c", "#5566b8", "#8d4a8f", "#b4573f", "#3f7f8c"][variant % 5];
  glow(c, x, y + r * 0.5, r * 2.1, "255,188,96", 0.5);
  oval(c, x + 14, y + r * 0.72, r * 1.15, r * 0.42, "rgba(50,45,120,0.35)");
  c.fillStyle = "#7a4a34";
  c.fillRect(x - r * 0.85, y - r * 0.15, r * 1.7, r * 0.95);
  c.fillStyle = "#5f3628";
  for (let i = 1; i < 4; i++) c.fillRect(x - r * 0.85, y - r * 0.15 + (r * 0.95 * i) / 4, r * 1.7, 4);
  // труба
  c.fillStyle = "#6b4050";
  c.fillRect(x + r * 0.35, y - r * 1.02, r * 0.24, r * 0.5);
  c.fillStyle = "#f3f5ff";
  c.fillRect(x + r * 0.32, y - r * 1.08, r * 0.3, r * 0.1);
  poly(c, [x - r * 1.08, y - r * 0.05, x, y - r * 1.02, x + r * 1.08, y - r * 0.05], roof);
  poly(c, [x - r * 1.08, y - r * 0.05, x, y - r * 1.02, x + r * 1.08, y - r * 0.05, x + r * 0.8, y - r * 0.12, x + r * 0.45, y - r * 0.02, x, y - r * 0.55, x - r * 0.45, y - r * 0.03, x - r * 0.8, y - r * 0.12], "#eef2ff");
  // окна и дверь
  for (const dx of [-0.55, 0.3]) {
    c.fillStyle = "#ffd56b";
    c.fillRect(x + r * dx, y + r * 0.1, r * 0.28, r * 0.3);
    c.fillStyle = "#6b3d2b";
    c.fillRect(x + r * (dx + 0.125), y + r * 0.1, r * 0.035, r * 0.3);
    c.fillRect(x + r * dx, y + r * 0.235, r * 0.28, r * 0.035);
  }
  c.fillStyle = "#4a2a22";
  c.fillRect(x - r * 0.14, y + r * 0.34, r * 0.28, r * 0.46);
  dot(c, x + r * 0.07, y + r * 0.57, 4, "#ffd56b");
}

function paintPeak(c: C2D, x: number, y: number, r: number) {
  oval(c, x + 20, y + r * 0.8, r * 1.6, r * 0.5, "rgba(45,45,110,0.35)");
  poly(c, [x - r * 1.5, y + r * 0.85, x - r * 0.55, y - r * 1.1, x - r * 0.1, y - r * 0.4, x + r * 0.45, y - r * 1.35, x + r * 1.5, y + r * 0.85], "#56609c");
  poly(c, [x - r * 0.85, y - r * 0.48, x - r * 0.55, y - r * 1.1, x - r * 0.22, y - r * 0.58, x - r * 0.52, y - r * 0.68], "#eef2ff");
  poly(c, [x + r * 0.08, y - r * 0.78, x + r * 0.45, y - r * 1.35, x + r * 0.84, y - r * 0.55, x + r * 0.5, y - r * 0.72, x + r * 0.3, y - r * 0.55], "#eef2ff");
  // замёрзший водопад
  poly(c, [x - r * 0.28, y - r * 0.6, x + r * 0.04, y - r * 0.6, x + r * 0.16, y + r * 0.82, x - r * 0.48, y + r * 0.82], "#8fd3f4");
  c.strokeStyle = "rgba(240,252,255,0.85)";
  c.lineWidth = 6;
  c.lineCap = "round";
  for (const k of [-0.3, -0.17, -0.04, 0.04]) {
    c.beginPath();
    c.moveTo(x + r * k * 0.7, y - r * 0.55);
    c.lineTo(x + r * k, y + r * 0.66);
    c.stroke();
  }
  oval(c, x - r * 0.16, y + r * 0.84, r * 0.55, r * 0.17, "#bfe6fb");
  // заснеженная пещера
  oval(c, x + r * 0.72, y + r * 0.6, r * 0.42, r * 0.34, "#eef2ff");
  oval(c, x + r * 0.72, y + r * 0.67, r * 0.3, r * 0.26, "#141936");
}

function paintRock(c: C2D, x: number, y: number, r: number) {
  oval(c, x + 12, y + r * 0.6, r * 1.15, r * 0.45, "rgba(45,45,110,0.35)");
  poly(c, [x - r * 1.05, y + r * 0.6, x - r * 0.7, y - r * 0.55, x - r * 0.05, y - r, x + r * 0.75, y - r * 0.5, x + r * 1.05, y + r * 0.6], "#5f679f");
  poly(c, [x - r * 0.05, y - r, x + r * 0.75, y - r * 0.5, x + r * 1.05, y + r * 0.6, x + r * 0.2, y + r * 0.6], "#474e86");
  poly(c, [x - r * 0.7, y - r * 0.55, x - r * 0.05, y - r, x + r * 0.75, y - r * 0.5, x + r * 0.25, y - r * 0.36, x - r * 0.1, y - r * 0.55, x - r * 0.4, y - r * 0.3], "#eef2ff");
}

function paintCrystal(c: C2D, x: number, y: number, s: number) {
  glow(c, x, y, s * 2.4, "110,220,255", 0.4);
  for (const [dx, h, w] of [
    [-0.55, 0.9, 0.3],
    [0.5, 1.05, 0.32],
    [0, 1.6, 0.42],
  ]) {
    const px = x + dx * s;
    poly(c, [px - w * s, y + s * 0.3, px - w * s * 0.6, y - h * s * 0.7, px, y - h * s, px + w * s * 0.6, y - h * s * 0.7, px + w * s, y + s * 0.3], "#6fd4f7");
    poly(c, [px, y - h * s, px + w * s * 0.6, y - h * s * 0.7, px + w * s, y + s * 0.3, px, y + s * 0.3], "#4aa6e6");
  }
}

function paintCampfire(c: C2D, x: number, y: number, r: number) {
  glow(c, x, y, r * 5, "255,160,70", 0.5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.6;
    const sx = x + Math.cos(a) * r * 2.6;
    const sy = y + Math.sin(a) * r * 2.6;
    oval(c, sx + 5, sy + 9, 25, 15, "rgba(50,40,100,0.3)");
    dot(c, sx, sy, 22, "#7a4f34");
    dot(c, sx, sy, 15, "#c99a66");
    dot(c, sx, sy, 7, "#a97a4e");
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    dot(c, x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, r * 0.24, "#696c94");
  }
  c.strokeStyle = "#5a3522";
  c.lineWidth = 12;
  c.lineCap = "round";
  for (const a of [0.5, -0.5]) {
    c.beginPath();
    c.moveTo(x - Math.cos(a) * r * 0.6, y - Math.sin(a) * r * 0.6);
    c.lineTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6);
    c.stroke();
  }
}

function paintSleigh(c: C2D, x: number, y: number, r: number) {
  oval(c, x + 8, y + r * 0.55, r * 1.2, r * 0.3, "rgba(50,40,110,0.3)");
  c.strokeStyle = "#e8b84a";
  c.lineWidth = 9;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x - r, y + r * 0.5);
  c.lineTo(x + r * 0.75, y + r * 0.5);
  c.quadraticCurveTo(x + r * 1.3, y + r * 0.45, x + r * 1.05, y);
  c.stroke();
  poly(c, [x - r * 0.95, y - r * 0.55, x - r * 0.65, y - r * 0.05, x + r * 0.35, y - r * 0.1, x + r * 0.75, y - r * 0.4, x + r * 0.85, y + r * 0.3, x - r * 0.8, y + r * 0.3], "#c13a4c");
  c.fillStyle = "#2f9e6f";
  c.fillRect(x - r * 0.45, y - r * 0.45, r * 0.4, r * 0.4);
  c.fillStyle = "#4a7fe0";
  c.fillRect(x, y - r * 0.38, r * 0.34, r * 0.34);
}

function paintSnowman(c: C2D, x: number, y: number, r: number) {
  oval(c, x + 8, y + r, r * 1.1, r * 0.35, "rgba(50,45,120,0.3)");
  dot(c, x, y + r * 0.35, r * 0.85, "#e9edff");
  dot(c, x, y - r * 0.6, r * 0.6, "#f6f8ff");
  dot(c, x - r * 0.2, y - r * 0.7, 3.5, "#1f2140");
  dot(c, x + r * 0.2, y - r * 0.7, 3.5, "#1f2140");
  poly(c, [x, y - r * 0.55, x + r * 0.6, y - r * 0.45, x, y - r * 0.4], "#ff8c1a");
  c.fillStyle = "#c13a4c";
  c.fillRect(x - r * 0.55, y - r * 0.2, r * 1.1, r * 0.2);
  c.fillStyle = "#2b2d52";
  c.fillRect(x - r * 0.4, y - r * 1.5, r * 0.8, r * 0.4);
  c.fillRect(x - r * 0.55, y - r * 1.15, r * 1.1, r * 0.12);
}

const TREE_TIERS = [
  { top: -370, bottom: -170, half: 112 },
  { top: -270, bottom: -55, half: 162 },
  { top: -165, bottom: 70, half: 210 },
];

/** Гирлянды главной ёлки (относительно центра острова): и статика, и мерцание. */
const TREE_LIGHTS: [number, number, string][] = (() => {
  const rnd = seeded(5);
  const colors = ["255,208,90", "255,100,110", "110,200,255", "150,255,160"];
  const out: [number, number, string][] = [];
  for (const t of TREE_TIERS) {
    for (let i = 0; i < 13; i++) {
      const k = i / 12;
      const x = (k - 0.5) * t.half * 1.6;
      const y = t.bottom - 20 - Math.abs(k - 0.5) * 8 - Math.sin(k * Math.PI) * 4 - (i % 2) * 30 - rnd() * 8;
      out.push([x, y, colors[(i + out.length) % colors.length]]);
    }
  }
  return out;
})();

function paintGreatTree(c: C2D, v: ValleyCfg, d: Decor, b: Box) {
  if (!near(b, v.cx, v.cy - 120, 320)) return;
  for (const g of d.gifts) {
    if (g.y >= v.cy + 110) continue;
    paintGift(c, g);
  }
  oval(c, v.cx + 30, v.cy + 100, 210, 66, "rgba(30,35,100,0.35)");
  c.fillStyle = "#5a3826";
  c.fillRect(v.cx - 30, v.cy + 40, 60, 80);
  for (let i = TREE_TIERS.length - 1; i >= 0; i--) {
    const t = TREE_TIERS[i];
    const top = v.cy + t.top;
    const bottom = v.cy + t.bottom;
    poly(c, [v.cx, top, v.cx + t.half, bottom, v.cx + t.half * 0.45, bottom - 18, v.cx, bottom + 10, v.cx - t.half * 0.45, bottom - 18, v.cx - t.half, bottom], ["#2f7560", "#286452", "#215546"][i]);
    poly(c, [v.cx, top, v.cx + t.half * 0.4, top + 74, v.cx + t.half * 0.14, top + 58, v.cx - t.half * 0.1, top + 82, v.cx - t.half * 0.4, top + 74], "#e9efff");
    c.strokeStyle = "rgba(255,214,120,0.8)";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(v.cx - t.half * 0.8, bottom - 42);
    c.quadraticCurveTo(v.cx, bottom + 4, v.cx + t.half * 0.8, bottom - 42);
    c.stroke();
  }
  for (const [x, y, rgb] of TREE_LIGHTS) dot(c, v.cx + x, v.cy + y, 8, `rgb(${rgb})`);
  const star: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2;
    const r = i % 2 ? 17 : 40;
    star.push(v.cx + Math.cos(a) * r, v.cy - 378 + Math.sin(a) * r);
  }
  glow(c, v.cx, v.cy - 378, 110, "255,220,120", 0.65);
  poly(c, star, "#ffd75e");
  for (const g of d.gifts) if (g.y >= v.cy + 110) paintGift(c, g);
}

function paintGift(c: C2D, g: Decor["gifts"][number]) {
  const { x, y, s } = g;
  oval(c, x + 5, y + s * 0.55, s * 0.75, s * 0.24, "rgba(40,35,100,0.3)");
  c.fillStyle = g.color;
  c.fillRect(x - s / 2, y - s / 2, s, s);
  c.fillStyle = "#fff3c4";
  c.fillRect(x - s * 0.08, y - s / 2, s * 0.16, s);
  c.fillRect(x - s / 2, y - s * 0.08, s, s * 0.16);
  dot(c, x - s * 0.14, y - s * 0.56, s * 0.14, "#fff3c4");
  dot(c, x + s * 0.14, y - s * 0.56, s * 0.14, "#fff3c4");
}

/** Вся неподвижная часть карты внутри прямоугольника `b` (мировые координаты). */
function paintStatic(c: C2D, v: ValleyCfg, world: number, b: Box) {
  const d = decorOf(v, world);
  paintSkyAndSurroundings(c, v, world, b);
  paintOuterForest(c, d, b);
  paintSnow(c, v, world, d, b);
  paintLake(c, v, b);
  paintBridges(c, v, d, b);
  for (const k of d.crystals) if (near(b, k.x, k.y, k.s * 3)) paintCrystal(c, k.x, k.y, k.s);
  v.obstacles.forEach(([x, y, r, kind], i) => {
    if (!near(b, x, y, r * 4 + 60)) return;
    if (kind === OB.house) paintHouse(c, x, y, r, i);
    else if (kind === OB.peak) paintPeak(c, x, y, r);
    else if (kind === OB.rock) paintRock(c, x, y, r);
    else if (kind === OB.fire) paintCampfire(c, x, y, r);
    else if (kind === OB.sleigh) paintSleigh(c, x, y, r);
    else if (kind === OB.snowman) paintSnowman(c, x, y, r);
  });
  paintGreatTree(c, v, d, b);
  // край долины: снежный вал
  c.strokeStyle = "rgba(236,240,255,0.9)";
  c.lineWidth = 18;
  c.strokeRect(-6, -6, world + 12, world + 12);
}

export interface ValleyView {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Кешированная статика под едой и овечками. `px` - пикселей канвы на единицу мира. */
export function drawValleyGround(ctx: C2D, v: ValleyCfg, world: number, view: ValleyView, px: number, lowFx: boolean) {
  if (tilesFor !== v) {
    tiles.clear();
    tilesFor = v;
  }
  const steps = lowFx ? [0.4, 0.6] : [0.5, 0.75, 1, 1.25];
  const res = steps.find((s) => s >= px) ?? steps[steps.length - 1];
  const first = (n: number) => Math.floor((Math.max(-MARGIN, n) + MARGIN) / TILE);
  const last = (n: number) => Math.floor((Math.min(world + MARGIN - 1, n) + MARGIN) / TILE);
  const size = Math.ceil(TILE * res);
  let shown = 0;
  for (let i = first(view.x0); i <= last(view.x1); i++) {
    for (let j = first(view.y0); j <= last(view.y1); j++) {
      const x = i * TILE - MARGIN;
      const y = j * TILE - MARGIN;
      const key = `${i}:${j}:${res}`;
      let tile = tiles.get(key);
      if (tile) tiles.delete(key);
      else {
        tile = makeCanvas(size, size);
        const c = tile.getContext("2d")!;
        c.scale(size / TILE, size / TILE);
        c.translate(-x, -y);
        paintStatic(c, v, world, { x0: x, y0: y, x1: x + TILE, y1: y + TILE });
      }
      tiles.set(key, tile);
      shown++;
      // нахлёст в 1 единицу прячет швы между тайлами
      ctx.drawImage(tile, x, y, TILE + 1, TILE + 1);
    }
  }
  const limit = Math.max(MAX_TILES, shown);
  for (const key of tiles.keys()) {
    if (tiles.size <= limit) break;
    tiles.delete(key);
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

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  at: number;
}

const PRINT_MS = 6000;
const PUFF_MS = 600;
const trails = new Map<number, { x: number; y: number; sx: number; sy: number; at: number; side: number }>();
const prints: Print[] = [];
const puffs: Puff[] = [];

export interface ValleyCell {
  id: number;
  x: number;
  y: number;
  mass: number;
}

type RadiusOf = (mass: number) => number;

function trackCells(v: ValleyCfg, cells: Iterable<ValleyCell>, radiusOf: RadiusOf, view: ValleyView, now: number, lowFx: boolean) {
  const maxPrints = lowFx ? 60 : 160;
  const maxPuffs = lowFx ? 0 : 40;
  for (const cell of cells) {
    if (cell.x < view.x0 - 100 || cell.x > view.x1 + 100 || cell.y < view.y0 - 100 || cell.y > view.y1 + 100) continue;
    const t = trails.get(cell.id);
    if (!t || now - t.at > 500) {
      trails.set(cell.id, { x: cell.x, y: cell.y, sx: cell.x, sy: cell.y, at: now, side: 1 });
      continue;
    }
    const dt = Math.max(1, now - t.at) / 1000;
    const vx = (cell.x - t.x) / dt;
    const vy = (cell.y - t.y) / dt;
    t.x = cell.x;
    t.y = cell.y;
    t.at = now;
    const step = Math.hypot(cell.x - t.sx, cell.y - t.sy);
    const r = radiusOf(cell.mass);
    if (step < Math.max(18, r * 0.55)) continue;
    const ice = valleyIciness(v, cell.x, cell.y) > 0.5;
    const angle = Math.atan2(cell.y - t.sy, cell.x - t.sx);
    t.sx = cell.x;
    t.sy = cell.y;
    t.side = -t.side;
    if (prints.length >= maxPrints) prints.shift();
    const off = r * 0.35 * t.side;
    prints.push({ x: cell.x - Math.sin(angle) * off, y: cell.y + Math.cos(angle) * off, angle, size: Math.min(r, 70), ice, at: now });
    if (Math.hypot(vx, vy) > 150 && puffs.length < maxPuffs) {
      puffs.push({ x: cell.x - Math.cos(angle) * r * 0.8, y: cell.y - Math.sin(angle) * r * 0.8, vx: -vx * 0.2 + (t.side * vy) / 8, vy: -vy * 0.2 - (t.side * vx) / 8, at: now });
    }
  }
}

function drawTrails(ctx: C2D, now: number) {
  while (prints.length && now - prints[0].at > PRINT_MS) prints.shift();
  while (puffs.length && now - puffs[0].at > PUFF_MS) puffs.shift();
  ctx.lineCap = "round";
  for (const p of prints) {
    ctx.globalAlpha = 1 - (now - p.at) / PRINT_MS;
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    if (p.ice) {
      // на льду - светлый росчерк вдоль движения
      ctx.strokeStyle = "rgba(235,250,255,0.75)";
      ctx.lineWidth = Math.max(2, p.size * 0.08);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - cos * p.size * 0.9, p.y - sin * p.size * 0.9);
      ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(92,100,170,0.38)";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(p.x - sin * p.size * 0.09 * side, p.y + cos * p.size * 0.09 * side, p.size * 0.16, p.size * 0.075, p.angle, 0, TAU);
        ctx.fill();
      }
    }
  }
  for (const p of puffs) {
    const k = (now - p.at) / PUFF_MS;
    ctx.globalAlpha = 1 - k;
    dot(ctx, p.x + (p.vx * k * PUFF_MS) / 1000, p.y + (p.vy * k * PUFF_MS) / 1000, 3 + k * 4, "#f4f7ff");
  }
  ctx.globalAlpha = 1;
}

// ---------- живые эффекты (под овечками) ----------

/** `time` - секунды, `now` - мс. */
export function drawValleyLive(ctx: C2D, v: ValleyCfg, world: number, view: ValleyView, cells: Iterable<ValleyCell>, radiusOf: RadiusOf, time: number, now: number, lowFx: boolean, reduce: boolean) {
  const d = decorOf(v, world);
  const b = view;
  const t = reduce ? 0 : time;
  trackCells(v, cells, radiusOf, view, now, lowFx);
  drawTrails(ctx, now);

  // ёлки качаются
  const fir = firSprite();
  for (const f of d.firs) {
    const size = f.s * 2.2;
    if (!near(b, f.x, f.y - size / 2, size)) continue;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(Math.sin(t * 1.1 + f.phase) * 0.025);
    ctx.drawImage(fir, -size / 2, -size * 0.92, size, size);
    ctx.restore();
  }
  // гирлянды и звезда главной ёлки
  if (near(b, v.cx, v.cy - 140, 300)) {
    TREE_LIGHTS.forEach(([x, y, rgb], i) => drawHalo(ctx, v.cx + x, v.cy + y, 22, rgb, 0.45 + 0.45 * Math.sin(t * 2.4 + i * 1.7)));
    drawHalo(ctx, v.cx, v.cy - 378, 90, "255,225,130", 0.45 + 0.2 * Math.sin(t * 1.6));
  }
  d.lamps.forEach((l, i) => {
    if (near(b, l.x, l.y, 40)) drawHalo(ctx, l.x, l.y, 34, "255,200,110", 0.55 + 0.2 * Math.sin(t * 1.8 + i));
  });
  // кристаллы и водопад мерцают
  for (const k of d.crystals) {
    if (!near(b, k.x, k.y, k.s * 3)) continue;
    const a = Math.max(0, Math.sin(t * 1.5 + k.phase));
    drawHalo(ctx, k.x, k.y - k.s, k.s * 1.6, "150,235,255", a * 0.8);
  }
  v.obstacles.forEach(([x, y, r, kind], i) => {
    if (!near(b, x, y, r * 4)) return;
    if (kind === OB.peak) {
      for (let n = 0; n < 6; n++) {
        const a = Math.max(0, Math.sin(t * 2 + n * 2.1));
        drawHalo(ctx, x - r * 0.25 + Math.sin(n * 4.7) * r * 0.2, y - r * 0.45 + n * r * 0.22, 26, "230,250,255", a);
      }
    } else if (kind === OB.house) {
      drawHalo(ctx, x, y + r * 0.3, r * 1.1, "255,196,100", 0.16 + 0.06 * Math.sin(t * 1.3 + i));
      if (lowFx) return;
      // дым из трубы
      for (let n = 0; n < 4; n++) {
        const k = (t * 0.22 + n / 4 + i * 0.13) % 1;
        ctx.globalAlpha = (1 - k) * 0.45;
        dot(ctx, x + r * 0.47 + Math.sin(k * 5 + i) * 14 + k * 34, y - r * 1.1 - k * 130, 9 + k * 22, "#dfe3f5");
      }
      ctx.globalAlpha = 1;
    } else if (kind === OB.fire) {
      drawHalo(ctx, x, y, r * 3.2, "255,150,60", 0.4 + 0.12 * Math.sin(t * 9) * Math.sin(t * 5.3));
      for (let n = 0; n < 4; n++) {
        const h = r * (0.75 + 0.3 * Math.sin(t * 8 + n * 1.9));
        const fx = x + (n - 1.5) * r * 0.22;
        const hh = n === 0 || n === 3 ? h * 0.65 : h;
        poly(ctx, [fx - r * 0.22, y + 8, fx + Math.sin(t * 6 + n) * 7, y - hh, fx + r * 0.22, y + 8], n % 2 ? "#ffd45e" : "#ff8a3c");
      }
      for (let n = 0; n < 5; n++) {
        const k = (t * 0.6 + n / 5) % 1;
        ctx.globalAlpha = 1 - k;
        dot(ctx, x + Math.sin(n * 3 + t * 2) * r * 0.5, y - r - k * 90, 3, "#ffd45e");
      }
      ctx.globalAlpha = 1;
    }
  });
  // мерцание звёзд над горами
  if (view.y0 < -200) {
    const rnd = seeded(211);
    for (let i = 0; i < 40; i++) {
      const x = -MARGIN + rnd() * (world + MARGIN * 2);
      const y = -MARGIN + rnd() * 360;
      if (near(b, x, y, 10)) drawHalo(ctx, x, y, 10, "255,255,245", Math.max(0, Math.sin(t * 1.7 + i * 2.3)));
    }
  }
}

// ---------- небо и снегопад (в координатах экрана) ----------

function auroraSprite(): HTMLCanvasElement {
  return cached("aurora", 512, 128, (c) => {
    for (let x = 0; x < 512; x += 4) {
      const wave = Math.sin(x / 61) * 18 + Math.sin(x / 23) * 7;
      const hue = 150 + 90 * (0.5 + 0.5 * Math.sin(x / 97));
      const g = c.createLinearGradient(0, 14 + wave, 0, 104 + wave);
      g.addColorStop(0, `hsla(${hue},90%,65%,0)`);
      g.addColorStop(0.35, `hsla(${hue},90%,65%,0.85)`);
      g.addColorStop(1, `hsla(${hue + 50},90%,60%,0)`);
      c.fillStyle = g;
      c.fillRect(x, 14 + wave, 4, 90);
    }
  });
}

export function drawValleySky(ctx: C2D, W: number, H: number, time: number, lowFx: boolean, reduce: boolean) {
  const t = reduce ? 0 : time;
  if (!lowFx) {
    // лёгкий отсвет сияния по верху экрана: не мешает видеть игру
    ctx.globalAlpha = 0.16 + 0.04 * Math.sin(t * 0.4);
    const w = W * 1.3;
    ctx.drawImage(auroraSprite(), -W * 0.15 + Math.sin(t * 0.12) * W * 0.12, -H * 0.04, w, H * 0.24);
    ctx.globalAlpha = 1;
  }
  if (reduce) return;
  const count = Math.min(lowFx ? 35 : 90, Math.round((W * H) / 9000));
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const depth = 1 + (i % 3);
    const x = (((i * 137.5 + Math.sin(time * 0.6 + i) * 18 * depth) % W) + W) % W;
    const y = ((i * 71.3 + time * (16 + depth * 13)) % (H + 20)) - 10;
    const r = 0.8 + depth * 0.6;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
}

// ---------- миникарта и картинка для карточки ----------

export function drawValleyMinimap(ctx: C2D, v: ValleyCfg, size: number, world: number) {
  const k = size / world;
  dot(ctx, v.cx * k, v.cy * k, v.lakeR * k, "rgba(90,140,220,0.75)");
  ctx.fillStyle = "rgba(170,125,90,0.9)";
  ctx.fillRect((v.cx - v.lakeR) * k, (v.cy - v.bridgeHalf) * k, v.lakeR * 2 * k, v.bridgeHalf * 2 * k);
  ctx.fillRect((v.cx - v.bridgeHalf) * k, (v.cy - v.lakeR) * k, v.bridgeHalf * 2 * k, v.lakeR * 2 * k);
  dot(ctx, v.cx * k, v.cy * k, v.islandR * k, "rgba(235,240,255,0.95)");
  for (const [x, y, r, kind] of v.obstacles) {
    const color = kind === OB.tree ? "#2f7560" : kind === OB.house ? "#c5566e" : kind === OB.fire ? "#ff9a40" : "#59619c";
    dot(ctx, x * k, y * k, Math.max(1.5, r * k), color);
  }
}

/** Геометрия по умолчанию - только для картинки карточки (в игре она приходит с сервера в welcome.valley). */
export const VALLEY_PREVIEW: ValleyCfg = {
  cx: 1700,
  cy: 1700,
  islandR: 380,
  lakeR: 840,
  bridgeHalf: 130,
  edge: 70,
  snowRate: 16,
  iceAccel: 3.2,
  iceBrake: 1.7,
  pushCap: 80,
  pushK: 0.7,
  obstacles: [
    [1700, 1700, 120, 0],
    [520, 520, 110, 1],
    [900, 380, 100, 1],
    [1300, 300, 100, 1],
    [400, 930, 100, 1],
    [860, 800, 105, 1],
    [3120, 280, 230, 2],
    [2440, 330, 90, 3],
    [2760, 640, 80, 3],
    [3090, 900, 110, 3],
    [720, 2720, 55, 4],
    [1230, 3060, 70, 5],
    [990, 1110, 38, 6],
    [2430, 2300, 38, 6],
    [540, 2230, 38, 6],
  ],
  forest: { x: 2720, y: 2720, r: 560 },
};

/** Настоящая картинка карты (тем же рисовальщиком, что и в игре): вся долина с горизонтом. */
export function paintValleyPreview(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const v = VALLEY_PREVIEW;
  const world = 3400;
  const view = { x0: -100, y0: -560, x1: world + 100, y1: world + 100 };
  const scale = Math.max(canvas.width / (view.x1 - view.x0), canvas.height / (view.y1 - view.y0));
  c.save();
  c.scale(scale, scale);
  c.translate(-view.x0, -view.y0);
  paintStatic(c, v, world, view);
  const fir = firSprite();
  for (const f of decorOf(v, world).firs) c.drawImage(fir, f.x - f.s * 1.1, f.y - f.s * 2, f.s * 2.2, f.s * 2.2);
  c.restore();
}
