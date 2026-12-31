/** Лавки ярмарки: неподвижная часть рисуется один раз в свой холст, огни и пар - поверх каждый кадр. */
import { guest, gift, ornament, star, type Env } from "./scene";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Поле спрайта в единицах мира и масштаб запекания. */
const W = 120;
const H = 130;
const AX = 60;
const AY = 108;
const K = 2;
const ROOF = ["#c9433c", "#2f7a55", "#3b63a8", "#8a5a9e"];
const BULBS = ["255,214,90", "255,110,100", "120,190,255", "140,230,140"];

const poly = (c: C, p: number[], fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.fill();
};
const box = (c: C, x: number, y: number, w: number, h: number, fill: string) => {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
};
const dot = (c: C, x: number, y: number, r: number, fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};

function wares(c: C, kind: number) {
  if (kind === 0) {
    for (let i = 0; i < 4; i++) ornament(c, -28 + i * 13, -30, 5, i * 4 + i);
    star(c, 25, -33, 8);
  } else if (kind === 1) {
    for (let i = 0; i < 3; i++) {
      box(c, -30 + i * 11, -36, 8, 9, "#e9eef5");
      box(c, -29 + i * 11, -36, 6, 3, i === 1 ? "#6b4030" : "#c98a3a");
    }
    for (let i = 0; i < 4; i++) dot(c, 8 + i * 6, -30, 4, "#f08a24");
    dot(c, 29, -34, 5, "#b5763f");
  } else if (kind === 2) {
    for (let i = 0; i < 4; i++) gift(c, -26 + i * 17, -28, 7, i);
  } else {
    // лыжи и маленькие санки
    c.strokeStyle = "#d4483f";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-32, -26);
    c.lineTo(-24, -52);
    c.moveTo(-26, -26);
    c.lineTo(-18, -52);
    c.stroke();
    box(c, -8, -35, 24, 6, "#a9764a");
    box(c, -6, -39, 14, 4, "#d4483f");
    box(c, 22, -38, 10, 10, "#33404f");
    box(c, 19, -30, 16, 3, "#33404f");
  }
}

function bake(kind: number, open: boolean) {
  const cv = document.createElement("canvas");
  cv.width = W * K;
  cv.height = H * K;
  const c = cv.getContext("2d")!;
  c.setTransform(K, 0, 0, K, AX * K, AY * K);
  c.fillStyle = "rgba(40,70,110,0.22)";
  c.beginPath();
  c.ellipse(0, 2, 52, 17, 0, 0, TAU);
  c.fill();
  // задняя стенка и столбы
  box(c, -38, -70, 76, 48, "#6f4a30");
  for (let x = -38; x < 38; x += 11) box(c, x, -70, 1.5, 48, "#5a3a25");
  box(c, -42, -74, 6, 74, "#8b5e3c");
  box(c, 36, -74, 6, 74, "#8b5e3c");
  if (!open) {
    box(c, -36, -64, 72, 40, "#8b5e3c");
    for (let y = -62; y < -26; y += 9) box(c, -36, y, 72, 2, "#6f4a30");
  }
  // прилавок
  box(c, -44, -26, 88, 26, "#a9764a");
  for (let x = -44; x < 44; x += 14) box(c, x, -26, 1.5, 26, "#85592f");
  box(c, -47, -30, 94, 6, "#c4915e");
  // венок
  c.strokeStyle = "#2a7049";
  c.lineWidth = 4;
  c.beginPath();
  c.arc(0, -13, 8, 0, TAU);
  c.stroke();
  dot(c, 0, -5, 2.8, "#d4483f");
  if (open) wares(c, kind);
  // крыша с полосами и снегом
  poly(c, [-54, -70, -34, -100, 34, -100, 54, -70], ROOF[kind]);
  for (let i = -1; i <= 1; i += 2) poly(c, [i * 30, -70, i * 19, -100, i * 9, -100, i * 14, -70], "rgba(255,255,255,0.28)");
  poly(c, [-36, -97, -34, -103, 34, -103, 36, -97, 22, -92, 8, -96, -8, -91, -22, -96], "#f8fbff");
  for (let x = -50; x <= 50; x += 10) dot(c, x, -69, 4.6, "#f8fbff");
  // бочка и ящик с подарком
  box(c, -58, -22, 14, 22, "#8b5e3c");
  box(c, -58, -17, 14, 2, "#4a3a2a");
  box(c, -58, -7, 14, 2, "#4a3a2a");
  dot(c, -51, -23, 6, "#f08a24");
  box(c, 45, -14, 14, 14, "#b98a57");
  gift(c, 52, -12, 6, kind + 1);
  return cv;
}

export class FairArt {
  private cache: (HTMLCanvasElement | undefined)[] = [];

  free() {
    for (const cv of this.cache) if (cv) cv.width = cv.height = 0;
    this.cache = [];
  }

  draw(e: Env, X: number, Y: number, kind: number, open: boolean) {
    const { c, z, now } = e;
    // торговец стоит за прилавком: сначала он, потом лавка поверх нижней части
    const img = (this.cache[kind * 2 + (open ? 1 : 0)] ??= bake(kind, open));
    c.drawImage(img, X - AX * z, Y - AY * z, W * z, H * z);
    if (open) {
      c.save();
      c.beginPath();
      c.rect(X - 36 * z, Y - 74 * z, 72 * z, 45 * z);
      c.clip();
      guest(c, X + (kind % 2 ? -12 : 14) * z, Y - 20 * z, z, kind, now, false);
      // колпак торговца
      const gx = X + (kind % 2 ? -12 : 14) * z;
      const bob = Math.abs(Math.sin(now / 130 + kind)) * 2 * z;
      poly(c, [gx - 8 * z, Y - 45 * z - bob, gx + 8 * z, Y - 45 * z - bob, gx + 7 * z, Y - 62 * z - bob], ROOF[(kind + 1) % 4]);
      dot(c, gx + 7 * z, Y - 62 * z - bob, 3 * z, "#fff");
      c.restore();
    }
    // гирлянда по краю крыши и фонарь: светят и ночью, когда лавка закрыта
    for (let i = 0; i < 7; i++) {
      const color = BULBS[(i + kind) % 4];
      const bx = X + (-45 + i * 15) * z;
      const by = Y + (-64 + (i % 2) * 3) * z;
      dot(c, bx, by, 2.4 * z, `rgb(${color})`);
      if (e.night > 0.1) e.glow(bx, by, (7 + 2 * Math.sin(now / 320 + i + kind)) * z, color, 0.5 * e.night);
    }
    dot(c, X + 39 * z, Y - 46 * z, 5 * z, "#ffd27a");
    if (e.night > 0.1) e.glow(X + 39 * z, Y - 46 * z, 40 * z, "255,196,110", 0.5 * e.night);
    if (open && kind === 1) for (let i = 0; i < 3; i++) {
      const k = (now / 1400 + i / 3) % 1;
      c.globalAlpha = 0.4 * (1 - k);
      dot(c, X + (-26 + i * 11 + Math.sin(k * 6) * 3) * z, Y - (38 + k * 22) * z, (2 + k * 3) * z, "#fff");
      c.globalAlpha = 1;
    }
  }
}

/** Угощение в копытцах (товары 4..8). */
export function treat(c: C, x: number, y: number, z: number, item: number, now: number) {
  if (item <= 5) {
    box(c, x - 5 * z, y - 5 * z, 10 * z, 10 * z, "#e9eef5");
    box(c, x - 4 * z, y - 5 * z, 8 * z, 3 * z, item === 5 ? "#6b4030" : "#c98a3a");
    for (let i = 0; i < 2; i++) {
      const k = (now / 900 + i / 2) % 1;
      c.globalAlpha = 0.5 * (1 - k);
      dot(c, x + Math.sin(k * 7 + i) * 3 * z, y - (8 + k * 14) * z, (1.5 + k * 2) * z, "#fff");
    }
    c.globalAlpha = 1;
  } else if (item === 7) {
    dot(c, x, y, 6 * z, "#f08a24");
    dot(c, x + 2 * z, y - 6 * z, 2 * z, "#2a7049");
  } else {
    dot(c, x, y, 6.5 * z, item === 6 ? "#a8672f" : "#d29b5d");
    for (const [dx, dy] of [[-2, -2], [2, 0], [-1, 3]]) dot(c, x + dx * z, y + dy * z, 1.2 * z, item === 6 ? "#fff" : "#6b4030");
  }
}

/** Шляпа, шарф и метла поверх снеговика (биты 1, 2, 4). Рост - как у scene.snowman из шести частей. */
export function snowmanExtras(c: C, X: number, Y: number, z: number, mask: number) {
  if (mask & 4) {
    c.strokeStyle = "#8b5e3c";
    c.lineWidth = 3 * z;
    c.beginPath();
    c.moveTo(X + 22 * z, Y);
    c.lineTo(X + 30 * z, Y - 52 * z);
    c.stroke();
    poly(c, [X + 27 * z, Y - 48 * z, X + 34 * z, Y - 49 * z, X + 39 * z, Y - 66 * z, X + 23 * z, Y - 64 * z], "#d9b25a");
  }
  if (mask & 2) {
    box(c, X - 13 * z, Y - 47 * z, 26 * z, 7 * z, "#3b63a8");
    box(c, X + 4 * z, Y - 43 * z, 7 * z, 17 * z, "#3b63a8");
    box(c, X + 4 * z, Y - 33 * z, 7 * z, 3 * z, "#f8fbff");
  }
  if (mask & 1) {
    box(c, X - 14 * z, Y - 72 * z, 28 * z, 5 * z, "#8e2b28");
    box(c, X - 9 * z, Y - 90 * z, 18 * z, 19 * z, "#c9433c");
    box(c, X - 9 * z, Y - 77 * z, 18 * z, 4 * z, "#ffd54a");
  }
}
