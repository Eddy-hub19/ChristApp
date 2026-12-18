import { barrel, contactShadow, cornerPost, crate, faceL, faceR, makeCanvas, masonry, poly, quad, seeded, wall, done, type BuildingFx, type Geo, type Pt, type Ctx } from "./kingdomBuild";
import { beam, grain } from "./kingdomBuildingsCivKit";
import type { Sprite } from "./kingdomSprites";

/**
 * Плавильня: тот же холст (214x210), якорь (CX, BY + 0.55 b) и размеры печи, что у прежнего спрайта (kingdomSmelter.ts).
 * Живой слой drawSmelterLive рисует огонь в арке, расплав в тигле, слитки на поддоне и дым над трубой в тех же координатах:
 * арка топки по центру левой грани (u .5, z 17), тигель (58, 14), поддон (82, 40), верх трубы (16, -133) от (CX, BY).
 */
const W = 214;
const H = 210;
const CX = W / 2;
const BY = 150;
const A = 44;
const B = 22;
const HB = 56;
const CH = { x: 16, y: -9, a: 11, b: 5.5, h: 62 };

function ore(g: Ctx, x: number, y: number, s: number, seed: number) {
  const r = seeded(seed);
  const cols = ["#7f858f", "#6e7681", "#8d939c", "#767c86"];
  for (let i = 0; i < 6; i++) {
    const rx = (3.6 + r() * 2.4) * s;
    const px = x + (r() - 0.5) * 12 * s;
    const py = y - (i % 3) * 2.4 * s - r() * 2 * s;
    g.fillStyle = cols[i % 4];
    g.beginPath();
    g.ellipse(px, py, rx, rx * 0.65, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.22)";
    g.beginPath();
    g.ellipse(px - rx * 0.3, py - rx * 0.25, rx * 0.4, rx * 0.2, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#f0c54a";
  for (let i = 0; i < 5; i++) {
    g.fillRect(x + (r() - 0.5) * 12 * s, y - r() * 6 * s - 1, 1.6, 1.6);
  }
}

function log(g: Ctx, x: number, y: number, len: number, r: number) {
  // бревно вдоль (2, 1): торец слева-внизу, светлые кольца
  const dx = len * 0.89;
  const dy = len * 0.45;
  const grd = g.createLinearGradient(x, y - r, x, y + r);
  grd.addColorStop(0, "#9a6b3e");
  grd.addColorStop(1, "#6a4426");
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x - 0.45 * r, y - 0.9 * r);
  g.lineTo(x + dx - 0.45 * r, y + dy - 0.9 * r);
  g.lineTo(x + dx + 0.45 * r, y + dy + 0.9 * r);
  g.lineTo(x + 0.45 * r, y + 0.9 * r);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(40,22,8,0.4)";
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(x + dx * 0.3, y + dy * 0.3 - r * 0.2);
  g.lineTo(x + dx * 0.8, y + dy * 0.8 - r * 0.2);
  g.stroke();
  g.fillStyle = "#e0bd86";
  g.beginPath();
  g.ellipse(x, y, r * 0.55, r, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(110,70,30,0.6)";
  g.lineWidth = 0.8;
  g.beginPath();
  g.ellipse(x, y, r * 0.3, r * 0.58, 0, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.ellipse(x, y, r * 0.55, r, 0, 0, Math.PI * 2);
  g.stroke();
}

export function drawSmelter(): { sprite: Sprite; fx: BuildingFx } {
  const { cv, g } = makeCanvas(W, H);
  const pg: Geo = { cx: CX, by: BY, a: A + 10, b: B + 5, h: 6 };
  const bg: Geo = { cx: CX, by: BY - 6, a: A, b: B, h: HB };
  const L = faceL(bg);
  const R = faceR(bg);
  contactShadow(g, pg, 1.25);

  // каменная площадка: плиты
  const PLf = faceL(pg);
  const PRf = faceR(pg);
  wall(g, PLf, pg, "#b3b6bd", "#979ba3");
  wall(g, PRf, pg, "#8f939b", "#757981");
  masonry(g, PLf, 0, 1, 0, 6, 6, 8, 71);
  masonry(g, PRf, 0, 1, 0, 6, 6, 8, 72);
  const py = BY - 6;
  g.fillStyle = "#c5c8ce";
  poly(g, [[CX - pg.a, py], [CX, py + pg.b], [CX + pg.a, py], [CX, py - pg.b]]);
  g.fill();
  // плиты настила: швы вдоль двух направлений
  g.save();
  poly(g, [[CX - pg.a, py], [CX, py + pg.b], [CX + pg.a, py], [CX, py - pg.b]]);
  g.clip();
  g.strokeStyle = "rgba(60,64,72,0.22)";
  g.lineWidth = 1;
  const PP = (s: number, t: number): Pt => [CX - pg.a + pg.a * (s + t), py + pg.b * (s - t)];
  for (let i = 1; i < 6; i++) {
    const k = i / 6;
    g.beginPath();
    g.moveTo(...PP(k, 0));
    g.lineTo(...PP(k, 1));
    g.moveTo(...PP(0, k));
    g.lineTo(...PP(1, k));
    g.stroke();
  }
  g.restore();
  g.strokeStyle = "rgba(255,255,255,0.4)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(CX - pg.a, py);
  g.lineTo(CX, py + pg.b);
  g.lineTo(CX + pg.a, py);
  g.stroke();

  // корпус печи
  wall(g, L, bg, "#b0b4bc", "#8e929a");
  wall(g, R, bg, "#8c9099", "#6a6e77");
  grain(g, L, 0, 1, 0, HB, 81, 120, "rgba(40,44,52,0.16)", "rgba(255,255,255,0.14)");
  grain(g, R, 0, 1, 0, HB, 82, 120, "rgba(30,34,42,0.18)", "rgba(255,255,255,0.08)");
  masonry(g, L, 0, 1, 0, HB, 7, 5, 83);
  masonry(g, R, 0, 1, 0, HB, 7, 5, 84, "rgba(20,22,30,0.42)", "rgba(255,255,255,0.06)");
  // копоть над аркой
  const soot = g.createLinearGradient(0, L(0.5, 34)[1], 0, L(0.5, 54)[1]);
  soot.addColorStop(0, "rgba(20,14,10,0.5)");
  soot.addColorStop(1, "rgba(20,14,10,0)");
  g.fillStyle = soot;
  g.beginPath();
  g.moveTo(...L(0.3, 34));
  g.lineTo(...L(0.7, 34));
  g.lineTo(...L(0.62, 54));
  g.lineTo(...L(0.38, 54));
  g.closePath();
  g.fill();
  // железные пояса с заклёпками
  for (const f of [L, R]) {
    for (const z of [14, HB - 10]) {
      beam(g, f, 0, z, 1, z, 3, "#3a3d44", "rgba(255,255,255,0.2)");
      g.fillStyle = "#8a8f99";
      for (let i = 1; i < 8; i++) {
        const [x, y] = f(i / 8, z);
        g.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
      }
    }
  }
  for (const [f, u] of [[L, 0], [L, 1], [R, 1]] as const) cornerPost(g, f, u, 0, HB, 4.4, "#c3c6cd", "rgba(30,32,40,0.35)");

  // верхний бортик: каменный венец и плоская кровля
  const ty = BY - 6 - HB;
  g.fillStyle = "#cfd2d8";
  quad(g, L, 0, 1, HB, HB + 3);
  g.fill();
  g.fillStyle = "#a2a6ae";
  quad(g, R, 0, 1, HB, HB + 3);
  g.fill();
  g.fillStyle = "rgba(0,0,0,0.25)";
  quad(g, L, 0, 1, HB - 1, HB);
  g.fill();
  const top: Pt[] = [[CX - A, ty - 3], [CX, ty + B - 3], [CX + A, ty - 3], [CX, ty - B - 3]];
  g.fillStyle = "#d3d6dc";
  poly(g, top);
  g.fill();
  const fl: Pt[] = [[CX - A + 5, ty - 3], [CX, ty + B - 3 - 2.6], [CX + A - 5, ty - 3], [CX, ty - B - 3 + 2.6]];
  const fg = g.createLinearGradient(CX - A, ty - B, CX + A, ty + B);
  fg.addColorStop(0, "#9a9ea6");
  fg.addColorStop(1, "#b3b7be");
  g.fillStyle = fg;
  poly(g, fl);
  g.fill();
  g.strokeStyle = "rgba(40,42,50,0.4)";
  g.lineWidth = 1;
  poly(g, fl);
  g.stroke();
  // внутренняя тень от заднего венца
  g.fillStyle = "rgba(30,32,40,0.2)";
  poly(g, [fl[0], fl[3], [fl[3][0], fl[3][1] + 3], [fl[0][0] + 5, fl[0][1] + 3]]);
  g.fill();
  // руда на крыше
  ore(g, CX - 18, ty - 1, 0.9, 91);

  // арка топки на левой грани (огонь рисует живой слой): каменное обрамление, глубина, решётка
  const arch = (u0: number, u1: number, z0: number, z1: number, fill: string | CanvasGradient) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(...L(u0, z0));
    g.lineTo(...L(u0, z1 - 6));
    g.quadraticCurveTo(...L((u0 + u1) / 2, z1 + 4), ...L(u1, z1 - 6));
    g.lineTo(...L(u1, z0));
    g.closePath();
    g.fill();
  };
  arch(0.25, 0.75, 6, 36, "#d2d5db");
  g.strokeStyle = "rgba(30,32,40,0.45)";
  g.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const u = 0.27 + (0.46 * i) / 8;
    const dz = 33 + 4 * (1 - Math.pow((u - 0.5) / 0.23, 2)) - 1;
    g.beginPath();
    g.moveTo(...L(u, dz - 5.5));
    g.lineTo(...L(u, dz));
    g.stroke();
  }
  const ig = g.createLinearGradient(0, L(0.5, 31)[1], 0, L(0.5, 6)[1]);
  ig.addColorStop(0, "#0e0807");
  ig.addColorStop(0.7, "#241009");
  ig.addColorStop(1, "#4a1d0c");
  arch(0.32, 0.68, 6, 31, ig);
  g.strokeStyle = "#2b2d33";
  g.lineWidth = 1.7;
  for (const u of [0.4, 0.5, 0.6]) {
    g.beginPath();
    g.moveTo(...L(u, 8));
    g.lineTo(...L(u, 27));
    g.stroke();
  }
  g.beginPath();
  g.moveTo(...L(0.34, 15));
  g.lineTo(...L(0.66, 15));
  g.stroke();
  // подтопочный камень-порог и угли
  g.fillStyle = "#6c7078";
  g.beginPath();
  g.moveTo(...L(0.24, 6));
  g.lineTo(...L(0.76, 6));
  g.lineTo(L(0.76, 0)[0] + 3, L(0.76, 0)[1] + 3);
  g.lineTo(L(0.24, 0)[0] - 3, L(0.24, 0)[1] + 3);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.25)";
  g.fillRect(L(0.24, 6)[0], L(0.24, 6)[1] - 0.2, 24, 1.2);
  g.fillStyle = "#b8431c";
  for (const u of [0.38, 0.46, 0.55, 0.62]) {
    const [ex, ey] = L(u, 7.4);
    g.fillRect(ex - 1.3, ey - 0.8, 2.6, 1.6);
  }

  // клещи и лопата на стене справа от арки
  g.lineCap = "round";
  g.strokeStyle = "#5a3a1f";
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(...L(0.86, 46));
  g.lineTo(...L(0.86, 20));
  g.stroke();
  g.fillStyle = "#4a4f59";
  poly(g, [[L(0.86, 20)[0] - 3.2, L(0.86, 20)[1]], [L(0.86, 20)[0] + 3.2, L(0.86, 20)[1]], [L(0.86, 14)[0] + 2.6, L(0.86, 14)[1] + 1], [L(0.86, 14)[0] - 2.6, L(0.86, 14)[1] + 1]]);
  g.fill();
  g.strokeStyle = "#2f333b";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(...L(0.93, 46));
  g.lineTo(...L(0.93, 24));
  g.moveTo(...L(0.93, 46));
  g.lineTo(L(0.93, 46)[0] + 1.6, L(0.93, 46)[1] - 3);
  g.stroke();
  g.lineCap = "butt";

  // жёлоб слива на правой грани над тиглем
  g.fillStyle = "#4e5159";
  g.beginPath();
  g.moveTo(...R(0.5, 18));
  g.lineTo(...R(0.72, 18));
  g.lineTo(R(0.8, 8)[0] + 4, R(0.8, 8)[1] + 6);
  g.lineTo(R(0.58, 8)[0] + 4, R(0.58, 8)[1] + 6);
  g.closePath();
  g.fill();
  g.fillStyle = "#26282d";
  g.beginPath();
  g.moveTo(...R(0.53, 18));
  g.lineTo(...R(0.69, 18));
  g.lineTo(R(0.76, 9)[0] + 3, R(0.76, 9)[1] + 5);
  g.lineTo(R(0.6, 9)[0] + 3, R(0.6, 9)[1] + 5);
  g.closePath();
  g.fill();
  g.fillStyle = "#e2b13a";
  g.beginPath();
  g.moveTo(R(0.6, 9)[0] + 3, R(0.6, 9)[1] + 5);
  g.lineTo(R(0.76, 9)[0] + 3, R(0.76, 9)[1] + 5);
  g.lineTo(R(0.76, 9)[0] + 3.4, R(0.76, 9)[1] + 6.2);
  g.lineTo(R(0.6, 9)[0] + 3.4, R(0.6, 9)[1] + 6.2);
  g.closePath();
  g.fill();

  // труба: каменная кладка, пояса, закопчённый оголовок
  const cg: Geo = { cx: CX + CH.x, by: BY - 71, a: CH.a, b: CH.b, h: CH.h };
  const CL = faceL(cg);
  const CR = faceR(cg);
  g.fillStyle = "rgba(20,22,28,0.16)";
  g.beginPath();
  g.ellipse(cg.cx + 1, cg.by + CH.b - 1, CH.a + 2, CH.b + 1.5, 0, 0, Math.PI * 2);
  g.fill();
  wall(g, CL, cg, "#a3a7af", "#8a8e97");
  wall(g, CR, cg, "#80848d", "#666a73");
  masonry(g, CL, 0, 1, 0, CH.h, 6, 2, 93, "rgba(25,26,32,0.34)");
  masonry(g, CR, 0, 1, 0, CH.h, 6, 2, 94, "rgba(20,22,28,0.4)", "rgba(255,255,255,0.05)");
  for (const z of [14, 30, 46]) {
    beam(g, CL, 0, z, 1, z, 2.6, "#3a3d44", "rgba(255,255,255,0.2)");
    beam(g, CR, 0, z, 1, z, 2.6, "#2e3138", "rgba(255,255,255,0.1)");
  }
  cornerPost(g, CL, 0, 0, CH.h, 2.4, "#b6bac1");
  cornerPost(g, CL, 1, 0, CH.h, 2.4, "#b6bac1");
  const sg = g.createLinearGradient(0, CL(0.5, CH.h)[1], 0, CL(0.5, CH.h - 24)[1]);
  sg.addColorStop(0, "rgba(15,12,10,0.6)");
  sg.addColorStop(1, "rgba(15,12,10,0)");
  g.fillStyle = sg;
  quad(g, CL, 0, 1, CH.h - 24, CH.h);
  g.fill();
  quad(g, CR, 0, 1, CH.h - 24, CH.h);
  g.fill();
  // оголовок: плоская каменная шапка с тёмным жерлом
  const ox = cg.cx;
  const oy = cg.by - CH.h;
  const ca = CH.a + 3;
  const cb = CH.b + 2;
  g.fillStyle = "#4b4e56";
  poly(g, [[ox - ca, oy], [ox, oy + cb], [ox, oy + cb + 3], [ox - ca, oy + 3]]);
  g.fill();
  g.fillStyle = "#34363d";
  poly(g, [[ox, oy + cb], [ox + ca, oy], [ox + ca, oy + 3], [ox, oy + cb + 3]]);
  g.fill();
  g.fillStyle = "#6a6e77";
  poly(g, [[ox - ca, oy], [ox, oy + cb], [ox + ca, oy], [ox, oy - cb]]);
  g.fill();
  g.fillStyle = "#17171a";
  g.beginPath();
  g.ellipse(ox, oy, CH.a * 0.62, CH.b * 0.62, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3a1a0c";
  g.beginPath();
  g.ellipse(ox, oy + 0.8, CH.a * 0.4, CH.b * 0.36, 0, 0, Math.PI * 2);
  g.fill();

  // тигель: каменная чаша перед жёлобом (расплав рисует живой слой в той же точке)
  const bx = CX + 58;
  const bby = BY + 22;
  g.fillStyle = "rgba(20,25,20,0.26)";
  g.beginPath();
  g.ellipse(bx + 2, bby + 6, 22, 8.5, 0, 0, Math.PI * 2);
  g.fill();
  const bw = g.createLinearGradient(bx - 17, 0, bx + 17, 0);
  bw.addColorStop(0, "#82868e");
  bw.addColorStop(1, "#555961");
  g.fillStyle = bw;
  g.beginPath();
  g.ellipse(bx, bby, 17, 8, 0, 0, Math.PI);
  g.lineTo(bx - 17, bby - 8);
  g.lineTo(bx + 17, bby - 8);
  g.closePath();
  g.fill();
  g.strokeStyle = "#33363d";
  g.lineWidth = 1.8;
  for (const t of [0.35, 0.8]) {
    g.beginPath();
    g.ellipse(bx, bby - 8 + 8 * t, 17 * (1 - 0.02 * t), 8 * t * 0.9 + 1, 0, 0.05, Math.PI - 0.05);
    g.stroke();
  }
  g.fillStyle = "#9da1a9";
  g.beginPath();
  g.ellipse(bx, bby - 8, 17, 8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.3)";
  g.beginPath();
  g.ellipse(bx - 2, bby - 9.4, 15, 6.4, 0, Math.PI, Math.PI * 1.6);
  g.fill();
  g.fillStyle = "#2a1a10";
  g.beginPath();
  g.ellipse(bx, bby - 8, 13, 5.8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#b0722a";
  g.beginPath();
  g.ellipse(bx, bby - 8, 13, 5.8, 0, 0, Math.PI * 2);
  g.fill();

  // ящик с рудой слева
  crate(g, CX - 52, BY + 26, 1.0, "#b98a54");
  ore(g, CX - 52, BY + 26 - 11 - 5.5, 0.85, 95);
  // бочка с водой
  barrel(g, CX + 22, BY + 40, 0.85, "#8a6038");
  g.fillStyle = "#5a9ac0";
  g.beginPath();
  g.ellipse(CX + 22, BY + 40 - 11, 6.4, 2.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.5)";
  g.fillRect(CX + 19, BY + 40 - 12, 3, 0.9);
  // второй ящик
  crate(g, CX - 20, BY + 44, 0.85, "#a87d4a");
  ore(g, CX - 20, BY + 44 - 9.4 - 4.7, 0.7, 96);
  // деревянный поддон для слитков (стопку рисует живой слой)
  const pg2: Geo = { cx: CX + 82, by: BY + 40, a: 16, b: 8, h: 3 };
  const pl = faceL(pg2);
  const pr = faceR(pg2);
  g.fillStyle = "rgba(20,25,20,0.25)";
  g.beginPath();
  g.ellipse(CX + 84, BY + 44, 22, 8, 0, 0, Math.PI * 2);
  g.fill();
  wall(g, pl, pg2, "#b4834f", "#9a6a3a");
  wall(g, pr, pg2, "#8c5f33", "#744c28");
  g.fillStyle = "#cfa26a";
  poly(g, [[pg2.cx - 16, pg2.by - 3], [pg2.cx, pg2.by + 8 - 3], [pg2.cx + 16, pg2.by - 3], [pg2.cx, pg2.by - 8 - 3]]);
  g.fill();
  g.strokeStyle = "rgba(60,34,12,0.5)";
  g.lineWidth = 0.9;
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    g.beginPath();
    g.moveTo(pg2.cx - 16 + 16 * t, pg2.by - 3 + 8 * t);
    g.lineTo(pg2.cx + 16 * t, pg2.by - 3 - 8 * (1 - t));
    g.stroke();
  }
  // поленья топлива
  log(g, CX - 80, BY + 37, 20, 4.8);
  log(g, CX - 74, BY + 29, 20, 4.8);
  log(g, CX - 77, BY + 44, 20, 4.8);

  return { sprite: done(cv, CX, BY + B * 0.55), fx: {} };
}
