/**
 * Плавильня (глава 27): каменная печь с высокой трубой, топка с огнём, тигель с расплавленным золотом, ящики с рудой и поддон со слитками.
 * Статичный спрайт рисуется один раз; огонь, дым, искры, расплав и стопка готовых слитков - живыми поверх него (`drawSmelterLive`).
 */
import type { Sprite } from "./kingdomSprites";

const SS = 2;
/** Размеры печи (единицы спрайта): полуоси основания, высота корпуса, труба. */
const SM = { a: 44, b: 22, h: 56, chX: 16, chY: -9, chA: 11, chB: 5.5, chH: 62 } as const;
const W = 214;
const H = 210;
const CX = W / 2;
const BY = 150;

type Pt = [number, number];

function iso(g: CanvasRenderingContext2D, ox: number, oy: number, a: number, b: number, h: number, base: number, cols: { l: string; r: string; t: string }, line?: string) {
  // центр основания (ox, oy), полуоси a, b, высота h, приподнято на base
  const x = CX + ox;
  const y = BY + oy - base;
  const poly = (pts: Pt[], fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]);
    g.closePath();
    g.fill();
  };
  poly([[x - a, y], [x, y + b], [x, y + b - h], [x - a, y - h]], cols.l);
  poly([[x, y + b], [x + a, y], [x + a, y - h], [x, y + b - h]], cols.r);
  poly([[x - a, y - h], [x, y + b - h], [x + a, y - h], [x, y - b - h]], cols.t);
  if (line) {
    g.strokeStyle = line;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - a, y - h);
    g.lineTo(x, y + b - h);
    g.lineTo(x + a, y - h);
    g.moveTo(x, y + b);
    g.lineTo(x, y + b - h);
    g.stroke();
  }
}

/** Точка на левой (u 0..1 от дальнего угла к переднему) или правой грани корпуса на высоте z (локальные координаты относительно (CX, BY)). */
const FL = (u: number, z: number): Pt => [-SM.a + SM.a * u, SM.b * u - z];
const FR = (u: number, z: number): Pt => [SM.a * u, SM.b - SM.b * u - z];

export function smelterSprite(): Sprite {
  const cv = document.createElement("canvas");
  cv.width = W * SS;
  cv.height = H * SS;
  const g = cv.getContext("2d")!;
  g.scale(SS, SS);
  const { a, b, h } = SM;
  // тень
  g.fillStyle = "rgba(20,30,20,0.24)";
  g.beginPath();
  g.ellipse(CX + 6, BY + b * 0.7, a * 1.5, b * 1.45, 0, 0, Math.PI * 2);
  g.fill();
  // каменный цоколь-площадка
  iso(g, 0, 0, a + 10, b + 5, 6, 0, { l: "#a9acb3", r: "#8c9098", t: "#c2c5cb" }, "rgba(30,32,38,0.3)");
  // корпус печи: камень с кладкой
  iso(g, 0, 0, a, b, h, 6, { l: "#9a9ea6", r: "#7b7f88", t: "#b6b9c0" }, "rgba(30,32,38,0.35)");
  g.save();
  g.translate(CX, BY - 6);
  g.strokeStyle = "rgba(30,32,38,0.3)";
  g.lineWidth = 1;
  for (const f of [FL, FR]) {
    for (let z = 8; z < h; z += 8) {
      g.beginPath();
      g.moveTo(...f(0, z));
      g.lineTo(...f(1, z));
      g.stroke();
    }
    for (let row = 0; row * 8 < h; row++) {
      for (let i = 1; i < 6; i++) {
        const u = (i + (row % 2 ? 0.5 : 0)) / 6;
        if (u >= 1) continue;
        g.beginPath();
        g.moveTo(...f(u, row * 8));
        g.lineTo(...f(u, Math.min(h, row * 8 + 8)));
        g.stroke();
      }
    }
  }
  // железные пояса корпуса
  g.strokeStyle = "#3a3d44";
  g.lineWidth = 2;
  for (const z of [14, h - 10]) {
    for (const f of [FL, FR]) {
      g.beginPath();
      g.moveTo(...f(0, z));
      g.lineTo(...f(1, z));
      g.stroke();
    }
  }
  // арка топки на левой грани: каменное обрамление, тёмная глубина, решётка
  const arch = (u0: number, u1: number, z0: number, z1: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(...FL(u0, z0));
    g.lineTo(...FL(u0, z1 - 6));
    g.quadraticCurveTo(...FL((u0 + u1) / 2, z1 + 4), ...FL(u1, z1 - 6));
    g.lineTo(...FL(u1, z0));
    g.closePath();
    g.fill();
  };
  arch(0.27, 0.73, 6, 34, "#c8cbd1");
  arch(0.32, 0.68, 6, 30, "#140d0b");
  g.strokeStyle = "#2b2d33";
  g.lineWidth = 1.6;
  for (const u of [0.4, 0.5, 0.6]) {
    g.beginPath();
    g.moveTo(...FL(u, 8));
    g.lineTo(...FL(u, 27));
    g.stroke();
  }
  // подтопочный камень-порог
  g.fillStyle = "#6c7078";
  g.beginPath();
  g.moveTo(...FL(0.25, 6));
  g.lineTo(...FL(0.75, 6));
  g.lineTo(FL(0.75, 0)[0] + 3, FL(0.75, 0)[1] + 3);
  g.lineTo(FL(0.25, 0)[0] - 3, FL(0.25, 0)[1] + 3);
  g.closePath();
  g.fill();
  // сливной жёлоб на правой грани: каменный носик над тиглем
  g.fillStyle = "#5d6068";
  g.beginPath();
  g.moveTo(...FR(0.5, 18));
  g.lineTo(...FR(0.72, 18));
  g.lineTo(FR(0.8, 8)[0] + 4, FR(0.8, 8)[1] + 6);
  g.lineTo(FR(0.58, 8)[0] + 4, FR(0.58, 8)[1] + 6);
  g.closePath();
  g.fill();
  g.fillStyle = "#26282d";
  g.beginPath();
  g.moveTo(...FR(0.53, 18));
  g.lineTo(...FR(0.69, 18));
  g.lineTo(FR(0.76, 9)[0] + 3, FR(0.76, 9)[1] + 5);
  g.lineTo(FR(0.6, 9)[0] + 3, FR(0.6, 9)[1] + 5);
  g.closePath();
  g.fill();
  g.restore();
  // труба: высокая, с поясами и закопчённым оголовком
  const { chX, chY, chA, chB, chH } = SM;
  iso(g, chX, chY - h, chA, chB, chH, 6 + 0, { l: "#8f939b", r: "#6e727a", t: "#4a4d54" }, "rgba(25,26,32,0.4)");
  g.save();
  g.translate(CX + chX, BY + chY - h - 6);
  for (const z of [14, 30, 46]) {
    g.strokeStyle = "#35383e";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-chA, -z);
    g.lineTo(0, chB - z);
    g.lineTo(chA, -z);
    g.stroke();
  }
  // кирпичные швы трубы
  g.strokeStyle = "rgba(25,26,32,0.28)";
  g.lineWidth = 0.9;
  for (let z = 6; z < chH; z += 6) {
    g.beginPath();
    g.moveTo(-chA, -z);
    g.lineTo(0, chB - z);
    g.lineTo(chA, -z);
    g.stroke();
  }
  // оголовок
  g.fillStyle = "#3d4046";
  g.beginPath();
  g.moveTo(-chA - 3, -chH);
  g.lineTo(0, chB + 2 - chH);
  g.lineTo(chA + 3, -chH);
  g.lineTo(0, -chB - 2 - chH);
  g.closePath();
  g.fill();
  g.fillStyle = "#17171a";
  g.beginPath();
  g.ellipse(0, -chH, chA * 0.62, chB * 0.62, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // ящики с рудой слева у стены
  const crate = (ox: number, oy: number, s: number) => {
    iso(g, ox, oy, s, s * 0.5, s * 0.9, 0, { l: "#b0824d", r: "#8a6338", t: "#c99a62" }, "rgba(40,24,10,0.35)");
    g.strokeStyle = "rgba(40,24,10,0.5)";
    g.lineWidth = 1;
    const x = CX + ox;
    const y = BY + oy;
    g.beginPath();
    g.moveTo(x - s, y - s * 0.45);
    g.lineTo(x, y + s * 0.5 - s * 0.45);
    g.moveTo(x - s, y);
    g.lineTo(x, y + s * 0.5);
    g.stroke();
    // куча руды сверху: серые камни с золотыми прожилками
    const top = y - s * 0.9;
    for (const [dx, dy, r, col] of [[-s * 0.45, 0, s * 0.42, "#7f858f"], [s * 0.2, -s * 0.05, s * 0.5, "#6e7681"], [-s * 0.05, -s * 0.22, s * 0.4, "#8d939c"]] as [number, number, number, string][]) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x + dx, top + dy, r, r * 0.62, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#f0c54a";
    for (const [dx, dy] of [[-s * 0.5, -1], [s * 0.1, -s * 0.2], [s * 0.35, 1], [-s * 0.1, -s * 0.3]] as Pt[]) {
      g.beginPath();
      g.arc(x + dx, top + dy, 1.7, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.fillRect(x - s * 0.2, top - s * 0.28, 1.4, 1.4);
  };
  crate(-a - 6, b + 6, 14);
  crate(-a + 26, b + 22, 12);
  // поленья топлива
  for (let i = 0; i < 3; i++) {
    const lx = CX - a - 22 + i * 4;
    const ly = BY + b + 18 - i * 5;
    g.fillStyle = "#7a5230";
    g.beginPath();
    g.ellipse(lx, ly, 14, 4.2, -0.35, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#d9b27c";
    g.beginPath();
    g.ellipse(lx - 12, ly + 4, 3.2, 2.8, 0, 0, Math.PI * 2);
    g.fill();
  }
  // тигель: каменная чаша перед жёлобом (расплав дорисовывается живым слоем)
  const bx = CX + 58;
  const by = BY + 22;
  g.fillStyle = "rgba(20,25,20,0.22)";
  g.beginPath();
  g.ellipse(bx, by + 6, 20, 8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#6a6e76";
  g.beginPath();
  g.ellipse(bx, by, 17, 8, 0, 0, Math.PI);
  g.lineTo(bx - 17, by - 8);
  g.lineTo(bx + 17, by - 8);
  g.closePath();
  g.fill();
  g.fillStyle = "#8d9199";
  g.beginPath();
  g.ellipse(bx, by - 8, 17, 8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#2a1a10";
  g.beginPath();
  g.ellipse(bx, by - 8, 13, 5.8, 0, 0, Math.PI * 2);
  g.fill();
  // деревянный поддон для слитков
  iso(g, 82, 40, 16, 8, 3, 0, { l: "#a9794a", r: "#86592f", t: "#c99a62" }, "rgba(40,24,10,0.35)");
  return { cv, ax: CX, ay: BY + b * 0.55, k: 1 / SS };
}

/** Точки света для ночи: [dx, dy, радиус, сила] относительно якоря спрайта (в единицах спрайта до зума). */
export function smelterLights(): [number, number, number, number][] {
  const m = FL(0.5, 17);
  return [[m[0], m[1] - 6 - 0.55 * SM.b, 84, 0.9], [58, 14 - 0.55 * SM.b, 46, 0.6]];
}

/** Верхняя точка трубы относительно якоря: отсюда идёт дым. */
const CHIM: Pt = [SM.chX, SM.chY - SM.h - SM.chH - 6];

/**
 * Живые детали: огонь в топке (сильнее при плавке, тлеющие угли в простое), расплав в тигле, дым и искры над трубой, стопка слитков на поддоне.
 * (X, Y) - экранная точка якоря спрайта, `z` - полный масштаб, `working` - идёт плавка, `ingots` - готовых слитков в плавильне.
 */
export function drawSmelterLive(c: CanvasRenderingContext2D, X: number, Y: number, z: number, now: number, working: boolean, ingots: number, night: number) {
  const P = (x: number, y: number): Pt => [X + x * z, Y + (y - 0.55 * SM.b) * z];
  // топка: свечение и языки пламени внутри арки
  const [mx, my] = P(FL(0.5, 17)[0], FL(0.5, 17)[1] - 6);
  const flick = 1 + Math.sin(now / 90) * 0.1 + Math.sin(now / 47 + 1.3) * 0.07;
  const power = working ? 1 : 0.16;
  const gl = c.createRadialGradient(mx, my, 1, mx, my, 22 * z * flick);
  gl.addColorStop(0, `rgba(255,208,90,${0.95 * power})`);
  gl.addColorStop(0.45, `rgba(240,110,30,${0.7 * power})`);
  gl.addColorStop(1, "rgba(240,90,20,0)");
  c.fillStyle = gl;
  c.beginPath();
  c.ellipse(mx, my, 17 * z, 15 * z, 0, 0, Math.PI * 2);
  c.fill();
  const tongues = working ? 4 : 1;
  for (let i = 0; i < tongues; i++) {
    const fx = mx + (i - (tongues - 1) / 2) * 6.5 * z;
    const fh = (working ? 13 : 5) * z * (0.8 + 0.3 * Math.sin(now / (70 + i * 23) + i * 2));
    c.fillStyle = i % 2 ? "#ffb534" : "#e8541a";
    c.beginPath();
    c.moveTo(fx - 4 * z, my + 8 * z);
    c.quadraticCurveTo(fx - 5 * z, my - fh * 0.3, fx + Math.sin(now / 120 + i) * 1.5 * z, my - fh);
    c.quadraticCurveTo(fx + 5 * z, my - fh * 0.3, fx + 4 * z, my + 8 * z);
    c.closePath();
    c.fill();
    c.fillStyle = "#fff2a8";
    c.beginPath();
    c.ellipse(fx, my + 3 * z, 1.8 * z, Math.max(1, fh * 0.28), 0, 0, Math.PI * 2);
    c.fill();
  }
  // тигель: переливающийся расплав
  const [tx, ty] = P(58, 14);
  const ty0 = ty;
  const mg = c.createRadialGradient(tx - 3 * z, ty0 - 1 * z, 1, tx, ty0, 13 * z);
  mg.addColorStop(0, working ? "#fff0a0" : "#ffd45a");
  mg.addColorStop(0.55, working ? "#f5b82e" : "#c88a28");
  mg.addColorStop(1, working ? "#e4601c" : "#8a4a1c");
  c.fillStyle = mg;
  c.beginPath();
  c.ellipse(tx, ty0, 13 * z, 5.8 * z, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(255,255,230,0.6)";
  c.beginPath();
  c.ellipse(tx - 4 * z + Math.sin(now / 420) * 4 * z, ty0 - 0.5 * z + Math.cos(now / 520) * 1.2 * z, 3.2 * z, 1.1 * z, 0, 0, Math.PI * 2);
  c.fill();
  if (working) {
    // пузыри расплава
    for (let k = 0; k < 3; k++) {
      const ph = ((now / 900 + k / 3) % 1);
      c.fillStyle = `rgba(255,240,170,${0.7 * (1 - ph)})`;
      c.beginPath();
      c.arc(tx + (k - 1) * 5 * z, ty0 - ph * 5 * z, (1 + ph * 1.4) * z, 0, Math.PI * 2);
      c.fill();
    }
  }
  // слитки на поддоне
  const [px, py] = P(82, 36);
  const n = Math.min(8, Math.ceil(ingots / 4));
  for (let i = 0; i < n; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const ix = px + (col - 1.5) * 6.4 * z - row * 1 * z;
    const iy = py - 4 * z + col * 1.6 * z - row * 5 * z;
    c.fillStyle = "#e5b93c";
    c.beginPath();
    c.moveTo(ix - 3.4 * z, iy);
    c.lineTo(ix + 3.4 * z, iy);
    c.lineTo(ix + 2.4 * z, iy - 3.4 * z);
    c.lineTo(ix - 2.4 * z, iy - 3.4 * z);
    c.closePath();
    c.fill();
    c.fillStyle = "#fff0a8";
    c.fillRect(ix - 2 * z, iy - 3.2 * z, 3.6 * z, 0.9 * z);
    c.strokeStyle = "rgba(120,80,10,0.6)";
    c.lineWidth = 0.7 * z;
    c.stroke();
  }
  // дым и искры над трубой
  const [sx, sy] = P(CHIM[0], CHIM[1]);
  const puffs = working ? 7 : 2;
  for (let k = 0; k < puffs; k++) {
    const ph = (now / (working ? 2200 : 4200) + k / puffs) % 1;
    const rise = ph * (working ? 78 : 42) * z;
    const dx = (Math.sin(ph * 5 + k * 1.7) * 5 + ph * 20) * z;
    const r = (4 + ph * 11) * z;
    const alpha = (1 - ph) * (working ? 0.5 : 0.22) * (1 - 0.35 * night);
    c.fillStyle = `rgba(${86 + (1 - ph) * 40},${86 + (1 - ph) * 38},${96 + (1 - ph) * 30},${alpha})`;
    c.beginPath();
    c.arc(sx + dx, sy - rise, r, 0, Math.PI * 2);
    c.fill();
  }
  if (working) {
    for (let k = 0; k < 5; k++) {
      const ph = (now / 700 + k * 0.37) % 1;
      const x = sx + (Math.sin(k * 3.1 + Math.floor(now / 700 + k * 0.37)) * 7 + ph * 8) * z;
      const y = sy - ph * 40 * z;
      c.fillStyle = `rgba(255,${170 + k * 12},60,${(1 - ph) * 0.9})`;
      c.fillRect(x, y, 1.6 * z, 1.6 * z);
    }
  }
}
