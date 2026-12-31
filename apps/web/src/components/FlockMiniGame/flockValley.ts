/**
 * «Рождественская история»: физика льда (зеркало backend/src/flock/flock.valley.ts) и вся графика карты.
 * Объекты - спрайты из атласа public/images/flock/valley (загружается только на этой карте). Статика (снег, озеро,
 * мосты, дома, скалы, ёлки) один раз рисуется в тайлы и кешируется; каждый кадр - только свет, дым, качающиеся ели,
 * следы и частицы в видимой области. Ничего из декора по сети не передаётся.
 */

export const VALLEY_MAP_ID = 16;

const OB = { tree: 0, houseBig: 1, waterfall: 2, rock: 3, fire: 4, sled: 5, snowman: 6, houseMid: 7, houseSmall: 8, cave: 9, tent: 10, sign: 11, gifts: 12 } as const;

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

/** Внешний берег озера в направлении `a`: четыре лепестка по сторонам света. */
export function valleyShoreR(v: Pick<ValleyCfg, "lakeR">, a: number): number {
  return v.lakeR * (0.86 + 0.14 * Math.cos(4 * a));
}

export function valleyIciness(v: ValleyCfg, x: number, y: number): number {
  const dx = x - v.cx;
  const dy = y - v.cy;
  const d = Math.hypot(dx, dy);
  const ring = Math.min(d - v.islandR, valleyShoreR(v, Math.atan2(dy, dx)) - d);
  // мосты идут по диагоналям, там же озеро уже всего
  const bridge = Math.min(Math.abs(dx - dy), Math.abs(dx + dy)) * Math.SQRT1_2 - v.bridgeHalf;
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

// ---------- атлас спрайтов ----------

const ASSETS = "/images/flock/valley";

/** [x, y, ширина, высота] в atlas.webp. */
const SPRITES = {
  tree: [0, 0, 548, 634],
  waterfall: [550, 0, 492, 476],
  houseBig: [1044, 0, 500, 412],
  fir3: [1546, 0, 274, 380],
  fir4: [0, 636, 266, 344],
  fir2: [268, 636, 268, 338],
  bridgeSE: [538, 636, 438, 336],
  fir5: [978, 636, 240, 334],
  bridgeSW: [1220, 636, 434, 330],
  cave: [0, 982, 406, 328],
  fir1: [408, 982, 248, 320],
  tent: [658, 982, 356, 320],
  fence2: [1016, 982, 366, 320],
  bridgeNE: [1384, 982, 420, 320],
  cliff: [0, 1312, 256, 318],
  banner: [258, 1312, 166, 314],
  bridgeNW: [426, 1312, 414, 308],
  houseMid: [842, 1312, 340, 302],
  fence1: [1184, 1312, 256, 292],
  sign: [1442, 1312, 204, 286],
  campfire: [1648, 1312, 274, 248],
  gifts: [0, 1632, 196, 244],
  houseSmall: [198, 1632, 246, 238],
  lantern: [446, 1632, 94, 220],
  rock3: [542, 1632, 264, 218],
  snowman: [808, 1632, 134, 208],
  rock1: [944, 1632, 190, 176],
  rock2: [1136, 1632, 220, 170],
  cliffTop: [1358, 1632, 276, 168],
  crystal2: [1636, 1632, 136, 168],
  barrels: [1774, 1632, 154, 166],
  crystal1: [0, 1878, 192, 158],
  sled: [194, 1878, 196, 150],
  logB: [392, 1878, 176, 144],
  holly: [570, 1878, 180, 134],
  ginger: [752, 1878, 128, 132],
  berries: [882, 1878, 184, 132],
  logA: [1068, 1878, 160, 130],
  star: [1230, 1878, 134, 130],
  cane: [1366, 1878, 98, 128],
  mandarin: [1466, 1878, 138, 114],
  stump: [1606, 1878, 130, 108],
} as const;

type SpriteName = keyof typeof SPRITES;

/** Единиц мира на пиксель атласа. */
const SCALE = 0.92;

let atlas: HTMLImageElement | null = null;
const waiting = new Set<() => void>();

function loadImage(src: string): HTMLImageElement {
  const img = new Image();
  img.onload = () => {
    // появилась картинка - тайлы, нарисованные без неё, перерисовываем
    tiles.clear();
    waiting.forEach((done) => done());
  };
  img.src = src;
  return img;
}

function assetsReady(): boolean {
  atlas ??= loadImage(`${ASSETS}/atlas.webp`);
  return atlas.complete && atlas.naturalWidth > 0;
}

/** Спрайт с точкой опоры: (ax, ay) - доля ширины и высоты, попадающая в (x, y). */
function draw(c: C2D, name: SpriteName, x: number, y: number, scale = 1, ax = 0.5, ay = 0.5, flip = false) {
  if (!atlas?.complete || !atlas.naturalWidth) return;
  const [sx, sy, sw, sh] = SPRITES[name];
  const w = sw * SCALE * scale;
  const h = sh * SCALE * scale;
  if (!flip) {
    c.drawImage(atlas, sx, sy, sw, sh, x - w * ax, y - h * ay, w, h);
    return;
  }
  c.save();
  c.translate(x, y);
  c.scale(-1, 1);
  c.drawImage(atlas, sx, sy, sw, sh, -w * ax, -h * ay, w, h);
  c.restore();
}

/** Как спрайт стоит на препятствии: масштаб и точка опоры (основание объекта). */
const PLACE: Record<number, { s: SpriteName; k: number; ax: number; ay: number }> = {
  [OB.tree]: { s: "tree", k: 1.02, ax: 0.51, ay: 0.77 },
  [OB.houseBig]: { s: "houseBig", k: 1.08, ax: 0.52, ay: 0.66 },
  [OB.houseMid]: { s: "houseMid", k: 1.12, ax: 0.5, ay: 0.66 },
  [OB.houseSmall]: { s: "houseSmall", k: 1.15, ax: 0.5, ay: 0.64 },
  [OB.waterfall]: { s: "waterfall", k: 1.25, ax: 0.55, ay: 0.55 },
  [OB.cave]: { s: "cave", k: 1.15, ax: 0.5, ay: 0.6 },
  [OB.rock]: { s: "rock3", k: 0.9, ax: 0.5, ay: 0.62 },
  [OB.fire]: { s: "campfire", k: 0.92, ax: 0.5, ay: 0.62 },
  [OB.sled]: { s: "sled", k: 1.05, ax: 0.5, ay: 0.55 },
  [OB.snowman]: { s: "snowman", k: 0.95, ax: 0.5, ay: 0.82 },
  [OB.tent]: { s: "tent", k: 1.05, ax: 0.5, ay: 0.66 },
  [OB.sign]: { s: "sign", k: 0.95, ax: 0.5, ay: 0.82 },
  [OB.gifts]: { s: "gifts", k: 0.95, ax: 0.5, ay: 0.7 },
};

const FIRS: SpriteName[] = ["fir1", "fir2", "fir4", "fir5", "fir3"];

// ---------- расклад декора (сид фиксирован) ----------

interface Item {
  s: SpriteName;
  x: number;
  y: number;
  k: number;
  flip?: boolean;
}

interface Decor {
  /** Неподвижный декор, отсортирован по y основания. */
  items: Item[];
  /** Качающиеся ели. */
  firs: (Item & { phase: number })[];
  blobs: { x: number; y: number; rx: number; ry: number; light: boolean }[];
}

let decorFor: { cfg: ValleyCfg; world: number; decor: Decor } | null = null;

function decorOf(v: ValleyCfg, world: number): Decor {
  if (decorFor && decorFor.cfg === v && decorFor.world === world) return decorFor.decor;
  const rnd = seeded(1225);
  const onDiagonal = (x: number, y: number) => Math.min(Math.abs(x - v.cx - (y - v.cy)), Math.abs(x - v.cx + (y - v.cy))) * Math.SQRT1_2 < v.bridgeHalf + 170;
  const free = (x: number, y: number, pad: number) => {
    const d = Math.hypot(x - v.cx, y - v.cy);
    return d > valleyShoreR(v, Math.atan2(y - v.cy, x - v.cx)) + pad && !v.obstacles.some(([ox, oy, or]) => Math.hypot(x - ox, y - oy) < or + pad);
  };

  const items: Item[] = [
    // деревня: забор, фонари, бочки, знамя
    { s: "fence1", x: 250, y: 1260, k: 1 },
    { s: "banner", x: 150, y: 1390, k: 1.1 },
    { s: "lantern", x: 1230, y: 420, k: 1.1 },
    { s: "lantern", x: 990, y: 830, k: 1 },
    { s: "barrels", x: 780, y: 640, k: 0.9 },
    { s: "gifts", x: 300, y: 760, k: 0.75 },
    { s: "holly", x: 620, y: 1330, k: 1 },
    // стоянка у костра
    { s: "logA", x: 930, y: 2640, k: 1 },
    { s: "logB", x: 620, y: 2920, k: 1 },
    { s: "stump", x: 940, y: 2880, k: 1 },
    { s: "barrels", x: 650, y: 2500, k: 0.95 },
    { s: "banner", x: 3240, y: 1420, k: 1.1, flip: true },
    { s: "lantern", x: 2700, y: 980, k: 1 },
    // ограды с юга и востока
    { s: "fence2", x: 1420, y: 3240, k: 1 },
    { s: "fence2", x: 2120, y: 3230, k: 1, flip: true },
    { s: "fence1", x: 3050, y: 2300, k: 0.95 },
    // кристаллы
    { s: "crystal2", x: 1880, y: 170, k: 1.3 },
    { s: "crystal1", x: 1010, y: 3280, k: 1.25 },
    { s: "crystal1", x: 2560, y: 3270, k: 1.25 },
    { s: "crystal2", x: 3280, y: 760, k: 1.2 },
    { s: "crystal2", x: 2480, y: 560, k: 0.9 },
    // остролист на площади вокруг озера
    { s: "holly", x: 1700, y: 560, k: 0.9 },
    { s: "holly", x: 2850, y: 1900, k: 0.9 },
  ];

  // горы по краю долины: скалы внахлёст, за ними лес
  // только скалы с целым контуром (обрезанные краем рисунка дают прямые грани)
  const rocks: SpriteName[] = ["rock1", "rock3", "cliffTop", "rock3", "rock1"];
  let n = 0;
  for (let t = -120; t < world + 200; t += 175) {
    for (const [x, y] of [
      [t, -40],
      [t, world + 70],
      [-60, t],
      [world + 60, t],
    ]) {
      const s = rocks[n++ % rocks.length];
      items.push({ s, x: x + (rnd() - 0.5) * 60, y: y + (rnd() - 0.5) * 60, k: 1.25 + rnd() * 0.45, flip: rnd() < 0.5 });
    }
  }
  for (let i = 0; i < 520; i++) {
    const x = -640 + rnd() * (world + 1280);
    const y = -600 + rnd() * (world + 1240);
    if (x > -130 && x < world + 130 && y > -130 && y < world + 150) continue;
    const rock = rnd() < 0.35;
    items.push({ s: rock ? rocks[i % rocks.length] : FIRS[i % FIRS.length], x, y, k: (rock ? 1.3 : 0.95) + rnd() * 0.4, flip: rnd() < 0.5 });
  }

  const firs: Decor["firs"] = [];
  const addFir = (x: number, y: number, k: number) => {
    if (x < 40 || y < 120 || x > world - 40 || y > world - 40 || !free(x, y, 90)) return;
    // у въездов на мосты елей нет
    if (onDiagonal(x, y) && Math.hypot(x - v.cx, y - v.cy) < v.lakeR + 260) return;
    if (firs.some((f) => Math.hypot(f.x - x, f.y - y) < 190) || items.some((f) => Math.hypot(f.x - x, f.y - y) < 170)) return;
    firs.push({ s: FIRS[firs.length % FIRS.length], x, y, k, phase: rnd() * TAU });
  };
  // ели рощами: лес на юго-востоке густой, в остальных зонах - по несколько
  for (let i = 0; i < 260; i++) {
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * v.forest.r * 1.15;
    addFir(v.forest.x + Math.cos(a) * d, v.forest.y + Math.sin(a) * d, 0.8 + rnd() * 0.45);
  }
  for (const [x, y] of [
    [180, 200],
    [170, 640],
    [1620, 180],
    [2020, 300],
    [2650, 520],
    [3200, 1650],
    [3230, 1880],
    [180, 1750],
    [200, 2150],
    [240, 3180],
    [1150, 2820],
    [1500, 2900],
    [2050, 2930],
    [760, 180],
  ]) {
    addFir(x, y, 1 + rnd() * 0.2);
    addFir(x + 170, y + 90, 0.75 + rnd() * 0.15);
  }
  firs.sort((a, b) => a.y - b.y);
  items.sort((a, b) => a.y - b.y);

  const blobs: Decor["blobs"] = [];
  for (let i = 0; i < 420; i++) {
    const light = rnd() < 0.55;
    blobs.push({ x: rnd() * (world + 600) - 300, y: rnd() * (world + 600) - 300, rx: 50 + rnd() * 150, ry: 26 + rnd() * 70, light });
  }
  const decor = { items, firs, blobs };
  decorFor = { cfg: v, world, decor };
  return decor;
}

// ---------- еда ----------

const FOOD_SPRITE: (SpriteName | null)[] = ["mandarin", "ginger", "cane", "berries", null, "star"];
const foodCache = new Map<number, HTMLCanvasElement>();

/** Праздничная еда: мандарины, пряник, леденец, зимние ягоды, конфета, печенье-звезда. */
export function valleyFoodSprite(variant: number): HTMLCanvasElement {
  const hit = foodCache.get(variant);
  if (hit) return hit;
  const cv = makeCanvas(96, 96);
  const c = cv.getContext("2d")!;
  const ready = assetsReady();
  const name = FOOD_SPRITE[variant];
  glow(c, 48, 52, 44, "255,248,225", 0.7);
  if (ready && name) {
    const [sx, sy, sw, sh] = SPRITES[name];
    const k = 88 / Math.max(sw, sh);
    c.drawImage(atlas!, sx, sy, sw, sh, 48 - (sw * k) / 2, 48 - (sh * k) / 2, sw * k, sh * k);
  } else {
    // конфета в обёртке (на референсе её нет) и временная заглушка, пока атлас грузится
    c.translate(48, 48);
    c.strokeStyle = "#5a2a4a";
    c.lineWidth = 4;
    c.lineJoin = "round";
    for (const side of [-1, 1]) {
      c.fillStyle = "#ff6d8a";
      c.beginPath();
      c.moveTo(side * 18, 0);
      c.lineTo(side * 40, -18);
      c.lineTo(side * 40, 18);
      c.closePath();
      c.fill();
      c.stroke();
    }
    const g = c.createRadialGradient(-7, -9, 2, 0, 0, 24);
    g.addColorStop(0, "#ffd0da");
    g.addColorStop(0.45, "#f04468");
    g.addColorStop(1, "#b81f48");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 22, 0, TAU);
    c.fill();
    c.stroke();
    c.strokeStyle = "#fff";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, 12, -0.7, 1.9);
    c.stroke();
  }
  if (ready) foodCache.set(variant, cv);
  return cv;
}

/** Ель-укрытие (кусты этой карты): крона радиуса `r` с центром в (x, y). false - атлас ещё не загружен. */
export function drawValleyBush(ctx: C2D, x: number, y: number, r: number, id: number): boolean {
  if (!assetsReady()) return false;
  const name = FIRS[id % 3];
  const [, , sw] = SPRITES[name];
  draw(ctx, name, x, y, (r * 2.6) / (sw * SCALE), 0.5, 0.56);
  return true;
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
  foodCache.clear();
  // картинку отпускаем, только если карта рисовалась: её может ждать карточка в справке
  if (tilesFor) atlas = null;
  tilesFor = null;
  decorFor = null;
  halos.clear();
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

/** Контур берега: клевер с лёгкой неровностью. */
function shorePath(c: C2D, v: ValleyCfg, grow: number) {
  c.beginPath();
  for (let i = 0; i <= 144; i++) {
    const a = (i / 144) * TAU;
    const r = valleyShoreR(v, a) + grow + Math.sin(a * 17) * 9 + Math.sin(a * 7 + 2) * 7;
    const x = v.cx + Math.cos(a) * r;
    const y = v.cy + Math.sin(a) * r;
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
}

function islandPath(c: C2D, v: ValleyCfg, grow: number) {
  c.beginPath();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * TAU;
    const r = v.islandR + grow + Math.sin(a * 9) * 12 + Math.sin(a * 4 + 1) * 8;
    const x = v.cx + Math.cos(a) * r;
    const y = v.cy + Math.sin(a) * r;
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
}

function paintSnow(c: C2D, v: ValleyCfg, world: number, d: Decor, b: Box) {
  c.fillStyle = "#c3c8fa";
  c.fillRect(b.x0 - 2, b.y0 - 2, b.x1 - b.x0 + 4, b.y1 - b.y0 + 4);
  // мягкие голубые тени и светлые наносы
  for (const s of d.blobs) {
    if (!near(b, s.x, s.y, s.rx)) continue;
    c.save();
    c.translate(s.x, s.y);
    c.scale(1, s.ry / s.rx);
    glow(c, 0, 0, s.rx, s.light ? "226,228,255" : "150,154,226", s.light ? 0.75 : 0.34);
    c.restore();
  }
  // естественные наносы: вытянутые гребни со светлым верхом и мягкой голубой тенью
  const hill = seeded(311);
  for (let i = 0; i < 70; i++) {
    const x = hill() * world;
    const y = hill() * world;
    const rx = 90 + hill() * 130;
    const tilt = (hill() - 0.5) * 0.5;
    if (!near(b, x, y, rx * 1.3)) continue;
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.scale(1, 0.3);
    glow(c, rx * 0.08, rx * 0.5, rx, "134,138,220", 0.42);
    glow(c, -rx * 0.06, -rx * 0.14, rx * 0.86, "236,238,255", 0.85);
    c.restore();
  }
  const rnd = seeded(99);
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * world;
    const y = rnd() * world;
    const r = 1.2 + rnd() * 2.6;
    if (near(b, x, y, r)) dot(c, x, y, r, "rgba(255,255,255,0.75)");
  }
}

/** Лёд: глубина пятнами и сеть тонких светлых трещин, как на референсе (сид фиксирован - тайлы стыкуются). */
function paintIce(c: C2D, v: ValleyCfg, b: Box) {
  const rnd = seeded(53);
  const step = 150;
  const from = -v.lakeR - step;
  const n = Math.ceil((v.lakeR * 2 + step * 2) / step);
  const points: [number, number][][] = [];
  for (let i = 0; i <= n; i++) {
    points.push([]);
    for (let j = 0; j <= n; j++) points[i].push([v.cx + from + i * step + (rnd() - 0.5) * 120, v.cy + from + j * step + (rnd() - 0.5) * 120]);
  }
  for (let i = 0; i < 70; i++) {
    const x = v.cx + (rnd() - 0.5) * v.lakeR * 2;
    const y = v.cy + (rnd() - 0.5) * v.lakeR * 2;
    const r = 60 + rnd() * 130;
    const light = rnd() < 0.5;
    if (near(b, x, y, r)) glow(c, x, y, r, light ? "142,206,246" : "42,96,170", light ? 0.42 : 0.36);
  }
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const [x, y] = points[i][j];
      for (const [nx, ny] of [points[i + 1][j], points[i][j + 1]]) {
        const keep = rnd();
        const bend = rnd();
        if (keep < 0.28 || !near(b, x, y, step * 1.6)) continue;
        c.strokeStyle = `rgba(190,232,255,${0.16 + keep * 0.22})`;
        c.lineWidth = 1.5 + bend * 2.5;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo((x + nx) / 2 + (bend - 0.5) * 50, (y + ny) / 2 + (keep - 0.6) * 50, nx, ny);
        c.stroke();
      }
    }
  }
}

/** Снежная льдинка-островок на озере. */
function paintFloe(c: C2D, x: number, y: number, r: number) {
  oval(c, x, y + r * 0.3, r * 1.1, r * 0.66, "rgba(30,62,130,0.35)");
  oval(c, x, y + r * 0.14, r, r * 0.6, "#9397da");
  oval(c, x, y, r, r * 0.58, "#dadcff");
  oval(c, x - r * 0.15, y - r * 0.1, r * 0.65, r * 0.34, "#edeeff");
}

function paintLake(c: C2D, v: ValleyCfg, b: Box) {
  if (!near(b, v.cx, v.cy, v.lakeR + 90)) return;
  c.lineJoin = "round";
  // снежный бортик вокруг озера, как на референсе
  shorePath(c, v, 30);
  c.fillStyle = "#dadcff";
  c.fill();
  c.save();
  c.translate(0, 16);
  shorePath(c, v, 6);
  c.fillStyle = "#8f93d6";
  c.fill();
  c.restore();
  shorePath(c, v, 0);
  c.fillStyle = "#528dcb";
  c.fill();
  c.save();
  shorePath(c, v, 0);
  c.clip();
  paintIce(c, v, b);
  // тень под бортиком и свет в середине
  c.strokeStyle = "rgba(24,52,128,0.34)";
  c.lineWidth = 58;
  shorePath(c, v, 0);
  c.stroke();
  c.strokeStyle = "rgba(196,232,255,0.7)";
  c.lineWidth = 9;
  shorePath(c, v, -20);
  c.stroke();
  glow(c, v.cx, v.cy, v.lakeR, "150,214,255", 0.22);
  c.restore();
  paintFloe(c, v.cx + v.lakeR * 0.76, v.cy + 40, 62);
  paintFloe(c, v.cx - v.lakeR * 0.72, v.cy - 120, 40);
  // остров
  c.save();
  c.translate(0, 26);
  islandPath(c, v, 10);
  c.fillStyle = "#3a67a8";
  c.fill();
  c.restore();
  c.save();
  c.translate(0, 12);
  islandPath(c, v, 6);
  c.fillStyle = "#9397da";
  c.fill();
  c.restore();
  islandPath(c, v, 4);
  c.fillStyle = "#dadcff";
  c.fill();
  islandPath(c, v, -30);
  c.fillStyle = "#c6caf9";
  c.fill();
  glow(c, v.cx, v.cy + 40, v.islandR, "255,214,160", 0.6);
}

const BRIDGES: { s: SpriteName; dx: number; dy: number }[] = [
  { s: "bridgeNW", dx: -1, dy: -1 },
  { s: "bridgeNE", dx: 1, dy: -1 },
  { s: "bridgeSW", dx: -1, dy: 1 },
  { s: "bridgeSE", dx: 1, dy: 1 },
];

/** Расстояние от центра до середины моста по диагонали. */
const bridgeMid = (v: ValleyCfg) => (v.islandR + valleyShoreR(v, Math.PI / 4)) / 2;

function paintBridges(c: C2D, v: ValleyCfg, b: Box) {
  const d = bridgeMid(v) * Math.SQRT1_2;
  const length = valleyShoreR(v, Math.PI / 4) - v.islandR + 210;
  for (const br of BRIDGES) {
    const x = v.cx + br.dx * d;
    const y = v.cy + br.dy * d;
    if (!near(b, x, y, length)) continue;
    const [, , sw, sh] = SPRITES[br.s];
    draw(c, br.s, x, y - 18, length / (Math.hypot(sw, sh) * 0.86 * SCALE));
  }
}

/** Свет фонарей и окон, впечатанный в снег. */
const LIT: Partial<Record<SpriteName, number>> = { lantern: 200, fence2: 180, houseBig: 420, houseMid: 300, houseSmall: 240, cave: 300, tent: 260, campfire: 420, bridgeNW: 260, bridgeNE: 260, bridgeSW: 260, bridgeSE: 260, crystal1: 180, crystal2: 180 };

function warmLight(c: C2D, name: SpriteName, x: number, y: number) {
  const r = LIT[name];
  if (r) glow(c, x, y, r, name.startsWith("crystal") ? "150,230,255" : "255,200,130", name.startsWith("crystal") ? 0.55 : 0.5);
}

/** Вся неподвижная часть карты внутри прямоугольника `b` (мировые координаты). */
function paintStatic(c: C2D, v: ValleyCfg, world: number, b: Box) {
  const d = decorOf(v, world);
  c.imageSmoothingQuality = "high";
  paintSnow(c, v, world, d, b);
  paintLake(c, v, b);
  for (const [x, y, , kind] of v.obstacles) {
    const p = PLACE[kind];
    if (p && kind !== OB.tree && near(b, x, y, 420)) warmLight(c, p.s, x, y + 60);
  }
  for (const item of d.items) if (near(b, item.x, item.y, 420)) warmLight(c, item.s, item.x, item.y + 30);
  paintBridges(c, v, b);
  const items: (Item & { ax?: number; ay?: number })[] = [
    ...d.items,
    ...v.obstacles.flatMap(([x, y, , kind]) => {
      const p = PLACE[kind];
      return p ? [{ ...p, x, y }] : [];
    }),
  ].sort((a, b2) => a.y - b2.y);
  for (const item of items) {
    if (!near(b, item.x, item.y, 520)) continue;
    const ay = item.ay ?? 0.7;
    // мягкая тень под объектом
    const [, , sw] = SPRITES[item.s];
    const w = sw * SCALE * item.k;
    oval(c, item.x + w * 0.04, item.y + w * 0.08, w * 0.4, w * 0.13, "rgba(86,88,170,0.2)");
    draw(c, item.s, item.x, item.y, item.k, item.ax ?? 0.5, ay, item.flip);
  }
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
  if (!assetsReady()) {
    ctx.fillStyle = "#c3c8fa";
    ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    return;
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

/** Мягкое свечение спрайтом: вместо градиента на каждом кадре. */
const halos = new Map<string, HTMLCanvasElement>();

function drawHalo(c: C2D, x: number, y: number, r: number, rgb: string, a: number) {
  let halo = halos.get(rgb);
  if (!halo) {
    halo = makeCanvas(64, 64);
    glow(halo.getContext("2d")!, 32, 32, 32, rgb, 1);
    halos.set(rgb, halo);
  }
  c.globalAlpha = a;
  c.drawImage(halo, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}

/** Точка спрайта (доли ширины и высоты) в мире - для огоньков поверх нарисованных ламп. */
function spot(name: SpriteName, x: number, y: number, k: number, ax: number, ay: number, fx: number, fy: number): [number, number] {
  const [, , sw, sh] = SPRITES[name];
  return [x + (fx - ax) * sw * SCALE * k, y + (fy - ay) * sh * SCALE * k];
}

/** Гирлянды и звезда большой ёлки - в долях спрайта. */
const TREE_LIGHTS: [number, number][] = [
  [0.43, 0.2], [0.51, 0.23], [0.6, 0.2], [0.33, 0.33], [0.43, 0.38], [0.55, 0.37], [0.66, 0.32],
  [0.27, 0.48], [0.37, 0.54], [0.49, 0.55], [0.62, 0.52], [0.73, 0.46], [0.22, 0.62], [0.34, 0.69], [0.46, 0.72], [0.59, 0.71], [0.72, 0.65],
];

/** `time` - секунды, `now` - мс. */
export function drawValleyLive(ctx: C2D, v: ValleyCfg, world: number, view: ValleyView, cells: Iterable<ValleyCell>, radiusOf: RadiusOf, time: number, now: number, lowFx: boolean, reduce: boolean) {
  const d = decorOf(v, world);
  const b = view;
  const t = reduce ? 0 : time;
  trackCells(v, cells, radiusOf, view, now, lowFx);
  drawTrails(ctx, now);
  if (!assetsReady()) return;

  // ели качаются
  for (const f of d.firs) {
    if (!near(b, f.x, f.y, 260)) continue;
    ctx.save();
    ctx.translate(f.x, f.y);
    oval(ctx, 8, 14, 90 * f.k, 30 * f.k, "rgba(86,88,170,0.22)");
    ctx.rotate(Math.sin(t * 1.1 + f.phase) * 0.018);
    draw(ctx, f.s, 0, 0, f.k, 0.5, 0.9);
    ctx.restore();
  }

  v.obstacles.forEach(([x, y, , kind], i) => {
    const p = PLACE[kind];
    if (!p || !near(b, x, y, 460)) return;
    const at = (fx: number, fy: number) => spot(p.s, x, y, p.k, p.ax, p.ay, fx, fy);
    if (kind === OB.tree) {
      const [sx, sy] = at(0.51, 0.06);
      drawHalo(ctx, sx, sy, 90, "255,225,130", 0.5 + 0.22 * Math.sin(t * 1.6));
      TREE_LIGHTS.forEach(([fx, fy], n) => {
        const [lx, ly] = at(fx, fy);
        drawHalo(ctx, lx, ly, 26, "255,214,120", Math.max(0, 0.35 + 0.55 * Math.sin(t * 2.4 + n * 1.7)));
      });
    } else if (kind === OB.houseBig || kind === OB.houseMid || kind === OB.houseSmall) {
      const [wx, wy] = at(kind === OB.houseBig ? 0.62 : 0.6, 0.66);
      drawHalo(ctx, wx, wy, 80, "255,196,100", 0.28 + 0.1 * Math.sin(t * 1.3 + i));
      if (kind !== OB.houseBig || lowFx) return;
      // дым из трубы
      const [cx, cy] = at(0.31, 0.06);
      for (let n = 0; n < 4; n++) {
        const k = (t * 0.22 + n / 4) % 1;
        ctx.globalAlpha = (1 - k) * 0.6;
        dot(ctx, cx + Math.sin(k * 5) * 16 + k * 40, cy - k * 150, 12 + k * 26, "#eef0ff");
      }
      ctx.globalAlpha = 1;
    } else if (kind === OB.fire) {
      const [fx, fy] = at(0.5, 0.36);
      drawHalo(ctx, fx, fy, 200, "255,170,70", 0.34 + 0.12 * Math.sin(t * 9) * Math.sin(t * 5.3));
      drawHalo(ctx, fx + Math.sin(t * 7) * 6, fy - 10, 70, "255,230,140", 0.45 + 0.25 * Math.sin(t * 11));
      for (let n = 0; n < 5; n++) {
        const k = (t * 0.6 + n / 5) % 1;
        ctx.globalAlpha = 1 - k;
        dot(ctx, fx + Math.sin(n * 3 + t * 2) * 40, fy - k * 130, 4, "#ffd45e");
      }
      ctx.globalAlpha = 1;
    } else if (kind === OB.waterfall) {
      for (let n = 0; n < 8; n++) {
        const [lx, ly] = at(0.52 + Math.sin(n * 4.7) * 0.09, 0.08 + n * 0.08);
        drawHalo(ctx, lx, ly, 30, "235,252,255", Math.max(0, Math.sin(t * 2.3 + n * 2.1)) * 0.8);
      }
    } else if (kind === OB.cave) {
      for (const fx of [0.23, 0.69]) {
        const [lx, ly] = at(fx, 0.56);
        drawHalo(ctx, lx, ly, 60, "255,200,110", 0.4 + 0.15 * Math.sin(t * 3 + fx * 9));
      }
    }
  });

  // фонари мостов
  const bm = bridgeMid(v) * Math.SQRT1_2;
  BRIDGES.forEach((br, i) => {
    const x = v.cx + br.dx * bm;
    const y = v.cy + br.dy * bm;
    if (near(b, x, y, 260)) drawHalo(ctx, x, y - 30, 170, "255,205,130", 0.14 + 0.05 * Math.sin(t * 1.8 + i));
  });
  for (const item of d.items) {
    if (!item.s.startsWith("crystal") || !near(b, item.x, item.y, 200)) continue;
    drawHalo(ctx, item.x, item.y - 40, 90, "150,235,255", Math.max(0, Math.sin(t * 1.5 + item.x)) * 0.6);
  }
}

// ---------- снегопад (в координатах экрана) ----------

export function drawValleySky(ctx: C2D, W: number, H: number, time: number, lowFx: boolean, reduce: boolean) {
  if (reduce) return;
  const count = Math.min(lowFx ? 35 : 90, Math.round((W * H) / 9000));
  ctx.fillStyle = "rgba(255,255,255,0.9)";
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
  ctx.save();
  ctx.scale(k, k);
  shorePath(ctx, v, 0);
  ctx.fillStyle = "rgba(82,141,203,0.9)";
  ctx.fill();
  islandPath(ctx, v, 0);
  ctx.fillStyle = "rgba(230,232,255,0.95)";
  ctx.fill();
  ctx.strokeStyle = "rgba(176,124,82,0.95)";
  ctx.lineWidth = v.bridgeHalf * 1.4;
  const from = v.islandR * Math.SQRT1_2;
  const to = valleyShoreR(v, Math.PI / 4) * Math.SQRT1_2;
  for (const br of BRIDGES) {
    ctx.beginPath();
    ctx.moveTo(v.cx + br.dx * from, v.cy + br.dy * from);
    ctx.lineTo(v.cx + br.dx * to, v.cy + br.dy * to);
    ctx.stroke();
  }
  ctx.restore();
  for (const [x, y, r, kind] of v.obstacles) {
    const color = kind === OB.tree ? "#2f7560" : kind === OB.fire ? "#ff9a40" : kind === OB.houseBig || kind === OB.houseMid || kind === OB.houseSmall || kind === OB.tent ? "#c5566e" : "#59619c";
    dot(ctx, x * k, y * k, Math.max(1.5, r * k), color);
  }
}

/** Геометрия по умолчанию - только для картинки карточки (в игре она приходит с сервера в welcome.valley). */
export const VALLEY_PREVIEW: ValleyCfg = {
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
    [1700, 1700, 150, 0],
    [580, 620, 170, 1],
    [1030, 340, 130, 7],
    [330, 1010, 110, 8],
    [770, 960, 45, 6],
    [2800, 300, 230, 2],
    [3020, 830, 170, 9],
    [2300, 260, 80, 3],
    [3190, 1200, 90, 3],
    [720, 2720, 90, 4],
    [430, 2450, 140, 10],
    [2780, 1150, 60, 5],
    [2900, 2450, 55, 11],
    [3130, 2640, 80, 12],
    [2430, 2420, 45, 6],
  ],
  forest: { x: 2720, y: 2720, r: 560 },
};

/** Настоящая картинка карты (тем же рисовальщиком, что и в игре). Дорисуется, когда загрузится атлас. */
export function paintValleyPreview(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const v = VALLEY_PREVIEW;
  const world = 3400;
  const paint = () => {
    const scale = Math.max(canvas.width, canvas.height) / (world + 200);
    c.setTransform(scale, 0, 0, scale, (canvas.width - world * scale) / 2, (canvas.height - world * scale) / 2);
    paintStatic(c, v, world, { x0: -300, y0: -300, x1: world + 300, y1: world + 300 });
    for (const f of decorOf(v, world).firs) draw(c, f.s, f.x, f.y, f.k, 0.5, 0.9);
    c.setTransform(1, 0, 0, 1, 0, 0);
  };
  if (assetsReady()) {
    paint();
    return;
  }
  const done = () => {
    if (!assetsReady()) return;
    waiting.delete(done);
    paint();
  };
  waiting.add(done);
}
