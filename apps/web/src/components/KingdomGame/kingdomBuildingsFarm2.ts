import {
  barrel, contactShadow, cornerPost, crate, doorOn, done, eaveShadow, faceL, faceR, frame, gableRoof, lantern, makeCanvas, masonry, planks, poly, quad, rel, sack, seeded,
  shade, wall, windowOn, type BuildingDef, type BuildingFx, type Ctx, type Pt, type Geo,
} from "./kingdomBuild";
import { fence, flagPole, flowerBed, isoBox, logAlong, onFace, patch, plankStack, stripedCanopy, woodBox, wheel } from "./kingdomBuildingsFarmKit";
import type { Sprite } from "./kingdomSprites";

/** Рынок, колодец, огород (сарай) и причал: 3 уровня каждый, основа и точка привязки как у прежних спрайтов. */

const fxStore = new Map<string, BuildingFx>();
let cur: BuildingFx = {};
const wrap = (type: string, max: number, fn: (lv: number) => Sprite): BuildingDef => ({
  max,
  draw: (l) => {
    cur = {};
    const s = fn(l);
    fxStore.set(`${type}:${l}`, cur);
    return s;
  },
  fx: (l) => fxStore.get(`${type}:${l}`) ?? {},
});

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Призма на земле: P - ближний нижний угол, fu - вектор ширины (фронтальная грань), fd - вектор вглубь. */
function prism(g: Ctx, P: Pt, fu: Pt, fd: Pt, h: number, front: string, side: string, top: string) {
  const up = (p: Pt, z: number): Pt => [p[0], p[1] - z];
  const Pu: Pt = [P[0] + fu[0], P[1] + fu[1]];
  const Pd: Pt = [P[0] + fd[0], P[1] + fd[1]];
  const Pb: Pt = [Pu[0] + fd[0], Pu[1] + fd[1]];
  g.fillStyle = front;
  poly(g, [P, Pu, up(Pu, h), up(P, h)]);
  g.fill();
  g.fillStyle = side;
  poly(g, [P, Pd, up(Pd, h), up(P, h)]);
  g.fill();
  g.fillStyle = top;
  poly(g, [up(P, h), up(Pu, h), up(Pb, h), up(Pd, h)]);
  g.fill();
  g.strokeStyle = "rgba(40,22,8,0.4)";
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(...P);
  g.lineTo(...up(P, h));
  g.moveTo(...up(Pd, h));
  g.lineTo(...up(P, h));
  g.lineTo(...up(Pu, h));
  g.stroke();
}

/* ===================== РЫНОК ===================== */

interface StallOpts {
  /** "R": прилавок смотрит вправо-вниз (тёмная грань), "L": влево-вниз (светлая). */
  dir: "R" | "L";
  w: number;
  d: number;
  c1: string;
  c2: string;
  goods: number;
  wood?: string;
  lamp?: boolean;
}

/** Прилавок с навесом на четырёх столбах: полосатый скат, занавес сзади, товары на столе. */
function stall(g: Ctx, P: Pt, o: StallOpts, seed: number, lamps?: Pt[]) {
  const sgn = o.dir === "R" ? 1 : -1;
  const fu: Pt = [sgn * o.w, -o.w / 2];
  const fd: Pt = [-sgn * o.d, -o.d / 2];
  const wood = o.wood ?? "#9a6a3c";
  const add = (p: Pt, v: Pt, k = 1): Pt => [p[0] + v[0] * k, p[1] + v[1] * k];
  const up = (p: Pt, z: number): Pt => [p[0], p[1] - z];
  const Pu = add(P, fu);
  const Pd = add(P, fd);
  const Pb = add(Pu, fd);
  const hf = 31;
  const hb = 40;
  // тень на земле
  patch(g, (P[0] + Pb[0]) / 2 + 2, (P[1] + Pb[1]) / 2 + 3, o.w * 0.95, o.w * 0.4, "rgba(25,35,20,0.24)");
  // задние столбы и тканевая стенка
  g.fillStyle = shade(wood, -34);
  g.fillRect(Pd[0] - 1.4, Pd[1] - hb, 2.8, hb);
  g.fillRect(Pb[0] - 1.4, Pb[1] - hb, 2.8, hb);
  g.fillStyle = o.dir === "R" ? "rgba(60,42,30,0.7)" : "rgba(80,56,40,0.6)";
  poly(g, [up(Pd, 8), up(Pb, 8), up(Pb, hb - 3), up(Pd, hb - 3)]);
  g.fill();
  // боковой борт (ближний к камере) и стол
  const counterH = 11;
  prism(g, P, fu, fd, counterH, shade(wood, o.dir === "R" ? -22 : 6), shade(wood, o.dir === "R" ? 6 : -22), shade(wood, 34));
  g.strokeStyle = "rgba(40,22,8,0.3)";
  g.lineWidth = 0.8;
  for (let i = 1; i < 3; i++) {
    const z = (counterH * i) / 3;
    g.beginPath();
    g.moveTo(...up(P, z));
    g.lineTo(...up(Pu, z));
    g.stroke();
  }
  // товары на столе
  const rnd = seeded(seed);
  const top = (t: number, s: number): Pt => {
    const p = add(add(up(P, counterH), fu, t), fd, s);
    return p;
  };
  const kinds = [
    ["#d9363e", "#e8503a", "#f2a23a"],
    ["#e8b36b", "#d9954a", "#f5d18a"],
    ["#8a5fd0", "#6fa84a", "#e8c15a"],
    ["#d9d2c0", "#7aa6d8", "#e0883a"],
  ][o.goods % 4];
  const nItems = Math.max(4, Math.round(o.w / 5.2));
  for (let k = nItems - 1; k >= 0; k--) {
    const t = (k + 0.5) / nItems;
    for (const s of [0.65, 0.3]) {
      const [x, y] = top(t, s);
      g.fillStyle = kinds[(k + (s > 0.5 ? 0 : 1)) % kinds.length];
      g.beginPath();
      if (o.goods % 4 === 1 && s > 0.5) g.ellipse(x, y - 1.8, 3.2, 2, -0.3, 0, Math.PI * 2);
      else g.arc(x, y - 2.2, 2.6 + rnd() * 0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.4)";
      g.fillRect(x - 1.4, y - 3.6, 1.1, 1);
    }
  }
  // передние столбы
  g.fillStyle = shade(wood, -6);
  for (const p of [P, Pu]) {
    g.fillRect(p[0] - 1.5, p[1] - hf - 1, 3, hf + 1);
    g.fillStyle = shade(wood, 30);
    g.fillRect(p[0] - 1.5, p[1] - hf - 1, 1, hf + 1);
    g.fillStyle = shade(wood, -6);
  }
  // навес-скат: передний край ниже
  const ov = 4;
  const F0 = add(up(P, hf), [sgn * -ov * 0.0, 0]);
  const e = (p: Pt, z: number, extra: number): Pt => [p[0] + sgn * extra * 0.5 * 0, p[1] - z + extra * 0.5];
  const f0 = e(add(P, fd, -0.14), hf, 3);
  const f1 = e(add(Pu, fd, -0.14), hf, 3);
  const b1 = up(add(Pb, fd, 0.02), hb);
  const b0 = up(add(Pd, fd, 0.02), hb);
  void F0;
  stripedCanopy(g, f0, f1, b1, b0, Math.max(5, Math.round(o.w / 5.5)), o.c1, o.c2, true);
  // обвод и торцы навеса
  g.strokeStyle = "rgba(60,30,20,0.45)";
  g.lineWidth = 0.9;
  poly(g, [f0, f1, b1, b0]);
  g.stroke();
  if (o.lamp && lamps) {
    const lp = add(up(P, hf - 2), [0, 0]);
    lantern(g, lp[0], lp[1] - 1, 0.65);
    lamps.push([lp[0], lp[1] + 5]);
  }
}

function drawMarket(lv: number): Sprite {
  const { cv, g, geo, anchor } = frame(66, 33, 30, 24, 14, 18);
  const { cx, by, a, b } = geo;
  const T: Pt = [cx, by - b];
  const Rr: Pt = [cx + a, by];
  const B: Pt = [cx, by + b];
  const Lf: Pt = [cx - a, by];
  contactShadow(g, geo, 1.12);
  // платформа: плоский помост с толщиной, дерево или камень
  const th = 4;
  const stone = lv >= 2;
  g.fillStyle = stone ? "#8d9097" : "#7a5230";
  poly(g, [Lf, B, [B[0], B[1] + th], [Lf[0], Lf[1] + th]]);
  g.fill();
  g.fillStyle = stone ? "#70747c" : "#5e3d22";
  poly(g, [B, Rr, [Rr[0], Rr[1] + th], [B[0], B[1] + th]]);
  g.fill();
  const grd = g.createLinearGradient(...Lf, ...Rr);
  if (stone) {
    grd.addColorStop(0, lv === 3 ? "#d8cfbd" : "#cfc6b2");
    grd.addColorStop(1, lv === 3 ? "#c4b9a3" : "#bdb29c");
  } else {
    grd.addColorStop(0, "#d0a56c");
    grd.addColorStop(1, "#bc8f58");
  }
  g.fillStyle = grd;
  poly(g, [T, Rr, B, Lf]);
  g.fill();
  const gp = (p: number, q: number): Pt => [cx + (p - q) * a, by - b + (p + q) * b];
  g.lineWidth = 1;
  if (!stone) {
    // доски вдоль
    g.strokeStyle = "rgba(60,36,16,0.3)";
    for (let i = 1; i < 12; i++) {
      g.beginPath();
      g.moveTo(...gp(i / 12, 0));
      g.lineTo(...gp(i / 12, 1));
      g.stroke();
    }
  } else {
    // плиты
    g.strokeStyle = "rgba(70,62,50,0.32)";
    const n = lv === 3 ? 8 : 6;
    for (let i = 1; i < n; i++) {
      g.beginPath();
      g.moveTo(...gp(i / n, 0));
      g.lineTo(...gp(i / n, 1));
      g.moveTo(...gp(0, i / n));
      g.lineTo(...gp(1, i / n));
      g.stroke();
    }
    if (lv === 3) {
      // тёмная кайма и центральный узор
      g.strokeStyle = "rgba(120,60,40,0.5)";
      g.lineWidth = 2;
      poly(g, [gp(0.04, 0.04), gp(0.96, 0.04), gp(0.96, 0.96), gp(0.04, 0.96)]);
      g.stroke();
      g.fillStyle = "rgba(200,85,61,0.35)";
      poly(g, [gp(0.5, 0.36), gp(0.64, 0.5), gp(0.5, 0.64), gp(0.36, 0.5)]);
      g.fill();
    }
  }
  g.strokeStyle = "rgba(255,245,220,0.4)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(...Lf);
  g.lineTo(...B);
  g.lineTo(...Rr);
  g.stroke();

  const lamps: Pt[] = [];
  const stripe = [
    ["#d9534a", "#fff1dc"],
    ["#3f86c4", "#fff1dc"],
    ["#e0a83a", "#fff1dc"],
    ["#5aa05a", "#fff1dc"],
  ];
  // позиции прилавков: (p,q) переднего угла, ориентация
  interface Place {
    p: number;
    q: number;
    dir: "R" | "L";
    w: number;
    d: number;
    st: number;
  }
  const places: Place[] = [
    { p: 0.28, q: 0.73, dir: "R", w: 27, d: 17, st: 0 },
    { p: 0.73, q: 0.28, dir: "L", w: 27, d: 17, st: 1 },
  ];
  if (lv >= 2) places.push({ p: 0.8, q: 0.96, dir: "R", w: 27, d: 17, st: 2 });
  if (lv >= 3) places.push({ p: 0.46, q: 0.98, dir: "L", w: 27, d: 15, st: 3 });
  // дальше от зрителя - раньше
  places.sort((u, v) => u.p + u.q - (v.p + v.q));
  places.forEach((pl, i) => {
    stall(g, gp(pl.p, pl.q), { dir: pl.dir, w: pl.w, d: pl.d, c1: stripe[pl.st][0], c2: stripe[pl.st][1], goods: pl.st, lamp: lv >= 3 && i % 2 === 0 }, 11 + i * 5, lamps);
  });

  // реквизит на площади: центр и проходы свободны
  if (lv === 1) {
    crate(g, cx - 22, by + 24, 0.9);
    barrel(g, cx + 46, by + 14, 0.9);
  } else {
    barrel(g, cx - 38, by + 22, 0.9);
    sack(g, cx - 24, by + 28, 0.85, "#e2d3a8");
    crate(g, cx + 44, by + 18, 0.85);
  }
  if (lv >= 3) {
    crate(g, cx - 8, by + 38, 0.8);
    sack(g, cx + 6, by + 40, 0.8, "#cfd8b0");
  }

  // флаги на шестах и гирлянда
  cur.flags = [];
  if (lv >= 2) {
    const poles: [Pt, string][] = [
      [[cx - a + 8, by + 3], "#d9534a"],
      [[cx + a - 10, by + 3], "#3f86c4"],
    ];
    for (const [p, col] of poles) {
      flagPole(g, p[0], p[1], 44);
      const t = rel(anchor, [p[0], p[1] - 43]);
      cur.flags.push({ dx: t[0], dy: t[1], color: col, len: 18 });
    }
    if (lv >= 3) {
      // гирлянда флажков между шестами
      const p0: Pt = [cx - a + 8, by + 3 - 40];
      const p1: Pt = [cx + a - 10, by + 3 - 40];
      g.strokeStyle = "#5a3a20";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(...p0);
      g.quadraticCurveTo((p0[0] + p1[0]) / 2, p0[1] + 22, ...p1);
      g.stroke();
      const cols = ["#d9534a", "#e8c15a", "#3f86c4", "#5aa05a"];
      for (let i = 1; i < 12; i++) {
        const t = i / 12;
        const x = p0[0] + (p1[0] - p0[0]) * t;
        const y = (1 - t) * (1 - t) * p0[1] + 2 * t * (1 - t) * (p0[1] + 22) + t * t * p1[1];
        g.fillStyle = cols[i % 4];
        poly(g, [[x - 2.6, y], [x + 2.6, y], [x, y + 6.5]]);
        g.fill();
      }
    }
  }
  if (lamps.length) cur.lamps = lamps.map((p) => ({ dx: rel(anchor, p)[0], dy: rel(anchor, p)[1] }));
  return done(cv, anchor.ax, anchor.ay);
}

/* ===================== КОЛОДЕЦ ===================== */

function drawWell(lv: number): Sprite {
  const W = 112;
  const H = 136;
  const { cv, g } = makeCanvas(W, H);
  const cx = W / 2;
  const by = H - 34;
  const geo: Geo = { cx, by, a: 30, b: 15, h: 50 };
  const { a, b, h } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  // тень
  patch(g, cx + 3, by + 6, 40, 14, "rgba(25,35,20,0.26)");
  patch(g, cx, by + 4, 30, 10, "rgba(25,35,20,0.2)");
  const stoneCol = lv === 1 ? ["#d3cfc3", "#a29e93"] : ["#d9d4c6", "#a09a8c"];
  const post = lv >= 3 ? "#a8a59c" : "#6b4526";
  const rx = 24;
  const ry = 12;
  const rh = lv === 1 ? 17 : 21;

  // задние столбы
  const drawPost = (p: Pt, w: number) => {
    if (lv >= 3) {
      const grd = g.createLinearGradient(p[0] - w, 0, p[0] + w, 0);
      grd.addColorStop(0, "#c2bfb5");
      grd.addColorStop(1, "#8d8a82");
      g.fillStyle = grd;
      g.fillRect(p[0] - w, p[1] - h, w * 2, h);
      g.strokeStyle = "rgba(30,32,40,0.35)";
      g.lineWidth = 0.9;
      for (let z = 6; z < h; z += 6) {
        g.beginPath();
        g.moveTo(p[0] - w, p[1] - z);
        g.lineTo(p[0] + w, p[1] - z);
        g.stroke();
      }
    } else {
      g.fillStyle = post;
      g.fillRect(p[0] - w, p[1] - h, w * 2, h);
      g.fillStyle = "rgba(255,225,170,0.22)";
      g.fillRect(p[0] - w, p[1] - h, 1.1, h);
      g.fillStyle = "rgba(0,0,0,0.2)";
      g.fillRect(p[0] + w - 1.2, p[1] - h, 1.2, h);
    }
  };
  const pw = lv >= 3 ? 3.2 : 2.4;
  drawPost([cx, by - b], pw);
  drawPost([cx + a, by], pw);

  // кольцо колодца: боковая стенка, кладка, верхний эллипс, вода
  const side = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
  side.addColorStop(0, stoneCol[0]);
  side.addColorStop(0.55, shade(stoneCol[0], -14));
  side.addColorStop(1, stoneCol[1]);
  g.fillStyle = side;
  g.beginPath();
  g.ellipse(cx, by, rx, ry, 0, 0, Math.PI);
  g.lineTo(cx - rx, by - rh);
  g.lineTo(cx + rx, by - rh);
  g.closePath();
  g.fill();
  g.save();
  g.beginPath();
  g.ellipse(cx, by, rx, ry, 0, 0, Math.PI);
  g.lineTo(cx - rx, by - rh);
  g.lineTo(cx + rx, by - rh);
  g.closePath();
  g.clip();
  g.strokeStyle = "rgba(40,40,48,0.32)";
  g.lineWidth = 1;
  const rowH = lv === 1 ? 5.6 : 5.2;
  let row = 0;
  for (let z = 0; z < rh; z += rowH, row++) {
    g.beginPath();
    g.ellipse(cx, by - z, rx, ry, 0, 0, Math.PI);
    g.stroke();
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const ang = ((i + (row % 2 ? 0.5 : 0)) / n) * Math.PI;
      if (ang > Math.PI) continue;
      const x = cx + Math.cos(ang) * rx;
      const y = by - z + Math.sin(ang) * ry;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y - rowH);
      g.stroke();
    }
  }
  // тень от земли внизу
  const sh = g.createLinearGradient(0, by - 6, 0, by + ry);
  sh.addColorStop(0, "rgba(30,30,24,0)");
  sh.addColorStop(1, "rgba(30,30,24,0.3)");
  g.fillStyle = sh;
  g.fillRect(cx - rx, by - 6, rx * 2, ry + 6);
  g.restore();
  // верхняя кромка
  g.fillStyle = lv >= 2 ? "#ebe6d8" : "#e0dccf";
  g.beginPath();
  g.ellipse(cx, by - rh, rx + 2, ry + 1.2, 0, 0, Math.PI * 2);
  g.fill();
  if (lv >= 2) {
    // капстоуны по кромке
    g.strokeStyle = "rgba(60,58,50,0.32)";
    g.lineWidth = 0.9;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * (rx - 4), by - rh + Math.sin(ang) * (ry - 2));
      g.lineTo(cx + Math.cos(ang) * (rx + 2), by - rh + Math.sin(ang) * (ry + 1.2));
      g.stroke();
    }
  }
  const wg = g.createLinearGradient(cx - rx, by - rh - ry, cx + rx, by - rh + ry);
  wg.addColorStop(0, "#2f6fa8");
  wg.addColorStop(1, "#1f4f7d");
  g.fillStyle = "#4a4f59";
  g.beginPath();
  g.ellipse(cx, by - rh, rx - 4, ry - 2.2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = wg;
  g.beginPath();
  g.ellipse(cx, by - rh + 1.4, rx - 5.5, ry - 3.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.4)";
  g.beginPath();
  g.ellipse(cx - 6, by - rh, 7, 1.8, 0, 0, Math.PI * 2);
  g.fill();

  // ступень и ведро на земле
  if (lv >= 2) {
    g.fillStyle = "#b9b3a6";
    poly(g, [[cx - 14, by + ry + 6], [cx + 2, by + ry + 13], [cx + 20, by + ry + 4], [cx + 4, by + ry - 3]]);
    g.fill();
    g.fillStyle = "#968f82";
    poly(g, [[cx - 14, by + ry + 6], [cx + 2, by + ry + 13], [cx + 2, by + ry + 16], [cx - 14, by + ry + 9]]);
    g.fill();
  }
  const pail = (x: number, y: number) => {
    g.fillStyle = "rgba(25,35,20,0.28)";
    g.beginPath();
    g.ellipse(x + 1, y + 1, 5.5, 2.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#8a6a3c";
    poly(g, [[x - 4.4, y - 7], [x + 4.4, y - 7], [x + 3.4, y], [x - 3.4, y]]);
    g.fill();
    g.strokeStyle = "#3e4350";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - 4, y - 4.5);
    g.lineTo(x + 4, y - 4.5);
    g.stroke();
    g.fillStyle = "#4a3320";
    g.beginPath();
    g.ellipse(x, y - 7, 4.4, 1.5, 0, 0, Math.PI * 2);
    g.fill();
  };
  if (lv >= 2) pail(cx + 28, by + ry + 3);

  // передняя пара столбов и крыша
  drawPost([cx - a, by], pw);
  drawPost([cx, by + b], pw);
  // ворот между левым и передним столбами и ведро на верёвке
  const ay = (u: number): Pt => L(u, h - 10);
  g.strokeStyle = lv >= 3 ? "#5a626e" : "#4a2f18";
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(...ay(0));
  g.lineTo(...ay(1));
  g.stroke();
  g.strokeStyle = "rgba(255,225,170,0.3)";
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(ay(0)[0], ay(0)[1] - 1);
  g.lineTo(ay(1)[0], ay(1)[1] - 1);
  g.stroke();
  const rp = ay(0.46);
  const bkY = by - rh - ry + 4 + (lv >= 3 ? 0 : 3);
  g.strokeStyle = "#d8c28a";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(rp[0], rp[1]);
  g.lineTo(rp[0], bkY - 7);
  g.stroke();
  g.fillStyle = "#6a4a28";
  poly(g, [[rp[0] - 4.2, bkY - 7], [rp[0] + 4.2, bkY - 7], [rp[0] + 3.4, bkY], [rp[0] - 3.4, bkY]]);
  g.fill();
  g.strokeStyle = "#3e4350";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(rp[0] - 3.9, bkY - 4.5);
  g.lineTo(rp[0] + 3.9, bkY - 4.5);
  g.stroke();
  // рукоять ворота
  const hd = ay(1);
  g.strokeStyle = "#3a2c1c";
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(hd[0], hd[1]);
  g.lineTo(hd[0] + 8, hd[1] + 3);
  g.lineTo(hd[0] + 8, hd[1] + 9);
  g.stroke();
  g.fillStyle = "#c9a06c";
  g.beginPath();
  g.arc(hd[0] + 8, hd[1] + 9.6, 1.7, 0, Math.PI * 2);
  g.fill();

  const roofCol =
    lv === 1
      ? { light: "#b98a54", dark: "#8f6838", trim: "#4a3320" }
      : lv === 2
        ? { light: "#d9593f", dark: "#a63a28", trim: "#5a3220" }
        : { light: "#6f8fb0", dark: "#4b6b8a", trim: "#3a424d" };
  const roofGeo: Geo = { ...geo, a: a + 2, b: b + 1 };
  const roof = gableRoof(g, roofGeo, { r: lv === 1 ? 16 : 20, ...roofCol, courses: 4, scallop: lv >= 2, over: 0.16, gableOver: 0.1 }, (tri) => {
    g.fillStyle = lv >= 3 ? "#8d8a82" : "#6a4426";
    poly(g, tri);
    g.fill();
    g.save();
    poly(g, tri);
    g.clip();
    g.strokeStyle = "rgba(25,18,10,0.35)";
    g.lineWidth = 1;
    const Rf = faceR(roofGeo);
    for (let i = 1; i < 6; i++) {
      g.beginPath();
      g.moveTo(...Rf(i / 6, h - 1));
      g.lineTo(...Rf(i / 6, h + 22));
      g.stroke();
    }
    g.restore();
  });
  // фонарь на крюке под коньком и коньковая шишка
  if (lv >= 3) {
    g.fillStyle = "#e8c15a";
    g.beginPath();
    g.arc(roof.ridge[0][0] - 1, roof.ridge[0][1] - 3, 2.6, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(roof.ridge[1][0] + 1, roof.ridge[1][1] - 3, 2.6, 0, Math.PI * 2);
    g.fill();
    const lx = cx + 14;
    const ly = by - h + 13;
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(lx, by - h + 10);
    g.lineTo(lx, ly);
    g.stroke();
    lantern(g, lx, ly, 0.75);
    const lp = rel({ ax: cx, ay: by }, [lx, ly + 7]);
    cur.lamps = [{ dx: lp[0], dy: lp[1] }];
  }
  // клумбы у основания (с уровня 2)
  if (lv >= 2) {
    flowerBed(g, cx - 34, by + 8, 10, ["#ff8aa6", "#fff4f0", "#ffd24a"], 4);
    if (lv >= 3) flowerBed(g, cx + 36, by - 4, 9, ["#9a7ad8", "#fff4f0", "#ff8aa6"], 9);
  }
  void R;
  return done(cv, cx, by);
}

/* ===================== ОГОРОД (САРАЙ) ===================== */

function drawGarden(lv: number): Sprite {
  const { cv, g, geo, anchor } = frame(27, 14, 26, 20, 22, 58);
  const { cx, by, a, b, h } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  contactShadow(g, geo, 1.3);
  patch(g, cx + 6, by + b + 3, 36, 9, "rgba(120,86,52,0.35)");
  // тропинка из плиток перед дверью
  g.fillStyle = "rgba(205,196,176,0.9)";
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.ellipse(cx + 12 + i * 10, by + b + 1 + i * 3.4, 5.4, 2.6, 0, 0, Math.PI * 2);
    g.fill();
  }

  // теплица-пристройка слева (уровень 3): стекло на каркасе
  if (lv >= 3) {
    const P: Pt = [cx - a - 20, by + 18];
    const fu: Pt = [18, -9];
    const fd: Pt = [-14, -7];
    // каркас-призма
    const up = (p: Pt, z: number): Pt => [p[0], p[1] - z];
    const Pu: Pt = [P[0] + fu[0], P[1] + fu[1]];
    const Pd: Pt = [P[0] + fd[0], P[1] + fd[1]];
    const Pb: Pt = [Pu[0] + fd[0], Pu[1] + fd[1]];
    g.fillStyle = "rgba(190,230,240,0.72)";
    poly(g, [P, Pu, up(Pu, 15), up(P, 15)]);
    g.fill();
    g.fillStyle = "rgba(150,200,220,0.72)";
    poly(g, [P, Pd, up(Pd, 15), up(P, 15)]);
    g.fill();
    // скошенная стеклянная крыша
    g.fillStyle = "rgba(220,244,250,0.82)";
    poly(g, [up(P, 15), up(Pu, 15), up(Pb, 22), up(Pd, 22)]);
    g.fill();
    g.strokeStyle = "#f2efe6";
    g.lineWidth = 1.2;
    poly(g, [P, Pu, up(Pu, 15), up(P, 15)]);
    g.stroke();
    poly(g, [P, Pd, up(Pd, 15), up(P, 15)]);
    g.stroke();
    poly(g, [up(P, 15), up(Pu, 15), up(Pb, 22), up(Pd, 22)]);
    g.stroke();
    g.beginPath();
    for (const t of [0.33, 0.66]) {
      const a1: Pt = [P[0] + fu[0] * t, P[1] + fu[1] * t];
      g.moveTo(...up(a1, 0));
      g.lineTo(...up(a1, 15));
      const a2: Pt = [P[0] + fd[0] * t, P[1] + fd[1] * t];
      g.moveTo(...up(a2, 0));
      g.lineTo(...up(a2, 15));
    }
    g.stroke();
    // растения внутри
    for (const [x, y, c] of [[P[0] + 5, P[1] - 7, "#e84a6a"], [P[0] + 11, P[1] - 10, "#f2c84a"], [P[0] - 4, P[1] - 6, "#ffffff"]] as const) {
      g.fillStyle = "#4e9a3e";
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.arc(x + 0.5, y - 2.5, 1.6, 0, Math.PI * 2);
      g.fill();
    }
  }

  // стены
  const woodL = lv === 1 ? ["#c79a63", "#aa7e4a"] : ["#d6ab72", "#b98a54"];
  const woodR = lv === 1 ? ["#a97b47", "#8d6436"] : ["#b98a54", "#9a6e3e"];
  wall(g, L, geo, woodL[0], woodL[1]);
  wall(g, R, geo, woodR[0], woodR[1]);
  const foot = lv === 1 ? 2 : 4;
  planks(g, L, 0, 1, foot, h, 6, 71);
  planks(g, R, 0, 1, foot, h, 6, 72, "rgba(55,32,14,0.4)", "rgba(255,240,205,0.07)");
  for (const [f, c0, c1] of [[L, "#a6a9ae", "#8b8f96"], [R, "#8b8f96", "#70747c"]] as const) {
    const grd = g.createLinearGradient(0, f(0.5, foot)[1], 0, f(0.5, 0)[1]);
    grd.addColorStop(0, c0);
    grd.addColorStop(1, c1);
    g.fillStyle = grd;
    quad(g, f, 0, 1, 0, foot);
    g.fill();
    if (lv >= 2) masonry(g, f, 0, 1, 0, foot, 2, 5, 3);
  }
  const timber = "#6a4426";
  cornerPost(g, L, 0, foot, h, 3, timber);
  cornerPost(g, L, 1, foot, h, 3, timber);
  cornerPost(g, R, 1, foot, h, 3, timber);
  eaveShadow(g, L, geo, 7, 0.3);
  eaveShadow(g, R, geo, 7, 0.26);

  // окно на левой стене и дверь справа
  windowOn(g, L, 0.3, 0.62, 10, 20, { frame: lv >= 2 ? "#fff1d8" : "#6b4526", mullion: true, box: lv >= 2, shutters: lv >= 3 ? "#4f8a5a" : undefined });
  if (lv >= 2) {
    const w = rel(anchor, L(0.46, 15));
    cur.windows = [{ dx: w[0], dy: w[1], face: "L", w: 8, h: 9 }];
  }
  doorOn(g, R, 0.28, 0.66, 19, { wood: "#7a4f2a", frame: "#4a2f18", strap: lv >= 2 ? "#3e4350" : undefined });

  // инструменты: грабли у стены, лейка
  g.strokeStyle = "#6b4526";
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(cx + a + 4, by + 2);
  g.lineTo(cx + a - 1, by - 22);
  g.stroke();
  g.strokeStyle = "#5a626e";
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(cx + a - 5, by - 22);
  g.lineTo(cx + a + 3, by - 24);
  g.stroke();
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(cx + a - 5 + i * 2.6, by - 22 + i * -0.6);
    g.lineTo(cx + a - 5 + i * 2.6, by - 18 + i * -0.6);
    g.stroke();
  }
  // лейка
  {
    const x = cx - 8;
    const y = by + b + 12;
    g.fillStyle = "rgba(25,35,20,0.25)";
    g.beginPath();
    g.ellipse(x + 1, y + 1, 7, 2.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = lv >= 2 ? "#4f86c4" : "#7d8794";
    g.beginPath();
    g.roundRect(x - 5, y - 8, 10, 8, 1.8);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.3)";
    g.fillRect(x - 5, y - 8, 2.4, 8);
    g.strokeStyle = lv >= 2 ? "#4f86c4" : "#7d8794";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x + 5, y - 7);
    g.lineTo(x + 11, y - 11);
    g.stroke();
    g.beginPath();
    g.arc(x, y - 8, 3.4, Math.PI, 0);
    g.stroke();
  }

  // забор: левый - ниже по уровню
  fence(g, cx - 40, by + b + 12, cx - 68, by - 1, lv >= 2 ? 5 : 3, 11, "#b98a54", lv >= 2);

  // табличка-росток на стойке
  {
    const sx = cx + a + 24;
    const sy = by + b + 6;
    g.strokeStyle = "#6b4526";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(sx, sy - 24);
    g.stroke();
    g.fillStyle = "#e8d6a8";
    g.beginPath();
    g.roundRect(sx - 9, sy - 34, 18, 12, 2);
    g.fill();
    g.strokeStyle = "#8a6a3c";
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = "#4f9a3a";
    g.fillRect(sx - 0.8, sy - 31, 1.6, 6);
    g.beginPath();
    g.ellipse(sx - 3.6, sy - 29, 3, 1.6, -0.5, 0, Math.PI * 2);
    g.ellipse(sx + 3.6, sy - 29, 3, 1.6, 0.5, 0, Math.PI * 2);
    g.fill();
  }
  // бочка с водой и шпалера (2+)
  if (lv >= 2) {
    barrel(g, cx + a + 8, by + 14, 0.8, "#8a5a32");
    // шпалера с фасолью на левой стене
    g.strokeStyle = "#7a5230";
    g.lineWidth = 1.4;
    for (const u of [0.04, 0.2]) {
      g.beginPath();
      g.moveTo(...L(u, 0));
      g.lineTo(...L(u, 28));
      g.stroke();
    }
    g.lineWidth = 0.9;
    for (const z of [8, 16, 24]) {
      g.beginPath();
      g.moveTo(...L(0.04, z));
      g.lineTo(...L(0.2, z));
      g.stroke();
    }
    g.fillStyle = "#4e9a3e";
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(...L(0.05 + (i % 3) * 0.07, 4 + i * 2.8), 2.4, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#ff8aa6";
    for (const z of [10, 17, 24]) {
      g.beginPath();
      g.arc(...L(0.12, z), 1.4, 0, Math.PI * 2);
      g.fill();
    }
  }
  if (lv >= 3) {
    // арка с розами перед дверью
    const ax = cx + 18;
    const ay = by + b + 6;
    g.strokeStyle = "#f2efe6";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(ax - 12, ay + 5);
    g.lineTo(ax - 12, ay - 26);
    g.quadraticCurveTo(ax - 12, ay - 38, ax - 1, ay - 38);
    g.quadraticCurveTo(ax + 10, ay - 38, ax + 10, ay - 26);
    g.lineTo(ax + 10, ay - 4);
    g.stroke();
    const rnd = seeded(31);
    for (let i = 0; i < 16; i++) {
      const t = rnd();
      const x = i % 2 ? ax - 12 + rnd() * 3 : ax + 10 - rnd() * 3;
      const y = ay - 4 - t * 30;
      g.fillStyle = "#4e9a3e";
      g.beginPath();
      g.arc(x, y, 2.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = i % 3 ? "#e84a6a" : "#ffb0c0";
      g.beginPath();
      g.arc(x + 0.5, y - 1, 1.5, 0, Math.PI * 2);
      g.fill();
    }
    // фонарь на столбике
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(cx - 28, by + b + 12);
    g.lineTo(cx - 28, by + b - 14);
    g.lineTo(cx - 23, by + b - 14);
    g.stroke();
    lantern(g, cx - 23, by + b - 14, 0.7);
    const lp = rel(anchor, [cx - 23, by + b - 4]);
    cur.lamps = [{ dx: lp[0], dy: lp[1] }];
  }
  if (lv >= 4) {
    // уровень 4: резной забор справа, подсолнухи и каменная окантовка у фундамента
    fence(g, cx + 40, by + b + 12, cx + 68, by - 1, 5, 12, "#e0b985", true);
    flowerBed(g, cx + 34, by + b + 9, 7, ["#ffd24a", "#ff9a3a", "#fff4f0"], 12);
    g.fillStyle = "rgba(160,162,168,0.9)";
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.ellipse(cx - 34 + i * 8, by + b + 14 - i * 0.2, 3.2, 1.8, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // цветы у фундамента
  flowerBed(g, cx - 20, by + b + 6, 7, lv >= 3 ? ["#ff8aa6", "#ffd24a", "#fff4f0", "#9a7ad8"] : ["#ffd24a", "#fff4f0"], 12);

  const roofCol =
    lv === 1
      ? { light: "#d66a4a", dark: "#b24a33", trim: "#6b3a22" }
      : lv === 2
        ? { light: "#d9593f", dark: "#a63a28", trim: "#5a3220" }
        : lv === 3
          ? { light: "#5f9a6a", dark: "#3f7a50", trim: "#3a2c1c" }
          : { light: "#6fb27c", dark: "#488a5c", trim: "#c8a24a" };
  gableRoof(g, geo, { r: 20, ...roofCol, courses: 4, scallop: lv >= 2, over: 0.16, gableOver: 0.1 }, (tri) => {
    const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
    grd.addColorStop(0, woodR[0]);
    grd.addColorStop(1, woodR[1]);
    g.fillStyle = grd;
    poly(g, tri);
    g.fill();
    g.save();
    poly(g, tri);
    g.clip();
    g.strokeStyle = "rgba(55,32,14,0.32)";
    g.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      g.beginPath();
      g.moveTo(...R(i / 6, h - 1));
      g.lineTo(...R(i / 6, h + 20));
      g.stroke();
    }
    g.restore();
  });
  return done(cv, anchor.ax, anchor.ay);
}

/* ===================== ПРИЧАЛ (здание) ===================== */

function drawDock(lv: number): Sprite {
  const W = 124;
  const H = 120;
  const { cv, g } = makeCanvas(W, H);
  const cx = 54 + (W - 108) / 2;
  const by = 63 + (H - 84) - 2;
  const geo: Geo = { cx, by: by - 4, a: 32, b: 15, h: 8 };
  const anchor = { ax: cx, ay: by };
  // тень
  patch(g, cx + 2, by + 4, 40, 13, "rgba(20,40,20,0.22)");
  const { a, b } = geo;
  const top = (p: number, q: number, z = 8): Pt => [cx + (p - q) * a, geo.by - b + (p + q) * b - z];
  // сваи под помостом
  const pile = (p: number, q: number, hh: number) => {
    const [x, y] = top(p, q, 0);
    g.fillStyle = "#4e3322";
    g.fillRect(x - 2.4, y - hh, 4.8, hh + 9);
    g.fillStyle = "rgba(255,220,170,0.2)";
    g.fillRect(x - 2.4, y - hh, 1.4, hh + 9);
  };
  pile(0.08, 0.92, 8);
  pile(0.92, 0.08, 8);
  // настил: толщина и доски
  const T = top(0, 0);
  const R2 = top(1, 0);
  const B = top(1, 1);
  const L2 = top(0, 1);
  g.fillStyle = "#5e3d22";
  poly(g, [L2, B, [B[0], B[1] + 5], [L2[0], L2[1] + 5]]);
  g.fill();
  g.fillStyle = "#47301c";
  poly(g, [B, R2, [R2[0], R2[1] + 5], [B[0], B[1] + 5]]);
  g.fill();
  g.fillStyle = "#b88351";
  poly(g, [T, R2, B, L2]);
  g.fill();
  const cols = ["#b88351", "#c9965e", "#aa784e", "#c18e5d"];
  for (let i = 0; i < 8; i++) {
    g.fillStyle = cols[i % 4];
    poly(g, [top(i / 8, 0), top((i + 1) / 8, 0), top((i + 1) / 8, 1), top(i / 8, 1)]);
    g.fill();
    g.strokeStyle = "rgba(70,40,20,0.45)";
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(...top(i / 8, 0));
    g.lineTo(...top(i / 8, 1));
    g.stroke();
  }
  g.strokeStyle = "rgba(255,235,200,0.4)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(...L2);
  g.lineTo(...B);
  g.lineTo(...R2);
  g.stroke();

  // швартовные столбы и перила
  const bollard = (p: number, q: number, hh = 14) => {
    const [x, y] = top(p, q);
    g.fillStyle = "rgba(25,25,20,0.25)";
    g.beginPath();
    g.ellipse(x + 2, y + 1, 5, 2, 0, 0, Math.PI * 2);
    g.fill();
    const grd = g.createLinearGradient(x - 3.6, 0, x + 3.6, 0);
    grd.addColorStop(0, "#8a5a38");
    grd.addColorStop(1, "#4a3020");
    g.fillStyle = grd;
    g.fillRect(x - 3.6, y - hh, 7.2, hh);
    g.fillStyle = "#c28f5a";
    g.beginPath();
    g.ellipse(x, y - hh, 3.6, 1.8, 0, 0, Math.PI * 2);
    g.fill();
  };
  // верёвка бухтой
  const coil = (x: number, y: number) => {
    g.strokeStyle = "#e0c896";
    g.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(x, y - i * 1.4, 7 - i * 0.8, 3.2 - i * 0.3, 0, 0, Math.PI * 2);
      g.stroke();
    }
  };
  const lamps: Pt[] = [];
  if (lv === 1) {
    bollard(0.15, 0.85);
    bollard(0.85, 0.15);
    coil(...(top(0.5, 0.78, 0) as Pt));
  } else {
    bollard(0.1, 0.9);
    bollard(0.9, 0.1);
    // ящики и бочка
    crate(g, top(0.62, 0.3, 0)[0], top(0.62, 0.3, 0)[1], 0.8);
    barrel(g, top(0.3, 0.7, 0)[0] - 2, top(0.3, 0.7, 0)[1] + 1, 0.8, "#8a5a32");
    coil(...(top(0.5, 0.88, 0) as Pt));
  }
  // мачта-кран
  const mastBase = top(0.5, 0.2, 0);
  const mh = lv === 1 ? 34 : lv === 2 ? 40 : 46;
  const post = (x: number, y: number, hh: number, w: number) => {
    const grd = g.createLinearGradient(x - w, 0, x + w, 0);
    grd.addColorStop(0, "#8a5a38");
    grd.addColorStop(1, "#4a3020");
    g.fillStyle = grd;
    g.fillRect(x - w, y - hh, w * 2, hh);
  };
  const [mx, my] = mastBase;
  if (lv === 1) {
    // два столба и наклонная доска-перекладина: прежний силуэт
    const [lx, ly] = top(0.08, 0.5, 0);
    post(lx, ly, mh, 2.6);
    post(mx + 14, my + 2, mh - 8, 2.6);
    g.fillStyle = "#6a4426";
    poly(g, [[lx - 3, ly - mh], [mx + 17, my + 2 - mh + 8], [mx + 17, my + 2 - mh + 15], [lx - 3, ly - mh + 7]]);
    g.fill();
    g.strokeStyle = "#c28f5a";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(lx - 1, ly - mh + 1.5);
    g.lineTo(mx + 15, my + 2 - mh + 9.5);
    g.stroke();
  } else {
    post(mx - 10, my + 4, mh, 3);
    // стрела с блоком
    g.strokeStyle = "#4a2f18";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(mx - 10, my + 4 - mh + 4);
    g.lineTo(mx + 18, my + 4 - mh + 12);
    g.stroke();
    g.strokeStyle = "#5a3a20";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(mx - 10, my + 4 - 12);
    g.lineTo(mx + 10, my + 4 - mh + 9);
    g.stroke();
    g.strokeStyle = "#d8c28a";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(mx + 18, my + 4 - mh + 12);
    g.lineTo(mx + 18, my + 4 - mh + 26);
    g.stroke();
    g.fillStyle = "#3e4350";
    g.fillRect(mx + 15.6, my + 4 - mh + 26, 4.8, 3);
    if (lv >= 3) {
      // поднятый груз на подвесе
      g.fillStyle = "#3a2c1c";
      g.fillRect(mx + 12, my + 4 - mh + 29, 12, 2);
      crate(g, mx + 18, my + 4 - mh + 45, 0.55);
    }
  }
  // фонарный столб (2+)
  if (lv >= 2) {
    const [lx, ly] = top(0.9, 0.9, 0);
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(lx, ly + 1);
    g.lineTo(lx, ly - 30);
    g.lineTo(lx - 6, ly - 30);
    g.stroke();
    lantern(g, lx - 6, ly - 30, 0.75);
    lamps.push([lx - 6, ly - 19]);
  }
  if (lv >= 3) {
    // перила с канатом по левому краю и вторая лампа
    const p0 = top(0.02, 0.98, 0);
    const p1 = top(0.5, 0.98, 0);
    const p2 = top(0.98, 0.98, 0);
    for (const p of [p0, p1, p2]) post(p[0], p[1], 15, 1.8);
    g.strokeStyle = "#e0c896";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(p0[0], p0[1] - 13);
    g.quadraticCurveTo(p1[0] - 4, p1[1] - 8, p1[0], p1[1] - 13);
    g.quadraticCurveTo(p1[0] + 4, p1[1] - 8, p2[0], p2[1] - 13);
    g.stroke();
    // пара тюков/мешков
    sack(g, top(0.3, 0.3, 0)[0], top(0.3, 0.3, 0)[1] + 3, 0.7, "#d9c79a");
    // сеть на столбе
    g.strokeStyle = "rgba(220,205,160,0.75)";
    g.lineWidth = 0.8;
    const [nx, ny] = top(0.7, 0.55, 0);
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(nx - 6 + i * 3, ny - 14);
      g.lineTo(nx - 8 + i * 3, ny - 3);
      g.stroke();
    }
    for (let j = 0; j < 4; j++) {
      g.beginPath();
      g.moveTo(nx - 7, ny - 12 + j * 3);
      g.lineTo(nx + 7, ny - 12 + j * 3);
      g.stroke();
    }
    cur.flags = [];
    const pt = rel(anchor, [mx - 10, my + 4 - mh - 1]);
    cur.flags.push({ dx: pt[0], dy: pt[1], color: "#3f86c4", len: 14 });
    flagPole(g, mx - 10, my + 4 - mh, 8);
  }
  if (lamps.length) cur.lamps = lamps.map((p) => ({ dx: rel(anchor, p)[0], dy: rel(anchor, p)[1] }));
  void logAlong;
  void plankStack;
  void isoBox;
  void woodBox;
  void wheel;
  void stripedCanopy;
  void onFace;
  void contactShadow;
  void doorOn;
  void lerp;
  void barrel;
  return done(cv, anchor.ax, anchor.ay);
}

export const MORE_DEFS: Record<string, BuildingDef> = {
  market: wrap("market", 3, drawMarket),
  well: wrap("well", 3, drawWell),
  garden: wrap("garden", 4, drawGarden),
  dock: wrap("dock", 3, drawDock),
};
