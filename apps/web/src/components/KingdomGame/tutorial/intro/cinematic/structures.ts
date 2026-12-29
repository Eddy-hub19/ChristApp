/** Дом Старого Варнавы и причал: объёмные модели из того же «дерева», что и судно. */
import { KY, KZ, TAU, makeCanvas, random, type RGB, type V3 } from "./iso";
import { face, frameOf, line, type Frame } from "./ship";

export const HOUSE = { x: -300, y: 70 };
/** Начало причала на берегу и его конец на воде. */
export const PIER = { x: -430, y: 225, endX: -505, endY: 440 };

export function box(c: CanvasRenderingContext2D, f: Frame, u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, color: RGB) {
  face(c, f, [[u0, v0, z0], [u1, v0, z0], [u1, v0, z1], [u0, v0, z1]], color, [0, -1, 0]);
  face(c, f, [[u0, v0, z0], [u0, v1, z0], [u0, v1, z1], [u0, v0, z1]], color, [-1, 0, 0]);
  face(c, f, [[u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1]], color, [1, 0, 0]);
  face(c, f, [[u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1]], color, [0, 1, 0]);
  face(c, f, [[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], color, [0, 0, 1]);
}

function house(c: CanvasRenderingContext2D, f: Frame) {
  const a = 68, b = 46, wall = 62, ridge = 122;
  box(c, f, -a - 4, a + 4, -b - 4, b + 4, 0, 13, [150, 144, 140]);
  box(c, f, -a, a, -b, b, 13, wall, [240, 216, 168]);
  // фронтоны
  for (const s of [-1, 1]) face(c, f, [[s * a, -b, wall], [s * a, b, wall], [s * a, 0, ridge - 6]], [228, 200, 152], [s, 0, 0]);
  // брусья фахверка
  const beams: V3[][] = [];
  for (const u of [-a, -a * 0.36, a * 0.36, a]) beams.push([[u, b, 13], [u, b, wall]]);
  beams.push([[-a, b, wall], [a, b, wall]], [[-a, b, 15], [a, b, 15]], [[a, b, 13], [a, b, wall]], [[a, -b, 13], [a, -b, wall]], [[a, b, wall], [a, -b, wall]], [[a, b, wall], [a, 0, ridge - 8]], [[a, -b, wall], [a, 0, ridge - 8]]);
  for (const p of beams) line(c, f, p, "#7a4a28", 4);
  // дверь с козырьком
  face(c, f, [[-13, b + 1, 13], [13, b + 1, 13], [13, b + 1, 44], [0, b + 1, 52], [-13, b + 1, 44]], [126, 72, 40], [0, 1, 0]);
  for (const u of [-6, 0, 6]) line(c, f, [[u, b + 2, 15], [u, b + 2, 46]], "rgba(70,36,16,0.7)", 1.2);
  line(c, f, [[7, b + 3, 29], [8, b + 3, 29]], "#f2c14e", 3.4);
  // окна с тёплым светом, ставнями и цветами
  const windows: [number, boolean][] = [[-44, false], [44, false], [0, true]];
  for (const [at, side] of windows) {
    const p = (d: number, z: number, out = 1.2): V3 => (side ? [a + out, at + d, z] : [at + d, b + out, z]);
    const n: V3 = side ? [1, 0, 0] : [0, 1, 0];
    face(c, f, [p(-12, 28), p(12, 28), p(12, 50), p(-12, 50)], [112, 68, 40], n);
    face(c, f, [p(-9, 31, 2), p(9, 31, 2), p(9, 47, 2), p(-9, 47, 2)], [255, 220, 130], n, undefined, 1.25);
    line(c, f, [p(0, 31, 3), p(0, 47, 3)], "#7a4a28", 1.6);
    line(c, f, [p(-9, 39, 3), p(9, 39, 3)], "#7a4a28", 1.6);
    for (const s of [-1, 1]) face(c, f, [p(s * 12, 29, 2), p(s * 20, 29, 2), p(s * 20, 49, 2), p(s * 12, 49, 2)], [64, 130, 112], n);
    face(c, f, [p(-13, 22, 4), p(13, 22, 4), p(13, 28, 4), p(-13, 28, 4)], [140, 84, 48], n);
    for (let i = -10; i <= 10; i += 5) line(c, f, [p(i, 29, 5), p(i + 1, 30, 5)], i % 10 ? "#f58fb0" : "#ffd45c", 4);
  }
  // крыша из черепицы
  const rows = 7, cols = 12;
  const eave = b + 17, over = a + 14;
  const rnd = random(8);
  for (const s of [-1, 1]) {
    for (let j = 0; j < rows; j++) {
      const k0 = j / rows, k1 = (j + 1) / rows;
      const p = (u: number, k: number): V3 => [u, s * eave * (1 - k), wall - 8 + (ridge - wall + 8) * k + Math.sin(k * Math.PI) * -5];
      for (let i = -(j % 2); i < cols; i++) {
        const u0 = Math.max(-over, -over + ((i + (j % 2) * 0.5) / cols) * over * 2);
        const u1 = Math.min(over, -over + ((i + 1 + (j % 2) * 0.5) / cols) * over * 2);
        const tone = rnd();
        face(c, f, [p(u0, k0), p(u1, k0), p(u1, k1), p(u0, k1)], tone < 0.33 ? [196, 74, 52] : tone < 0.66 ? [214, 90, 60] : [178, 66, 50], [0, s, 0.8], "rgba(90,26,20,0.75)");
      }
    }
    line(c, f, [[-over, s * eave, wall - 8], [over, s * eave, wall - 8]], "#8a4a2a", 3.6);
    for (const u of [-over, over]) line(c, f, [[u, s * eave, wall - 8], [u, 0, ridge]], "#8a4a2a", 3.6);
  }
  line(c, f, [[-over, 0, ridge + 1], [over, 0, ridge + 1]], "#6e2c20", 6);
  // труба
  box(c, f, -46, -28, -26, -8, 84, 138, [168, 110, 92]);
  box(c, f, -49, -25, -29, -5, 138, 144, [120, 82, 72]);
  // фонарь у двери, бочка и поленница
  box(c, f, 20, 26, b + 1, b + 6, 34, 44, [255, 214, 110]);
  for (let i = 0; i < 9; i++) box(c, f, -a - 24, -a - 6, -20 + (i % 3) * 11 + (i > 5 ? 5 : 0), -10 + (i % 3) * 11 + (i > 5 ? 5 : 0), Math.floor(i / 3) * 8, Math.floor(i / 3) * 8 + 7, [150, 96, 52]);
}

const HOUSE_YAW = -0.52;
const HOUSE_SIZE = 1.55;

/** Порог дома в координатах острова - отсюда выходит Варнава. */
export const DOOR = { x: HOUSE.x - Math.sin(HOUSE_YAW) * 47 * HOUSE_SIZE, y: HOUSE.y + Math.cos(HOUSE_YAW) * 47 * HOUSE_SIZE };

/** Открывающаяся дверь поверх запечённого дома: `open` 0..1. */
export function drawDoor(c: CanvasRenderingContext2D, ground: number, open: number) {
  if (open <= 0) return;
  const f = frameOf({ x: 0, y: 0, heading: HOUSE_YAW, roll: 0, pitch: 0, heave: 0 });
  c.save();
  c.translate(HOUSE.x, HOUSE.y * KY - ground * KZ);
  c.scale(HOUSE_SIZE, HOUSE_SIZE);
  const b = 49;
  face(c, f, [[-13, b, 13], [13, b, 13], [13, b, 44], [0, b, 52], [-13, b, 44]], [96, 54, 26], [0, 1, 0]);
  face(c, f, [[-10, b + 0.5, 13], [10, b + 0.5, 13], [10, b + 0.5, 43], [0, b + 0.5, 49], [-10, b + 0.5, 43]], [255, 196, 96], [0, 1, 0], undefined, 1.15);
  // створка поворачивается на петлях
  const a = open * 1.7;
  const du = Math.cos(a) * 26, dv = Math.sin(a) * 26;
  face(c, f, [[-13, b + 1, 13], [-13 + du, b + 1 + dv, 13], [-13 + du, b + 1 + dv, 46], [-13, b + 1, 46]], [138, 80, 44], null, "rgba(60,30,12,0.8)");
  c.restore();
}

/** Дом отдельной картинкой: `left`/`top` - где она стоит на карте острова. */
export function houseStamp(res: number, ground: number) {
  const w = 470, h = 390, ax = 235, ay = 300;
  const { cv, g } = makeCanvas(w * res, h * res);
  g.setTransform(res * HOUSE_SIZE, 0, 0, res * HOUSE_SIZE, ax * res, ay * res);
  house(g, frameOf({ x: 0, y: 0, heading: HOUSE_YAW, roll: 0, pitch: 0, heave: 0 }));
  return { cv, left: HOUSE.x - ax, top: HOUSE.y * KY - ground * KZ - ay };
}

/** Где над домом выходит дым (спроецированные координаты острова). */
export function chimneyAt(ground: number): [number, number] {
  const [x, y] = frameOf({ x: 0, y: 0, heading: HOUSE_YAW, roll: 0, pitch: 0, heave: 0 }).at(-37, -17, 148);
  return [HOUSE.x + x * HOUSE_SIZE, HOUSE.y * KY - ground * KZ + y * HOUSE_SIZE];
}

/** `fine` - вблизи тропинка выложена камнями, а не точками. */
export function drawPier(c: CanvasRenderingContext2D, height: (x: number, y: number) => number, fine = false) {
  const dx = PIER.endX - PIER.x, dy = PIER.endY - PIER.y;
  const len = Math.hypot(dx, dy);
  const heading = Math.atan2(dy, dx);
  // тропинка от дома к причалу
  const r = random(14);
  const at = (t: number): [number, number] => [HOUSE.x - 6 + (PIER.x - HOUSE.x + 6) * t + Math.sin(t * 7) * 12, HOUSE.y + 88 + (PIER.y - HOUSE.y - 88) * t];
  const ground = (x: number, y: number) => y * KY - Math.max(0, height(x, y)) * KZ;
  const blob = (x: number, y: number, rx: number, ry: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fill();
  };
  if (fine) {
    for (let i = 0; i < 420; i++) {
      const [x, y] = at(r());
      blob(x + (r() - 0.5) * 24, ground(x, y) + (r() - 0.5) * 9, 6 + r() * 4, 3 + r() * 2, r() < 0.5 ? "rgba(214,178,120,0.55)" : "rgba(190,152,98,0.5)");
    }
    for (let i = 0; i < 95; i++) {
      const [x, y] = at((i + r() * 0.7) / 95);
      const sx = x + ((i % 3) - 1) * 8 + (r() - 0.5) * 5, sy = ground(x, y) + (r() - 0.5) * 5;
      const rx = 3.4 + r() * 2.4, ry = 2 + r() * 1.2;
      blob(sx + 0.8, sy + 1.4, rx, ry, "rgba(90,62,34,0.42)");
      blob(sx, sy, rx, ry, r() < 0.5 ? "#d9c7a2" : "#c7b492");
      blob(sx - rx * 0.25, sy - ry * 0.35, rx * 0.55, ry * 0.45, "rgba(255,246,220,0.6)");
    }
  } else {
    for (let i = 0; i < 150; i++) {
      const [x, y] = at(i / 149);
      const color = r() < 0.5 ? "rgba(222,188,128,0.92)" : "rgba(202,166,108,0.92)";
      blob(x + (r() - 0.5) * 9, ground(x, y), 8 + r() * 5, 4 + r() * 3, color);
    }
  }
  const f = frameOf({ x: PIER.x, y: PIER.y, heading, roll: 0, pitch: 0, heave: 0 });
  const post = (u: number, v: number, top: number) => {
    line(c, f, [[u, v, -2], [u, v, top]], "#5a3820", 9);
    line(c, f, [[u - 1, v + 1, 0], [u - 1, v + 1, top]], "#9a6a3e", 3);
    const [x, y] = f.at(u, v, top);
    c.fillStyle = "#c99a62";
    c.beginPath();
    c.ellipse(x, y, 5, 3, 0, 0, TAU);
    c.fill();
  };
  c.fillStyle = "rgba(6,50,70,0.28)";
  c.beginPath();
  for (const [u, v] of [[10, -26], [len, -26], [len, 26], [10, 26]]) {
    const [x, y] = f.at(u, v, 0);
    c.lineTo(x + 9, y + 9);
  }
  c.fill();
  for (let u = 20; u <= len; u += 46) for (const v of [-25, 25]) post(u, v, 16);
  for (let u = -12; u < len + 4; u += 11) box(c, f, u, u + 9.6, -27 - r() * 3, 27 + r() * 3, 16, 20 + r() * 1.5, r() < 0.5 ? [186, 134, 78] : [166, 116, 68]);
  for (let u = 20; u <= len; u += 46) for (const v of [-27, 27]) post(u, v, 36);
  for (const v of [-27, 27]) {
    for (let u = 20; u + 46 <= len; u += 46) line(c, f, [[u, v, 33], [u + 23, v, 26], [u + 46, v, 33]], "#d9b878", 2);
  }
  // фонарь на конце причала
  line(c, f, [[len - 6, -27, 36], [len - 6, -27, 74]], "#4c2b15", 4);
  box(c, f, len - 11, len - 1, -32, -22, 68, 82, [255, 222, 130]);
  box(c, f, len - 13, len + 1, -34, -20, 82, 86, [70, 60, 66]);
}
