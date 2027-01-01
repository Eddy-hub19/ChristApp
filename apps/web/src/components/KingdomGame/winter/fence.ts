/**
 * Зимний деревянный забор: объёмные столбики и брусья, снег лежит только на их верхних гранях.
 * Рисуется один раз в кэш спрайта острова, уже поверх снега на земле. Положение задаёт летняя разметка острова.
 */
import { ISO_X, ISO_Y } from "../kingdomMap";
import { noise } from "./snow";

type C = CanvasRenderingContext2D;
type Pt = [number, number];
/** Непрерывный участок забора между проёмами: мировые координаты столбиков по порядку. */
export type FenceRun = Pt[];

const TAU = Math.PI * 2;
/** Половина сечения столбика и бруса в мировых единицах. */
const POST = 4.2;
const RAIL = 2.2;
const POST_H = 27;
/** Низ и верх перекладин над землёй. */
const RAILS: [number, number][] = [
  [7, 12],
  [17, 22],
];

const iso = (x: number, y: number, z = 0): Pt => [(x - y) * ISO_X, (x + y) * ISO_Y - z];
const mix = (a: Pt, b: Pt, t: number, dy = 0): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + dy];

function poly(g: C, pts: Pt[], fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

function line(g: C, a: Pt, b: Pt, color: string, width: number) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.lineTo(b[0], b[1]);
  g.stroke();
}

function oval(g: C, x: number, y: number, rx: number, ry: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
}

/** Снежный валик вдоль отрезка: бугристый верх, ровное основание, голубая тень по нижнему краю. */
function drift(g: C, a: Pt, b: Pt, seed: number, height: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(2, Math.round(len / 7));
  const top: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const taper = i === 0 || i === n ? 0.15 : 1;
    top.push(mix(a, b, t, -height * taper * (0.55 + noise(seed + i) * 0.75)));
  }
  g.beginPath();
  g.moveTo(a[0], a[1]);
  for (let i = 1; i < n; i++) {
    const m = mix(top[i], top[i + 1], 0.5);
    g.quadraticCurveTo(top[i][0], top[i][1], m[0], m[1]);
  }
  g.lineTo(b[0], b[1]);
  g.closePath();
  g.fillStyle = "#f7fbff";
  g.fill();
  line(g, a, b, "rgba(150,182,222,0.85)", 1.1);
}

/** Брус между двумя столбиками вдоль оси мира: боковая грань к зрителю, верхняя грань, волокна и снег. */
function rail(g: C, a: Pt, b: Pt, z0: number, z1: number, upper: boolean, seed: number) {
  const alongX = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
  const ox = alongX ? 0 : RAIL;
  const oy = alongX ? RAIL : 0;
  // ближняя и дальняя кромки бруса на заданной высоте
  const near = (p: Pt, z: number) => iso(p[0] + ox, p[1] + oy, z);
  const far = (p: Pt, z: number) => iso(p[0] - ox, p[1] - oy, z);
  // грань вдоль x смотрит на юго-запад (на свету), вдоль y - на юго-восток (в тени)
  const side = alongX ? "#b07b47" : "#93633a";
  poly(g, [near(a, z1), near(b, z1), near(b, z0), near(a, z0)], side);
  poly(g, [far(a, z1), far(b, z1), near(b, z1), near(a, z1)], "#d3a56c");
  line(g, near(a, z0 + 0.7), near(b, z0 + 0.7), "rgba(62,34,14,0.55)", 1.4);
  line(g, near(a, z1 - 0.5), near(b, z1 - 0.5), "rgba(255,226,176,0.6)", 1);
  // волокна: короткие штрихи разной длины
  for (let i = 0; i < 3; i++) {
    const t = 0.08 + i * 0.3 + noise(seed + i * 5) * 0.08;
    const z = z0 + 1.6 + noise(seed + i * 9) * (z1 - z0 - 3);
    line(g, mix(near(a, z), near(b, z), t), mix(near(a, z), near(b, z), t + 0.14 + noise(seed + i) * 0.1), "rgba(74,42,18,0.5)", 0.9);
  }
  const p = mix(far(a, z1), near(a, z1), 0.55);
  const q = mix(far(b, z1), near(b, z1), 0.55);
  if (upper) {
    // сверху снег лежит двумя-тремя наносами, между ними видно дерево
    const cut = 0.4 + noise(seed + 41) * 0.2;
    drift(g, mix(p, q, 0.04), mix(p, q, cut - 0.04), seed + 3, 2.8);
    drift(g, mix(p, q, cut + 0.05), mix(p, q, 0.96), seed + 17, 3.1);
  } else if (noise(seed + 7) > 0.35) {
    // нижняя перекладина прикрыта верхней: только небольшой нанос
    const t = 0.15 + noise(seed + 11) * 0.45;
    drift(g, mix(p, q, t), mix(p, q, t + 0.28), seed + 23, 1.8);
  }
}

/** Столбик: две видимые грани, волокна, сучок и снежная шапка на торце. */
function post(g: C, x: number, y: number, seed: number) {
  const h = POST_H + Math.round(noise(seed) * 2);
  const L = iso(x - POST, y + POST);
  const B = iso(x + POST, y + POST);
  const R = iso(x + POST, y - POST);
  const T = iso(x - POST, y - POST);
  const up = (p: Pt, z = h): Pt => [p[0], p[1] - z];
  // сугроб у подножия
  oval(g, B[0], B[1] - 2.4, POST * 2.1, POST * 0.9, "rgba(176,202,234,0.75)");
  poly(g, [up(L), up(B), B, L], "#a9743f");
  poly(g, [up(B), up(R), R, B], "#7d522d");
  // волокна на обеих гранях
  for (const [a, b, color] of [[L, B, "rgba(70,40,16,0.45)"], [B, R, "rgba(48,26,10,0.5)"]] as [Pt, Pt, string][]) {
    for (let i = 0; i < 2; i++) {
      const t = 0.28 + i * 0.42 + (noise(seed + i * 13) - 0.5) * 0.18;
      const z = 3 + noise(seed + i * 3 + a[0]) * 7;
      line(g, up(mix(a, b, t), z), up(mix(a, b, t), z + 8 + noise(seed + i) * 8), color, 0.9);
    }
  }
  const knot = up(mix(L, B, 0.55), 7 + noise(seed + 5) * 12);
  oval(g, knot[0], knot[1], 1.3, 1.8, "rgba(74,42,18,0.8)");
  // свет по ребру и тень у земли
  line(g, up(B), B, "rgba(255,222,170,0.45)", 1);
  line(g, up(L), L, "rgba(70,40,16,0.45)", 0.9);
  line(g, up(R), R, "rgba(40,20,8,0.5)", 0.9);
  poly(g, [up(L, 4), up(B, 4), up(R, 4), R, B, L], "rgba(46,32,40,0.22)");
  // торец
  poly(g, [up(T), up(R), up(B), up(L)], "#d9ad74");
  // снежная шапка: купол над торцом, слегка свисает на грани
  const l = up(L);
  const b = up(B);
  const r = up(R);
  const t = up(T);
  const peak = t[1] - 3.4 - noise(seed + 2) * 1.8;
  g.beginPath();
  g.moveTo(l[0] - 0.9, l[1]);
  g.bezierCurveTo(l[0] - 0.6, peak + 1.5, t[0] - 3, peak, t[0], peak);
  g.bezierCurveTo(t[0] + 3.5, peak, r[0] + 0.6, peak + 1.5, r[0] + 0.9, r[1]);
  g.quadraticCurveTo(mix(b, r, 0.5)[0], mix(b, r, 0.5)[1] + 2.6, b[0], b[1] + 0.8);
  g.quadraticCurveTo(mix(l, b, 0.5)[0], mix(l, b, 0.5)[1] + 2.6 + noise(seed + 8), l[0] - 0.9, l[1]);
  g.fillStyle = "#f4f9ff";
  g.fill();
  g.strokeStyle = "rgba(146,178,220,0.8)";
  g.lineWidth = 0.9;
  g.stroke();
  oval(g, t[0] - 1.4, peak + 2.4, POST * 0.85, 1.5, "#ffffff");
}

/** Весь забор острова. Тени кладутся первыми, дальше предметы от дальних к ближним. */
export function winterFence(g: C, runs: FenceRun[]) {
  g.save();
  g.lineCap = "round";
  const items: { depth: number; draw: () => void }[] = [];
  const posts = new Set<string>();
  for (const run of runs) {
    for (let i = 0; i < run.length; i++) {
      const a = run[i];
      const pa = iso(a[0], a[1]);
      const seed = Math.round(a[0] * 7 + a[1] * 13);
      const b = run[i + 1];
      if (b) {
        const pb = iso(b[0], b[1]);
        // мягкая тень пролёта: широкий бледный штрих и узкий плотнее
        line(g, [pa[0] + 4, pa[1] + 2], [pb[0] + 4, pb[1] + 2], "rgba(70,104,156,0.12)", 8);
        line(g, [pa[0] + 3, pa[1] + 1.5], [pb[0] + 3, pb[1] + 1.5], "rgba(70,104,156,0.16)", 3.5);
        // перекладины всегда раньше своих столбиков: концы прячутся в них, швов между пролётами нет
        const depth = Math.min(pa[1], pb[1]) - 0.5;
        RAILS.forEach(([z0, z1], k) => items.push({ depth, draw: () => rail(g, a, b, z0, z1, k === 1, seed + k * 101) }));
      }
      // угловой столбик общий для двух сторон острова
      const key = `${Math.round(a[0])},${Math.round(a[1])}`;
      if (posts.has(key)) continue;
      posts.add(key);
      oval(g, pa[0] + 5, pa[1] + 2.5, 10, 4, "rgba(60,92,146,0.22)");
      items.push({ depth: pa[1], draw: () => post(g, a[0], a[1], seed) });
    }
  }
  items.sort((p, q) => p.depth - q.depth).forEach((it) => it.draw());
  g.restore();
}
