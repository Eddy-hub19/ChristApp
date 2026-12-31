/**
 * Достопримечательности острова главы 11: водопад, маяк, входы в пещеры и гнездо Короля крабов. Неподвижная часть каждой
 * рисуется один раз в отдельный холст (сколько бы деталей в ней ни было, кадр стоит одного drawImage), поверх - только живое:
 * вода, брызги, свет, капли и пузыри.
 */
import { rng } from "./kingdomMap";
import { ell, poly, type Piece } from "./kingdomFort";

type Ctx = CanvasRenderingContext2D;
type Pts = readonly (readonly [number, number])[];
export const mk = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: 41, terr: -1, margin, draw });

/** Холст-заготовка: (0,0) рисунка - точка опоры на земле. */
export interface Art {
  w: number;
  h: number;
  /** Где в холсте точка опоры. */
  ax: number;
  ay: number;
}
const SCALE = 2;
const baked = new Map<string, HTMLCanvasElement | null>();

export function stamp(c: Ctx, key: string, art: Art, X: number, Y: number, z: number, paint: (c: Ctx) => void) {
  let cv = baked.get(key);
  if (cv === undefined) {
    cv = typeof document === "undefined" ? null : document.createElement("canvas");
    if (cv) {
      cv.width = art.w * SCALE;
      cv.height = art.h * SCALE;
      const g = cv.getContext("2d");
      if (g) {
        g.scale(SCALE, SCALE);
        g.translate(art.ax, art.ay);
        paint(g);
      }
    }
    baked.set(key, cv);
  }
  if (cv) c.drawImage(cv, X - art.ax * z, Y - art.ay * z, art.w * z, art.h * z);
}

export const path = (c: Ctx, pts: Pts, fill: string) => poly(c, pts.map(([X, Y]) => ({ X, Y })), fill);

export function line(c: Ctx, pts: Pts, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

/** Гранёный камень: тело, освещённый верх, тень снизу и пара трещин. */
function boulder(c: Ctx, x: number, y: number, rx: number, ry: number, seed: number, tone: readonly [string, string, string]) {
  const rnd = rng(seed);
  const n = 8;
  const ring = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.25;
    const k = 0.82 + rnd() * 0.3;
    return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k] as const;
  });
  path(c, ring, tone[1]);
  // верхняя грань светлее, нижняя в тени
  path(c, ring.map(([px, py]) => [x + (px - x) * 0.72, y - ry * 0.18 + (py - y) * 0.5]), tone[0]);
  path(c, [ring[0], ring[1], ring[2], ring[3], ring[4], [x, y + ry * 0.25]], tone[2]);
  line(c, [[x - rx * 0.35, y - ry * 0.2], [x - rx * 0.1, y + ry * 0.15], [x - rx * 0.2, y + ry * 0.55]], "rgba(20,20,18,0.35)", 1.1);
  line(c, [[x + rx * 0.3, y - ry * 0.45], [x + rx * 0.42, y]], "rgba(255,255,245,0.16)", 1);
}

function moss(c: Ctx, x: number, y: number, w: number, seed: number) {
  const rnd = rng(seed);
  for (let i = 0; i < w / 3; i++) ell(c, x + (rnd() - 0.5) * w, y + (rnd() - 0.5) * 6, 3 + rnd() * 6, 2 + rnd() * 3, rnd() < 0.5 ? "#3f7d37" : rnd() < 0.5 ? "#5b9c45" : "#2f6530");
}

function vine(c: Ctx, x: number, y: number, len: number, seed: number) {
  const rnd = rng(seed);
  const pts: [number, number][] = [[x, y]];
  for (let i = 1; i <= 6; i++) pts.push([x + Math.sin(i * 1.3 + seed) * 5, y + (len * i) / 6]);
  line(c, pts, "#2f5d2c", 2);
  for (const [px, py] of pts.slice(1)) {
    ell(c, px - 4, py + rnd() * 4, 4, 2.4, "#4c8d3d");
    ell(c, px + 4, py - rnd() * 4, 3.6, 2.2, "#65a84c");
  }
}

function fern(c: Ctx, x: number, y: number, s: number) {
  for (let i = -3; i <= 3; i++) {
    const tx = x + i * 7 * s;
    const ty = y - (16 - Math.abs(i) * 3) * s;
    line(c, [[x, y], [x + i * 3 * s, y - 12 * s], [tx, ty]], i % 2 ? "#3c8a3a" : "#57a548", 2.2 * s);
    for (let k = 1; k < 4; k++) ell(c, x + (tx - x) * (k / 4), y + (ty - y) * (k / 4) - 3 * s, 3.4 * s, 1.8 * s, "#4f9b42");
  }
}

const ROCK = ["#9aa095", "#6d726a", "#4c514c"] as const;
const WET = ["#6b7672", "#465150", "#2c3637"] as const;

// ---------------------------------------------------------------- водопад

const FALL_ART: Art = { w: 420, h: 330, ax: 210, ay: 290 };

function paintFalls(c: Ctx) {
  ell(c, 0, 14, 190, 40, "rgba(0,0,0,0.28)");
  // тело скалы слоями: задняя стена, уступы, боковые башни
  path(c, [[-178, 18], [-168, -96], [-122, -176], [-62, -224], [-14, -212], [44, -236], [112, -192], [158, -122], [184, -24], [168, 20]], "#5b6059");
  for (let i = 0; i < 9; i++) line(c, [[-166 + i * 4, -8 - i * 24], [-80, -14 - i * 24], [20, -6 - i * 24], [160 - i * 7, -16 - i * 23]], i % 2 ? "rgba(255,255,240,0.09)" : "rgba(10,14,12,0.22)", 3);
  const rows: readonly (readonly [number, number, number, number])[] = [
    [-148, -92, 36, 30], [-124, -142, 34, 28], [-86, -188, 36, 26], [-44, -204, 28, 20], [50, -212, 32, 22], [92, -180, 36, 28], [134, -134, 32, 30], [154, -76, 30, 32],
    [-104, -96, 38, 30], [-74, -140, 30, 26], [78, -126, 34, 30], [112, -84, 36, 30], [-152, -34, 34, 32], [-112, -40, 40, 30], [118, -30, 40, 32], [160, -12, 26, 24],
  ];
  rows.forEach(([x, y, rx, ry], i) => boulder(c, x, y, rx, ry, 71 + i, ROCK));
  // мокрая тёмная ниша за водой и средняя чаша между двумя ступенями
  path(c, [[-46, -206], [42, -210], [58, -100], [72, 6], [-68, 6], [-56, -104]], "#273132");
  for (const [x, y, rx, ry, s] of [[-52, -168, 18, 22, 3], [48, -160, 17, 24, 4], [-58, -112, 24, 18, 5], [60, -106, 22, 20, 6], [-62, -48, 22, 26, 7], [66, -42, 24, 28, 8]] as const) boulder(c, x, y, rx, ry, s, WET);
  ell(c, 0, -98, 52, 15, "#2f6f86");
  ell(c, 0, -101, 44, 11, "#59b4cc");
  // каменный обод чаши и передние валуны у озера
  for (let i = 0; i < 9; i++) boulder(c, -60 + i * 15, -86 + Math.sin(i * 1.7) * 3, 11, 8, 200 + i, WET);
  for (const [x, y, rx, ry, s] of [[-108, 8, 30, 18, 31], [-76, 20, 20, 13, 32], [92, 10, 34, 19, 33], [128, 16, 22, 14, 34], [-138, 14, 20, 15, 35]] as const) boulder(c, x, y, rx, ry, s, ROCK);
  // старый резной столб смотрителя: на острове жили люди
  for (const [sx, sy] of [[-132, -4], [138, -8]] as const) {
    path(c, [[sx - 8, sy], [sx - 6, sy - 54], [sx + 6, sy - 56], [sx + 8, sy]], "#a9a28c");
    path(c, [[sx - 10, sy - 54], [sx - 7, sy - 64], [sx + 8, sy - 66], [sx + 10, sy - 56]], "#c2bba3");
    for (let k = 0; k < 4; k++) line(c, [[sx - 4, sy - 12 - k * 11], [sx, sy - 17 - k * 11], [sx + 4, sy - 13 - k * 11]], "#6f6a58", 1.4);
  }
  // мох, лианы, папоротники и деревца на гребне
  for (const [x, y, w, s] of [[-122, -170, 46, 1], [-70, -218, 50, 2], [56, -232, 56, 3], [112, -190, 46, 4], [-150, -112, 30, 5], [152, -108, 30, 6], [-108, -112, 34, 7], [110, -104, 30, 9]] as const) moss(c, x, y, w, s);
  for (const [x, y, len, s] of [[-100, -172, 76, 1], [-58, -214, 54, 2], [68, -222, 66, 3], [120, -168, 84, 4], [146, -112, 50, 5], [-140, -118, 46, 6]] as const) vine(c, x, y, len, s);
  for (const [x, y, s] of [[-160, 8, 1.1], [-92, -62, 0.8], [96, -56, 0.9], [156, 2, 1.2], [-40, -214, 0.7], [84, -206, 0.8]] as const) fern(c, x, y, s);
  for (const [x, y] of [[-96, -204], [84, -216]] as const) {
    line(c, [[x, y], [x + 3, y - 26]], "#6a4a2c", 5);
    for (const [dx, dy, r, col] of [[-12, -30, 14, "#2c6b33"], [12, -32, 14, "#357a39"], [0, -44, 17, "#468f41"], [-4, -52, 8, "#6fb24e"]] as const) ell(c, x + dx, y + dy, r, r * 0.72, col);
  }
}

export function waterfall(x: number, y: number): Piece {
  return mk(x, y, 300, ({ c, P, z, now }) => {
    const p = P(x, y);
    stamp(c, "falls", FALL_ART, p.X, p.Y, z, paintFalls);
    const at = (dx: number, dy: number) => ({ X: p.X + dx * z, Y: p.Y + dy * z });
    const sheet = (top: number, bottom: number, wt: number, wb: number) => {
      const g = c.createLinearGradient(0, p.Y + top * z, 0, p.Y + bottom * z);
      g.addColorStop(0, "rgba(215,245,252,0.95)");
      g.addColorStop(0.35, "rgba(108,190,224,0.82)");
      g.addColorStop(1, "rgba(190,236,248,0.92)");
      c.fillStyle = g;
      c.beginPath();
      const a = at(-wt, top), b = at(wt, top), d = at(wb, bottom), e = at(-wb, bottom);
      c.moveTo(a.X, a.Y);
      c.quadraticCurveTo(p.X, p.Y + (top - 8) * z, b.X, b.Y);
      c.lineTo(d.X, d.Y);
      c.lineTo(e.X, e.Y);
      c.closePath();
      c.fill();
      c.strokeStyle = "rgba(248,255,255,0.85)";
      for (let i = 0; i < 11; i++) {
        const u = i / 10 - 0.5;
        const k = (now / 560 + i * 0.381) % 1;
        const len = 14 + (i % 3) * 7;
        const yy = top + k * (bottom - top - len);
        const w = wt + (wb - wt) * k;
        c.lineWidth = (1 + (i % 3)) * z;
        c.beginPath();
        c.moveTo(p.X + u * 2 * w * z, p.Y + yy * z);
        c.lineTo(p.X + u * 2 * (w + 1) * z, p.Y + (yy + len) * z);
        c.stroke();
      }
    };
    sheet(-204, -100, 22, 30);
    sheet(-92, 8, 34, 48);
    // пена и водяная пыль у подножия каждой ступени
    for (const [base, width, n] of [[-99, 34, 7], [10, 56, 11]] as const)
      for (let i = 0; i < n; i++) ell(c, p.X + (-width + (i * 2 * width) / (n - 1)) * z, p.Y + (base + Math.sin(now / 150 + i * 2) * 3) * z, 11 * z, 6 * z, "rgba(244,253,255,0.82)");
    for (let i = 0; i < 9; i++) {
      const k = (now / 2200 + i / 9) % 1;
      ell(c, p.X + Math.sin(i * 2.4) * (30 + k * 46) * z, p.Y + (6 - k * 54) * z, (9 + k * 16) * z, (6 + k * 10) * z, `rgba(235,250,255,${0.3 * (1 - k)})`);
    }
    // бледная радуга в водяной пыли
    c.lineWidth = 4 * z;
    ["255,120,110", "255,215,110", "130,225,140", "120,180,255"].forEach((rgb, i) => {
      c.strokeStyle = `rgba(${rgb},0.2)`;
      c.beginPath();
      c.arc(p.X + 24 * z, p.Y + 6 * z, (86 - i * 4) * z, Math.PI * 1.08, Math.PI * 1.62);
      c.stroke();
    });
  });
}

// ---------------------------------------------------------------- пещеры

export type CaveKind = "claws" | "tide";
const CAVE_ART: Art = { w: 320, h: 250, ax: 160, ay: 220 };

function paintCave(c: Ctx, kind: CaveKind) {
  const claws = kind === "claws";
  const tone = claws ? ["#a39a8a", "#706759", "#4a4339"] as const : ["#8fa0a6", "#5c6d74", "#3a484e"] as const;
  ell(c, 0, 14, 138, 30, "rgba(0,0,0,0.3)");
  path(c, [[-132, 18], [-122, -84], [-86, -148], [-24, -182], [40, -176], [98, -136], [128, -70], [136, 18]], tone[2]);
  // своды из крупных глыб вокруг проёма
  const stones: readonly (readonly [number, number, number, number])[] = [
    [-108, -10, 30, 34], [-100, -68, 32, 34], [-78, -120, 36, 30], [-34, -154, 40, 28], [20, -158, 38, 28], [66, -132, 36, 32], [96, -84, 32, 36], [108, -22, 34, 38], [-128, 8, 22, 18], [132, 10, 22, 18],
  ];
  stones.forEach(([x, y, rx, ry], i) => boulder(c, x, y, rx, ry, (claws ? 300 : 400) + i, tone));
  // проём: вглубь всё темнее
  const layers: readonly (readonly [number, string])[] = [[1, claws ? "#2b2620" : "#1c3038"], [0.8, claws ? "#1d1915" : "#122229"], [0.6, claws ? "#110e0c" : "#0a161b"], [0.4, "#050506"]];
  for (const [k, col] of layers) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-72 * k, 14 - (1 - k) * 10);
    c.bezierCurveTo(-88 * k, -96 * k, -38 * k, -134 * k, 2, -130 * k);
    c.bezierCurveTo(46 * k, -132 * k, 86 * k, -90 * k, 72 * k, 14 - (1 - k) * 10);
    c.closePath();
    c.fill();
  }
  // сталактиты под сводом и сталагмиты у порога
  for (const [x, y, len, w] of [[-52, -104, 30, 8], [-28, -120, 44, 9], [-4, -128, 24, 7], [22, -122, 38, 10], [46, -108, 26, 7]] as const) {
    path(c, [[x - w, y], [x + w, y - 2], [x + 1, y + len]], tone[1]);
    path(c, [[x - w, y], [x - 1, y - 1], [x + 1, y + len]], tone[0]);
  }
  for (const [x, y, len, w] of [[-62, 14, 24, 9], [-46, 16, 14, 7], [58, 14, 28, 10], [40, 17, 12, 6]] as const) {
    path(c, [[x - w, y], [x + w, y], [x, y - len]], tone[1]);
    path(c, [[x - w, y], [x, y], [x, y - len]], tone[0]);
  }
  if (claws) {
    // глубокие борозды на камне: три когтя за раз
    for (const [x, y, dx] of [[-112, -84, 14], [-96, -30, 10], [82, -112, -12], [104, -52, -14]] as const)
      for (let i = 0; i < 3; i++) {
        line(c, [[x + i * 9, y], [x + i * 9 + dx * 0.5, y + 18], [x + i * 9 + dx, y + 38]], "#1f1a15", 3.4);
        line(c, [[x + i * 9 + 2, y], [x + i * 9 + dx * 0.5 + 2, y + 18]], "rgba(255,245,220,0.35)", 1.2);
      }
    // обломки панцирей и косточки у порога
    for (const [x, y, r] of [[-88, 20, 11], [76, 24, 9], [96, 18, 6]] as const) {
      ell(c, x, y, r, r * 0.55, "#b9542f");
      ell(c, x - 2, y - 2, r * 0.6, r * 0.3, "#de7f52");
    }
    line(c, [[-24, 24], [4, 20]], "#e8dfc8", 3);
    ell(c, -26, 24, 3.4, 3, "#e8dfc8");
    ell(c, 6, 20, 3.4, 3, "#e8dfc8");
  } else {
    // отметки прилива смотрителя и ракушки на мокром камне
    for (let k = 0; k < 4; k++) {
      line(c, [[-116, -18 - k * 17], [-92, -20 - k * 17]], "#d9e6e2", 2.4);
      for (let i = 0; i <= k; i++) line(c, [[-88 + i * 5, -24 - k * 17], [-88 + i * 5, -15 - k * 17]], "#d9e6e2", 1.6);
    }
    const rnd = rng(512);
    for (let i = 0; i < 46; i++) {
      const x = (rnd() < 0.5 ? -1 : 1) * (74 + rnd() * 54);
      const y = -6 - rnd() * 52 + (rnd() < 0.3 ? 20 : 0);
      ell(c, x, y, 2.5 + rnd() * 3, 2 + rnd() * 2, rnd() < 0.6 ? "#cfc7b4" : "#8a9a8f");
      ell(c, x, y - 0.8, 1.1, 0.9, "#4b4a40");
    }
    // друзы светящихся кристаллов
    for (const [x, y, s] of [[-64, 2, 1], [70, -4, 1.2], [96, -104, 0.8]] as const)
      for (const [dx, h, w] of [[-8, 18, 5], [0, 30, 6], [9, 21, 5]] as const) {
        path(c, [[x + dx * s - w * s, y], [x + dx * s + dx * 0.3, y - h * s], [x + dx * s + w * s, y]], "#3fbfb4");
        path(c, [[x + dx * s - w * s, y], [x + dx * s + dx * 0.3, y - h * s], [x + dx * s, y]], "#9df3e4");
      }
  }
  for (const [x, y, w, s] of [[-58, -166, 56, 11], [38, -172, 62, 12], [108, -108, 30, 13]] as const) moss(c, x, y, w, s);
  for (const [x, y, len, s] of [[-84, -138, 70, 7], [82, -138, 56, 8], [-20, -172, 36, 9]] as const) vine(c, x, y, len, s);
  for (const [x, y, s] of [[-126, 20, 1], [124, 22, 0.9]] as const) fern(c, x, y, s);
}

export function cave(x: number, y: number, kind: CaveKind): Piece {
  return mk(x, y, 260, ({ c, P, z, now }) => {
    const p = P(x, y);
    stamp(c, `cave-${kind}`, CAVE_ART, p.X, p.Y, z, (g) => paintCave(g, kind));
    // капли со свода
    for (let i = 0; i < 4; i++) {
      const k = (now / (1500 + i * 230) + i * 0.29) % 1;
      const dx = [-28, 22, -52, 46][i];
      if (k < 0.7) ell(c, p.X + dx * z, p.Y + (-84 + (k / 0.7) ** 2 * 92) * z, 1.6 * z, 3 * z, "rgba(190,230,245,0.9)");
      else {
        c.strokeStyle = `rgba(190,230,245,${(1 - k) * 2.6})`;
        c.lineWidth = 1.2 * z;
        c.beginPath();
        c.ellipse(p.X + dx * z, p.Y + 10 * z, (k - 0.7) * 44 * z, (k - 0.7) * 18 * z, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }
    if (kind === "tide")
      for (const [dx, dy, s] of [[-64, -12, 1], [70, -20, 1.2], [96, -116, 0.8]] as const) {
        const a = 0.2 + 0.12 * Math.sin(now / 700 + dx);
        const g = c.createRadialGradient(p.X + dx * z, p.Y + dy * z, 1, p.X + dx * z, p.Y + dy * z, 40 * s * z);
        g.addColorStop(0, `rgba(120,255,230,${a})`);
        g.addColorStop(1, "rgba(120,255,230,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(p.X + dx * z, p.Y + dy * z, 40 * s * z, 0, Math.PI * 2);
        c.fill();
      }
  }, -60);
}

// ---------------------------------------------------------------- маяк

const TOWER_ART: Art = { w: 300, h: 390, ax: 150, ay: 340 };
/** Высота линзы над землёй. */
const LAMP_Y = -252;

function paintTower(c: Ctx) {
  ell(c, 8, 16, 118, 34, "rgba(0,0,0,0.3)");
  for (const [x, y, rx, ry, s] of [[-82, 2, 34, 22, 601], [-46, 20, 30, 17, 602], [8, 28, 36, 17, 603], [58, 18, 34, 20, 604], [86, -2, 30, 22, 605], [-70, -18, 26, 18, 606], [70, -20, 26, 18, 607]] as const) boulder(c, x, y, rx, ry, s, ROCK);
  /** Ярус башни: сужающийся цилиндр с кладкой. */
  const drum = (base: number, top: number, wb: number, wt: number, light: string, mid: string, dark: string) => {
    const g = c.createLinearGradient(-wb, 0, wb, 0);
    g.addColorStop(0, mid);
    g.addColorStop(0.32, light);
    g.addColorStop(1, dark);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-wb, base);
    c.lineTo(-wt, top);
    c.quadraticCurveTo(0, top + wt * 0.34, wt, top);
    c.lineTo(wb, base);
    c.quadraticCurveTo(0, base + wb * 0.42, -wb, base);
    c.closePath();
    c.fill();
    const rows = Math.max(1, Math.round((base - top) / 11));
    for (let i = 0; i < rows; i++) {
      const y = base - (i * (base - top)) / rows;
      const w = wb + ((wt - wb) * i) / rows;
      c.strokeStyle = "rgba(60,45,30,0.3)";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-w, y);
      c.quadraticCurveTo(0, y + w * 0.4, w, y);
      c.stroke();
      // вертикальные швы вразбежку, гуще к краям
      for (let k = 1; k < 7; k++) {
        const u = -Math.cos(((k + (i % 2) * 0.5) / 7) * Math.PI);
        line(c, [[u * w, y + w * 0.2 * (1 - u * u)], [u * (w - 0.5), y - 10 + w * 0.2 * (1 - u * u)]], "rgba(60,45,30,0.22)", 1);
      }
    }
  };
  drum(6, -34, 66, 58, "#cfc7b6", "#a29a89", "#6f685c");
  drum(-34, -90, 52, 46, "#f4efe2", "#d3ccbb", "#958d7e");
  drum(-90, -132, 46, 42, "#d9685a", "#b7463a", "#7a2b24");
  drum(-132, -184, 42, 37, "#f4efe2", "#d3ccbb", "#958d7e");
  drum(-184, -216, 37, 34, "#d9685a", "#b7463a", "#7a2b24");
  // дверь с аркой, петлями и ступенями
  for (let i = 0; i < 3; i++) path(c, [[-24 - i * 5, 8 + i * 7], [6 + i * 5, 11 + i * 7], [6 + i * 5, 17 + i * 7], [-24 - i * 5, 14 + i * 7]], i % 2 ? "#a49d8d" : "#c3bcab");
  c.fillStyle = "#8b8374";
  c.beginPath();
  c.moveTo(-28, 10);
  c.lineTo(-28, -30);
  c.quadraticCurveTo(-9, -54, 10, -28);
  c.lineTo(10, 13);
  c.fill();
  c.fillStyle = "#6b4526";
  c.beginPath();
  c.moveTo(-23, 9);
  c.lineTo(-23, -28);
  c.quadraticCurveTo(-9, -45, 5, -26);
  c.lineTo(5, 11);
  c.fill();
  for (const x of [-16, -9, -2]) line(c, [[x, -34], [x, 10]], "#4a2f18", 1.2);
  for (const y of [-20, 0]) line(c, [[-23, y], [-6, y + 1]], "#2e2a27", 2.4);
  ell(c, 0, -10, 2.2, 2.2, "#e8c050");
  // мох у основания и плющ
  for (const [x, y, w, s] of [[-54, -2, 30, 21], [44, 4, 34, 22], [-40, -34, 20, 23]] as const) moss(c, x, y, w, s);
  vine(c, 38, -88, 80, 12);
  // галерея с ограждением
  const rail = (y: number, w: number) => {
    ell(c, 0, y + 6, w, w * 0.3, "#4a3c30");
    ell(c, 0, y, w, w * 0.3, "#8c7a63");
    ell(c, 0, y - 2, w - 7, (w - 7) * 0.3, "#a8957b");
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      const px = -Math.cos(a) * (w - 3);
      const py = y + Math.sin(a) * w * 0.27;
      line(c, [[px, py], [px, py - 17]], "#33373d", 2);
    }
    c.strokeStyle = "#33373d";
    c.lineWidth = 2.4;
    c.beginPath();
    c.ellipse(0, y - 17, w - 3, (w - 3) * 0.3, 0, 0, Math.PI);
    c.stroke();
  };
  // фонарная: стеклянные грани в железном переплёте
  path(c, [[-27, -222], [-27, -272], [27, -272], [27, -222]], "#22303a");
  path(c, [[-24, -225], [-24, -269], [-9, -268], [-9, -223]], "rgba(170,215,235,0.45)");
  path(c, [[10, -223], [10, -268], [24, -269], [24, -225]], "rgba(90,130,160,0.45)");
  for (const x of [-27, -9, 9, 27]) line(c, [[x, -221], [x, -272]], "#2b3036", 3);
  rail(-216, 48);
  // медный купол с рёбрами и шпилем
  ell(c, 0, -272, 36, 10, "#2f6e62");
  c.fillStyle = "#4a9a86";
  c.beginPath();
  c.moveTo(-34, -274);
  c.quadraticCurveTo(-30, -310, 0, -314);
  c.quadraticCurveTo(30, -310, 34, -274);
  c.quadraticCurveTo(0, -264, -34, -274);
  c.fill();
  for (const x of [-20, -7, 8, 21]) line(c, [[x, -271], [x * 0.55, -300], [0, -313]], "#2f6e62", 1.6);
  line(c, [[-22, -292], [-10, -306]], "rgba(215,255,240,0.6)", 2.5);
  line(c, [[0, -312], [0, -332]], "#2b3036", 3);
  ell(c, 0, -316, 5, 5, "#e8c050");
  path(c, [[0, -332], [16, -328], [0, -323]], "#c04a3c");
}

export function lighthouse(x: number, y: number, lens: boolean, lit: boolean): Piece {
  return mk(x, y, 340, ({ c, P, z, now, world }) => {
    const p = P(x, y);
    stamp(c, "tower", TOWER_ART, p.X, p.Y, z, paintTower);
    const lampY = p.Y + LAMP_Y * z;
    // окна башни: тёмные, пока лампа не горит
    for (const [dx, dy] of [[14, -68], [-12, -164], [16, -112]] as const) {
      c.fillStyle = lit ? "#ffd67a" : "#27343f";
      c.beginPath();
      c.arc(p.X + dx * z, p.Y + (dy - 7) * z, 6 * z, Math.PI, 0);
      c.lineTo(p.X + (dx + 6) * z, p.Y + (dy + 7) * z);
      c.lineTo(p.X + (dx - 6) * z, p.Y + (dy + 7) * z);
      c.closePath();
      c.fill();
      c.strokeStyle = "#8b8374";
      c.lineWidth = 2 * z;
      c.stroke();
    }
    if (lens || lit) {
      ell(c, p.X, lampY, 11 * z, 15 * z, lit ? "#fff3b0" : "rgba(150,220,240,0.8)");
      for (const r of [5, 9]) {
        c.strokeStyle = lit ? "rgba(255,200,80,0.8)" : "rgba(220,250,255,0.7)";
        c.lineWidth = 1.2 * z;
        c.beginPath();
        c.ellipse(p.X, lampY, r * z, r * 1.35 * z, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }
    if (!lit) return;
    const halo = c.createRadialGradient(p.X, lampY, 4 * z, p.X, lampY, 74 * z);
    halo.addColorStop(0, "rgba(255,240,170,0.75)");
    halo.addColorStop(1, "rgba(255,240,170,0)");
    c.fillStyle = halo;
    c.beginPath();
    c.arc(p.X, lampY, 74 * z, 0, Math.PI * 2);
    c.fill();
    // два вращающихся луча
    for (const turn of [0, Math.PI]) {
      const a = now / 1500 + turn;
      const len = 290 * z;
      const g = c.createRadialGradient(p.X, lampY, 8 * z, p.X, lampY, len);
      g.addColorStop(0, "rgba(255,240,170,0.42)");
      g.addColorStop(1, "rgba(255,240,170,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(p.X, lampY);
      c.lineTo(p.X + Math.cos(a - 0.14) * len, lampY + Math.sin(a - 0.14) * len * 0.42);
      c.lineTo(p.X + Math.cos(a + 0.14) * len, lampY + Math.sin(a + 0.14) * len * 0.42);
      c.closePath();
      c.fill();
    }
    // чайки кружат у света; зимой они улетают
    if (world.winter.on("look")) return;
    c.strokeStyle = "#f4f6f8";
    c.lineWidth = 2 * z;
    for (let i = 0; i < 3; i++) {
      const a = now / (2600 + i * 400) + i * 2.1;
      const gx = p.X + Math.cos(a) * (84 + i * 16) * z;
      const gy = lampY + (Math.sin(a) * 30 - 34 - i * 8) * z;
      const flap = Math.sin(now / 160 + i) * 4;
      c.beginPath();
      c.moveTo(gx - 9 * z, gy - flap * z);
      c.quadraticCurveTo(gx - 4 * z, gy - 4 * z, gx, gy);
      c.quadraticCurveTo(gx + 4 * z, gy - 4 * z, gx + 9 * z, gy - flap * z);
      c.stroke();
    }
  });
}

// ---------------------------------------------------------------- гнездо Короля крабов

const NEST_ART: Art = { w: 320, h: 210, ax: 160, ay: 140 };
const EGGS: readonly (readonly [number, number, number])[] = [[-34, -12, 15], [-6, -20, 19], [26, -10, 16], [-18, 4, 14], [12, 6, 17], [44, 8, 11], [-48, 6, 12]];

function paintNest(c: Ctx, broken: boolean) {
  ell(c, 0, 12, 142, 58, "rgba(0,0,0,0.3)");
  ell(c, 0, 2, 130, 56, "#8d7750");
  ell(c, 0, -2, 108, 44, "#5a4630");
  ell(c, 0, -4, 82, 31, "#3b2c1e");
  const rnd = rng(733);
  /** Вал гнезда: плавник, водоросли и кости по кругу; дальняя половина рисуется до яиц, ближняя - после. */
  const ring = (front: boolean) => {
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI + (front ? 0 : Math.PI);
      const r = 0.82 + rnd() * 0.3;
      const x = Math.cos(a) * 112 * r;
      const y = Math.sin(a) * 45 * r;
      const t = a + Math.PI / 2 + (rnd() - 0.5) * 0.9;
      const len = 16 + rnd() * 26;
      const k = rnd();
      const from: [number, number] = [x - Math.cos(t) * len * 0.5, y - Math.sin(t) * len * 0.22];
      const to: [number, number] = [x + Math.cos(t) * len * 0.5, y + Math.sin(t) * len * 0.22 - rnd() * 9];
      if (k < 0.62) {
        line(c, [from, to], "#4f3822", 7);
        line(c, [from, to], k < 0.3 ? "#9a7346" : "#b89468", 4);
      } else if (k < 0.8) line(c, [from, [x, y - 8 - rnd() * 8], to], k < 0.72 ? "#2f6b4a" : "#4f8f4a", 4);
      else if (k < 0.9) {
        line(c, [from, to], "#e8dfc8", 3.4);
        ell(c, from[0], from[1], 3.4, 3, "#f2ead6");
        ell(c, to[0], to[1], 3.4, 3, "#f2ead6");
      } else {
        ell(c, x, y, 9, 6, "#c05a34");
        ell(c, x - 2, y - 2, 5, 3, "#e8895c");
      }
    }
  };
  ring(false);
  // доски и обломки корабля, утащенные крабами
  for (const [x, y, a, len] of [[-92, -26, -0.5, 46], [86, -20, 0.55, 40], [-70, 30, 0.2, 34]] as const) {
    const dx = Math.cos(a) * len * 0.5, dy = Math.sin(a) * len * 0.5;
    line(c, [[x - dx, y - dy], [x + dx, y + dy]], "#3d2814", 11);
    line(c, [[x - dx, y - dy], [x + dx, y + dy]], "#8a5a34", 7);
    ell(c, x - dx * 0.6, y - dy * 0.6, 2, 2, "#2e2a27");
    ell(c, x + dx * 0.6, y + dy * 0.6, 2, 2, "#2e2a27");
  }
  if (broken) {
    for (const [x, y, r] of EGGS) {
      path(c, [[x - r, y], [x - r * 0.6, y - r * 0.55], [x - r * 0.2, y - r * 0.15], [x + r * 0.25, y - r * 0.6], [x + r * 0.55, y - r * 0.1], [x + r, y - r * 0.35], [x + r * 0.7, y + r * 0.45], [x - r * 0.6, y + r * 0.45]], "#d9c7a0");
      ell(c, x, y + r * 0.12, r * 0.62, r * 0.26, "#6d5638");
    }
  }
  ring(true);
  // крупные пустые панцири сторожат край
  for (const [x, y, s] of [[-106, 24, 1], [104, 20, 0.8]] as const) {
    ell(c, x, y - 6 * s, 24 * s, 15 * s, "#8f3f24");
    ell(c, x - 3 * s, y - 10 * s, 18 * s, 9 * s, "#cf6a3f");
    for (const d of [-1, 1]) line(c, [[x + d * 18 * s, y - 4 * s], [x + d * 30 * s, y + 2 * s], [x + d * 34 * s, y + 10 * s]], "#8f3f24", 4 * s);
  }
}

/** Гнездо лежит на земле: по глубине уходит под всех, кто внутри него (волна крабов встаёт кольцом в ~112). */
const NEST_UNDER = 220;

export function crabNest(x: number, y: number, broken: boolean): Piece {
  return mk(x, y, 180, ({ c, P, z, now }) => {
    const p = P(x, y);
    stamp(c, `nest-${broken ? 1 : 0}`, NEST_ART, p.X, p.Y, z, (g) => paintNest(g, broken));
    if (!broken)
      // яйца подрагивают, внутри просвечивает тень
      EGGS.forEach(([ex, ey, r], i) => {
        const beat = 1 + Math.max(0, Math.sin(now / 380 + i * 1.9)) * 0.07;
        const X = p.X + ex * z, Y = p.Y + (ey - r * 0.55) * z;
        ell(c, X, Y, r * 0.72 * beat * z, r * beat * z, "#e9d3b0");
        ell(c, X + 1.5 * z, Y + r * 0.2 * z, r * 0.42 * beat * z, r * 0.5 * beat * z, "rgba(190,80,50,0.55)");
        ell(c, X - r * 0.22 * z, Y - r * 0.4 * z, r * 0.2 * z, r * 0.3 * z, "rgba(255,255,245,0.8)");
      });
    for (let i = 0; i < 7; i++) {
      const k = (now / 1700 + i / 7) % 1;
      c.strokeStyle = `rgba(215,245,255,${0.7 * (1 - k)})`;
      c.lineWidth = 1.2 * z;
      c.beginPath();
      c.arc(p.X + Math.sin(i * 2.7) * 70 * z, p.Y + (8 - k * 46) * z, (2 + (i % 3)) * z, 0, Math.PI * 2);
      c.stroke();
    }
  }, -NEST_UNDER);
}
