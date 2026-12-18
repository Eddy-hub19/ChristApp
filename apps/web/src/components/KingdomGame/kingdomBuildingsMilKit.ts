import { masonry, poly, quad, seeded, shade, wall, type Ctx, type Face, type Geo, type Pt } from "./kingdomBuild";
import { faceL, faceR } from "./kingdomBuild";

/** Приёмы для военных зданий: зубцы, площадки, арки, щиты, стойки с оружием, знамёна. */

export const ST = {
  l: ["#c9cdd5", "#a9afba"],
  r: ["#a1a7b3", "#838996"],
  top: "#dcdfe5",
  floor: "#8f95a0",
  mt: "#e2e5ea",
  ml: "#c6cbd4",
  mr: "#959ba8",
};

export interface StonePal {
  l: string[];
  r: string[];
  top: string;
  floor: string;
  mt: string;
  ml: string;
  mr: string;
}

/** Параллелепипед: P - передний нижний угол, lx - длина влево-вверх, rx - вправо-вверх. */
export function isoBox(g: Ctx, x: number, y: number, lx: number, rx: number, h: number, top: string, left: string, right: string) {
  g.fillStyle = left;
  poly(g, [[x, y], [x - lx, y - lx / 2], [x - lx, y - lx / 2 - h], [x, y - h]]);
  g.fill();
  g.fillStyle = right;
  poly(g, [[x, y], [x + rx, y - rx / 2], [x + rx, y - rx / 2 - h], [x, y - h]]);
  g.fill();
  g.fillStyle = top;
  poly(g, [[x, y - h], [x - lx, y - lx / 2 - h], [x - lx + rx, y - (lx + rx) / 2 - h], [x + rx, y - rx / 2 - h]]);
  g.fill();
  g.strokeStyle = "rgba(30,34,44,0.32)";
  g.lineWidth = 0.7;
  poly(g, [[x, y], [x - lx, y - lx / 2], [x - lx, y - lx / 2 - h], [x, y - h]]);
  g.stroke();
  poly(g, [[x, y], [x + rx, y - rx / 2], [x + rx, y - rx / 2 - h], [x, y - h]]);
  g.stroke();
}

/** Зубцы вдоль кромки: kind "L" - кромка идёт вправо-вниз (левая стена), "R" - вправо-вверх. back - задние кромки (видны внутренние грани). */
export function merlons(g: Ctx, kind: "L" | "R", p0: Pt, span: number, n: number, m: number, thick: number, pal: StonePal, back: boolean) {
  const seg = span / n;
  const len = seg * 0.58;
  for (let i = 0; i < n; i++) {
    const s0 = i * seg + (seg - len) / 2;
    if (kind === "L") {
      const s = s0 + len;
      let x = p0[0] + s;
      let y = p0[1] + s / 2;
      if (back) {
        x -= thick;
        y += thick / 2;
      }
      isoBox(g, x, y, len, thick, m, pal.mt, pal.ml, pal.mr);
    } else {
      let x = p0[0] + s0;
      let y = p0[1] - s0 / 2;
      if (back) {
        x += thick;
        y += thick / 2;
      }
      isoBox(g, x, y, thick, len, m, pal.mt, pal.ml, pal.mr);
    }
  }
}

/** Площадка на верху стен: камень парапета, тёмный пол и задние зубцы. Передние зубцы рисуются отдельно, после реквизита. */
export function platform(g: Ctx, o: Geo, z: number, thick: number, pal: StonePal) {
  const { cx, by, a, b } = o;
  const c: Pt = [cx, by - z];
  const dia = (s: number): Pt[] => [[c[0] - a * s, c[1]], [c[0], c[1] + b * s], [c[0] + a * s, c[1]], [c[0], c[1] - b * s]];
  g.fillStyle = pal.top;
  poly(g, dia(1));
  g.fill();
  const s = Math.max(0.3, 1 - (2 * thick) / a);
  const grd = g.createLinearGradient(c[0], c[1] - b, c[0], c[1] + b);
  grd.addColorStop(0, shade(pal.floor, -18));
  grd.addColorStop(1, shade(pal.floor, 10));
  g.fillStyle = grd;
  poly(g, dia(s));
  g.fill();
  merlons(g, "R", [cx - a, by - z], a, Math.max(3, Math.round(a / 10.5)), 8, thick, pal, true);
  merlons(g, "L", [cx, by - b - z], a, Math.max(3, Math.round(a / 10.5)), 8, thick, pal, true);
}

/** Древко знамени (полотнище рисует renderer). Возвращает верхнюю точку. */
export function pole(g: Ctx, x: number, y: number, len: number): Pt {
  g.strokeStyle = "rgba(30,16,6,0.45)";
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - len);
  g.stroke();
  g.strokeStyle = "#7a5230";
  g.lineWidth = 1.7;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - len);
  g.stroke();
  g.strokeStyle = "rgba(255,225,170,0.4)";
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x - 0.5, y);
  g.lineTo(x - 0.5, y - len);
  g.stroke();
  g.fillStyle = "#f2c94a";
  g.beginPath();
  g.arc(x, y - len - 0.5, 1.7, 0, Math.PI * 2);
  g.fill();
  return [x, y - len + 1];
}

/** Четырёхскатная пирамидальная крыша над ромбом o на высоте z; возвращает вершину. */
export function pyramidRoof(g: Ctx, o: Geo, z: number, rh: number, light: string, dark: string, trim: string, over = 0.15, rows = 5): Pt {
  const k = 1 + over;
  const c: Pt = [o.cx, o.by - z];
  const Lt: Pt = [c[0] - o.a * k, c[1] + 1];
  const Bt: Pt = [c[0], c[1] + o.b * k + 1];
  const Rt: Pt = [c[0] + o.a * k, c[1] + 1];
  const ap: Pt = [c[0], c[1] - rh];
  const lerp = (p: Pt, q: Pt, t: number): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  for (const [p, q, c0, c1] of [[Lt, Bt, light, shade(light, -34)], [Bt, Rt, dark, shade(dark, -30)]] as [Pt, Pt, string, string][]) {
    const grd = g.createLinearGradient(ap[0], ap[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    grd.addColorStop(0, c0);
    grd.addColorStop(1, c1);
    g.fillStyle = grd;
    poly(g, [p, q, ap]);
    g.fill();
    g.save();
    poly(g, [p, q, ap]);
    g.clip();
    g.lineWidth = 1;
    for (let i = 1; i < rows; i++) {
      const t = i / rows;
      const a1 = lerp(p, ap, t);
      const a2 = lerp(q, ap, t);
      g.strokeStyle = "rgba(20,26,44,0.3)";
      g.beginPath();
      g.moveTo(...a1);
      g.lineTo(...a2);
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.12)";
      g.beginPath();
      g.moveTo(a1[0], a1[1] + 1);
      g.lineTo(a2[0], a2[1] + 1);
      g.stroke();
      // стыки плиток
      g.strokeStyle = "rgba(20,26,44,0.16)";
      const n = Math.max(1, Math.round((1 - t) * 4));
      for (let j = 0; j < n; j++) {
        const s = (j + (i % 2 ? 0.5 : 0.1)) / n;
        const px = lerp(a1, a2, s);
        g.beginPath();
        g.moveTo(...px);
        g.lineTo(px[0], px[1] + ((p[1] + q[1]) / 2 - ap[1]) / rows);
        g.stroke();
      }
    }
    g.restore();
  }
  // толщина кромки и рёбра
  g.fillStyle = trim;
  poly(g, [Lt, Bt, Rt, [Rt[0], Rt[1] + 2.6], [Bt[0], Bt[1] + 2.6], [Lt[0], Lt[1] + 2.6]]);
  g.fill();
  g.strokeStyle = "rgba(255,240,210,0.35)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(...Bt);
  g.lineTo(...ap);
  g.stroke();
  g.strokeStyle = trim;
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(...Lt);
  g.lineTo(...ap);
  g.lineTo(...Rt);
  g.stroke();
  return ap;
}

/** Угловые камни: через ряд чередуются широкие и узкие блоки на ребре стен. */
export function quoins(g: Ctx, o: Geo, rowH: number, z0 = 0) {
  const L = faceL(o);
  const R = faceR(o);
  let i = 0;
  for (let z = z0; z < o.h - 1; z += rowH, i++) {
    const zt = Math.min(z + rowH, o.h);
    const du = (i % 2 ? 4 : 6.5) / o.a;
    for (const [f, u0, u1, c] of [[L, 1 - du, 1, "rgba(255,255,255,0.2)"], [R, 0, du, "rgba(255,255,255,0.1)"]] as [Face, number, number, string][]) {
      g.fillStyle = c;
      quad(g, f, u0, u1, z, zt);
      g.fill();
      g.strokeStyle = "rgba(25,28,36,0.35)";
      g.lineWidth = 0.8;
      quad(g, f, u0, u1, z, zt);
      g.stroke();
    }
  }
  // левое ребро силуэта
  for (let z = z0, j = 0; z < o.h - 1; z += rowH, j++) {
    const zt = Math.min(z + rowH, o.h);
    const du = (j % 2 ? 6.5 : 4) / o.a;
    g.fillStyle = "rgba(255,255,255,0.22)";
    quad(g, L, 0, du, z, zt);
    g.fill();
    g.strokeStyle = "rgba(25,28,36,0.35)";
    g.lineWidth = 0.8;
    quad(g, L, 0, du, z, zt);
    g.stroke();
  }
}

/** Каменная коробка здания: две грани с кладкой и мягкой тенью у земли. */
export function stoneBlock(g: Ctx, o: Geo, pal: StonePal, rowH: number, cols: number, seed: number) {
  const L = faceL(o);
  const R = faceR(o);
  wall(g, L, o, pal.l[0], pal.l[1]);
  wall(g, R, o, pal.r[0], pal.r[1]);
  masonry(g, L, 0, 1, 0, o.h, rowH, cols, seed);
  masonry(g, R, 0, 1, 0, o.h, rowH, cols, seed + 1, "rgba(25,28,36,0.42)", "rgba(255,255,255,0.05)");
  // выветренные пятна кладки: редкие более светлые блоки
  const r = seeded(seed + 7);
  g.fillStyle = "rgba(255,255,255,0.07)";
  for (let i = 0; i < 6; i++) {
    const f = i % 2 ? R : L;
    const u = 0.08 + 0.8 * r();
    const z = Math.floor((o.h * r()) / rowH) * rowH;
    quad(g, f, u, u + 0.7 / cols, z + 0.5, Math.min(z + rowH - 0.5, o.h));
    g.fill();
  }
  // тень у основания
  for (const f of [L, R]) {
    const grd = g.createLinearGradient(0, f(0.5, 0)[1], 0, f(0.5, 8)[1]);
    grd.addColorStop(0, "rgba(20,24,16,0.28)");
    grd.addColorStop(1, "rgba(20,24,16,0)");
    g.fillStyle = grd;
    quad(g, f, 0, 1, 0, 8);
    g.fill();
  }
}

export function band(g: Ctx, f: Face, z0: number, z1: number, top: string, bottom: string) {
  const grd = g.createLinearGradient(0, f(0.5, z1)[1], 0, f(0.5, z0)[1]);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  quad(g, f, 0, 1, z0, z1);
  g.fill();
}

/** Бойница: узкая тёмная прорезь с закруглённым верхом и светлым нижним краем. */
export function slit(g: Ctx, f: Face, u: number, z: number, wu: number, hz: number) {
  g.fillStyle = "rgba(255,255,255,0.18)";
  quad(g, f, u - wu - 0.012, u + wu + 0.012, z - 1.5, z - 0.3);
  g.fill();
  g.fillStyle = "rgba(25,28,36,0.4)";
  poly(g, [f(u - wu - 0.012, z - 0.5), f(u + wu + 0.012, z - 0.5), f(u + wu + 0.012, z + hz), f(u, z + hz + 3), f(u - wu - 0.012, z + hz)]);
  g.fill();
  const grd = g.createLinearGradient(...f(u, z + hz), ...f(u, z));
  grd.addColorStop(0, "#1f2229");
  grd.addColorStop(1, "#3a3f49");
  g.fillStyle = grd;
  poly(g, [f(u - wu, z), f(u + wu, z), f(u + wu, z + hz), f(u, z + hz + 2), f(u - wu, z + hz)]);
  g.fill();
}

/** Геральдический щит на плоскости грани. */
export function shield(g: Ctx, f: Face, u: number, z: number, wu: number, hz: number, color: string) {
  const pts: Pt[] = [[-1, 1], [1, 1], [1, 0.1], [0.75, -0.55], [0.3, -0.92], [0, -1.05], [-0.3, -0.92], [-0.75, -0.55], [-1, 0.1]];
  const map = (k: number): Pt[] => pts.map(([px, py]) => f(u + px * wu * k, z + py * hz * k));
  g.fillStyle = "rgba(20,24,16,0.28)";
  poly(g, pts.map(([px, py]) => f(u + px * wu + wu * 0.2, z + py * hz - 1)));
  g.fill();
  g.fillStyle = "#f2c84a";
  poly(g, map(1.12));
  g.fill();
  const grd = g.createLinearGradient(...f(u - wu, z + hz), ...f(u + wu, z - hz));
  grd.addColorStop(0, shade(color, 30));
  grd.addColorStop(1, shade(color, -34));
  g.fillStyle = grd;
  poly(g, map(1));
  g.fill();
  // вертикальная полоса и бугор
  g.fillStyle = "rgba(255,255,255,0.8)";
  quad(g, f, u - wu * 0.16, u + wu * 0.16, z - hz * 0.9, z + hz * 0.95);
  g.fill();
  g.fillStyle = "#f2c84a";
  g.beginPath();
  g.arc(...f(u, z + hz * 0.1), 1.5, 0, Math.PI * 2);
  g.fill();
}

/** Щит со скрещёнными мечами. */
export function crossedSwords(g: Ctx, f: Face, u: number, z: number, s: number) {
  const wu = 0.1 * s;
  const hz = 10 * s;
  const pts: Pt[] = [[-1, 1], [1, 1], [1, 0.1], [0.75, -0.55], [0.3, -0.92], [0, -1.05], [-0.3, -0.92], [-0.75, -0.55], [-1, 0.1]];
  g.fillStyle = "#f2c84a";
  poly(g, pts.map(([px, py]) => f(u + px * wu * 1.12, z + py * hz * 1.12)));
  g.fill();
  const grd = g.createLinearGradient(...f(u - wu, z + hz), ...f(u + wu, z - hz));
  grd.addColorStop(0, "#5a8ad0");
  grd.addColorStop(1, "#2f5594");
  g.fillStyle = grd;
  poly(g, pts.map(([px, py]) => f(u + px * wu, z + py * hz)));
  g.fill();
  g.lineCap = "round";
  for (const sg of [-1, 1]) {
    g.strokeStyle = "#eef2f8";
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(...f(u - sg * wu * 0.62, z + hz * 0.62));
    g.lineTo(...f(u + sg * wu * 0.62, z - hz * 0.62));
    g.stroke();
    g.strokeStyle = "#f2c84a";
    g.lineWidth = 1.5;
    const hp = f(u + sg * wu * 0.4, z - hz * 0.4);
    g.beginPath();
    g.moveTo(hp[0] - 2, hp[1] - 1);
    g.lineTo(hp[0] + 2, hp[1] + 1);
    g.stroke();
  }
  g.lineCap = "butt";
}

export interface ArchOpts {
  wood: string;
  frame: string;
  iron: string;
  portcullis: boolean;
  gold?: boolean;
}

function archPath(g: Ctx, f: Face, u0: number, u1: number, zs: number, rise: number, pad: number, padTop: number) {
  const mid = (u0 + u1) / 2;
  const ru = (u1 - u0) / 2 + pad;
  g.beginPath();
  g.moveTo(...f(u0 - pad, 0));
  g.lineTo(...f(u0 - pad, zs));
  for (let k = 1; k <= 12; k++) {
    const th = Math.PI - (Math.PI * k) / 12;
    g.lineTo(...f(mid + ru * Math.cos(th), zs + (rise + padTop) * Math.sin(th)));
  }
  g.lineTo(...f(u1 + pad, 0));
  g.closePath();
}

/** Арочные ворота: каменная обвязка, доски с коваными полосами или решётка-герса. */
export function archDoor(g: Ctx, f: Face, u0: number, u1: number, zs: number, rise: number, o: ArchOpts) {
  const du = 0.03;
  archPath(g, f, u0, u1, zs, rise, du, 2.8);
  g.fillStyle = o.frame;
  g.fill();
  g.strokeStyle = "rgba(25,28,36,0.4)";
  g.lineWidth = 0.9;
  g.stroke();
  // клинья арки
  g.strokeStyle = "rgba(25,28,36,0.35)";
  g.lineWidth = 0.8;
  const mid = (u0 + u1) / 2;
  const ru = (u1 - u0) / 2 + du;
  for (let k = 1; k < 6; k++) {
    const th = Math.PI - (Math.PI * k) / 6;
    g.beginPath();
    g.moveTo(...f(mid + ((u1 - u0) / 2) * Math.cos(th), zs + rise * Math.sin(th)));
    g.lineTo(...f(mid + ru * Math.cos(th), zs + (rise + 2.8) * Math.sin(th)));
    g.stroke();
  }
  archPath(g, f, u0, u1, zs, rise, 0, 0);
  g.save();
  g.clip();
  if (o.portcullis) {
    // тёмный проём и железная решётка
    g.fillStyle = "#1c1a1a";
    g.fillRect(0, 0, 1000, 1000);
    g.strokeStyle = o.gold ? "#c9a24a" : "#6a717d";
    g.lineWidth = 1.5;
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const u = u0 + ((u1 - u0) * i) / n;
      g.beginPath();
      g.moveTo(...f(u, 0));
      g.lineTo(...f(u, zs + rise));
      g.stroke();
    }
    g.lineWidth = 1.3;
    for (let z = 3; z < zs + rise; z += 5.5) {
      g.beginPath();
      g.moveTo(...f(u0, z));
      g.lineTo(...f(u1, z));
      g.stroke();
    }
    g.fillStyle = "rgba(0,0,0,0.3)";
    quad(g, f, u0, u1, 0, 3);
    g.fill();
  } else {
    const grd = g.createLinearGradient(...f(u0, zs + rise), ...f(u0, 0));
    grd.addColorStop(0, shade(o.wood, 14));
    grd.addColorStop(1, shade(o.wood, -22));
    g.fillStyle = grd;
    g.fillRect(0, 0, 1000, 1000);
    g.strokeStyle = "rgba(30,14,6,0.4)";
    g.lineWidth = 0.9;
    const n = 5;
    for (let i = 1; i < n; i++) {
      const u = u0 + ((u1 - u0) * i) / n;
      g.beginPath();
      g.moveTo(...f(u, 0));
      g.lineTo(...f(u, zs + rise));
      g.stroke();
    }
    g.strokeStyle = o.iron;
    g.lineWidth = 1.7;
    for (const z of [zs * 0.22, zs * 0.66]) {
      g.beginPath();
      g.moveTo(...f(u0, z));
      g.lineTo(...f(u1, z));
      g.stroke();
    }
    g.fillStyle = "#cfd4dc";
    for (const z of [zs * 0.22, zs * 0.66]) {
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(...f(u0 + ((u1 - u0) * (i + 0.5)) / 3, z), 0.9, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  g.restore();
  // порог
  g.fillStyle = "#b9b3a6";
  quad(g, f, u0 - du - 0.02, u1 + du + 0.02, -2.4, 0.6);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.3)";
  quad(g, f, u0 - du - 0.02, u1 + du + 0.02, -0.2, 0.6);
  g.fill();
}

/** Стойка с копьями (стоит на земле вдоль левой стены, на выходе не мешает). */
export function rack(g: Ctx, x: number, y: number, s: number) {
  const W = 26 * s;
  g.fillStyle = "rgba(25,35,20,0.28)";
  g.beginPath();
  g.ellipse(x + W / 2, y + W / 4 + 2, W * 0.62, 4.2 * s, Math.atan(0.5), 0, Math.PI * 2);
  g.fill();
  const P = (t: number, z = 0): Pt => [x + W * t, y + (W / 2) * t - z];
  // копья
  const heads = ["#d9dde4"];
  for (let i = 0; i < 4; i++) {
    const t = 0.18 + i * 0.22;
    const [bx, by] = P(t, 2);
    const lean = (i % 2 ? 1 : -1) * 1.5 * s;
    const tx = bx + lean + 2 * s;
    const ty = by - 33 * s;
    g.strokeStyle = "#6a4426";
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(tx, ty);
    g.stroke();
    g.fillStyle = heads[0];
    poly(g, [[tx - 1.8 * s, ty + 1], [tx + 1.8 * s, ty + 1], [tx, ty - 6 * s]]);
    g.fill();
  }
  // стойки и перекладины
  g.strokeStyle = "#4a2f18";
  g.lineWidth = 2.6 * s;
  for (const t of [0.02, 0.98]) {
    g.beginPath();
    g.moveTo(...P(t));
    g.lineTo(...P(t, 24 * s));
    g.stroke();
  }
  g.lineWidth = 2.2 * s;
  for (const z of [10 * s, 19 * s]) {
    g.beginPath();
    g.moveTo(...P(0.02, z));
    g.lineTo(...P(0.98, z));
    g.stroke();
  }
  g.strokeStyle = "rgba(255,225,170,0.25)";
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(...P(0.02, 19.8 * s));
  g.lineTo(...P(0.98, 19.8 * s));
  g.stroke();
}

/** Учебный манекен: столб, соломенный торс, голова, щит и деревянный меч. */
export function dummy(g: Ctx, x: number, y: number, s: number) {
  g.fillStyle = "rgba(25,35,20,0.3)";
  g.beginPath();
  g.ellipse(x + 2 * s, y + 1, 10 * s, 3.6 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#5a3a20";
  g.lineWidth = 3 * s;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - 30 * s);
  g.stroke();
  // руки (перекладина вдоль правой грани)
  g.lineWidth = 2.4 * s;
  g.beginPath();
  g.moveTo(x - 11 * s, y - 15 * s + 5.5 * s);
  g.lineTo(x + 11 * s, y - 15 * s - 5.5 * s);
  g.stroke();
  // торс
  const grd = g.createLinearGradient(x - 6 * s, 0, x + 6 * s, 0);
  grd.addColorStop(0, "#e6d29a");
  grd.addColorStop(1, "#b79f64");
  g.fillStyle = grd;
  g.beginPath();
  g.roundRect(x - 5.2 * s, y - 24 * s, 10.4 * s, 15 * s, 3 * s);
  g.fill();
  g.strokeStyle = "#8a2f28";
  g.lineWidth = 1.6 * s;
  g.beginPath();
  g.moveTo(x - 5 * s, y - 18 * s);
  g.lineTo(x + 5 * s, y - 15 * s);
  g.stroke();
  // голова
  g.fillStyle = "#d9c58a";
  g.beginPath();
  g.arc(x, y - 29 * s, 4.4 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.35)";
  g.beginPath();
  g.arc(x - 1.5 * s, y - 30.5 * s, 1.4 * s, 0, Math.PI * 2);
  g.fill();
  // щит на левой руке
  g.fillStyle = "#3d6aa8";
  g.beginPath();
  g.ellipse(x - 10 * s, y - 14 * s, 4.2 * s, 5.2 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#f2c84a";
  g.lineWidth = 1;
  g.stroke();
  // меч
  g.strokeStyle = "#a07a46";
  g.lineWidth = 1.7 * s;
  g.beginPath();
  g.moveTo(x + 10 * s, y - 20 * s);
  g.lineTo(x + 13 * s, y - 33 * s);
  g.stroke();
}

/** Жаровня на треноге с углями (пламя - эффект renderer). */
export function brazier(g: Ctx, x: number, y: number, s: number) {
  g.fillStyle = "rgba(25,35,20,0.3)";
  g.beginPath();
  g.ellipse(x + 1, y + 1, 8 * s, 2.8 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#2f333a";
  g.lineWidth = 1.8 * s;
  g.beginPath();
  g.moveTo(x - 6 * s, y);
  g.lineTo(x - 1.5 * s, y - 9 * s);
  g.moveTo(x + 6 * s, y);
  g.lineTo(x + 1.5 * s, y - 9 * s);
  g.moveTo(x, y + 1.2 * s);
  g.lineTo(x, y - 9 * s);
  g.stroke();
  const grd = g.createLinearGradient(x - 7 * s, 0, x + 7 * s, 0);
  grd.addColorStop(0, "#5a606b");
  grd.addColorStop(1, "#2a2d34");
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x - 8 * s, y - 14 * s);
  g.quadraticCurveTo(x - 6 * s, y - 6 * s, x, y - 6 * s);
  g.quadraticCurveTo(x + 6 * s, y - 6 * s, x + 8 * s, y - 14 * s);
  g.closePath();
  g.fill();
  g.fillStyle = "#3a3f48";
  g.beginPath();
  g.ellipse(x, y - 14 * s, 8 * s, 2.8 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#e0661e";
  g.beginPath();
  g.ellipse(x, y - 14.4 * s, 6 * s, 2 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffb04a";
  g.beginPath();
  g.ellipse(x - 1 * s, y - 14.8 * s, 3 * s, 1 * s, 0, 0, Math.PI * 2);
  g.fill();
}

/** Знамя, свисающее со стены: полотнище с ласточкиным хвостом, золотой кант, эмблема. */
export function banner(g: Ctx, f: Face, u: number, zTop: number, len: number, color: string, gold: boolean) {
  const w = 0.055;
  g.strokeStyle = "#3a2c1c";
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(...f(u - w - 0.015, zTop + 0.5));
  g.lineTo(...f(u + w + 0.015, zTop + 0.5));
  g.stroke();
  const pts: Pt[] = [f(u - w, zTop), f(u + w, zTop), f(u + w, zTop - len), f(u, zTop - len + 4.5), f(u - w, zTop - len)];
  g.fillStyle = "rgba(20,24,16,0.25)";
  poly(g, pts.map((p) => [p[0] + 1.2, p[1] + 1] as Pt));
  g.fill();
  const grd = g.createLinearGradient(...f(u - w, zTop), ...f(u + w, zTop - len));
  grd.addColorStop(0, shade(color, 26));
  grd.addColorStop(1, shade(color, -30));
  g.fillStyle = grd;
  poly(g, pts);
  g.fill();
  g.strokeStyle = gold ? "#f2c84a" : "rgba(255,240,200,0.5)";
  g.lineWidth = 1;
  poly(g, pts);
  g.stroke();
  g.fillStyle = "#f2c84a";
  g.beginPath();
  g.arc(...f(u, zTop - len * 0.38), 2.1, 0, Math.PI * 2);
  g.fill();
}
