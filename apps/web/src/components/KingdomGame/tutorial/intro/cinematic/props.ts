/** Реквизит обучающих сценок: склад, стройка, меч, чучело волка, рюкзак, ресурсы и частицы. */
import { TAU, glow, hash, random, smooth, type V3 } from "./iso";
import { face, frameOf, line } from "./ship";
import { box } from "./structures";

type C = CanvasRenderingContext2D;

const still = (yaw: number) => frameOf({ x: 0, y: 0, heading: yaw, roll: 0, pitch: 0, heave: 0 });

function ellipse(c: C, x: number, y: number, rx: number, ry: number, color: string, turn = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, TAU);
  c.fill();
}

export function drawLog(c: C, x: number, y: number, s: number) {
  c.lineCap = "round";
  c.strokeStyle = "#5a3218";
  c.lineWidth = s * 0.72;
  c.beginPath();
  c.moveTo(x - s * 0.7, y + s * 0.2);
  c.lineTo(x + s * 0.55, y - s * 0.16);
  c.stroke();
  c.strokeStyle = "#b07440";
  c.lineWidth = s * 0.3;
  c.beginPath();
  c.moveTo(x - s * 0.7, y + s * 0.08);
  c.lineTo(x + s * 0.5, y - s * 0.27);
  c.stroke();
  ellipse(c, x + s * 0.55, y - s * 0.16, s * 0.24, s * 0.36, "#e8bd82", -0.28);
  ellipse(c, x + s * 0.55, y - s * 0.16, s * 0.11, s * 0.17, "#b98350", -0.28);
}

export function drawStone(c: C, x: number, y: number, s: number) {
  const facet = (pts: number[][], color: string) => {
    c.fillStyle = color;
    c.beginPath();
    for (const [u, v] of pts) c.lineTo(x + u * s, y + v * s);
    c.fill();
  };
  facet([[-0.8, 0.3], [-0.5, -0.4], [0.2, -0.65], [0.75, -0.15], [0.6, 0.45], [-0.3, 0.55]], "#8d8a92");
  facet([[-0.5, -0.4], [0.2, -0.65], [0.75, -0.15], [0, -0.05]], "#d6d2d4");
  facet([[0.75, -0.15], [0.6, 0.45], [0, -0.05]], "#6a6874");
}

/** Щепки или каменная крошка: `age` 0..1 после удара. */
export function burst(c: C, x: number, y: number, age: number, seed: number, stone: boolean) {
  if (age <= 0 || age >= 1) return;
  const r = random(seed);
  c.globalAlpha = 1 - age * age;
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * (0.05 + r() * 0.9), v = 24 + r() * 34;
    const px = x + Math.cos(a) * v * age, py = y + Math.sin(a) * v * age + 62 * age * age;
    c.save();
    c.translate(px, py);
    c.rotate(r() * 3 + age * 9 * (r() - 0.5));
    c.fillStyle = stone ? ["#d6d2d4", "#8d8a92", "#a9a5aa"][i % 3] : ["#e8bd82", "#a9703c", "#78b54a"][i % 3];
    if (stone) c.fillRect(-2.4, -2, 4.8, 4);
    else c.fillRect(-3.4, -1.3, 6.8, 2.6);
    c.restore();
  }
  glow(c, x, y, 10 + age * 16, stone ? "230,228,224" : "255,238,196", 0.7 * (1 - age));
  c.globalAlpha = 1;
}

/** Открытый склад: навес на столбах, полки с тем, что принесли. */
export function drawStorehouse(c: C, logs: number, stones: number) {
  const f = still(-0.18);
  const shadow = [[-58, -30], [62, -30], [62, 40], [-58, 40]].map(([u, v]) => f.at(u, v, 0));
  c.fillStyle = "rgba(40,50,20,0.26)";
  c.beginPath();
  for (const [x, y] of shadow) c.lineTo(x + 8, y + 3);
  c.fill();
  box(c, f, -52, 52, -28, 26, 0, 5, [150, 112, 74]);
  box(c, f, -50, 50, -28, -23, 5, 52, [176, 126, 76]);
  for (let u = -40; u < 50; u += 12) line(c, f, [[u, -22, 6], [u, -22, 50]], "rgba(70,40,18,0.55)", 1);
  box(c, f, -46, 46, -22, -12, 26, 29, [150, 100, 58]);
  // дрова на полу, камни на полке
  for (let i = 0; i < logs; i++) {
    const [x, y] = f.at(-36 + (i % 4) * 11 + (i >= 4 ? 5 : 0), 2, 10 + Math.floor(i / 4) * 8);
    drawLog(c, x, y, 9);
  }
  for (let i = 0; i < stones; i++) {
    const [x, y] = f.at(12 + (i % 3) * 13, i >= 3 ? -16 : 2, i >= 3 ? 33 : 10);
    drawStone(c, x, y, 7.5);
  }
  for (const u of [-50, 46]) box(c, f, u, u + 5, 22, 27, 5, 46, [126, 80, 44]);
  // крыша-навес с черепицей
  const p = (u: number, k: number): V3 => [u, -34 + 68 * k, 68 - 18 * k];
  const rnd = random(5);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 9; i++) {
      const u0 = -60 + i * 13.3, u1 = u0 + 13.3, tone = rnd();
      face(c, f, [p(u0, j / 4), p(u1, j / 4), p(u1, (j + 1) / 4), p(u0, (j + 1) / 4)], tone < 0.5 ? [72, 128, 112] : [86, 146, 126], [0, 0.3, 1], "rgba(24,60,52,0.8)");
    }
  }
  line(c, f, [p(-60, 1), p(60, 1)], "#8a5a30", 3.4);
}

/** Дом на площадке строится по частям: `k` 0 - колышки, 1 - готов. */
export function drawBuild(c: C, k: number, time: number) {
  const f = still(-0.34);
  const a = 40, b = 30, wall = 38, ridge = 72;
  c.fillStyle = "rgba(150,112,70,0.55)";
  c.beginPath();
  for (const [u, v] of [[-a - 9, -b - 9], [a + 9, -b - 9], [a + 9, b + 9], [-a - 9, b + 9]]) c.lineTo(...f.at(u, v, 0));
  c.fill();
  if (k < 0.3) {
    for (const [u, v] of [[-a - 9, -b - 9], [a + 9, -b - 9], [a + 9, b + 9], [-a - 9, b + 9]]) line(c, f, [[u, v, 0], [u, v, 14]], "#8a5a30", 3.6);
    line(c, f, [[-a - 9, -b - 9, 11], [a + 9, -b - 9, 11], [a + 9, b + 9, 11], [-a - 9, b + 9, 11], [-a - 9, -b - 9, 11]], "#e8d8a8", 1.2);
  }
  // фундамент: камни ложатся по периметру
  const stones: V3[] = [];
  for (let u = -a; u < a; u += 16) stones.push([u, -b, 0]);
  for (let v = -b; v < b; v += 15) stones.push([-a, v, 0], [a - 14, v, 0]);
  for (let u = -a; u < a; u += 16) stones.push([u, b - 6, 0]);
  const laid = smooth(0.04, 0.3, k) * stones.length;
  stones.forEach(([u, v], i) => {
    if (i < laid) box(c, f, u, u + 14, v, v + 7, 0, 9 + (i % 2) * 1.5, [158, 152, 148]);
  });
  // стены доска за доской
  const rows = 6;
  const up = smooth(0.3, 0.66, k) * rows;
  for (let j = 0; j < Math.ceil(up); j++) {
    const z0 = 9 + (j * (wall - 9)) / rows, z1 = 9 + (Math.min(j + 1, up) * (wall - 9)) / rows;
    box(c, f, -a + 2, a - 2, -b + 2, b - 2, z0, z1, j % 2 ? [236, 208, 156] : [222, 190, 136]);
  }
  if (k > 0.3) for (const [u, v] of [[-a + 2, b - 2], [a - 2, b - 2], [a - 2, -b + 2]]) line(c, f, [[u, v, 8], [u, v, 9 + (wall - 9) * smooth(0.3, 0.6, k)]], "#7a4a28", 3.4);
  if (k > 0.64) {
    face(c, f, [[-9, b - 1, 9], [9, b - 1, 9], [9, b - 1, 29], [0, b - 1, 34], [-9, b - 1, 29]], [126, 72, 40], [0, 1, 0]);
    for (const u of [-25, 25]) {
      face(c, f, [[u - 7, b - 1, 18], [u + 7, b - 1, 18], [u + 7, b - 1, 30], [u - 7, b - 1, 30]], [255, 220, 130], [0, 1, 0], "#7a4a28", 1.2);
      line(c, f, [[u, b, 18], [u, b, 30]], "#7a4a28", 1.2);
    }
  }
  // крыша: сперва стропила, потом черепица
  const tiled = smooth(0.68, 0.97, k);
  if (k > 0.6) {
    for (const u of [-a, 0, a]) line(c, f, [[u, b + 8, wall - 3], [u, 0, ridge], [u, -b - 8, wall - 3]], "#8a5a30", 3);
    line(c, f, [[-a, 0, ridge], [a, 0, ridge]], "#8a5a30", 3);
  }
  if (tiled > 0) {
    for (const s of [-1, 1]) face(c, f, [[s * a, -b, wall], [s * a, b, wall], [s * a, 0, ridge - 5]], [226, 198, 150], [s, 0, 0]);
    const rows2 = 4, cols = 7;
    let n = 0;
    for (const s of [-1, 1]) {
      for (let j = 0; j < rows2; j++) {
        const p = (u: number, q: number): V3 => [u, s * (b + 10) * (1 - q), wall - 5 + (ridge - wall + 5) * q];
        for (let i = 0; i < cols; i++, n++) {
          if (n / (rows2 * cols * 2) > tiled) continue;
          const u0 = -a - 8 + (i / cols) * (a + 8) * 2, u1 = -a - 8 + ((i + 1) / cols) * (a + 8) * 2;
          face(c, f, [p(u0, j / rows2), p(u1, j / rows2), p(u1, (j + 1) / rows2), p(u0, (j + 1) / rows2)], hash(i, j + s * 3) < 0.5 ? [196, 74, 52] : [216, 92, 62], [0, s, 0.8], "rgba(90,26,20,0.75)");
        }
      }
    }
  }
  if (tiled > 0.98) {
    line(c, f, [[-a - 8, 0, ridge + 1], [a + 8, 0, ridge + 1]], "#6e2c20", 4);
    line(c, f, [[a, 0, ridge], [a, 0, ridge + 24]], "#5a3820", 2.4);
    const [x, y] = f.at(a, 0, ridge + 24);
    const wave = Math.sin(time * 4) * 2.5;
    c.fillStyle = "#ffd45c";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 10, y + wave - 1, x + 20, y + 4 + wave);
    c.lineTo(x, y + 10);
    c.fill();
  }
  // пыль и искры, пока идёт стройка
  if (k > 0.02 && k < 0.99) {
    const top = k < 0.3 ? 10 : k < 0.66 ? 10 + (wall - 9) * smooth(0.3, 0.66, k) : wall + (ridge - wall) * tiled;
    for (let i = 0; i < 10; i++) {
      const q = (i / 10 + time * 0.9) % 1;
      const [x, y] = f.at(Math.sin(i * 2.4) * a, Math.cos(i * 3.7) * b, top + q * 16);
      glow(c, x, y, 5 + q * 7, "255,240,200", 0.8 * (1 - q));
    }
  }
}

/** Соломенный волк для тренировки; `hit` 0..1 - насколько свежий удар. */
export function drawDummy(c: C, x: number, y: number, wobble: number) {
  ellipse(c, x + 5, y + 2, 17, 7, "rgba(30,45,20,0.3)");
  c.save();
  c.translate(x, y);
  c.rotate(wobble);
  c.scale(0.86, 0.86);
  c.strokeStyle = "#6a4222";
  c.lineCap = "round";
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, -44);
  c.moveTo(-17, -32);
  c.lineTo(17, -36);
  c.stroke();
  // мешок с соломой вместо туловища
  const g = c.createLinearGradient(-15, 0, 15, 0);
  g.addColorStop(0, "#b9b3ab");
  g.addColorStop(1, "#6d6873");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-11, -40);
  c.quadraticCurveTo(-19, -20, -9, -13);
  c.lineTo(10, -13);
  c.quadraticCurveTo(19, -22, 11, -40);
  c.fill();
  c.strokeStyle = "#e8c662";
  c.lineWidth = 1.6;
  for (let i = -8; i <= 8; i += 3.2) {
    c.beginPath();
    c.moveTo(i, -14);
    c.lineTo(i * 1.5, -6 + Math.abs(i % 2) * 3);
    c.stroke();
  }
  // голова с ушами и пуговичными глазами
  ellipse(c, 0, -51, 13, 12, "#8b8590");
  for (const s of [-1, 1]) {
    c.fillStyle = "#8b8590";
    c.beginPath();
    c.moveTo(s * 4, -60);
    c.lineTo(s * 13, -72);
    c.lineTo(s * 13, -53);
    c.fill();
    ellipse(c, s * 5, -53, 2.2, 2.2, "#2a2028");
  }
  ellipse(c, 0, -46, 7, 5.4, "#c9c3c4");
  ellipse(c, 0, -48.5, 2.6, 2, "#2a2028");
  c.restore();
}

/** Меч: рукоять в точке (x, y), клинок под углом `angle`. */
export function drawSword(c: C, x: number, y: number, angle: number, length: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const g = c.createLinearGradient(0, -4, 0, 4);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.5, "#c9d6e4");
  g.addColorStop(1, "#7f8ea4");
  c.fillStyle = g;
  c.strokeStyle = "#3f4b60";
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(5, -3.6);
  c.lineTo(length - 7, -2.8);
  c.lineTo(length, 0);
  c.lineTo(length - 7, 2.8);
  c.lineTo(5, 3.6);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#e9b84a";
  c.beginPath();
  c.roundRect(2, -9, 4.6, 18, 2);
  c.fill();
  c.stroke();
  c.fillStyle = "#7a4a28";
  c.fillRect(-7, -2.6, 9, 5.2);
  ellipse(c, -8, 0, 3.4, 3.4, "#e9b84a");
  c.restore();
}

export function drawBackpack(c: C, x: number, y: number, s: number, fill: number) {
  const puff = 1 + fill * 0.22;
  c.fillStyle = "#8c4f2a";
  c.strokeStyle = "#4a2812";
  c.lineWidth = s * 0.08;
  c.beginPath();
  c.roundRect(x - (s * puff) / 2, y - s * 0.6 * puff, s * puff, s * 1.15 * puff, s * 0.34);
  c.fill();
  c.stroke();
  c.fillStyle = "#b06a38";
  c.beginPath();
  c.roundRect(x - s * 0.5 * puff, y - s * 0.66 * puff, s * puff, s * 0.52, [s * 0.34, s * 0.34, s * 0.18, s * 0.18]);
  c.fill();
  c.stroke();
  c.fillStyle = "#f2c14e";
  c.fillRect(x - s * 0.1, y - s * 0.3 * puff, s * 0.2, s * 0.22);
}

/** Табличка рюкзака над овечкой: сколько чего и сколько мест занято. */
export function drawInventory(c: C, x: number, y: number, logs: number, stones: number, scale: number, font: string) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = "rgba(9,28,46,0.84)";
  c.strokeStyle = "rgba(255,216,119,0.8)";
  c.lineWidth = 1.4;
  c.beginPath();
  c.roundRect(-52, -46, 104, 44, 12);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(-6, -2);
  c.lineTo(0, 6);
  c.lineTo(6, -2);
  c.fill();
  c.font = `700 14px ${font}`;
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.fillStyle = "#fff5de";
  drawLog(c, -36, -31, 11);
  c.fillStyle = "#fff5de";
  c.fillText(String(logs), -23, -30);
  drawStone(c, 16, -30, 10);
  c.fillStyle = "#fff5de";
  c.fillText(String(stones), 29, -30);
  const used = Math.min(1, (logs + stones) / 10);
  c.fillStyle = "rgba(255,245,222,0.2)";
  c.beginPath();
  c.roundRect(-40, -16, 80, 6, 3);
  c.fill();
  c.fillStyle = used > 0.75 ? "#ff9d5c" : "#8fd66a";
  if (used > 0) {
    c.beginPath();
    c.roundRect(-40, -16, 80 * used, 6, 3);
    c.fill();
  }
  c.restore();
}

export type Stuff = "log" | "stone";
export const drawStuff = (c: C, kind: Stuff, x: number, y: number, s: number) => (kind === "log" ? drawLog(c, x, y, s) : drawStone(c, x, y, s));
