import type { Sprite } from "./kingdomSprites";

/**
 * Переносной деревянный сундук: доски, железные обвязки, небольшой замок, объёмная крышка и мягкая тень.
 * Рисуется один раз в offscreen-canvas (несколько углов крышки), в кадре только drawImage.
 * Свет слева сверху: левая грань светлее правой. Сундук всегда выровнен по экрану (поворот не нужен).
 *
 * hop - фаза анимации поднятия/установки: 1 в начале, плавно падает до 0 (0 - покой).
 */

const SS = 2;
const Sx = 10; // полудлина по X (мир), экранная ширина = 2*(Sx+Sy)
const Sy = 7;
const BODY_H = 11;
const LID_T = 5;
const LID_STEPS = 4; // кэшированных углов крышки: 0..LID_STEPS (0 закрыта, LID_STEPS открыта)
const OPEN_DEG = 108;

type Ctx = CanvasRenderingContext2D;
type P2 = [number, number];

const WOOD = "#b4824c";
const WOOD_DK = "#8a5c34";
const IRON = "#4b515c";
const IRON_HI = "#9aa3b2";
const BRASS = "#e2b85b";
const BRASS_DK = "#9c7428";

function tint(hex: string, f: number): string {
  const v = hex.replace("#", "");
  const c = (i: number) => Math.max(0, Math.min(255, Math.round(parseInt(v.slice(i, i + 2), 16) * f)));
  return `rgb(${c(0)},${c(2)},${c(4)})`;
}

/** Сцена: мир (X,Y,Z) -> экран. Центр основания (0,0,0) в (cx,cy); ось X вправо-вниз, Y влево-вниз. */
function mk(g: Ctx, cx: number, cy: number) {
  const pr = (X: number, Y: number, Z: number): P2 => [cx + (X - Y), cy + (X + Y) * 0.5 - Z];
  // свет слева сверху: левая грань (+Y) светлее правой (+X)
  const LX = -0.2;
  const LY = 0.7;
  const LZ = 0.8;
  const ln = Math.hypot(LX, LY, LZ);
  const shadeOf = (ny: number, nz: number) => 0.62 + 0.5 * Math.max(0, (ny * LY + nz * LZ) / (ln * Math.hypot(ny, nz) || 1));

  /** Призма: профиль в плоскости (Y,Z) против часовой стрелки, выдавлен по X от xa до xb. */
  const extrude = (prof: P2[], xa: number, xb: number, base: string, grad = true, cap = true) => {
    const n = prof.length;
    for (let i = 0; i < n; i++) {
      const a = prof[i];
      const b = prof[(i + 1) % n];
      const ny = b[1] - a[1];
      const nz = -(b[0] - a[0]);
      if (ny + nz <= 0.001) continue; // не видна
      const f = shadeOf(ny, nz);
      const q = [pr(xa, a[0], a[1]), pr(xb, a[0], a[1]), pr(xb, b[0], b[1]), pr(xa, b[0], b[1])];
      g.beginPath();
      g.moveTo(...q[0]);
      for (let k = 1; k < 4; k++) g.lineTo(...q[k]);
      g.closePath();
      if (grad) {
        const top = Math.min(q[0][1], q[1][1], q[2][1], q[3][1]);
        const bot = Math.max(q[0][1], q[1][1], q[2][1], q[3][1]);
        const gr = g.createLinearGradient(0, top, 0, bot);
        gr.addColorStop(0, tint(base, f * 1.06));
        gr.addColorStop(1, tint(base, f * 0.86));
        g.fillStyle = gr;
      } else g.fillStyle = tint(base, f);
      g.fill();
    }
    if (!cap) return;
    // торец при xb (нормаль +X): всегда видим
    g.beginPath();
    prof.forEach(([y, z], i) => (i ? g.lineTo(...pr(xb, y, z)) : g.moveTo(...pr(xb, y, z))));
    g.closePath();
    g.fillStyle = tint(base, 0.66);
    g.fill();
  };

  const outline = (prof: P2[], xa: number, xb: number, color: string, w = 0.8) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.lineJoin = "round";
    const n = prof.length;
    for (let i = 0; i < n; i++) {
      const a = prof[i];
      const b = prof[(i + 1) % n];
      if (b[1] - a[1] - (b[0] - a[0]) <= 0.001) continue;
      g.beginPath();
      g.moveTo(...pr(xb, a[0], a[1]));
      g.lineTo(...pr(xb, b[0], b[1]));
      g.stroke();
    }
    void xa;
  };

  const inflate = (prof: P2[], d: number): P2[] => {
    let my = 0;
    let mz = 0;
    for (const [y, z] of prof) {
      my += y;
      mz += z;
    }
    my /= prof.length;
    mz /= prof.length;
    return prof.map(([y, z]) => {
      const dy = y - my;
      const dz = z - mz;
      const l = Math.hypot(dy, dz) || 1;
      return [y + (dy / l) * d, z + (dz / l) * d] as P2;
    });
  };

  return { pr, extrude, outline, inflate };
}

/** Профиль крышки (s вдоль глубины от петли, n толщина), ступенчатый свод для объёма. */
const LID: P2[] = [
  [0, 0],
  [2 * Sy, 0],
  [2 * Sy, LID_T - 2.2],
  [2 * Sy - 1.2, LID_T - 0.8],
  [2 * Sy - 3.4, LID_T + 0.25],
  [Sy, LID_T + 0.8],
  [3.4, LID_T + 0.25],
  [1.2, LID_T - 0.8],
  [0, LID_T - 2.2],
];

function rot(p: P2[], deg: number, hy: number, hz: number): P2[] {
  const t = (deg * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  return p.map(([sx, n]) => [hy + sx * c - n * s, hz + sx * s + n * c] as P2);
}

/** Рисует сундук: центр основания (cx,cy), крышка раскрыта на deg градусов. Тень отдельно. */
/** Материалы уровней: I - доски с железом, II - тёмный дуб со сталью и уголками, III - красное дерево с золотом. */
const LOOKS = [
  { wood: WOOD, band: IRON, bandHi: IRON_HI, lockHi: "#f1d27e", lockLo: BRASS_DK },
  { wood: "#7d5636", band: "#5d7284", bandHi: "#cfe0ee", lockHi: "#e6eef6", lockLo: "#6f8496" },
  { wood: "#8c3b30", band: "#b98a2c", bandHi: "#ffe39a", lockHi: "#fff0b0", lockLo: "#a8781f" },
] as const;

function paintChest(g: Ctx, cx: number, cy: number, deg: number, lv = 1) {
  const look = LOOKS[Math.max(0, Math.min(2, lv - 1))];
  const { pr, extrude, outline, inflate } = mk(g, cx, cy);
  const x0 = -Sx;
  const x1 = Sx;
  const y0 = -Sy;
  const y1 = Sy;
  const BODY: P2[] = [
    [y0, 0],
    [y1, 0],
    [y1, BODY_H],
    [y0, BODY_H],
  ];
  const bandX: [number, number][] = [
    [-7.2, -5.2],
    [5.2, 7.2],
  ];

  // корпус
  extrude(BODY, x0, x1, look.wood);
  outline(BODY, x0, x1, "rgba(50,28,10,0.55)", 0.9);
  // швы досок на левой (+Y) и правой (+X) гранях
  g.lineWidth = 0.8;
  for (const z of [BODY_H / 3, (BODY_H * 2) / 3]) {
    g.strokeStyle = "rgba(55,30,12,0.42)";
    g.beginPath();
    g.moveTo(...pr(x0, y1, z));
    g.lineTo(...pr(x1, y1, z));
    g.moveTo(...pr(x1, y1, z));
    g.lineTo(...pr(x1, y0, z));
    g.stroke();
    g.strokeStyle = "rgba(255,238,200,0.2)";
    g.beginPath();
    g.moveTo(...pr(x0, y1, z - 0.8));
    g.lineTo(...pr(x1, y1, z - 0.8));
    g.stroke();
  }
  // стыки досок
  g.strokeStyle = "rgba(55,30,12,0.3)";
  for (const [xx, zz] of [[-1.8, 0], [2.6, 1], [-8.8, 1]] as [number, number][]) {
    g.beginPath();
    g.moveTo(...pr(xx, y1, zz * BODY_H * 0.33));
    g.lineTo(...pr(xx, y1, (zz + 1) * BODY_H * 0.33));
    g.stroke();
  }
  // металлические обвязки корпуса
  for (const [a, b] of bandX) {
    extrude(inflate([[y0, 0.5], [y1, 0.5], [y1, BODY_H], [y0, BODY_H]], 0.55), a, b, look.band, false, false);
    g.strokeStyle = look.bandHi;
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(...pr(a + 0.4, y1 + 0.55, 0.8));
    g.lineTo(...pr(a + 0.4, y1 + 0.55, BODY_H - 0.4));
    g.stroke();
  }
  // угловой уголок на нижней кромке торца и заклёпки
  g.fillStyle = look.bandHi;
  for (const [a, b] of bandX) {
    for (const z of [2.2, BODY_H - 2.4]) {
      const p = pr((a + b) / 2, y1 + 0.6, z);
      g.beginPath();
      g.arc(p[0], p[1], 0.65, 0, Math.PI * 2);
      g.fill();
    }
  }

  // внутренность при открытой крышке
  if (deg > 4) {
    const ix0 = x0 + 1.3;
    const ix1 = x1 - 1.3;
    const iy0 = y0 + 1.3;
    const iy1 = y1 - 1.3;
    g.save();
    g.beginPath();
    g.moveTo(...pr(ix0, iy0, BODY_H));
    g.lineTo(...pr(ix1, iy0, BODY_H));
    g.lineTo(...pr(ix1, iy1, BODY_H));
    g.lineTo(...pr(ix0, iy1, BODY_H));
    g.closePath();
    g.clip();
    g.fillStyle = "#33200f";
    g.fillRect(cx - 30, cy - 40, 60, 60);
    // внутренние задние стенки: +Y-грань задней-правой и +X-грань задней-левой
    const gr = g.createLinearGradient(0, pr(0, iy0, BODY_H)[1], 0, pr(0, iy0, BODY_H - 8)[1]);
    gr.addColorStop(0, tint(WOOD_DK, 0.95));
    gr.addColorStop(1, "#2a190b");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(...pr(ix0, iy0, BODY_H));
    g.lineTo(...pr(ix1, iy0, BODY_H));
    g.lineTo(...pr(ix1, iy0, BODY_H - 8));
    g.lineTo(...pr(ix0, iy0, BODY_H - 8));
    g.fill();
    const gl = g.createLinearGradient(0, pr(ix0, 0, BODY_H)[1], 0, pr(ix0, 0, BODY_H - 8)[1]);
    gl.addColorStop(0, tint(WOOD_DK, 0.8));
    gl.addColorStop(1, "#24150a");
    g.fillStyle = gl;
    g.beginPath();
    g.moveTo(...pr(ix0, iy0, BODY_H));
    g.lineTo(...pr(ix0, iy1, BODY_H));
    g.lineTo(...pr(ix0, iy1, BODY_H - 8));
    g.lineTo(...pr(ix0, iy0, BODY_H - 8));
    g.fill();
    g.restore();
    // замочная петля на внутренней стороне корпуса
  }

  // крышка вокруг петли (Y=y0, Z=BODY_H)
  const lidProf = rot(LID, deg, y0, BODY_H);
  const lx0 = x0 - 0.6;
  const lx1 = x1 + 0.6;
  extrude(lidProf, lx0, lx1, look.wood);
  outline(lidProf, lx0, lx1, "rgba(50,28,10,0.55)", 0.9);
  // доски на видимых гранях крышки: светлая кромка на гребне свода
  g.strokeStyle = "rgba(255,238,200,0.28)";
  g.lineWidth = 0.8;
  const ridge = rot([[Sy, LID_T + 0.8]], deg, y0, BODY_H)[0];
  g.beginPath();
  g.moveTo(...pr(lx0 + 0.6, ridge[0], ridge[1]));
  g.lineTo(...pr(lx1, ridge[0], ridge[1]));
  g.stroke();
  // металлические полосы поперёк крышки
  for (const [a, b] of bandX) {
    extrude(inflate(lidProf, 0.55), a, b, look.band, false, false);
    // блик на полосе
    const hi = rot([[Sy, LID_T + 0.8 + 0.55]], deg, y0, BODY_H)[0];
    g.strokeStyle = "rgba(190,200,215,0.55)";
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(...pr(a + 0.4, hi[0], hi[1]));
    g.lineTo(...pr(a + 0.4, hi[0] + 0.01, hi[1]));
    g.stroke();
  }

  // замок: латунная накладка на шве крышки и корпуса по центру левой грани
  const lockZ0 = BODY_H - 4.2;
  const lockZ1 = BODY_H + 0.2;
  g.beginPath();
  g.moveTo(...pr(-2.4, y1 + 0.55, lockZ0));
  g.lineTo(...pr(2.4, y1 + 0.55, lockZ0));
  g.lineTo(...pr(2.4, y1 + 0.55, lockZ1));
  g.lineTo(...pr(-2.4, y1 + 0.55, lockZ1));
  g.closePath();
  const lg = g.createLinearGradient(0, pr(0, y1, lockZ1)[1], 0, pr(0, y1, lockZ0)[1]);
  lg.addColorStop(0, look.lockHi);
  lg.addColorStop(1, look.lockLo);
  g.fillStyle = lg;
  g.fill();
  g.strokeStyle = "rgba(60,38,10,0.7)";
  g.lineWidth = 0.7;
  g.stroke();
  const k = pr(0, y1 + 0.6, lockZ0 + 1.9);
  g.fillStyle = "#2b1c0c";
  g.beginPath();
  g.ellipse(k[0], k[1], 0.75, 1.0, 0, 0, Math.PI * 2);
  g.fill();
  // дужка
  g.strokeStyle = lv === 2 ? look.bandHi : BRASS;
  g.lineWidth = 0.9;
  const hk = pr(0, y1 + 0.6, lockZ1 + 0.1);
  g.beginPath();
  g.arc(hk[0], hk[1] - 0.2, 1.5, Math.PI, 0);
  g.stroke();
  if (lv < 2) return;
  // кованые уголки на передних рёбрах
  g.strokeStyle = look.band;
  g.lineWidth = 2;
  g.lineJoin = "round";
  for (const [xx, dir] of [[x0, 1], [x1, -1]] as const) {
    for (const [z, dz] of [[1, 3.4], [BODY_H - 1, -3.4]] as const) {
      g.beginPath();
      g.moveTo(...pr(xx + dir * 3.2, y1 + 0.5, z));
      g.lineTo(...pr(xx, y1 + 0.5, z));
      g.lineTo(...pr(xx, y1 + 0.5, z + dz));
      g.stroke();
    }
  }
  if (lv >= 3) {
    // самоцвет на замке и золотой кант по нижней кромке
    g.strokeStyle = look.bandHi;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(...pr(x0, y1 + 0.4, 0.8));
    g.lineTo(...pr(x1, y1 + 0.4, 0.8));
    g.lineTo(...pr(x1, y0, 0.8));
    g.stroke();
    g.fillStyle = "#3fd0d8";
    g.beginPath();
    g.arc(k[0], k[1] - 0.4, 1.3, 0, Math.PI * 2);
    g.fill();
  }
}

function shadow(g: Ctx, cx: number, cy: number, k = 1, a = 1) {
  g.save();
  g.translate(cx + 1.5, cy + 1.5);
  g.scale(1, 0.46);
  const r = 25 * k;
  const grd = g.createRadialGradient(0, 0, 3, 0, 0, r);
  grd.addColorStop(0, `rgba(25,35,20,${0.4 * a})`);
  grd.addColorStop(0.55, `rgba(25,35,20,${0.2 * a})`);
  grd.addColorStop(1, "rgba(25,35,20,0)");
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/* ---------- кэш спрайтов ---------- */

const SW = 64;
const SH = 74;
const CX = SW / 2;
const CY = SH - 20; // центр основания внутри спрайта

interface Pair {
  body: HTMLCanvasElement;
  full: Sprite;
}
const cache = new Map<number, Pair>();
let shadowCv: HTMLCanvasElement | null = null;

function canvas(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(w * SS);
  cv.height = Math.ceil(h * SS);
  const g = cv.getContext("2d")!;
  g.scale(SS, SS);
  return { cv, g };
}

function level(i: number, lv = 1): Pair {
  const key = lv * 10 + i;
  const hit = cache.get(key);
  if (hit) return hit;
  const deg = (OPEN_DEG * i) / LID_STEPS;
  const a = canvas(SW, SH);
  paintChest(a.g, CX, CY, deg, lv);
  const b = canvas(SW, SH);
  shadow(b.g, CX, CY);
  paintChest(b.g, CX, CY, deg, lv);
  const pair: Pair = { body: a.cv, full: { cv: b.cv, ax: CX, ay: CY, k: 1 / SS } };
  cache.set(key, pair);
  return pair;
}

function shadowSprite(): HTMLCanvasElement {
  if (shadowCv) return shadowCv;
  const { cv, g } = canvas(SW, 40);
  shadow(g, SW / 2, 20);
  shadowCv = cv;
  return cv;
}

/** Закрытый сундук на земле. Якорь - центр основания. */
export function chestSprite(): Sprite {
  return level(0).full;
}

/** Сундук с поднятой крышкой (для превью и анимации открытия). */
export function chestOpenSprite(): Sprite {
  return level(LID_STEPS).full;
}

const ease = (t: number) => t * t * (3 - 2 * t);

/** Сундук на земле. lift 0..1 - раскрытие крышки; hop 1..0 - анимация установки/поднятия (0 - покой). */
export function drawChestOnGround(ctx: CanvasRenderingContext2D, X: number, Y: number, zoom: number, lift: number, hop: number, lv = 1) {
  const i = Math.max(0, Math.min(LID_STEPS, Math.round(lift * LID_STEPS)));
  const { body } = level(i, lv);
  const w = body.width / SS;
  const h = body.height / SS;
  const sh = shadowSprite();
  if (hop <= 0) {
    ctx.drawImage(level(i, lv).full.cv, X - CX * zoom, Y - CY * zoom, w * zoom, h * zoom);
    return;
  }
  // установка: сундук падает с небольшой высоты, в конце мягко приседает
  const t = Math.min(1, hop);
  const air = ease(t) * 9;
  const land = t < 0.3 ? Math.sin((t / 0.3) * Math.PI) * 0.08 : 0; // сжатие при касании
  const sy = 1 - land;
  const sx = 1 + land * 0.8;
  ctx.save();
  ctx.globalAlpha = 1 - 0.35 * ease(t);
  ctx.drawImage(sh, X - (SW / 2) * zoom, Y - 20 * zoom, SW * zoom, 40 * zoom);
  ctx.restore();
  ctx.save();
  ctx.translate(X, Y - air * zoom);
  ctx.scale(sx, sy);
  ctx.drawImage(body, -CX * zoom, -CY * zoom, w * zoom, h * zoom);
  ctx.restore();
}

/**
 * Сундук, притянутый верёвкой к спине овечки. X,Y - якорь овечки на экране (центр тела), screenAng - её экранный
 * угол взгляда (голова в направлении (cos, sin), sin>0 - лицом к зрителю), r - радиус овечки (экранные px с зумом).
 * hop 1..0: сундук взлетает с земли перед овечкой на спину.
 */
export function drawChestCarried(ctx: CanvasRenderingContext2D, X: number, Y: number, zoom: number, screenAng: number, hop: number, r = 24.3 * zoom, lv = 1, side = 0) {
  const { body } = level(0, lv);
  const w = body.width / SS;
  const h = body.height / SS;
  const ca = Math.cos(screenAng);
  const sa = Math.sin(screenAng);
  const front = sa > 0; // лицом к зрителю: голова внизу экрана, спина (и сундук) выше
  // side: -1/1 - два сундука рядом (крепкое телосложение)
  const s = side ? 0.54 : 0.68;
  // положение на спине: смещение от центра тела против взгляда и вверх
  let cx = X - ca * r * 0.2 + side * r * 0.4;
  let cy = Y - sa * r * 0.12 - r * (front ? 0.16 : 0.1);
  if (hop > 0) {
    const e = ease(1 - Math.min(1, hop));
    const gx = X + ca * r * 1.05;
    const gy = Y + sa * r * 0.5 + r * 0.45;
    cx = gx + (cx - gx) * e;
    cy = gy + (cy - gy) * e - Math.sin(e * Math.PI) * 10 * zoom;
  }
  const k = zoom * s;
  // верёвочная петля под сундуком: огибает тело со стороны зрителя, обходя голову
  ctx.save();
  ctx.lineCap = "round";
  const rw = r * 0.62;
  const rx = X - ca * r * 0.1;
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? "rgba(230,205,150,0.55)" : "#7a5a34";
    ctx.lineWidth = pass ? Math.max(0.7, 0.7 * zoom) : Math.max(1.3, 1.6 * zoom);
    const ry = Y - r * (pass ? 0.05 : 0.02);
    ctx.beginPath();
    let pen = false;
    for (let k = 0; k <= 10; k++) {
      const th = Math.PI * (0.05 + k * 0.09);
      const px = Math.cos(th);
      const py = Math.sin(th);
      if (px * ca + py * sa > 0.5) {
        pen = false;
        continue;
      }
      const sx = rx + px * rw;
      const sy = ry + py * rw * 0.5;
      if (pen) ctx.lineTo(sx, sy);
      else ctx.moveTo(sx, sy);
      pen = true;
    }
    ctx.stroke();
  }
  ctx.restore();
  // мягкая тень сундука на шерсти
  ctx.save();
  ctx.fillStyle = "rgba(30,25,20,0.18)";
  ctx.beginPath();
  ctx.ellipse(cx + 1 * zoom, cy + 3 * zoom * s, 16 * k, 6.5 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.drawImage(body, cx - CX * k, cy - CY * k, w * k, h * k);
  // узел и концы верёвки на передней грани
  ctx.save();
  ctx.strokeStyle = "#7a5a34";
  ctx.lineWidth = Math.max(1.2, 1.5 * zoom);
  ctx.lineCap = "round";
  const kx = cx + 1 * k;
  const ky = cy + (BODY_H * 0.2 + 3) * k;
  ctx.beginPath();
  ctx.moveTo(kx - 7 * k, ky - 1 * k);
  ctx.quadraticCurveTo(kx, ky + 4 * k, kx + 7 * k, ky - 1 * k);
  ctx.stroke();
  ctx.restore();
}

/* ---------- превью для UI ---------- */

let previewCv: HTMLCanvasElement | null = null;

/** Кэшированная картинка сундука (крышка приоткрыта) для интерфейса: 120x100 css px в 2x, прозрачный фон. */
export function chestPreview(): HTMLCanvasElement {
  if (previewCv) return previewCv;
  const W = 120;
  const H = 100;
  const S = 2;
  const cv = document.createElement("canvas");
  cv.width = W * S;
  cv.height = H * S;
  cv.style.width = `${W}px`;
  cv.style.height = `${H}px`;
  const g = cv.getContext("2d");
  if (g) {
    g.scale(S, S);
    const k = 1.9;
    g.translate(W / 2, 74);
    g.scale(k, k);
    shadow(g, 0, 0);
    paintChest(g, 0, 0, 26);
  }
  previewCv = cv;
  return cv;
}
