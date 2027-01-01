/**
 * Праздничная ограда: густой забор из туи со снегом на ветках, венками и тёплыми гирляндами. Проходы, границы и
 * коллизии те же, что у деревянного забора: участки приходят из разметки острова. Всё рисуется один раз в слой острова.
 */
import { ISO_X, ISO_Y } from "../kingdomMap";
import { noise } from "./snow";
import type { FenceRun } from "./fence";

type C = CanvasRenderingContext2D;
type Pt = [number, number];

const TAU = Math.PI * 2;
/** Шаг между туями в мировых единицах: меньше ширины куста, чтобы стена была сплошной. */
const STEP = 15;
const BOX = { w: 44, h: 60, ox: 22, oy: 52 };
const SS = 2;
const iso = (x: number, y: number): Pt => [(x - y) * ISO_X, (x + y) * ISO_Y];

function oval(g: C, x: number, y: number, rx: number, ry: number, fill: string, turn = 0) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, TAU);
  g.fill();
}

const GREENS = [["#163f2c", "#1f5a3a", "#2f7a4a"], ["#14402f", "#1d5b44", "#2b7b56"], ["#1b4328", "#286134", "#3a8044"]];
let tuis: HTMLCanvasElement[] | null = null;

/** Туя: плотный конус из чешуйчатых веточек; снег лежит клочками на самих ветках. */
function paintTui(v: number) {
  const cv = document.createElement("canvas");
  cv.width = BOX.w * SS;
  cv.height = BOX.h * SS;
  const g = cv.getContext("2d")!;
  g.setTransform(SS, 0, 0, SS, BOX.ox * SS, BOX.oy * SS);
  const [dark, mid, light] = GREENS[v];
  const tall = 40 + v * 3;
  const half = (y: number) => 14 * Math.pow(Math.sin(Math.PI * Math.min(0.93, 0.16 + (y / tall) * 0.82)), 0.8);
  // сердцевина, чтобы стена не просвечивала
  g.fillStyle = dark;
  g.beginPath();
  g.moveTo(0, -tall - 3);
  g.quadraticCurveTo(17, -tall * 0.45, 11, -1);
  g.quadraticCurveTo(0, 4, -11, -1);
  g.quadraticCurveTo(-17, -tall * 0.45, 0, -tall - 3);
  g.fill();
  // веточки снизу вверх; свет слева
  for (let row = 0; row < 11; row++) {
    const y = 2 + (row / 10) * (tall - 4);
    const w = half(y);
    const n = Math.max(2, Math.round(w / 3.2));
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1) - 0.5;
      const seed = v * 977 + row * 31 + i;
      const x = u * w * 1.85 + (noise(seed) - 0.5) * 3;
      const color = u < -0.12 ? light : u > 0.24 ? dark : mid;
      oval(g, x, -y + (noise(seed + 4) - 0.5) * 2.5, 4.4, 2.4, color, u * 1.5 - 0.25 + (noise(seed + 9) - 0.5) * 0.5);
    }
  }
  // снег на ветках: белый клочок с голубой тенью под ним
  for (let i = 0; i < 13; i++) {
    const seed = v * 131 + i * 7;
    const y = 10 + noise(seed) * (tall - 12);
    const x = (noise(seed + 1) - 0.6) * half(y) * 1.7;
    const r = 2.2 + noise(seed + 2) * 2.2;
    oval(g, x + 0.4, -y + 1, r, r * 0.46, "#a9c8e6", -0.25);
    oval(g, x, -y, r * 0.92, r * 0.42, "#f6faff", -0.25);
  }
  oval(g, -0.5, -tall - 1, 3.4, 2.4, "#ffffff");
  return cv;
}

/** Венок с красным бантом на стене из туи. */
function wreath(g: C, x: number, y: number, seed: number) {
  // светлая хвоя на тёмной подложке: иначе венок сливается со стеной
  oval(g, x, y, 12.5, 12.5, "rgba(8,30,20,0.55)");
  g.lineWidth = 5.4;
  g.strokeStyle = "#4f9a4c";
  g.beginPath();
  g.arc(x, y, 8, 0, TAU);
  g.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    oval(g, x + Math.cos(a) * 8.4, y + Math.sin(a) * 8.4, 3.6, 1.8, i % 2 ? "#a8d672" : "#6fb857", a + 0.9);
  }
  for (let i = 0; i < 5; i++) {
    const a = noise(seed + i) * TAU;
    oval(g, x + Math.cos(a) * 8, y + Math.sin(a) * 8, 1.9, 1.9, i % 2 ? "#e4453b" : "#f3c64f");
  }
  const by = y + 8.5;
  g.fillStyle = "#d5342f";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(x, by);
    g.quadraticCurveTo(x + s * 9, by - 6, x + s * 7.5, by + 1.5);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(x, by);
    g.lineTo(x + s * 5, by + 8);
    g.lineTo(x + s * 1.5, by + 7);
    g.closePath();
    g.fill();
  }
  oval(g, x, by, 2, 2, "#ff6a5e");
}

const BULBS = ["#ffd978", "#ffc45a", "#fff0b8"];

/** Провисающая гирлянда между столбиками; лампочки с мягким ореолом видны и днём. */
function garland(g: C, a: Pt, b: Pt, seed: number) {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2 + 9;
  g.strokeStyle = "#27472f";
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.quadraticCurveTo(mx, my, b[0], b[1]);
  g.stroke();
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const x = (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * mx + t * t * b[0];
    const y = (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * my + t * t * b[1] + 1.8;
    const color = BULBS[(seed + i) % 3];
    oval(g, x, y, 4.2, 4.2, "rgba(255,196,90,0.24)");
    oval(g, x, y, 1.9, 2.3, color);
  }
}

/** Рисует забор; в `lights` попадают точки свечения гирлянд (изометрия игры) для ночной подсветки. */
export function hedge(g: C, runs: FenceRun[], lights: Pt[]) {
  tuis ??= [0, 1, 2].map(paintTui);
  const items: { depth: number; draw: () => void }[] = [];
  const planted = new Set<string>();
  let span = 0;
  for (const run of runs) {
    for (let i = 0; i < run.length; i++) {
      const a = run[i];
      const b = run[i + 1] ?? a;
      const n = a === b ? 1 : Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
      for (let k = 0; k < n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n;
        const y = a[1] + ((b[1] - a[1]) * k) / n;
        const key = `${Math.round(x)},${Math.round(y)}`;
        if (planted.has(key)) continue;
        planted.add(key);
        const seed = Math.round(x * 7 + y * 13);
        const [X, Y] = iso(x, y);
        const s = 0.9 + noise(seed) * 0.16;
        items.push({
          depth: Y,
          draw: () => {
            oval(g, X + 4, Y + 2, 13, 5, "rgba(60,92,146,0.24)");
            g.drawImage(tuis![Math.floor(noise(seed + 3) * 3) % 3], X - BOX.ox * s, Y - BOX.oy * s, BOX.w * s, BOX.h * s);
            oval(g, X, Y + 1.5, 11 * s, 3.6, "#eef6ff");
          },
        });
      }
      if (a === b) continue;
      const pa = iso(a[0], a[1]);
      const pb = iso(b[0], b[1]);
      const front = Math.max(pa[1], pb[1]) + 0.5;
      const index = span++;
      const from: Pt = [pa[0], pa[1] - 27];
      const to: Pt = [pb[0], pb[1] - 27];
      items.push({ depth: front, draw: () => garland(g, from, to, index) });
      lights.push([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 6]);
      if (index % 3 === 1) {
        const X = (pa[0] + pb[0]) / 2;
        const Y = (pa[1] + pb[1]) / 2 - 12;
        items.push({ depth: front + 0.1, draw: () => wreath(g, X, Y, index * 17) });
      }
    }
  }
  g.save();
  g.lineCap = "round";
  items.sort((p, q) => p.depth - q.depth).forEach((it) => it.draw());
  g.restore();
}
