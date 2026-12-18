import {
  contactShadow, cornerPost, eaveShadow, faceL, faceR, lantern, makeCanvas, masonry, poly, quad, wall, windowOn, done, type BuildingFx, type Geo, type Pt, type Ctx, type Face,
} from "./kingdomBuild";
import { bush, beam, grain, hipFace, slab } from "./kingdomBuildingsCivKit";
import { gableRoof } from "./kingdomBuild";
import { TH } from "./kingdomSprites";
import type { Sprite } from "./kingdomSprites";

/**
 * Великая ратуша: тот же размер холста, якорь и размеры башни, что у прежнего спрайта (TH в kingdomSprites).
 * Живые детали (стрелки часов, полотнища флагов - drawTownhallLive) и ночной свет (townhallLights) привязаны к этим координатам:
 * циферблаты в центрах граней башни (радиус 10), окна/дверь/фонари на тех же местах стен.
 */

/** Арочный проём на грани (низ прямой, верх дугой). */
function archPath(g: Ctx, f: Face, u0: number, u1: number, z0: number, z1: number) {
  const rise = Math.min(8, z1 - z0 - 4);
  g.beginPath();
  g.moveTo(...f(u0, z0));
  g.lineTo(...f(u0, z1 - rise));
  g.quadraticCurveTo(...f((u0 + u1) / 2, z1 + rise * 0.55), ...f(u1, z1 - rise));
  g.lineTo(...f(u1, z0));
  g.closePath();
}

export function drawTownhall(): { sprite: Sprite; fx: BuildingFx } {
  const { a, b, h, roofH, o, ta, tb, th, spire, pole, clockZ, clockR, towerBase } = TH;
  const W = a * 2 + 30;
  const H = h + roofH + b * 2 + 30 + TH.extraTop;
  const { cv, g } = makeCanvas(W, H);
  const cx = W / 2;
  const by = H - 14 - b;
  const geo: Geo = { cx, by, a, b, h };
  const anchor = { ax: cx, ay: by + b * 0.55 };
  const L = faceL(geo);
  const R = faceR(geo);
  contactShadow(g, geo, 1.12);

  // стены: тёплая штукатурка, слева светлее
  wall(g, L, geo, "#f3e8cd", "#d8c79d");
  wall(g, R, geo, "#dccaa2", "#b9a67c");
  grain(g, L, 0, 1, 14, h, 41, 150);
  grain(g, R, 0, 1, 14, h, 42, 150, "rgba(60,40,15,0.12)", "rgba(255,250,230,0.08)");

  // каменный цоколь
  const base = 14;
  for (const [f, c0, c1, sd] of [[L, "#b4b7bd", "#8f939b", 5], [R, "#8f939b", "#6f737b", 6]] as const) {
    const grd = g.createLinearGradient(0, f(0.5, base)[1], 0, f(0.5, 0)[1]);
    grd.addColorStop(0, c0);
    grd.addColorStop(1, c1);
    g.fillStyle = grd;
    quad(g, f, 0, 1, 0, base);
    g.fill();
    masonry(g, f, 0, 1, 0, base, 4.7, 9, sd);
    g.fillStyle = "rgba(255,255,255,0.32)";
    quad(g, f, 0, 1, base - 1.2, base);
    g.fill();
    g.fillStyle = "rgba(30,24,16,0.25)";
    quad(g, f, 0, 1, base, base + 1.4);
    g.fill();
  }

  // деревянный каркас: пояса, стойки, косые подкосы
  const timL = "#7a5030";
  const timR = "#5f3c21";
  for (const [f, tim, posts] of [[L, timL, [0, 0.275, 0.725, 1]], [R, timR, [0, 0.33, 0.61, 0.91, 1]]] as const) {
    beam(g, f, 0, h - 3.5, 1, h - 3.5, 3.4, tim);
    beam(g, f, 0, 49, 1, 49, 2.8, tim);
    for (const u of posts) beam(g, f, u, base + 1, u, h - 3.5, u === 0 || u === 1 ? 3.6 : 2.8, tim);
    // косые подкосы в верхнем поясе
    for (let i = 0; i < posts.length - 1; i++) {
      const u0 = posts[i];
      const u1 = posts[i + 1];
      if (u1 - u0 < 0.15) continue;
      if (f === L && i === 1) continue; // над дверью щит
      const w = Math.min(0.05, (u1 - u0) * 0.3);
      beam(g, f, u0 + 0.008, 50.5, u0 + w, h - 5, 1.7, tim, "rgba(255,225,170,0.12)");
      beam(g, f, u1 - 0.008, 50.5, u1 - w, h - 5, 1.7, tim, "rgba(255,225,170,0.12)");
    }
  }
  // угловые камни
  for (const [f, u] of [[L, 0], [L, 1], [R, 1]] as const) {
    cornerPost(g, f, u, 0, h, 4.4, "#c5c0b2", "rgba(40,36,28,0.3)");
    g.strokeStyle = "rgba(60,56,48,0.4)";
    g.lineWidth = 0.9;
    for (let z = 6; z < h; z += 6.5) {
      const [x, y] = f(u, z);
      g.beginPath();
      g.moveTo(x - 2.2, y);
      g.lineTo(x + 2.2, y);
      g.stroke();
    }
  }
  eaveShadow(g, L, geo, 9, 0.36);
  eaveShadow(g, R, geo, 9, 0.3);

  // окна: левая стена (по краям от двери) и правая (три, с цветочными ящиками)
  const win = { frame: "#8a5a32", shutters: "#3f6fb5", mullion: true } as const;
  for (const [u0, u1] of [[0.1, 0.23], [0.77, 0.9]]) windowOn(g, L, u0, u1, 29, 44, win);
  for (const [u0, u1] of [[0.12, 0.26], [0.4, 0.54], [0.68, 0.82]]) windowOn(g, R, u0, u1, 28, 43, { ...win, box: true });

  // ступени и большая двустворчатая дверь с каменной аркой
  slab(g, L, 0.28, 0.72, 3, 12, "#c9ccd2", "#9fa3ab", "#7d818a");
  slab(g, L, 0.3, 0.7, 6, 6, "#d6d8dd", "#a9adb4", "#868a93");
  g.fillStyle = "#b7b3a6";
  archPath(g, L, 0.3, 0.7, 6, 47);
  g.fill();
  g.strokeStyle = "rgba(30,28,22,0.5)";
  g.lineWidth = 1;
  g.stroke();
  // клинья арки
  g.strokeStyle = "rgba(40,36,28,0.35)";
  for (let i = 0; i <= 6; i++) {
    const u = 0.32 + (0.36 * i) / 6;
    const zt = 47 - 8 * Math.pow(Math.abs(u - 0.5) / 0.18, 2) + 1;
    g.beginPath();
    g.moveTo(...L(u, zt - 4.6));
    g.lineTo(...L(u, zt));
    g.stroke();
  }
  g.fillStyle = "#e6c660";
  quad(g, L, 0.485, 0.515, 44, 49.5);
  g.fill();
  g.save();
  archPath(g, L, 0.34, 0.66, 6, 43);
  g.clip();
  const dg = g.createLinearGradient(0, L(0.5, 43)[1], 0, L(0.5, 6)[1]);
  dg.addColorStop(0, "#7a4a24");
  dg.addColorStop(1, "#4b2a14");
  g.fillStyle = dg;
  quad(g, L, 0.3, 0.7, 6, 50);
  g.fill();
  // верхний свет-фрамуга
  g.fillStyle = "#ffd979";
  quad(g, L, 0.36, 0.64, 33, 50);
  g.fill();
  g.strokeStyle = "#4b2a14";
  g.lineWidth = 1;
  for (const u of [0.43, 0.5, 0.57]) {
    g.beginPath();
    g.moveTo(...L(u, 33));
    g.lineTo(...L(u, 50));
    g.stroke();
  }
  g.beginPath();
  g.moveTo(...L(0.36, 33));
  g.lineTo(...L(0.64, 33));
  g.stroke();
  // доски створок и железные полосы
  g.strokeStyle = "rgba(25,12,4,0.45)";
  for (const u of [0.385, 0.425, 0.465, 0.535, 0.575, 0.615]) {
    g.beginPath();
    g.moveTo(...L(u, 6));
    g.lineTo(...L(u, 33));
    g.stroke();
  }
  g.strokeStyle = "#1e120a";
  g.lineWidth = 1.7;
  g.beginPath();
  g.moveTo(...L(0.5, 6));
  g.lineTo(...L(0.5, 33));
  g.stroke();
  g.strokeStyle = "#2f333b";
  g.lineWidth = 1.8;
  for (const z of [12, 26]) {
    g.beginPath();
    g.moveTo(...L(0.34, z));
    g.lineTo(...L(0.66, z));
    g.stroke();
  }
  g.fillStyle = "rgba(0,0,0,0.2)";
  quad(g, L, 0.3, 0.7, 6, 11);
  g.fill();
  g.restore();
  g.fillStyle = "#e6c660";
  for (const u of [0.46, 0.54]) {
    const [kx, ky] = L(u, 20);
    g.beginPath();
    g.arc(kx, ky, 1.5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#d8b24a";
  for (const z of [12, 26]) {
    for (const u of [0.37, 0.63]) {
      const [sx, sy] = L(u, z);
      g.beginPath();
      g.arc(sx, sy, 0.9, 0, Math.PI * 2);
      g.fill();
    }
  }

  // фонари у входа на столбиках: те же точки, что у ночного света (townhallLights)
  for (const u of [0.27, 0.73]) {
    const [bx, bz] = L(u, 0);
    const px = bx - 12;
    const py = bz + 6;
    g.fillStyle = "rgba(25,35,20,0.28)";
    g.beginPath();
    g.ellipse(px + 2, py + 1, 6, 2.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#3a3f48";
    g.fillRect(px - 3.4, py - 3, 6.8, 3);
    g.fillStyle = "#555b66";
    g.fillRect(px - 3.4, py - 3, 6.8, 1);
    g.strokeStyle = "#2f2a26";
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(px, py - 2);
    g.lineTo(px, py - 40);
    g.stroke();
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(px - 4, py - 38);
    g.quadraticCurveTo(px, py - 42, px + 4, py - 38);
    g.stroke();
    lantern(g, px, py - 41, 1.0);
    g.fillStyle = "rgba(255,220,130,0.0)";
  }
  // кусты у правой стены
  bush(g, ...R(0.05, 0), 0.9, "#ff8aa6");
  bush(g, ...R(0.34, 0), 0.8, "#ffd24a");
  bush(g, ...R(0.9, 0), 0.9, "#ff8aa6");

  /* ---------- крыша: четырёхскатная, кедровая дранка ---------- */
  const apex: Pt = [cx, by - h - roofH];
  const Lw: Pt = [cx - a - o, by - h + 3];
  const Bw: Pt = [cx, by + b - h + o * 0.6];
  const Rw: Pt = [cx + a + o, by - h + 3];
  hipFace(g, Lw, Bw, apex, { light: "#c98448", dark: "#9a5a30", rows: 11, tile: 9, seed: 7 });
  hipFace(g, Bw, Rw, apex, { light: "#a8643a", dark: "#74431f", rows: 11, tile: 9, seed: 8 });
  // слуховое окно на правом скате
  {
    const dg2: Geo = { cx: cx + 50, by: by - h + 2, a: 11, b: 5.5, h: 14 };
    const dl = faceL(dg2);
    const dr = faceR(dg2);
    g.fillStyle = "rgba(40,18,8,0.28)";
    g.beginPath();
    g.ellipse(dg2.cx + 5, dg2.by + 7, 15, 5.5, 0, 0, Math.PI * 2);
    g.fill();
    wall(g, dl, dg2, "#f0e2c2", "#d4c299");
    wall(g, dr, dg2, "#d6c49a", "#b8a47a");
    windowOn(g, dr, 0.25, 0.75, 4, 11, { frame: "#7a5030", mullion: true, glow: false });
    cornerPost(g, dl, 0, 0, 14, 2, "#7a5030");
    cornerPost(g, dl, 1, 0, 14, 2, "#7a5030");
    gableRoof(g, dg2, { r: 10, light: "#d09050", dark: "#9a5a30", trim: "#5a3220", courses: 3, over: 0.2, gableOver: 0.1 }, (tri) => {
      g.fillStyle = "#c9b48a";
      poly(g, tri);
      g.fill();
    });
  }
  // свесы: деревянная кромка, ребро и тени
  g.lineJoin = "round";
  g.lineCap = "round";
  g.strokeStyle = "#4a2c16";
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(...Lw);
  g.lineTo(...Bw);
  g.lineTo(...Rw);
  g.stroke();
  g.strokeStyle = "rgba(255,220,170,0.28)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(Lw[0], Lw[1] - 1.8);
  g.lineTo(Bw[0], Bw[1] - 1.8);
  g.lineTo(Rw[0], Rw[1] - 1.8);
  g.stroke();
  // угловое ребро
  g.strokeStyle = "#6b3f20";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(...Bw);
  g.lineTo(...apex);
  g.stroke();
  g.strokeStyle = "rgba(255,225,175,0.35)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(Bw[0] - 1.4, Bw[1]);
  g.lineTo(apex[0] - 1.4, apex[1]);
  g.stroke();
  g.strokeStyle = "rgba(50,24,10,0.55)";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(...Lw);
  g.lineTo(...apex);
  g.lineTo(...Rw);
  g.stroke();

  /* ---------- центральная башня с часами ---------- */
  const T0: Pt = [cx, by - h - roofH + towerBase];
  const tg: Geo = { cx: T0[0], by: T0[1], a: ta, b: tb, h: th };
  const TL = faceL(tg);
  const TR = faceR(tg);
  g.fillStyle = "rgba(30,15,6,0.34)";
  g.beginPath();
  g.ellipse(T0[0] + 1, T0[1] + tb + 1, ta + 3, tb + 2.5, 0, 0, Math.PI * 2);
  g.fill();
  wall(g, TL, tg, "#e6dfcc", "#c9c1ab");
  wall(g, TR, tg, "#bfb7a2", "#9f967f");
  masonry(g, TL, 0, 1, 0, th, 6.4, 3, 61, "rgba(50,46,38,0.34)", "rgba(255,255,255,0.14)");
  masonry(g, TR, 0, 1, 0, th, 6.4, 3, 62, "rgba(40,36,30,0.38)", "rgba(255,255,255,0.08)");
  for (const [f, u] of [[TL, 0], [TL, 1], [TR, 1]] as const) cornerPost(g, f, u, 0, th, 3, "#d9d2bf", "rgba(40,36,28,0.3)");
  // пояс и карниз башни
  for (const [f, c] of [[TL, "#cdc6b2"], [TR, "#a69e89"]] as const) {
    g.fillStyle = c;
    quad(g, f, -0.02, 1.02, th - 3.5, th);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.3)";
    quad(g, f, -0.02, 1.02, th - 1.1, th);
    g.fill();
    g.fillStyle = "rgba(30,24,16,0.3)";
    quad(g, f, -0.02, 1.02, th - 5.6, th - 3.5);
    g.fill();
  }
  // колокольные проёмы над часами
  for (const f of [TL, TR]) {
    g.fillStyle = "#2b2219";
    archPath(g, f, 0.32, 0.68, 50, 59.5);
    g.fill();
    g.fillStyle = "#e0b84a";
    const [bx, byy] = f(0.5, 54.4);
    g.beginPath();
    g.moveTo(bx - 2.4, byy + 2.4);
    g.quadraticCurveTo(bx - 2.4, byy - 2, bx, byy - 2.6);
    g.quadraticCurveTo(bx + 2.4, byy - 2, bx + 2.4, byy + 2.4);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(60,50,38,0.6)";
    g.lineWidth = 1;
    archPath(g, f, 0.32, 0.68, 50, 59.5);
    g.stroke();
  }
  // циферблаты: центр и радиус те же, что у drawTownhallLive (стрелки)
  for (const side of [-1, 1] as const) {
    const fx = T0[0] + (side * ta) / 2;
    const fy = T0[1] + tb / 2 - clockZ;
    g.save();
    g.translate(fx, fy);
    g.transform(1, side < 0 ? 0.5 : -0.5, 0, 1, 0, 0);
    g.fillStyle = "rgba(20,12,4,0.3)";
    g.beginPath();
    g.arc(1, 1.4, clockR + 2.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#5a3f22";
    g.beginPath();
    g.arc(0, 0, clockR + 1.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#d9ae45";
    g.beginPath();
    g.arc(0, 0, clockR + 0.9, 0, Math.PI * 2);
    g.fill();
    const dial = g.createRadialGradient(-2, -2, 1, 0, 0, clockR);
    dial.addColorStop(0, "#fffaf0");
    dial.addColorStop(1, side < 0 ? "#eadfc2" : "#cfc3a2");
    g.fillStyle = dial;
    g.beginPath();
    g.arc(0, 0, clockR, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#4a3520";
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const q = i % 3 === 0;
      g.lineWidth = q ? 1.5 : 0.8;
      g.beginPath();
      g.moveTo(Math.cos(ang) * (clockR - (q ? 3.6 : 2.6)), Math.sin(ang) * (clockR - (q ? 3.6 : 2.6)));
      g.lineTo(Math.cos(ang) * (clockR - 0.9), Math.sin(ang) * (clockR - 0.9));
      g.stroke();
    }
    g.restore();
  }
  // шпиль: синяя четырёхскатная крыша с золотой каймой
  const S0: Pt = [T0[0], T0[1] - th];
  const sL: Pt = [S0[0] - ta - 4, S0[1] + 1];
  const sB: Pt = [S0[0], S0[1] + tb + 4];
  const sR: Pt = [S0[0] + ta + 4, S0[1] + 1];
  const sA: Pt = [S0[0], S0[1] - spire];
  hipFace(g, sL, sB, sA, { light: "#6b9be0", dark: "#3f6fb5", rows: 8, tile: 7, seed: 21, joint: "rgba(10,25,70,0.34)" });
  hipFace(g, sB, sR, sA, { light: "#4a77bd", dark: "#2b4d86", rows: 8, tile: 7, seed: 22, joint: "rgba(10,20,60,0.4)" });
  g.strokeStyle = "#e0b84a";
  g.lineWidth = 2.4;
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(...sL);
  g.lineTo(...sB);
  g.lineTo(...sR);
  g.stroke();
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(...sB);
  g.lineTo(...sA);
  g.stroke();
  g.strokeStyle = "rgba(255,245,200,0.5)";
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(sL[0], sL[1] - 1.4);
  g.lineTo(sB[0], sB[1] - 1.4);
  g.lineTo(sR[0], sR[1] - 1.4);
  g.stroke();
  g.strokeStyle = "rgba(10,20,50,0.5)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(...sL);
  g.lineTo(...sA);
  g.lineTo(...sR);
  g.stroke();
  // флагшток шпиля (полотнище рисует drawTownhallLive)
  const pole2 = (px: number, py: number, len: number, ball: number) => {
    g.strokeStyle = "#b8902f";
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px, py - len);
    g.stroke();
    g.strokeStyle = "#f2d878";
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(px - 0.6, py);
    g.lineTo(px - 0.6, py - len);
    g.stroke();
    g.fillStyle = "#e0b84a";
    g.beginPath();
    g.arc(px, py - len, ball, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.6)";
    g.beginPath();
    g.arc(px - 0.7, py - len - 0.7, ball * 0.35, 0, Math.PI * 2);
    g.fill();
  };
  g.fillStyle = "#e0b84a";
  g.beginPath();
  g.arc(sA[0], sA[1] + 1, 3, 0, Math.PI * 2);
  g.fill();
  pole2(sA[0], sA[1], pole, 2.2);
  // древки малых флагов на углах свесов
  for (const q of [Lw, Rw]) pole2(q[0], q[1] + 1, 25, 2);

  // эффекты: окна, огни, дым и флаги уже делают drawTownhallLive/townhallNight, дублировать нельзя
  return { sprite: done(cv, anchor.ax, anchor.ay), fx: {} };
}
