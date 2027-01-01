/** Пассажирские сани: 16 запечённых направлений, верёвка и бубенцы. */
import { ISO_X, ISO_Y } from "../kingdomMap";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const DIRS = 16;
const SIZE = 150;
const AX = 75;
const AY = 92;
const K = 2;

/** Точка корпуса: вдоль `a`, поперёк `b`, высота `h` - в мировых единицах, проекция как у земли. */
function project(ang: number) {
  const ux = Math.cos(ang), uy = Math.sin(ang);
  return (a: number, b: number, h: number): [number, number] => {
    const x = ux * a - uy * b;
    const y = uy * a + ux * b;
    return [(x - y) * ISO_X, (x + y) * ISO_Y - h];
  };
}

function path(c: C, pts: [number, number][], close = true) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  if (close) c.closePath();
}

function bake(dir: number) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = SIZE * K;
  const c = cv.getContext("2d")!;
  c.setTransform(K, 0, 0, K, AX * K, AY * K);
  c.lineCap = c.lineJoin = "round";
  const P = project((dir / DIRS) * TAU);
  const fill = (pts: [number, number][], color: string) => {
    path(c, pts);
    c.fillStyle = color;
    c.fill();
  };
  const line = (pts: [number, number][], color: string, w: number) => {
    path(c, pts, false);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  };
  fill([P(-30, -18, 0), P(30, -18, 0), P(30, 18, 0), P(-30, 18, 0)], "rgba(40,70,110,0.22)");
  // дальний от зрителя борт рисуется первым
  const sides = [-19, 19].sort((a, b) => P(0, a, 0)[1] - P(0, b, 0)[1]);
  const runner = (s: number) => {
    line([P(-32, s, 2), P(28, s, 2), P(38, s, 6), P(42, s, 15), P(36, s, 19)], "#8b5e3c", 4);
    line([P(-20, s, 3), P(-20, s, 14)], "#6f4a30", 3);
    line([P(18, s, 3), P(18, s, 14)], "#6f4a30", 3);
  };
  runner(sides[0]);
  fill([P(-30, -18, 15), P(28, -18, 15), P(28, 18, 15), P(-30, 18, 15)], "#a9764a");
  runner(sides[1]);
  line([P(-30, sides[1], 14), P(28, sides[1], 14)], "#c4915e", 5);
  // красная подушка и плед
  fill([P(-24, -15, 19), P(8, -15, 19), P(8, 15, 19), P(-24, 15, 19)], "#c9433c");
  fill([P(4, -16, 21), P(22, -16, 21), P(22, 16, 21), P(4, 16, 21)], "#3f7d63");
  for (const a of [9, 16]) line([P(a, -16, 21), P(a, 16, 21)], "#f4e3b0", 1.6);
  // спинка
  fill([P(-30, -18, 15), P(-30, 18, 15), P(-34, 18, 40), P(-34, -18, 40)], "#8b5e3c");
  line([P(-34, -18, 40), P(-34, 18, 40)], "#c4915e", 4);
  for (const b of [-9, 0, 9]) line([P(-31, b, 17), P(-33, b, 37)], "#6f4a30", 2);
  for (const s of [-19, 19]) {
    const [x, y] = P(36, s, 17);
    c.fillStyle = "#ffd54a";
    c.beginPath();
    c.arc(x, y + 3, 3.2, 0, TAU);
    c.fill();
    c.fillStyle = "#8a6a1e";
    c.fillRect(x - 0.6, y + 4, 1.2, 2.4);
  }
  return cv;
}

export class SleighArt {
  private cache: (HTMLCanvasElement | undefined)[] = [];

  free() {
    for (const cv of this.cache) if (cv) cv.width = cv.height = 0;
    this.cache = [];
  }

  /** `ang` - курс в мире, рад. */
  draw(c: C, X: number, Y: number, z: number, ang: number, cargo: number) {
    const dir = ((Math.round((ang / TAU) * DIRS) % DIRS) + DIRS) % DIRS;
    const img = (this.cache[dir] ??= bake(dir));
    c.drawImage(img, X - AX * z, Y - AY * z, SIZE * z, SIZE * z);
    // мешки с грузом
    for (let i = 0; i < Math.ceil(cargo / 10); i++) {
      c.fillStyle = i % 2 ? "#c9a56b" : "#b38f57";
      c.beginPath();
      c.ellipse(X + (i - 1) * 11 * z, Y - (24 + (i % 2) * 3) * z, 9 * z, 8 * z, 0, 0, TAU);
      c.fill();
    }
  }

  /** Верёвка от носа саней к овечке: провисает, когда длиннее расстояния. */
  rope(c: C, ax: number, ay: number, bx: number, by: number, z: number, slack: number) {
    c.strokeStyle = "#d9b98a";
    c.lineWidth = 2.4 * z;
    c.beginPath();
    c.moveTo(ax, ay);
    c.quadraticCurveTo((ax + bx) / 2, Math.max(ay, by) + slack * 26 * z, bx, by);
    c.stroke();
  }
}
