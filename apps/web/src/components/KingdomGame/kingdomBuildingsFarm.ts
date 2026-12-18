import {
  barrel, contactShadow, cornerPost, doorOn, eaveShadow, faceL, faceR, frame, gableRoof, done, lantern, masonry, onSlope, planks, poly, quad, rel, sack,
  stoneChimney, wall, windowOn, type BuildingDef, type BuildingFx, type Ctx, type Geo, type Pt,
} from "./kingdomBuild";
import { bale, fence, flagPole, haystack, isoBox, logAlong, logPile, onFace, patch, plankStack, cylinder, stoneOven, woodBox, wheel, facePt } from "./kingdomBuildingsFarmKit";
import { MORE_DEFS } from "./kingdomBuildingsFarm2";
import type { Sprite } from "./kingdomSprites";

/**
 * Хозяйственные здания «Королевства»: лесопилка, ферма, пекарня (+ рынок, колодец, огород, причал в kingdomBuildingsFarm2.ts).
 * Размеры основы и точка привязки те же, что у прежних спрайтов; 3 уровня заметно отличаются материалами и оборудованием.
 */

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

/** Вертикальная обшивка (доска-рейка) в плоскости грани. */
function boards(g: Ctx, geo: Geo, side: "L" | "R", s0: number, s1: number, z0: number, z1: number, step: number, dark = "rgba(60,15,10,0.32)", light = "rgba(255,225,200,0.12)") {
  onFace(g, geo, side, () => {
    g.lineWidth = 1;
    for (let s = s0 + step; s < s1 - 0.5; s += step) {
      g.strokeStyle = dark;
      g.beginPath();
      g.moveTo(s, z0);
      g.lineTo(s, z1);
      g.stroke();
      g.strokeStyle = light;
      g.beginPath();
      g.moveTo(s + 1, z0);
      g.lineTo(s + 1, z1);
      g.stroke();
    }
  });
}

/** Каменный цоколь по обеим стенам. */
function footing(g: Ctx, geo: Geo, foot: number, seed = 5) {
  const L = faceL(geo);
  const R = faceR(geo);
  for (const [f, c0, c1] of [[L, "#a6a9ae", "#8b8f96"], [R, "#8b8f96", "#70747c"]] as const) {
    const grd = g.createLinearGradient(0, f(0.5, foot)[1], 0, f(0.5, 0)[1]);
    grd.addColorStop(0, c0);
    grd.addColorStop(1, c1);
    g.fillStyle = grd;
    quad(g, f, 0, 1, 0, foot);
    g.fill();
    masonry(g, f, 0, 1, 0, foot, foot / 2, 8, seed);
  }
}

/* ===================== ЛЕСОПИЛКА ===================== */

function drawSawmill(lv: number): Sprite {
  const { cv, g, geo, anchor } = frame(72, 36, 32, 30, 14, 34);
  const { cx, by, a, b, h } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  contactShadow(g, geo, 1.1);
  // опилки и утоптанная земля перед проёмом
  patch(g, cx + 30, by + b + 8, 38, 11, "rgba(236,208,150,0.5)");
  patch(g, cx + 26, by + b + 9, 22, 6, "rgba(255,236,180,0.4)");

  const foot = lv === 1 ? 3 : lv === 2 ? 6 : 10;
  wall(g, L, geo, "#dcb67e", "#c39a62");
  wall(g, R, geo, "#b98d57", "#9d7344");
  planks(g, L, 0, 1, foot, h, 8, 61);
  planks(g, R, 0, 1, foot, h, 8, 62, "rgba(55,32,14,0.4)", "rgba(255,240,205,0.07)");
  if (lv >= 2) footing(g, geo, foot, 8);
  else {
    g.fillStyle = "rgba(60,40,24,0.5)";
    quad(g, L, 0, 1, 0, foot);
    g.fill();
    quad(g, R, 0, 1, 0, foot);
    g.fill();
  }
  const timber = lv === 1 ? "#7a5230" : "#6a4426";
  cornerPost(g, L, 0, foot, h, 3.6, timber);
  cornerPost(g, L, 1, foot, h, 3.6, timber);
  cornerPost(g, R, 1, foot, h, 3.6, timber);
  eaveShadow(g, L, geo, 9, 0.34);
  eaveShadow(g, R, geo, 9, 0.3);

  // открытый проём с пилой на правой стене
  const bx0 = 10;
  const bx1 = lv === 1 ? 52 : 54;
  const bh = 25;
  onFace(g, geo, "R", () => {
    // рама проёма
    g.fillStyle = timber;
    g.fillRect(bx0 - 4, 0, bx1 - bx0 + 8, bh + 5);
    const gr = g.createLinearGradient(0, bh, 0, 0);
    gr.addColorStop(0, "#2c1a0e");
    gr.addColorStop(1, "#4d3219");
    g.fillStyle = gr;
    g.fillRect(bx0, 0, bx1 - bx0, bh);
    // задняя стена внутри: полосы света
    g.fillStyle = "rgba(255,225,160,0.08)";
    for (let s = bx0 + 6; s < bx1; s += 11) g.fillRect(s, 2, 3, bh - 4);
    // распиленные доски у задней стены
    g.fillStyle = "#c79a5e";
    g.fillRect(bx0 + 1, 8, 6, 15);
    g.fillStyle = "#dcb27a";
    g.fillRect(bx0 + 3, 8, 3, 15);
    // верстак
    g.fillStyle = "#6a4426";
    g.fillRect(bx0, 6, bx1 - bx0, 3.5);
    g.fillStyle = "#8a5f37";
    g.fillRect(bx0, 8.3, bx1 - bx0, 1.2);
    g.fillStyle = "#4a2f18";
    g.fillRect(bx0 + 2, 0, 3, 6);
    g.fillRect(bx1 - 5, 0, 3, 6);
    // бревно на каретке и свежий распил
    const mx = (bx0 + bx1) / 2 + 2;
    g.fillStyle = "#8a5c34";
    g.fillRect(bx0 + 5, 9.5, mx - bx0 - 8, 7);
    g.fillStyle = "#6a4424";
    g.fillRect(bx0 + 5, 9.5, mx - bx0 - 8, 2);
    g.fillStyle = "#e6c58a";
    g.fillRect(mx + 5, 9.5, bx1 - mx - 8, 4);
    g.fillStyle = "#d1ab70";
    g.fillRect(mx + 5, 9.5, bx1 - mx - 8, 1.2);
    // дисковая пила
    const sr = lv === 1 ? 10.5 : 12;
    const sy = 15.5;
    g.fillStyle = "#c9d0d8";
    g.beginPath();
    const teeth = 16;
    for (let i = 0; i < teeth * 2; i++) {
      const ang = (i / (teeth * 2)) * Math.PI * 2;
      const rr = i % 2 ? sr * 0.88 : sr * 1.06;
      const px = mx + Math.cos(ang) * rr;
      const py = sy + Math.sin(ang) * rr;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    const sg = g.createRadialGradient(mx - 3, sy + 3, 1, mx, sy, sr);
    sg.addColorStop(0, "rgba(255,255,255,0.5)");
    sg.addColorStop(1, "rgba(60,70,85,0.35)");
    g.fillStyle = sg;
    g.beginPath();
    g.arc(mx, sy, sr * 0.9, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(60,70,85,0.55)";
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(mx, sy, sr * 0.55, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#5a626e";
    g.beginPath();
    g.arc(mx, sy, 2, 0, Math.PI * 2);
    g.fill();
    if (lv >= 2) {
      // маховик и ремень снаружи проёма
      g.strokeStyle = "#2a1c10";
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(mx, sy + 2);
      g.lineTo(bx1 + 10, 13);
      g.moveTo(mx, sy - 2);
      g.lineTo(bx1 + 10, 21);
      g.stroke();
      wheel(g, bx1 + 10, 17, 6, 6, "#5a4a3a", "#2f333a", 0, 0.1);
    }
    if (lv >= 3) {
      // каменные пилоны по краям
      g.fillStyle = "#9a9da4";
      g.fillRect(bx0 - 4, 0, 4, bh + 5);
      g.fillRect(bx1, 0, 4, bh + 5);
      g.fillStyle = "rgba(25,28,36,0.4)";
      for (const sx of [bx0 - 4, bx1]) for (let z = 5; z < bh + 5; z += 5) g.fillRect(sx, z, 4, 0.8);
    }
    // перемычка
    g.fillStyle = "#4a2f18";
    g.fillRect(bx0 - 5, bh, bx1 - bx0 + 10, 4);
    g.fillStyle = "rgba(255,225,170,0.25)";
    g.fillRect(bx0 - 5, bh + 3, bx1 - bx0 + 10, 1);
  });

  // левая стена: окно
  const wopt = { frame: lv === 1 ? "#6b4526" : "#fff1d8", mullion: true, shutters: lv >= 2 ? "#5b7f4f" : undefined };
  windowOn(g, L, 0.56, 0.74, 14, 26, wopt);
  if (lv >= 2) {
    const w = rel(anchor, L(0.65, 20));
    cur.windows = [{ dx: w[0], dy: w[1], face: "L", w: 8, h: 11 }];
  }
  if (lv >= 2) {
    // вывеска: пильный диск над окном
    onFace(g, geo, "L", () => {
      wheel(g, 47, 33, 4, 8, "#c9d0d8", "#5a626e", 0, 0);
    });
  }

  // водяное колесо на левой стене (уровень 3)
  if (lv >= 3) {
    const wcx = 22;
    const wcz = 14;
    onFace(g, geo, "L", () => {
      g.fillStyle = "rgba(25,18,10,0.3)";
      g.beginPath();
      g.arc(wcx + 2, wcz - 2, 13, 0, Math.PI * 2);
      g.fill();
    });
    const [px, py] = L(wcx / a, 0);
    patch(g, px - 8, py + 8, 20, 6, "rgba(110,190,230,0.75)");
    patch(g, px - 10, py + 8, 11, 3, "rgba(230,248,255,0.55)");
    g.save();
    g.translate(-9, 4.5);
    onFace(g, geo, "L", () => {
      wheel(g, wcx, wcz, 13, 8, "#8a5f37", "#2f333a", 8, 0.3);
      // лоток-жёлоб
      g.fillStyle = "#6a4426";
      g.beginPath();
      g.moveTo(-8, 36);
      g.lineTo(wcx + 3, 30);
      g.lineTo(wcx + 3, 27);
      g.lineTo(-8, 33);
      g.closePath();
      g.fill();
      g.strokeStyle = "#8fd0ee";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-6, 35.2);
      g.lineTo(wcx + 2, 29.4);
      g.stroke();
      g.fillStyle = "#4a2f18";
      g.fillRect(-6, 12, 2.6, 21);
      g.fillRect(wcx - 3, 22, 2.6, 6);
    });
    g.restore();
  }

  // реквизит: бревенчатый штабель слева, штабель досок справа
  const pile = lv === 1 ? 2 : 3;
  logPile(g, cx - 92, by + 36, pile, lv === 1 ? 22 : 24, 3.6);
  if (lv >= 2) plankStack(g, cx + 72, by + 24, 18, 10, lv === 2 ? 9 : 14);
  if (lv >= 3) plankStack(g, cx + 84, by + 10, 14, 9, 8, "#e3c590");
  if (lv >= 2) {
    // козлы с брёвнами перед проёмом
    logAlong(g, cx + 20, by + b + 16, 24, 3.4, "#9a6a3c");
  }
  if (lv === 1) {
    logAlong(g, cx + 46, by + b + 14, 22, 3.6, "#8a5c34");
  } else {
    barrel(g, cx + 6, by + b + 10, 0.9, "#8a5a32");
  }

  // фонарь у проёма
  if (lv >= 2) {
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    const [lx, ly] = R(0.06, bh + 8);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx - 5, ly - 1);
    g.stroke();
    lantern(g, lx - 5, ly - 1, 0.7);
    const lp = rel(anchor, [lx - 5, ly + 3]);
    cur.lamps = [{ dx: lp[0], dy: lp[1] }];
  }

  const roofCol =
    lv === 1
      ? { light: "#8fb06f", dark: "#6a8a52", trim: "#5a4326" }
      : lv === 2
        ? { light: "#7aa064", dark: "#557a4a", trim: "#4a3320" }
        : { light: "#6d9a86", dark: "#456e60", trim: "#3a2c1c" };
  const roof = gableRoof(g, geo, { r: 30, ...roofCol, courses: lv === 1 ? 4 : 6, scallop: lv >= 2, over: 0.15, gableOver: 0.08 }, (tri) => {
    const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
    grd.addColorStop(0, "#b98d57");
    grd.addColorStop(1, "#9d7344");
    g.fillStyle = grd;
    poly(g, tri);
    g.fill();
    g.save();
    poly(g, tri);
    g.clip();
    g.strokeStyle = "rgba(55,32,14,0.32)";
    g.lineWidth = 1;
    for (let i = 1; i < 9; i++) {
      g.beginPath();
      g.moveTo(...R(i / 9, h - 1));
      g.lineTo(...R(i / 9, h + 30));
      g.stroke();
    }
    g.restore();
    if (lv >= 2) {
      // чердачный проём с балкой
      g.fillStyle = "#4a2f18";
      quad(g, R, 0.4, 0.6, h + 4, h + 15);
      g.fill();
      g.fillStyle = "#24160c";
      quad(g, R, 0.42, 0.58, h + 5.5, h + 13.5);
      g.fill();
    }
  });
  if (lv >= 3) {
    // таль на коньке с подвешенным бревном
    const [ax, ay] = roof.apexGable;
    g.strokeStyle = "#4a2f18";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(ax - 1, ay + 6);
    g.lineTo(ax + 12, ay + 12);
    g.stroke();
    g.strokeStyle = "#cdb98a";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ax + 12, ay + 12);
    g.lineTo(ax + 12, ay + 20);
    g.stroke();
    logAlong(g, ax + 5, ay + 25, 14, 2.6, "#8a5c34");
  }
  return done(cv, anchor.ax, anchor.ay);
}

/* ===================== ФЕРМА ===================== */

function drawFarm(lv: number): Sprite {
  const { cv, g, geo, anchor } = frame(66, 33, 42, 42, 8, 36);
  const { cx, by, a, h } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  contactShadow(g, geo, 1.1);

  // силос позади-слева (уровни 2+)
  if (lv >= 2) {
    const sx = cx - a - 4;
    const sy = by - 6;
    const sh = lv === 2 ? 56 : 66;
    patch(g, sx + 6, sy + 4, 22, 8, "rgba(25,35,20,0.26)");
    cylinder(g, sx, sy, 13, sh, lv === 2 ? "#dcd3bf" : "#d4dbe2", lv === 2 ? "#a79c86" : "#8d97a4", lv === 2 ? "#ece4d0" : "#e4eaf0");
    g.strokeStyle = "rgba(40,40,50,0.32)";
    g.lineWidth = 1.1;
    for (let z = 10; z < sh; z += lv === 2 ? 11 : 9) {
      g.beginPath();
      g.ellipse(sx, sy - z, 13, 6.5, 0, 0.02 * Math.PI, 0.98 * Math.PI);
      g.stroke();
    }
    // купол
    const dome = g.createLinearGradient(sx - 13, 0, sx + 13, 0);
    dome.addColorStop(0, lv === 2 ? "#c9604a" : "#7d8794");
    dome.addColorStop(1, lv === 2 ? "#8f3a2c" : "#4f5864");
    g.fillStyle = dome;
    g.beginPath();
    g.moveTo(sx - 14, sy - sh);
    g.quadraticCurveTo(sx - 12, sy - sh - 17, sx, sy - sh - 17);
    g.quadraticCurveTo(sx + 12, sy - sh - 17, sx + 14, sy - sh);
    g.quadraticCurveTo(sx, sy - sh + 7.5, sx - 14, sy - sh);
    g.fill();
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(sx, sy - sh - 17);
    g.lineTo(sx, sy - sh - 22);
    g.stroke();
    // лестница-скоба вдоль силоса
    g.strokeStyle = "rgba(60,40,24,0.7)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(sx + 6, sy - 4);
    g.lineTo(sx + 6, sy - sh + 4);
    g.stroke();
  }

  // стены: красная доска с вертикальной обшивкой
  wall(g, L, geo, lv >= 3 ? "#d95f4c" : "#d4604f", lv >= 3 ? "#b84636" : "#b24a3b");
  wall(g, R, geo, lv >= 3 ? "#b24539" : "#aa4a3c", lv >= 3 ? "#8f3329" : "#8a362d");
  const foot = lv === 1 ? 3 : lv === 2 ? 6 : 9;
  boards(g, geo, "L", 0, a, foot, h, 6.2);
  boards(g, geo, "R", 0, a, foot, h, 6.2, "rgba(40,8,6,0.36)", "rgba(255,200,180,0.07)");
  if (lv >= 2) footing(g, geo, foot, 12);
  else {
    g.fillStyle = "rgba(70,40,24,0.5)";
    quad(g, L, 0, 1, 0, foot);
    g.fill();
    quad(g, R, 0, 1, 0, foot);
    g.fill();
  }
  // белая окантовка и пояс
  const trim = "#f5ead6";
  for (const [f, u] of [[L, 0], [L, 1], [R, 1]] as const) cornerPost(g, f, u, foot, h, 3.4, trim, "rgba(80,40,30,0.3)");
  for (const f of [L, R]) {
    g.fillStyle = trim;
    quad(g, f, 0, 1, h - 4, h - 1.6);
    g.fill();
    g.fillStyle = "rgba(80,40,30,0.25)";
    quad(g, f, 0, 1, h - 4.6, h - 4);
    g.fill();
  }
  eaveShadow(g, L, geo, 9, 0.32);
  eaveShadow(g, R, geo, 9, 0.28);

  // двустворчатые ворота с белым крестом на правой стене
  const d0 = 9;
  const d1 = 47;
  const dh = 30;
  onFace(g, geo, "R", () => {
    g.fillStyle = trim;
    g.fillRect(d0 - 3, 0, d1 - d0 + 6, dh + 3);
    const gr = g.createLinearGradient(0, dh, 0, 0);
    gr.addColorStop(0, "#c2523f");
    gr.addColorStop(1, "#8f362b");
    g.fillStyle = gr;
    g.fillRect(d0, 0, d1 - d0, dh);
    g.strokeStyle = "rgba(40,8,6,0.35)";
    g.lineWidth = 0.9;
    for (let s = d0 + 4; s < d1; s += 4.7) {
      g.beginPath();
      g.moveTo(s, 0);
      g.lineTo(s, dh);
      g.stroke();
    }
    g.strokeStyle = "rgba(30,8,6,0.65)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo((d0 + d1) / 2, 0);
    g.lineTo((d0 + d1) / 2, dh);
    g.stroke();
    g.strokeStyle = trim;
    g.lineWidth = 2.6;
    for (const [s0, s1] of [[d0 + 2, (d0 + d1) / 2 - 2], [(d0 + d1) / 2 + 2, d1 - 2]]) {
      g.beginPath();
      g.moveTo(s0, 3);
      g.lineTo(s1, dh - 3);
      g.moveTo(s0, dh - 3);
      g.lineTo(s1, 3);
      g.stroke();
    }
    g.strokeStyle = trim;
    g.lineWidth = 2.4;
    g.strokeRect(d0 + 1.6, 1.6, (d1 - d0) / 2 - 3, dh - 3.2);
    g.strokeRect((d0 + d1) / 2 + 1.4, 1.6, (d1 - d0) / 2 - 3, dh - 3.2);
    g.fillStyle = "#3e4350";
    g.fillRect((d0 + d1) / 2 - 3, 12, 1.8, 5);
    g.fillRect((d0 + d1) / 2 + 1.4, 12, 1.8, 5);
  });
  // порог
  g.fillStyle = "#b9b3a6";
  quad(g, R, 0.1, 0.78, -2.6, 0.6);
  g.fill();

  // левая стена: окно-слуховое (с уровня 2 светится)
  if (lv >= 2) {
    windowOn(g, L, 0.5, 0.66, 18, 31, { frame: trim, mullion: true, shutters: "#8f362b" });
    const w = rel(anchor, L(0.58, 24.5));
    cur.windows = [{ dx: w[0], dy: w[1], face: "L", w: 7, h: 11 }];
  } else {
    windowOn(g, L, 0.5, 0.64, 18, 29, { frame: trim, mullion: true });
  }

  // реквизит: тюки сена слева, у ворот проход свободен
  bale(g, cx - 56, by + 32);
  bale(g, cx - 38, by + 38);
  if (lv >= 2) bale(g, cx - 50, by + 32 - 9, 15, 9, 9);
  if (lv >= 2) haystack(g, cx - 84, by + 40, 15, 26);
  if (lv >= 1) fence(g, cx + 50, by + 44, cx + 82, by + 28, lv >= 3 ? 6 : 4, lv >= 3 ? 12 : 10, "#b98a54", lv >= 3);
  if (lv >= 2) {
    // телега с сеном (3: плюс тыквы)
    const wx = cx + 54;
    const wy = by + 24;
    isoBox(g, wx, wy, 24, 13, 6, woodBox("#9a6a3c"), 1);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? "#f0cf6a" : "#e4b84c";
      g.beginPath();
      g.arc(wx + 3 + i * 3.6, wy - 11 - (i % 3) * 1.7 - i * 1.5, 4.2, 0, Math.PI * 2);
      g.fill();
    }
    g.save();
    g.translate(wx + 20, wy - 1);
    wheel(g, 0, -4, 5.4, 8, "#7a5230", "#2f333a", 0, 0.3);
    g.restore();
    g.strokeStyle = "#6a4426";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(wx + 2, wy - 3);
    g.lineTo(wx - 11, wy + 7);
    g.stroke();
  }
  if (lv >= 3) {
    for (const [x, y, c] of [[cx - 22, by + 42, "#e8892f"], [cx - 12, by + 45, "#f2a23a"], [cx - 3, by + 43, "#e8892f"]] as const) {
      g.fillStyle = "rgba(25,35,20,0.25)";
      g.beginPath();
      g.ellipse(x + 1, y + 1, 7, 3, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y - 3, 6.2, 4.6, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(120,50,10,0.4)";
      g.lineWidth = 0.8;
      g.beginPath();
      g.ellipse(x, y - 3, 2.6, 4.6, 0, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#4f8a2f";
      g.fillRect(x - 0.8, y - 8.5, 1.6, 2);
    }
  }
  if (lv >= 2) {
    // фонарь у ворот
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    const [lx, ly] = R(0.69, 31);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 1, ly - 3);
    g.stroke();
    lantern(g, lx + 1, ly - 2, 0.7);
    const lp = rel(anchor, [lx + 1, ly + 1]);
    cur.lamps = [{ dx: lp[0], dy: lp[1] }];
  }

  const roofCol =
    lv === 1
      ? { light: "#a98258", dark: "#85603b", trim: "#4a3320" }
      : lv === 2
        ? { light: "#9a7a58", dark: "#735638", trim: "#3f2c1c" }
        : { light: "#8f9aa6", dark: "#69747f", trim: "#3a2c1c" };
  const roof = gableRoof(g, geo, { r: 40, ...roofCol, courses: lv === 3 ? 6 : 5, scallop: lv >= 2, over: 0.14, gableOver: 0.07 }, (tri) => {
    const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
    grd.addColorStop(0, "#b24539");
    grd.addColorStop(1, "#8f3329");
    g.fillStyle = grd;
    poly(g, tri);
    g.fill();
    g.save();
    poly(g, tri);
    g.clip();
    g.strokeStyle = "rgba(40,8,6,0.35)";
    g.lineWidth = 1;
    for (let i = 1; i < 11; i++) {
      g.beginPath();
      g.moveTo(...R(i / 11, h - 1));
      g.lineTo(...R(i / 11, h + 40));
      g.stroke();
    }
    g.restore();
    // сеновал: двери и белый крест
    g.fillStyle = trim;
    quad(g, R, 0.36, 0.64, h + 4, h + 21);
    g.fill();
    g.fillStyle = "#6a2a22";
    quad(g, R, 0.4, 0.6, h + 6, h + 19);
    g.fill();
    g.strokeStyle = trim;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(...R(0.4, h + 6));
    g.lineTo(...R(0.6, h + 19));
    g.moveTo(...R(0.6, h + 6));
    g.lineTo(...R(0.4, h + 19));
    g.stroke();
    if (lv >= 2) {
      // торчащее сено в проёме
      g.fillStyle = "#f0cf6a";
      quad(g, R, 0.4, 0.6, h + 6, h + 9);
      g.fill();
    }
  });
  if (lv >= 2) {
    // подъёмная балка над сеновалом
    const [ax, ay] = roof.apexGable;
    g.strokeStyle = "#4a2f18";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(ax - 1, ay + 4);
    g.lineTo(ax + 10, ay + 10);
    g.stroke();
    g.strokeStyle = "#cdb98a";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ax + 10, ay + 10);
    g.lineTo(ax + 10, ay + 19);
    g.stroke();
  }
  if (lv >= 3) {
    // купол-вентилятор с флюгером на коньке
    const [vx, vy] = onSlope(roof, 0.5, 0.02);
    isoBox(g, vx + 5, vy + 5, 10, 10, 8, { l: "#f5ead6", r: "#d6c7aa", top: "#e0d2b6" }, 0, "rgba(80,50,30,0.4)");
    g.fillStyle = "#6a2a22";
    poly(g, [[vx - 6, vy - 5], [vx + 5, vy + 1], [vx + 16, vy - 5], [vx + 5, vy - 21]]);
    g.fill();
    g.fillStyle = "#4f1d18";
    poly(g, [[vx + 5, vy + 1], [vx + 16, vy - 5], [vx + 5, vy - 21]]);
    g.fill();
    flagPole(g, vx + 5, vy - 20, 10);
    g.fillStyle = "#3a2c1c";
    g.fillRect(vx + 5, vy - 27, 6, 1.6);
  }
  return done(cv, anchor.ax, anchor.ay);
}

/* ===================== ПЕКАРНЯ ===================== */

function drawBakery(lv: number): Sprite {
  const { cv, g, geo, anchor } = frame(62, 31, 40, 34, 14, 30);
  const { cx, by, a, b, h } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  contactShadow(g, geo, 1.08);

  // печь снаружи слева (с уровня 2)
  const wl = lv === 1 ? ["#f8ead2", "#e5cba0"] : ["#fbf0dc", "#ead3a8"];
  const wr = lv === 1 ? ["#dec299", "#c6a574"] : ["#e8cfa2", "#cdae7c"];
  wall(g, L, geo, wl[0], wl[1]);
  wall(g, R, geo, wr[0], wr[1]);
  const foot = lv === 1 ? 4 : lv === 2 ? 6 : 9;
  // штукатурка: лёгкие мазки
  g.strokeStyle = "rgba(150,110,60,0.13)";
  g.lineWidth = 1;
  for (const f of [L, R]) for (let z = foot + 6; z < h - 2; z += 8) {
    g.beginPath();
    g.moveTo(...f(0.04 + ((z * 7) % 13) / 60, z));
    g.lineTo(...f(0.3 + ((z * 5) % 11) / 50, z));
    g.stroke();
  }
  footing(g, geo, foot, 14);
  const timber = "#7a4f2c";
  if (lv >= 2) {
    // фахверк
    for (const f of [L, R]) {
      g.fillStyle = timber;
      quad(g, f, 0, 1, h - 5, h - 1.5);
      g.fill();
      g.fillStyle = "rgba(255,225,170,0.22)";
      quad(g, f, 0, 1, h - 2.4, h - 1.5);
      g.fill();
    }
    g.strokeStyle = timber;
    g.lineWidth = 2.2;
    for (const u of [0.16, 0.84]) {
      g.beginPath();
      g.moveTo(...L(u, foot));
      g.lineTo(...L(u, h - 5));
      g.stroke();
    }
    if (lv >= 3) {
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(...L(0.16, foot + 6));
      g.lineTo(...L(0.04, foot + 18));
      g.moveTo(...L(0.84, foot + 6));
      g.lineTo(...L(0.96, foot + 18));
      g.stroke();
    }
  }
  cornerPost(g, L, 0, foot, h, 3.2, timber);
  cornerPost(g, L, 1, foot, h, 3.2, timber);
  cornerPost(g, R, 1, foot, h, 3.2, timber);
  eaveShadow(g, L, geo, 9, 0.3);
  eaveShadow(g, R, geo, 9, 0.26);

  // левая стена: окно-прилавок с полками и хлебом
  const sx0 = 14;
  const sx1 = 38;
  onFace(g, geo, "L", () => {
    g.fillStyle = timber;
    g.fillRect(sx0 - 2.4, 11, sx1 - sx0 + 4.8, 26);
    const gr = g.createLinearGradient(0, 35, 0, 13);
    gr.addColorStop(0, "#3a2414");
    gr.addColorStop(1, "#5a3a20");
    g.fillStyle = gr;
    g.fillRect(sx0, 13, sx1 - sx0, 22);
    // полка и батоны
    g.fillStyle = "#8a5f37";
    g.fillRect(sx0, 22, sx1 - sx0, 1.8);
    g.fillRect(sx0, 29, sx1 - sx0, 1.8);
    const loaves = ["#d9954a", "#e8b36b", "#c27a35"];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = loaves[i % 3];
      g.beginPath();
      g.ellipse(sx0 + 3.8 + i * 5.8, 25.2, 2.8, 2, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(sx0 + 5 + i * 5.8, 32, 2.8, 2, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#ffe3a0";
    g.globalAlpha = 0.18;
    g.fillRect(sx0, 13, sx1 - sx0, 22);
    g.globalAlpha = 1;
    // прилавок
    g.fillStyle = "#8a5f37";
    g.fillRect(sx0 - 4, 9, sx1 - sx0 + 8, 3);
    g.fillStyle = "rgba(255,235,190,0.4)";
    g.fillRect(sx0 - 4, 11.2, sx1 - sx0 + 8, 0.9);
    g.fillStyle = "#6a4426";
    g.fillRect(sx0 - 3, foot, sx1 - sx0 + 6, 5.4);
  });
  {
    const w = rel(anchor, L(0.42, 24));
    cur.windows = [{ dx: w[0], dy: w[1], face: "L", w: 18, h: 18 }];
  }

  // навес над прилавком: полосатый
  if (lv >= 2) {
    const p = (s: number, z: number, out: number): Pt => {
      const q = facePt(geo, "L", s, z);
      return [q[0] - out, q[1] + out / 2];
    };
    const canopy = [p(sx0 - 6, 35, 0), p(sx1 + 6, 35, 0), p(sx1 + 6, 27, 11), p(sx0 - 6, 27, 11)];
    g.fillStyle = "rgba(30,18,10,0.22)";
    poly(g, [p(sx0 - 4, 27, 0), p(sx1 + 4, 27, 0), p(sx1 + 4, 8, 11), p(sx0 - 4, 8, 11)]);
    g.fill();
    // полосы по стороне (вдоль стены), лёгкий скос вниз-наружу
    const n = lv >= 3 ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const s0 = sx0 - 6 + (sx1 - sx0 + 12) * t0;
      const s1 = sx0 - 6 + (sx1 - sx0 + 12) * t1;
      g.fillStyle = i % 2 ? "#fff3e0" : lv >= 3 ? "#c8553d" : "#e0883a";
      poly(g, [p(s0, 35, 0), p(s1, 35, 0), p(s1, 27, 11), p(s0, 27, 11)]);
      g.fill();
      g.beginPath();
      g.moveTo(...p(s0, 27, 11));
      g.quadraticCurveTo(...p((s0 + s1) / 2, 24.5, 11), ...p(s1, 27, 11));
      g.closePath();
      g.fill();
    }
    g.fillStyle = "rgba(40,20,10,0.18)";
    poly(g, canopy);
    g.fill();
  }

  // дверь на правой стене и вывеска-булка
  doorOn(g, R, 0.2, 0.46, 28, { wood: "#8a5a32", frame: "#4a2f18", strap: lv >= 2 ? "#3e4350" : undefined });
  // круглое окошко в двери-фронтоне
  onFace(g, geo, "R", () => {
    g.fillStyle = lv >= 3 ? "#fff1d8" : "#6a4426";
    g.beginPath();
    g.arc(a * 0.72, 22, 7.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#cfeaf7";
    g.beginPath();
    g.arc(a * 0.72, 22, 5.4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#6a4426";
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(a * 0.72, 16.6);
    g.lineTo(a * 0.72, 27.4);
    g.moveTo(a * 0.72 - 5.4, 22);
    g.lineTo(a * 0.72 + 5.4, 22);
    g.stroke();
  });
  {
    const w = rel(anchor, R(0.72, 22));
    cur.windows!.push({ dx: w[0], dy: w[1], face: "R", w: 9, h: 11 });
  }
  // вывеска-булка на кронштейне
  {
    const [bx, by2] = R(0.55, 38);
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(bx, by2);
    g.lineTo(bx + 10, by2 + 2);
    g.stroke();
    g.fillStyle = "#c27a35";
    g.beginPath();
    g.ellipse(bx + 13, by2 + 9, 7, 5, 0.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e8b36b";
    g.beginPath();
    g.ellipse(bx + 13, by2 + 8, 5.8, 3.6, 0.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(120,60,20,0.55)";
    g.lineWidth = 0.8;
    for (const dx of [-2.5, 0, 2.5]) {
      g.beginPath();
      g.moveTo(bx + 13 + dx - 1, by2 + 6);
      g.lineTo(bx + 13 + dx + 1, by2 + 10);
      g.stroke();
    }
    if (lv >= 3) {
      // вторая вывеска-крендель
      g.strokeStyle = "#3a2c1c";
      g.beginPath();
      g.moveTo(bx + 13, by2 + 14);
      g.lineTo(bx + 13, by2 + 16);
      g.stroke();
    }
  }

  // реквизит
  sack(g, cx - 52, by + 30, 0.95, "#e8dcc0");
  if (lv >= 2) sack(g, cx - 64, by + 24, 0.9, "#d9c79a");
  if (lv === 1) {
    // корзина хлеба
    g.fillStyle = "rgba(25,35,20,0.26)";
    g.beginPath();
    g.ellipse(cx + 54, by + 26, 11, 4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#b98a54";
    g.beginPath();
    g.roundRect(cx + 46, by + 14, 16, 11, 3);
    g.fill();
    g.fillStyle = "#e8b36b";
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(cx + 49 + i * 5, by + 14, 3, 2.2, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  if (lv >= 2) {
    // стойка с хлебом
    const rx = cx + 56;
    const ry = by + 26;
    g.fillStyle = "rgba(25,35,20,0.26)";
    g.beginPath();
    g.ellipse(rx + 2, ry + 2, 14, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#6a4426";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(rx - 9, ry);
    g.lineTo(rx - 9, ry - 25);
    g.moveTo(rx + 9, ry - 4);
    g.lineTo(rx + 9, ry - 29);
    g.stroke();
    for (const z of [8, 16, 24]) {
      g.fillStyle = "#8a5f37";
      poly(g, [[rx - 11, ry - z + 1], [rx + 11, ry - z - 3], [rx + 11, ry - z - 1], [rx - 11, ry - z + 3]]);
      g.fill();
      g.fillStyle = z === 16 ? "#d9954a" : "#e8b36b";
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(rx - 6 + i * 6, ry - z - 1 - i * 1.4, 3, 2.1, -0.2, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  if (lv >= 2) {
    // печь у левой стены
    stoneOven(g, cx - 72, by + 20, lv >= 3 ? 14 : 12);
    const fp = rel(anchor, [cx - 72, by + 20 - 4]);
    cur.fire = [{ dx: fp[0], dy: fp[1], r: 16 }];
  }
  if (lv >= 3) {
    // тележка с батонами
    const wx = cx + 30;
    const wy = by + b + 18;
    isoBox(g, wx, wy, 22, 11, 7, woodBox("#9a6a3c"), 1);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? "#e8b36b" : "#d9954a";
      g.beginPath();
      g.ellipse(wx + 4 + i * 4.6, wy - 9.5 - i * 2.2, 3.2, 2.2, -0.45, 0, Math.PI * 2);
      g.fill();
    }
    g.save();
    g.translate(wx + 17, wy - 2);
    wheel(g, 0, -3, 4.6, 8, "#7a5230", "#2f333a", 0, 0.3);
    g.restore();
  }
  // фонарь над дверью
  if (lv >= 2) {
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    const [lx, ly] = R(0.5, 31);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 1, ly - 3);
    g.stroke();
    lantern(g, lx + 1, ly - 2, 0.7);
    const lp = rel(anchor, [lx + 1, ly + 1]);
    cur.lamps = [{ dx: lp[0], dy: lp[1] }];
  }

  const roofCol =
    lv === 1
      ? { light: "#e2965a", dark: "#bd6c34", trim: "#6b3a22" }
      : lv === 2
        ? { light: "#e08547", dark: "#b2602a", trim: "#5a3220" }
        : { light: "#d4663a", dark: "#9c4326", trim: "#4a2a1a" };
  const roof = gableRoof(g, geo, { r: 32, ...roofCol, courses: 5, scallop: lv >= 2, over: 0.15, gableOver: 0.08 }, (tri) => {
    const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
    grd.addColorStop(0, wr[0]);
    grd.addColorStop(1, wr[1]);
    g.fillStyle = grd;
    poly(g, tri);
    g.fill();
    if (lv >= 2) {
      g.save();
      poly(g, tri);
      g.clip();
      g.strokeStyle = timber;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(...R(0.5, h));
      g.lineTo(...R(0.5, h + 32));
      g.moveTo(...R(0.18, h));
      g.lineTo(...R(0.5, h + 20));
      g.moveTo(...R(0.82, h));
      g.lineTo(...R(0.5, h + 20));
      g.stroke();
      g.restore();
    }
  });
  // труба(ы) с дымом
  const [px, py] = onSlope(roof, 0.64, 0.32);
  const chH = lv === 1 ? 18 : 24;
  stoneChimney(g, px, py + 3, lv === 1 ? 6.4 : 7.4, chH, "#c0775a", "#9a5a42", "#5a3a2c");
  const sm = rel(anchor, [px, py + 3 - chH - 3]);
  cur.smoke = [{ dx: sm[0], dy: sm[1] }];
  if (lv >= 3) {
    const [qx, qy] = onSlope(roof, 0.25, 0.42);
    stoneChimney(g, qx, qy + 3, 5, 15, "#c0775a", "#9a5a42", "#5a3a2c");
    const s2 = rel(anchor, [qx, qy + 3 - 18]);
    cur.smoke.push({ dx: s2[0], dy: s2[1] });
  }
  return done(cv, anchor.ax, anchor.ay);
}

export const FARM_DEFS: Record<string, BuildingDef> = {
  sawmill: wrap("sawmill", 3, drawSawmill),
  farm: wrap("farm", 3, drawFarm),
  bakery: wrap("bakery", 3, drawBakery),
  ...MORE_DEFS,
};
