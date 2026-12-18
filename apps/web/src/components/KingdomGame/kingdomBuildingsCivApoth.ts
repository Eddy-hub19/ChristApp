import { barrel, contactShadow, cornerPost, crate, doorOn, eaveShadow, faceL, faceR, gableRoof, makeCanvas, masonry, onSlope, planks, poly, quad, rel, stoneChimney, wall, windowOn, done, type BuildingFx, type Ctx, type Geo } from "./kingdomBuild";
import { beam, grain, slab } from "./kingdomBuildingsCivKit";
import type { Sprite } from "./kingdomSprites";

/**
 * Аптекарская лавка: тот же холст (146x160), якорь и основа 58x29, что у прежнего спрайта.
 * Ночной свет (apothecaryNight) стоит в двух точках от якоря: (20.9, -23.4) окно с полками на правой стене (u .41, z 25)
 * и (-34.8, -24) дверь на левой стене (u .4, z 20): окно и дверь здесь на тех же местах.
 */
const W = 146;
const H = 160;

/** Пучок сушёных трав на нитке. */
function herbBunch(g: Ctx, x: number, y: number, col: string, len = 9) {
  g.strokeStyle = "#5a3a1f";
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y + 3);
  g.stroke();
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x - 3, y + 3);
  g.lineTo(x + 3, y + 3);
  g.lineTo(x + 1.2, y + 3 + len);
  g.lineTo(x - 1.2, y + 3 + len);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.fillRect(x - 2.4, y + 3.4, 1.4, len - 2);
  g.fillStyle = "#c9a56a";
  g.fillRect(x - 3.2, y + 3, 6.4, 1.4);
}

/** Горшок с травой/цветами. */
function pot(g: Ctx, x: number, y: number, flower: string, s = 1) {
  g.fillStyle = "rgba(25,35,20,0.28)";
  g.beginPath();
  g.ellipse(x + 1.5, y + 0.6, 6 * s, 2.2 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#4fa23f";
  for (const [dx, dy, r] of [[-3, -8, 3.4], [3, -8.5, 3.4], [0, -11, 3.6]] as const) {
    g.beginPath();
    g.ellipse(x + dx * s, y + dy * s, r * s, r * 0.7 * s, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = flower;
  for (const [dx, dy] of [[-3, -10], [2.5, -11], [0, -13]] as const) {
    g.beginPath();
    g.arc(x + dx * s, y + dy * s, 1.5 * s, 0, Math.PI * 2);
    g.fill();
  }
  const grd = g.createLinearGradient(x - 5 * s, 0, x + 5 * s, 0);
  grd.addColorStop(0, "#d98a55");
  grd.addColorStop(1, "#a85f35");
  g.fillStyle = grd;
  poly(g, [[x - 4.8 * s, y - 7 * s], [x + 4.8 * s, y - 7 * s], [x + 3.4 * s, y], [x - 3.4 * s, y]]);
  g.fill();
  g.fillStyle = "#e39b66";
  g.fillRect(x - 5.4 * s, y - 8 * s, 10.8 * s, 1.8 * s);
}

export function drawApothecary(): { sprite: Sprite; fx: BuildingFx } {
  const a = 58;
  const b = 29;
  const h = 42;
  const { cv, g } = makeCanvas(W, H);
  const cx = W / 2;
  const by = H - 14 - b;
  const geo: Geo = { cx, by, a, b, h };
  const anchor = { ax: cx, ay: by + b * 0.55 };
  const L = faceL(geo);
  const R = faceR(geo);
  const fx: BuildingFx = {};
  contactShadow(g, geo, 1.1);

  // стены: тёплые доски, слева светлее
  wall(g, L, geo, "#dcab72", "#b98a55");
  wall(g, R, geo, "#b98856", "#946a40");
  const base = 9;
  planks(g, L, 0, 1, base, h, 7, 51);
  planks(g, R, 0, 1, base, h, 7, 52, "rgba(55,32,14,0.4)", "rgba(255,240,205,0.08)");
  grain(g, L, 0, 1, base, h, 55, 70, "rgba(70,40,15,0.12)", "rgba(255,240,200,0.10)");
  // каменный цоколь
  for (const [f, c0, c1, sd] of [[L, "#a9acb2", "#8c9097", 5], [R, "#8c9097", "#70747c", 6]] as const) {
    const grd = g.createLinearGradient(0, f(0.5, base)[1], 0, f(0.5, 0)[1]);
    grd.addColorStop(0, c0);
    grd.addColorStop(1, c1);
    g.fillStyle = grd;
    quad(g, f, 0, 1, 0, base);
    g.fill();
    masonry(g, f, 0, 1, 0, base, 4.5, 8, sd);
    g.fillStyle = "rgba(255,255,255,0.28)";
    quad(g, f, 0, 1, base - 1.1, base);
    g.fill();
  }
  // каркас: угловые стойки и верхний пояс
  const tim = "#7a5230";
  for (const f of [L, R]) beam(g, f, 0, h - 3, 1, h - 3, 3, tim);
  cornerPost(g, L, 0, base, h, 3.2, "#8a5f37");
  cornerPost(g, L, 1, base, h, 3.2, "#8a5f37");
  cornerPost(g, R, 1, base, h, 3.2, "#7a5230");
  eaveShadow(g, L, geo, 9, 0.34);
  eaveShadow(g, R, geo, 9, 0.28);

  // вход на левой стене: дверь с тёплым окошком; порожек
  slab(g, L, 0.28, 0.52, 3, 5, "#cfd1d6", "#9fa3ab", "#7d818a");
  doorOn(g, L, 0.28, 0.52, 29, { wood: "#6b4526", frame: "#4a2f18", strap: "#3e4350" });
  windowOn(g, L, 0.325, 0.475, 19, 27, { frame: "#4a2f18", glow: true, mullion: true });
  // цветы у входа
  pot(g, ...L(0.2, 0), "#ff8aa6", 1.0);
  pot(g, ...L(0.6, 0), "#ffd24a", 1.0);
  pot(g, ...L(0.86, 0), "#f8f4ff", 0.9);
  // сушёные травы под карнизом слева
  beam(g, L, 0.06, 36.5, 0.2, 36.5, 1.4, "#5a3a1f", "rgba(0,0,0,0)");
  herbBunch(g, ...L(0.09, 36), "#6f9a45");
  herbBunch(g, ...L(0.14, 36), "#9aa24a", 8);
  herbBunch(g, ...L(0.19, 36), "#5f8a3a");

  // окно с полками на правой стене (как в ночном свете: u .2-.62, z 15-35)
  const wu0 = 0.2;
  const wu1 = 0.62;
  g.fillStyle = "#4e9a5a";
  quad(g, R, wu0 - 0.075, wu0 - 0.01, 14, 36);
  g.fill();
  quad(g, R, wu1 + 0.01, wu1 + 0.075, 14, 36);
  g.fill();
  g.strokeStyle = "rgba(0,0,0,0.25)";
  g.lineWidth = 0.8;
  for (const u of [wu0 - 0.042, wu1 + 0.042]) {
    g.beginPath();
    g.moveTo(...R(u, 14));
    g.lineTo(...R(u, 36));
    g.stroke();
  }
  g.fillStyle = "#5a3a1f";
  quad(g, R, wu0 - 0.015, wu1 + 0.015, 13.2, 36.4);
  g.fill();
  const gl = g.createLinearGradient(...R(wu0, 35), ...R(wu1, 15));
  gl.addColorStop(0, "#fff0b8");
  gl.addColorStop(1, "#f2b85a");
  g.fillStyle = gl;
  quad(g, R, wu0, wu1, 15, 35);
  g.fill();
  // полки и бутылочки внутри
  g.strokeStyle = "#6b4526";
  g.lineWidth = 1.5;
  for (const z of [22.5, 29]) {
    g.beginPath();
    g.moveTo(...R(wu0, z));
    g.lineTo(...R(wu1, z));
    g.stroke();
  }
  const bottles = ["#5fb04a", "#c8553d", "#4a8ed0", "#e0b840", "#8a5ac8", "#5fb04a", "#c8553d"];
  for (const [z, n, off] of [[29, 5, 0], [22.5, 5, 2]] as const) {
    for (let i = 0; i < n; i++) {
      const [bx, bY] = R(wu0 + 0.05 + (i * (wu1 - wu0 - 0.1)) / (n - 1 || 1), z);
      g.fillStyle = bottles[(i + off) % bottles.length];
      g.beginPath();
      g.roundRect(bx - 1.9, bY - 5.6, 3.8, 5.6, 1);
      g.fill();
      g.fillRect(bx - 0.8, bY - 7.6, 1.6, 2.2);
      g.fillStyle = "rgba(255,255,255,0.55)";
      g.fillRect(bx - 1.2, bY - 4.6, 0.8, 2.6);
    }
  }
  // нижняя полка: ступка и банки
  g.strokeStyle = "#6b4526";
  g.beginPath();
  g.moveTo(...R(wu0, 15.4));
  g.lineTo(...R(wu1, 15.4));
  g.stroke();
  g.strokeStyle = "#5a3a1f";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(...R(0.41, 15));
  g.lineTo(...R(0.41, 35));
  g.stroke();
  g.fillStyle = "rgba(255,255,255,0.3)";
  g.beginPath();
  g.moveTo(...R(wu0 + 0.03, 34));
  g.lineTo(...R(wu0 + 0.16, 34));
  g.lineTo(...R(wu0 + 0.06, 22));
  g.lineTo(...R(wu0 + 0.03, 22));
  g.closePath();
  g.fill();
  // подоконник-прилавок и ящик с травами
  g.fillStyle = "#c79a62";
  quad(g, R, wu0 - 0.04, wu1 + 0.04, 12.2, 14);
  g.fill();
  g.fillStyle = "rgba(30,18,10,0.22)";
  quad(g, R, wu0 - 0.03, wu1 + 0.03, 9, 12.2);
  g.fill();
  g.fillStyle = "#6b4526";
  quad(g, R, wu0 - 0.02, wu1 + 0.02, 8, 12);
  g.fill();
  for (let i = 0; i < 7; i++) {
    const [px, py] = R(wu0 + ((wu1 - wu0) * (i + 0.5)) / 7, 12);
    g.fillStyle = i % 2 ? "#6fae4a" : "#4f9a3f";
    g.beginPath();
    g.arc(px, py - 1.2, 2.5, 0, Math.PI * 2);
    g.fill();
    if (i % 3 === 0) {
      g.fillStyle = "#ff8aa6";
      g.beginPath();
      g.arc(px, py - 3.2, 1.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  // пучки трав на сушилке справа
  beam(g, R, 0.7, 34, 0.94, 34, 1.4, "#5a3a1f", "rgba(0,0,0,0)");
  for (const [u, c, l] of [[0.74, "#6f9a45", 9], [0.82, "#9aa24a", 8], [0.9, "#5f8a3a", 10]] as const) herbBunch(g, ...R(u, 33.6), c, l);
  // корзина и бочка у правой стены
  barrel(g, ...R(0.86, 0), 0.8, "#8a6038");
  crate(g, ...R(0.72, 0), 0.62, "#c79a62");

  // вывеска на кронштейне справа от двери (плоскость вывески перпендикулярна стене)
  {
    const [px, py] = L(0.72, 35);
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px - 14, py + 7);
    g.stroke();
    g.beginPath();
    g.moveTo(px - 1, py + 10);
    g.lineTo(px - 11, py + 4);
    g.stroke();
    g.save();
    g.translate(px - 1.5, py + 3);
    g.transform(-1, 0.5, 0, 1, 0, 0);
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(1, 0);
    g.lineTo(1, 2.6);
    g.moveTo(11, 0);
    g.lineTo(11, 2.6);
    g.stroke();
    g.fillStyle = "#f4ead0";
    g.beginPath();
    g.roundRect(0, 2.6, 12, 12, 1.6);
    g.fill();
    g.strokeStyle = "#5a3a1f";
    g.lineWidth = 1.2;
    g.stroke();
    g.fillStyle = "#3f9a4a";
    g.fillRect(4.7, 4.8, 2.6, 7.6);
    g.fillRect(2.2, 7.3, 7.6, 2.6);
    g.restore();
  }

  // крыша: зелёная черепица, фронтон на правой стене
  const roof = gableRoof(g, geo, { r: 30, light: "#79b95a", dark: "#4a8e3c", trim: "#4a3220", courses: 5, scallop: true, over: 0.15, gableOver: 0.08 }, (tri) => {
    const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
    grd.addColorStop(0, "#b98856");
    grd.addColorStop(1, "#946a40");
    g.fillStyle = grd;
    poly(g, tri);
    g.fill();
    g.save();
    poly(g, tri);
    g.clip();
    g.strokeStyle = "rgba(55,32,14,0.34)";
    g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      g.beginPath();
      g.moveTo(...R(i / 8, h - 1));
      g.lineTo(...R(i / 8, h + 30));
      g.stroke();
    }
    g.restore();
    // круглое окошко с травяным венком
    const [wx, wy] = R(0.5, h + 9);
    g.fillStyle = "#5a3a1f";
    g.beginPath();
    g.ellipse(wx, wy, 5.4, 6.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffe29a";
    g.beginPath();
    g.ellipse(wx, wy, 3.6, 4.4, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#4f9a3f";
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(wx, wy, 5.6, 6.4, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#e86a8a";
    for (const [dx, dy] of [[-5, 1], [4.6, -2], [0, 6.4]] as const) {
      g.beginPath();
      g.arc(wx + dx, wy + dy, 1.1, 0, Math.PI * 2);
      g.fill();
    }
  });
  // труба с дымом
  const [px, py] = onSlope(roof, 0.24, 0.4);
  stoneChimney(g, px, py + 3, 5.6, 14, "#c9c2b2", "#a39c8c");
  const sp = rel(anchor, [px, py - 12]);
  fx.smoke = [{ dx: sp[0], dy: sp[1] }];
  return { sprite: done(cv, anchor.ax, anchor.ay), fx };
}
