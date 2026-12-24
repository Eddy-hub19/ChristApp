import { barrel, contactShadow, cornerPost, crate, doorOn, done, eaveShadow, faceL, faceR, frame, gableRoof, lantern, planks, poly, quad, sack, seeded, wall, windowOn, type Ctx, type Geo } from "./kingdomBuild";
import type { Sprite } from "./kingdomSprites";
import type { KingdomWorld } from "./kingdomWorld";

/**
 * Здания бухты (глава 10): верфь, склад корабельных материалов и контора большого причала. Всё рисуется один раз в offscreen-canvas
 * (как остальные здания), ночные огни и работа корабелов - лёгкие слои поверх (kingdomRender). Свет слева сверху, правая грань смотрит на запад бухты.
 */

const SEA_BLUE = { light: "#6f94b8", dark: "#456d94", trim: "#2c3e52" };

function rope(g: Ctx, x: number, y: number, r: number, col = "#c9aa72") {
  g.strokeStyle = col;
  g.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.ellipse(x, y - i * 1.6, r, r * 0.5, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = "rgba(60,40,20,0.35)";
  g.lineWidth = 0.8;
  g.beginPath();
  g.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI);
  g.stroke();
}

/** Штабель досок: торцы видны справа-снизу. */
function lumber(g: Ctx, x: number, y: number, w: number, rows: number, seed: number) {
  const r = seeded(seed);
  for (let i = 0; i < rows; i++) {
    const yy = y - i * 4.4;
    const col = ["#c89c62", "#b88c54", "#d1a86e", "#aa804a"][Math.floor(r() * 4)];
    g.fillStyle = col;
    poly(g, [[x, yy], [x + w, yy - w * 0.45], [x + w, yy - w * 0.45 + 3.6], [x, yy + 3.6]]);
    g.fill();
    g.fillStyle = "rgba(255,240,200,0.28)";
    poly(g, [[x, yy], [x + w, yy - w * 0.45], [x + w, yy - w * 0.45 + 1], [x, yy + 1]]);
    g.fill();
    g.fillStyle = "#8a6238";
    g.fillRect(x - 1.6, yy, 1.6, 3.6);
  }
  // прокладки
  g.fillStyle = "#6b4a2a";
  for (const t of [0.12, 0.88]) g.fillRect(x + w * t - 1, y - rows * 4.4 + 2 - w * 0.45 * t, 2, rows * 4.4 + 1);
}

function logPile(g: Ctx, x: number, y: number, n: number) {
  for (let i = 0; i < n; i++) {
    const cx = x + (i % 3) * 8 - (Math.floor(i / 3) % 2) * 4;
    const cy = y - Math.floor(i / 3) * 6;
    g.fillStyle = "#7c5530";
    g.beginPath();
    g.ellipse(cx, cy, 4.6, 4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#d9b27a";
    g.beginPath();
    g.ellipse(cx - 0.6, cy - 0.4, 3.3, 2.8, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(110,70,30,0.5)";
    g.lineWidth = 0.7;
    g.beginPath();
    g.ellipse(cx - 0.6, cy - 0.4, 1.7, 1.4, 0, 0, Math.PI * 2);
    g.stroke();
  }
}

function anchorIcon(g: Ctx, x: number, y: number, s: number, col: string) {
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = 1.5 * s;
  g.lineCap = "round";
  g.beginPath();
  g.arc(x, y - 6 * s, 1.6 * s, 0, Math.PI * 2);
  g.moveTo(x, y - 4.4 * s);
  g.lineTo(x, y + 5 * s);
  g.moveTo(x - 3 * s, y - 1.6 * s);
  g.lineTo(x + 3 * s, y - 1.6 * s);
  g.moveTo(x - 5 * s, y + 2 * s);
  g.quadraticCurveTo(x - 4 * s, y + 6 * s, x, y + 5 * s);
  g.quadraticCurveTo(x + 4 * s, y + 6 * s, x + 5 * s, y + 2 * s);
  g.stroke();
  g.lineCap = "butt";
}

/** Верфь: большой эллинг с широким проёмом к стапелю (на правой грани), краном-тросом и рабочим двором. Якорь спрайта - центр основания. */
export function shipyardSprite(): Sprite {
  const A = 78;
  const B = 39;
  const H = 52;
  const { cv, g, geo: o, anchor } = frame(A, B, H, 36, 40, 90);
  const L = faceL(o);
  const R = faceR(o);
  contactShadow(g, o, 1.5);
  // каменный цоколь
  const plinth: Geo = { ...o, a: o.a + 4, b: o.b + 2, h: 5 };
  wall(g, faceL(plinth), plinth, "#b0a48e", "#8c8272");
  wall(g, faceR(plinth), plinth, "#8d8472", "#6f6759");
  g.fillStyle = "#cfc6b0";
  poly(g, [[o.cx - plinth.a, o.by], [o.cx, o.by + plinth.b], [o.cx + plinth.a, o.by], [o.cx, o.by - plinth.b]]);
  g.fill();
  // стены: выветренные доски
  wall(g, L, o, "#cdb084", "#a58660");
  wall(g, R, o, "#a98c62", "#85694a");
  planks(g, L, 0, 1, 0, H, 5.5, 31);
  planks(g, R, 0, 1, 0, H, 5.5, 32, "rgba(40,24,10,0.4)", "rgba(255,240,205,0.1)");
  // вертикальные обвязки каркаса
  g.strokeStyle = "rgba(70,46,24,0.55)";
  g.lineWidth = 3;
  for (const f of [L, R]) {
    for (let i = 0; i <= 6; i++) {
      g.beginPath();
      g.moveTo(...f(i / 6, 0));
      g.lineTo(...f(i / 6, H));
      g.stroke();
    }
    g.beginPath();
    g.moveTo(...f(0, 14));
    g.lineTo(...f(1, 14));
    g.stroke();
  }
  for (const [f, u] of [[L, 0], [L, 1], [R, 1]] as const) cornerPost(g, f, u, 0, H, 5, "#8a6842", "rgba(30,18,8,0.4)");

  // левая грань: окна со ставнями и вывеска с якорем
  windowOn(g, L, 0.12, 0.26, 20, 38, { frame: "#5b3f26", glow: true, shutters: "#3f6a8e", mullion: true });
  windowOn(g, L, 0.62, 0.76, 20, 38, { frame: "#5b3f26", glow: true, shutters: "#3f6a8e", mullion: true });
  g.fillStyle = "#3a2a1b";
  quad(g, L, 0.34, 0.54, 31, 45);
  g.fill();
  g.fillStyle = "#e6d3a2";
  quad(g, L, 0.355, 0.525, 32.5, 43.5);
  g.fill();
  anchorIcon(g, ...L(0.44, 38), 0.95, "#2c4d6e");
  // инструмент на стене: пила и молоток
  g.strokeStyle = "#8a8f99";
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(...L(0.84, 36));
  g.lineTo(...L(0.96, 30));
  g.stroke();
  g.fillStyle = "#6a4a2a";
  g.fillRect(...L(0.84, 36).map((v, i) => (i ? v - 2 : v - 3)) as [number, number], 6, 4);

  // правая грань: большой проём эллинга с дугой, внутри тёмно, видны шпангоуты корпуса
  const arch = (u0: number, u1: number, z0: number, z1: number, fill: string | CanvasGradient) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(...R(u0, z0));
    g.lineTo(...R(u0, z1 - 8));
    g.quadraticCurveTo(...R((u0 + u1) / 2, z1 + 7), ...R(u1, z1 - 8));
    g.lineTo(...R(u1, z0));
    g.closePath();
    g.fill();
  };
  arch(0.14, 0.86, 0, 40, "#5a3f27");
  const inner = g.createLinearGradient(0, R(0.5, 38)[1], 0, R(0.5, 0)[1]);
  inner.addColorStop(0, "#150f0b");
  inner.addColorStop(1, "#33231a");
  arch(0.17, 0.83, 0, 37, inner);
  // шпангоуты недостроенного корпуса в глубине
  g.strokeStyle = "rgba(190,150,96,0.55)";
  g.lineWidth = 1.7;
  for (let i = 0; i < 6; i++) {
    const u = 0.26 + i * 0.09;
    g.beginPath();
    g.moveTo(...R(u, 2));
    g.quadraticCurveTo(...R(u + 0.012, 17 + Math.abs(2.5 - i) * -1.5), ...R(u, 28 - Math.abs(2.5 - i) * 2.6));
    g.stroke();
  }
  g.strokeStyle = "rgba(160,120,70,0.7)";
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(...R(0.2, 3));
  g.lineTo(...R(0.8, 3));
  g.stroke();
  // створки ворот, открытые к краям
  for (const [u0, u1] of [[0.07, 0.16], [0.84, 0.93]] as const) {
    g.fillStyle = "#7d5d3a";
    quad(g, R, u0, u1, 0, 36);
    g.fill();
    planks(g, R, u0, u1, 0, 36, 5, 40 + Math.round(u0 * 10), "rgba(40,24,10,0.4)", "rgba(255,240,205,0.12)");
    g.strokeStyle = "#34363d";
    g.lineWidth = 1.8;
    for (const z of [9, 27]) {
      g.beginPath();
      g.moveTo(...R(u0, z));
      g.lineTo(...R(u1, z));
      g.stroke();
    }
  }
  // порог и деревянный трап к стапелю
  g.fillStyle = "#8b6a44";
  poly(g, [R(0.12, 0), R(0.88, 0), [R(0.88, 0)[0] + 5, R(0.88, 0)[1] + 3.4], [R(0.12, 0)[0] + 5, R(0.12, 0)[1] + 3.4]]);
  g.fill();

  // кровля: сине-серый сланец, на фронтоне круглое слуховое окно и блок подъёмной балки
  const roof = gableRoof(g, o, { r: 36, ...SEA_BLUE, courses: 8, over: 0.12, gableOver: 0.06 }, (tri) => {
    const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
    grd.addColorStop(0, "#a98c62");
    grd.addColorStop(1, "#85694a");
    g.fillStyle = grd;
    poly(g, tri);
    g.fill();
    g.save();
    poly(g, tri);
    g.clip();
    g.strokeStyle = "rgba(40,24,10,0.4)";
    g.lineWidth = 1;
    for (let k = 1; k < 8; k++) {
      const y = tri[0][1] - (k * (tri[0][1] - tri[2][1])) / 8;
      g.beginPath();
      g.moveTo(tri[0][0] - 20, y);
      g.lineTo(tri[1][0] + 20, y);
      g.stroke();
    }
    g.restore();
    const cx = (tri[0][0] + tri[1][0]) / 2;
    const cy = tri[2][1] + 13;
    g.fillStyle = "#4a3320";
    g.beginPath();
    g.ellipse(cx, cy, 6.4, 5.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#15120f";
    g.beginPath();
    g.ellipse(cx, cy, 4.4, 3.4, 0, 0, Math.PI * 2);
    g.fill();
  });
  eaveShadow(g, L, o, 6, 0.22);
  // подъёмная балка на фронтоне: вылет вперёд, блок, трос и крюк
  const ax = roof.apexGable[0];
  const ay = roof.apexGable[1];
  g.strokeStyle = "#5b3f26";
  g.lineWidth = 4.4;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(ax - 4, ay + 4);
  g.lineTo(ax + 26, ay + 15);
  g.stroke();
  g.strokeStyle = "#8a6842";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(ax - 4, ay + 2);
  g.lineTo(ax + 26, ay + 13);
  g.stroke();
  g.strokeStyle = "#3a3d44";
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(ax + 26, ay + 18, 3.4, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "#c9aa72";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(ax + 22.6, ay + 17);
  g.lineTo(ax + 22.6, ay + 40);
  g.moveTo(ax + 29.4, ay + 17);
  g.lineTo(ax + 29.4, ay + 34);
  g.stroke();
  g.strokeStyle = "#3a3d44";
  g.lineWidth = 1.8;
  g.beginPath();
  g.arc(ax + 29.4, ay + 37, 2.6, Math.PI * 1.1, Math.PI * 2.4);
  g.stroke();
  g.lineCap = "butt";

  // двор: штабели досок, брёвна, козлы, бухты каната, якорь, бочки
  lumber(g, o.cx - 70, o.by + 34, 34, 5, 61);
  lumber(g, o.cx - 38, o.by + 44, 30, 3, 62);
  logPile(g, o.cx + 22, o.by + 50, 6);
  barrel(g, o.cx + 54, o.by + 40, 0.9, "#8a6038");
  barrel(g, o.cx + 66, o.by + 46, 0.8, "#9a6a3a");
  rope(g, o.cx + 38, o.by + 56, 8);
  // козлы с доской
  g.strokeStyle = "#5b3f26";
  g.lineWidth = 2.4;
  const sx = o.cx - 6;
  const sy = o.by + 58;
  for (const dx of [-12, 12]) {
    g.beginPath();
    g.moveTo(sx + dx - 3, sy + 8);
    g.lineTo(sx + dx, sy - 2);
    g.lineTo(sx + dx + 3, sy + 8);
    g.stroke();
  }
  g.fillStyle = "#cfa86e";
  poly(g, [[sx - 20, sy - 2], [sx + 22, sy - 14], [sx + 22, sy - 11], [sx - 20, sy + 1]]);
  g.fill();
  // якорь у стены
  g.strokeStyle = "#3b3f48";
  g.lineWidth = 2.4;
  const kx = o.cx - A + 4;
  const ky = o.by + 22;
  g.beginPath();
  g.moveTo(kx, ky - 12);
  g.lineTo(kx, ky + 10);
  g.moveTo(kx - 6, ky - 6);
  g.lineTo(kx + 6, ky - 6);
  g.moveTo(kx - 8, ky + 5);
  g.quadraticCurveTo(kx - 6, ky + 12, kx, ky + 10);
  g.quadraticCurveTo(kx + 6, ky + 12, kx + 8, ky + 5);
  g.stroke();
  // фонарь у входа
  lantern(g, ...R(0.95, 40), 0.9, true);
  return done(cv, anchor.ax, anchor.ay);
}

/** Склад корабельных материалов: склад из досок с двойными воротами и грузовой балкой; на фронтоне люк. */
export function shipstoreSprite(): Sprite {
  const A = 54;
  const B = 27;
  const H = 40;
  const { cv, g, geo: o, anchor } = frame(A, B, H, 28, 22, 60);
  const L = faceL(o);
  const R = faceR(o);
  contactShadow(g, o, 1.4);
  const plinth: Geo = { ...o, a: o.a + 3, b: o.b + 1.5, h: 4 };
  wall(g, faceL(plinth), plinth, "#a99f8a", "#877d6c");
  wall(g, faceR(plinth), plinth, "#877e6c", "#6a6254");
  wall(g, L, o, "#c7a678", "#9f7f58");
  wall(g, R, o, "#a58762", "#7f6446");
  planks(g, L, 0, 1, 0, H, 5, 71);
  planks(g, R, 0, 1, 0, H, 5, 72, "rgba(40,24,10,0.4)", "rgba(255,240,205,0.1)");
  g.strokeStyle = "rgba(66,44,22,0.55)";
  g.lineWidth = 2.6;
  for (const f of [L, R]) {
    for (let i = 0; i <= 5; i++) {
      g.beginPath();
      g.moveTo(...f(i / 5, 0));
      g.lineTo(...f(i / 5, H));
      g.stroke();
    }
  }
  for (const [f, u] of [[L, 0], [L, 1], [R, 1]] as const) cornerPost(g, f, u, 0, H, 4.4, "#86643e", "rgba(30,18,8,0.4)");
  // левая грань: узкие окошки-продухи и две полосы мешков
  windowOn(g, L, 0.18, 0.28, 22, 33, { frame: "#5b3f26", mullion: true });
  windowOn(g, L, 0.66, 0.76, 22, 33, { frame: "#5b3f26", mullion: true });
  // правая грань: двустворчатые ворота с железными полосами и надпись «якорь»
  doorOn(g, R, 0.22, 0.78, 28, { wood: "#6f4e30", frame: "#3a2a1b", strap: "#2f3239", arch: false });
  g.strokeStyle = "#1f1a14";
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(...R(0.5, 1));
  g.lineTo(...R(0.5, 28));
  g.stroke();
  anchorIcon(g, ...R(0.5, 36), 0.7, "#3a2a1b");
  roofOf(g, o);
  eaveShadow(g, L, o, 5, 0.2);
  // груз во дворе: ящики, бочки, мешки, бухты каната, свёрнутая парусина
  crate(g, o.cx - 52, o.by + 34, 0.95, "#b98a54");
  crate(g, o.cx - 38, o.by + 42, 0.85, "#a87d4a");
  crate(g, o.cx - 52, o.by + 34 - 10.5, 0.8, "#c39661");
  barrel(g, o.cx + 44, o.by + 34, 0.85, "#8a6038");
  barrel(g, o.cx + 56, o.by + 40, 0.8, "#9a6a3a");
  sack(g, o.cx + 8, o.by + 46, 0.9, "#d9c79a");
  sack(g, o.cx + 17, o.by + 50, 0.85, "#cdb98a");
  rope(g, o.cx - 18, o.by + 52, 7);
  // свёрнутая парусина: цилиндры
  for (const [dx, dy] of [[26, 52], [36, 56]] as const) {
    g.fillStyle = "#e4dcc6";
    g.beginPath();
    g.ellipse(o.cx + dx, o.by + dy, 3.6, 11, 0.9, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(120,100,70,0.55)";
    g.lineWidth = 0.8;
    g.beginPath();
    g.ellipse(o.cx + dx, o.by + dy, 3.6, 11, 0.9, 0, Math.PI * 2);
    g.stroke();
  }
  lantern(g, ...R(0.86, 36), 0.85, true);
  return done(cv, anchor.ax, anchor.ay);
}

function roofOf(g: Ctx, o: Geo) {
  gableRoof(g, o, { r: 28, light: "#b66a47", dark: "#8a4a30", trim: "#4b2d1d", courses: 7, over: 0.14, gableOver: 0.07, scallop: true }, (tri) => {
    const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
    grd.addColorStop(0, "#a58762");
    grd.addColorStop(1, "#7f6446");
    g.fillStyle = grd;
    poly(g, tri);
    g.fill();
    g.save();
    poly(g, tri);
    g.clip();
    g.strokeStyle = "rgba(40,24,10,0.4)";
    g.lineWidth = 1;
    for (let k = 1; k < 6; k++) {
      const y = tri[0][1] - (k * (tri[0][1] - tri[2][1])) / 6;
      g.beginPath();
      g.moveTo(tri[0][0] - 20, y);
      g.lineTo(tri[1][0] + 20, y);
      g.stroke();
    }
    g.restore();
    // грузовой люк на фронтоне
    const cx = (tri[0][0] + tri[1][0]) / 2;
    const cy = tri[0][1] - (tri[0][1] - tri[2][1]) * 0.42;
    g.fillStyle = "#4a3320";
    g.fillRect(cx - 6, cy - 6, 12, 11);
    g.fillStyle = "#15120f";
    g.fillRect(cx - 4.4, cy - 4.4, 8.8, 8);
  });
}

/** Контора большого причала: будка начальника порта, швартовые тумбы, кнехты, мачта с вымпелом и фонарём, бухты каната. */
export function bigpierSprite(): Sprite {
  const A = 36;
  const B = 18;
  const H = 30;
  const { cv, g, geo: o, anchor } = frame(A, B, H, 22, 50, 40);
  const L = faceL(o);
  const R = faceR(o);
  contactShadow(g, o, 1.5);
  // дощатый настил-основание
  g.fillStyle = "#b88351";
  poly(g, [[o.cx - A - 8, o.by + 2], [o.cx, o.by + B + 6], [o.cx + A + 8, o.by + 2], [o.cx, o.by - B - 2]]);
  g.fill();
  g.strokeStyle = "rgba(80,50,28,0.45)";
  g.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    g.beginPath();
    g.moveTo(o.cx - A - 8 + (A + 8) * t, o.by + 2 - (B + 4) * t * 1 + 0 + (B + 4) * t * 0 + (B + 4) * t * 1);
    g.lineTo(o.cx + (A + 8) * t, o.by - B - 2 + (B + 4) * t * 1 + 0 + (B + 4) * t);
    g.stroke();
  }
  wall(g, L, o, "#9fb7c9", "#7d97ac");
  wall(g, R, o, "#7e98ad", "#5f7a90");
  planks(g, L, 0, 1, 0, H, 5, 81, "rgba(20,36,52,0.34)", "rgba(255,255,255,0.14)");
  planks(g, R, 0, 1, 0, H, 5, 82, "rgba(16,30,44,0.4)", "rgba(255,255,255,0.1)");
  for (const [f, u] of [[L, 0], [L, 1], [R, 1]] as const) cornerPost(g, f, u, 0, H, 4, "#d7c9a6", "rgba(30,40,50,0.35)");
  windowOn(g, L, 0.18, 0.4, 14, 25, { frame: "#e6dcc0", glow: true, shutters: "#c25b3f", mullion: true });
  windowOn(g, L, 0.6, 0.82, 14, 25, { frame: "#e6dcc0", glow: true, shutters: "#c25b3f", mullion: true });
  doorOn(g, R, 0.32, 0.68, 22, { wood: "#c25b3f", frame: "#e6dcc0", strap: "#3a2a1b" });
  gableRoof(g, o, { r: 22, light: "#c4694a", dark: "#8f4630", trim: "#3d2a22", courses: 5, over: 0.16, gableOver: 0.08 }, (tri) => {
    g.fillStyle = "#7e98ad";
    poly(g, tri);
    g.fill();
    g.strokeStyle = "rgba(16,30,44,0.4)";
    g.lineWidth = 1;
    g.save();
    poly(g, tri);
    g.clip();
    for (let k = 1; k < 5; k++) {
      const y = tri[0][1] - (k * (tri[0][1] - tri[2][1])) / 5;
      g.beginPath();
      g.moveTo(tri[0][0] - 10, y);
      g.lineTo(tri[1][0] + 10, y);
      g.stroke();
    }
    g.restore();
  });
  // мачта с вымпелом и фонарём на правом краю площадки
  const mx = o.cx + A + 2;
  const my = o.by + 6;
  g.strokeStyle = "#5b3f26";
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(mx, my);
  g.lineTo(mx, my - 78);
  g.stroke();
  g.fillStyle = "#2c4d6e";
  g.beginPath();
  g.moveTo(mx + 1, my - 76);
  g.quadraticCurveTo(mx + 14, my - 80, mx + 26, my - 72);
  g.lineTo(mx + 18, my - 67);
  g.lineTo(mx + 26, my - 62);
  g.quadraticCurveTo(mx + 14, my - 66, mx + 1, my - 62);
  g.closePath();
  g.fill();
  anchorIcon(g, mx + 10, my - 69, 0.5, "#f2e6c0");
  lantern(g, mx - 8, my - 58, 0.9, true);
  g.strokeStyle = "#3a2c1c";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(mx, my - 60);
  g.lineTo(mx - 8, my - 58);
  g.stroke();
  // кнехты и бухты каната вдоль настила, бочка
  for (const [dx, dy] of [[-56, 22], [-36, 32], [40, 30]] as const) {
    g.fillStyle = "#3d3a38";
    g.beginPath();
    g.ellipse(o.cx + dx, o.by + dy, 4.4, 2.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(o.cx + dx - 3, o.by + dy - 9, 6, 9);
    g.fillStyle = "#58534f";
    g.beginPath();
    g.ellipse(o.cx + dx, o.by + dy - 9, 5.6, 2.6, 0, 0, Math.PI * 2);
    g.fill();
  }
  rope(g, o.cx - 20, o.by + 40, 8);
  barrel(g, o.cx + 22, o.by + 36, 0.8, "#7a5632");
  crate(g, o.cx - 62, o.by + 36, 0.8, "#b98a54");
  return done(cv, anchor.ax, anchor.ay);
}

/** Огни зданий бухты ночью: [dx, dy, r, a] от якоря спрайта (в px спрайта до зума). */
export const SHIPYARD_LIGHTS: readonly [number, number, number, number][] = [
  [-6, -22, 52, 0.55],
  [64, -34, 44, 0.5],
  [30, -64, 34, 0.35],
];
export const SHIPSTORE_LIGHTS: readonly [number, number, number, number][] = [
  [38, -22, 44, 0.5],
  [-4, -26, 30, 0.3],
];
export const BIGPIER_LIGHTS: readonly [number, number, number, number][] = [
  [-4, -18, 46, 0.45],
  [44, -64, 52, 0.7],
];

export function bayLights(type: "shipyard" | "shipstore" | "bigpier") {
  return type === "shipyard" ? SHIPYARD_LIGHTS : type === "shipstore" ? SHIPSTORE_LIGHTS : BIGPIER_LIGHTS;
}

/**
 * Живые детали бухты поверх спрайтов: штабели у верфи растут с готовой продукцией, груз у склада - с содержимым;
 * верфь «развивается»: чем больше сдано материалов, тем выше леса и ярче остов на стапеле. Только простые заливки, без градиентов.
 */
export function drawBayLive(c: CanvasRenderingContext2D, type: "shipyard" | "shipstore" | "bigpier", X: number, Y: number, z: number, now: number, world: KingdomWorld) {
  if (type === "bigpier") {
    // вымпел колышется
    const mx = X + 38 * z;
    const my = Y - 74 * z;
    c.fillStyle = "#e8d9a6";
    const w = Math.sin(now / 420) * 2 * z;
    c.fillRect(mx, my + w * 0.2, 1.6 * z, 1.6 * z);
    return;
  }
  const y = world.yard;
  if (type === "shipyard") {
    const n = y.ready[0] + y.ready[1] + y.ready[2] + y.ready[3];
    const rows = Math.min(6, Math.ceil(n / 4));
    for (let i = 0; i < rows; i++) {
      c.fillStyle = i % 2 ? "#d7b078" : "#c89c62";
      c.fillRect(X + 78 * z, Y + (22 - i * 4.4) * z, 26 * z, 3.4 * z);
    }
    const heap = Math.min(4, Math.ceil(y.ready[1] / 6));
    for (let i = 0; i < heap; i++) {
      c.fillStyle = "#6a6e78";
      c.beginPath();
      c.arc(X + (92 + i * 3) * z, Y + (30 + (i % 2) * 2) * z, 2.4 * z, 0, Math.PI * 2);
      c.fill();
    }
    return;
  }
  const tot = y.depot[0] + y.depot[1] + y.depot[2] + y.depot[3];
  const boxes = Math.min(5, Math.ceil(tot / 40));
  for (let i = 0; i < boxes; i++) {
    c.fillStyle = i % 2 ? "#b98a54" : "#a87d4a";
    c.fillRect(X + (-18 + i * 11) * z, Y + (58 - (i % 2) * 8) * z, 10 * z, 9 * z);
    c.strokeStyle = "rgba(50,30,14,0.55)";
    c.lineWidth = Math.max(0.5, z);
    c.strokeRect(X + (-18 + i * 11) * z, Y + (58 - (i % 2) * 8) * z, 10 * z, 9 * z);
  }
}

/** Инструмент корабела: молот при работе (act 1), доска на плече при переноске (act 2). */
export function drawShipwrightProp(c: CanvasRenderingContext2D, X: number, Y: number, z: number, act: number, now: number, id: number) {
  if (X < -60 || Y < -60 || X > 9999) return;
  // синий колпак корабела: отличает бригаду от остальных жителей
  c.fillStyle = "#2c4d6e";
  c.beginPath();
  c.ellipse(X + 1 * z, Y - 19 * z, 7 * z, 3.6 * z, 0, Math.PI, Math.PI * 2);
  c.fill();
  c.fillStyle = "#e8d9a6";
  c.fillRect(X - 6 * z, Y - 19.4 * z, 14 * z, 1.4 * z);
  if (act === 1) {
    const sw = Math.sin(now / 150 + id * 1.7);
    c.strokeStyle = "#6b4a2a";
    c.lineWidth = 1.8 * z;
    c.lineCap = "round";
    const hx = X + (7 + sw * 2) * z;
    const hy = Y - (16 - sw * 5) * z;
    c.beginPath();
    c.moveTo(X + 4 * z, Y - 12 * z);
    c.lineTo(hx, hy);
    c.stroke();
    c.fillStyle = "#4b4f58";
    c.fillRect(hx - 2.4 * z, hy - 2 * z, 5 * z, 3 * z);
    if (sw > 0.9) {
      c.fillStyle = "#ffe9a8";
      c.fillRect(hx + 3 * z, hy + 2 * z, 1.6 * z, 1.6 * z);
    }
    c.lineCap = "butt";
  } else if (act === 2) {
    c.fillStyle = "#cfa86e";
    c.fillRect(X - 9 * z, Y - 22 * z, 17 * z, 3.4 * z);
    c.fillStyle = "#b58a52";
    c.fillRect(X - 9 * z, Y - 19 * z, 17 * z, 1.6 * z);
  }
}
