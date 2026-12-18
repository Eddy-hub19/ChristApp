import {
  contactShadow, cornerPost, doorOn, eaveShadow, faceL, faceR, gableRoof, lantern, masonry, planks, poly, quad, wall, windowOn,
  frame, done, onSlope, rel, type BuildingDef, type BuildingFx, type Ctx, type Face, type Geo, type Pt,
} from "./kingdomBuild";
import { crossedSwords, brazier, merlons, platform, pole, pyramidRoof, quoins, shield, slit, archDoor, band, stoneBlock, rack, dummy, banner, ST } from "./kingdomBuildingsMilKit";
import type { Sprite } from "./kingdomSprites";

/**
 * Военные здания: казарма, сторожевая башня, замок. Три уровня у каждого: больше камня, зубцы, ворота, знамёна.
 * Рисуется один раз; точки эффектов запоминаются во время draw и отдаются через fx.
 */

const fxStore = new Map<string, BuildingFx>();
let cur: BuildingFx = {};
const start = () => {
  cur = {};
};
const save = (key: string) => {
  fxStore.set(key, cur);
};
const addTo = <K extends "windows" | "lamps" | "fire" | "smoke" | "flags">(k: K, v: NonNullable<BuildingFx[K]>[number]) => {
  ((cur[k] ??= [] as never) as unknown[]).push(v);
};

/* ===================== КАЗАРМА ===================== */

function drawBarracks(lv: number): Sprite {
  const h = lv === 1 ? 40 : lv === 2 ? 44 : 46;
  const { cv, g, geo: g0, anchor } = frame(64, 32, h, lv === 3 ? 34 : 30, lv === 3 ? 20 : 22, 16);
  const geo: Geo = { ...g0, h };
  const { cx, by, a, b } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  const rl = (p: Pt) => rel(anchor, p);
  start();
  contactShadow(g, geo, 1.1);

  if (lv === 1) {
    // каменный цоколь и светлая штукатурка с тёмным фахверком
    const foot = 15;
    wall(g, L, geo, "#e9dcc0", "#cdb98f");
    wall(g, R, geo, "#c7b48b", "#a99468");
    for (const [f, c0, c1] of [[L, "#b3b8c1", "#969ca7"], [R, "#8f95a1", "#767c89"]] as const) {
      const grd = g.createLinearGradient(0, f(0.5, foot)[1], 0, f(0.5, 0)[1]);
      grd.addColorStop(0, c0);
      grd.addColorStop(1, c1);
      g.fillStyle = grd;
      quad(g, f, 0, 1, 0, foot);
      g.fill();
      masonry(g, f, 0, 1, 0, foot, 5, 8, 7);
    }
    const tim = "#6a4426";
    g.strokeStyle = tim;
    g.lineWidth = 2.6;
    for (const [f, us] of [[L, [0.04, 0.36, 0.66, 0.96]], [R, [0.04, 0.5, 0.96]]] as const) {
      for (const u of us) {
        g.beginPath();
        g.moveTo(...f(u, foot));
        g.lineTo(...f(u, h));
        g.stroke();
      }
      g.beginPath();
      g.moveTo(...f(0, foot + 1));
      g.lineTo(...f(1, foot + 1));
      g.moveTo(...f(0, h - 2));
      g.lineTo(...f(1, h - 2));
      g.stroke();
    }
    // подкосы
    g.lineWidth = 2;
    for (const u of [0.36, 0.66]) {
      g.beginPath();
      g.moveTo(...L(u, foot + 1));
      g.lineTo(...L(u - 0.12, foot + 12));
      g.moveTo(...L(u, h - 2));
      g.lineTo(...L(u + 0.12, h - 13));
      g.stroke();
    }
  } else {
    stoneBlock(g, geo, ST, 6.4, 9, 11);
    quoins(g, geo, 6.4);
    if (lv === 2) {
      // тёмные деревянные балки под крышей и над воротами
      g.fillStyle = "#5b3b22";
      for (const f of [L, R]) {
        quad(g, f, 0, 1, h - 5, h - 1);
        g.fill();
      }
      g.fillStyle = "rgba(255,225,170,0.2)";
      for (const f of [L, R]) {
        quad(g, f, 0, 1, h - 2.2, h - 1.2);
        g.fill();
      }
    }
  }
  eaveShadow(g, L, geo, 8, 0.34);
  eaveShadow(g, R, geo, 8, 0.28);

  // щиты на левой (длинной) стене
  const shCols = lv === 1 ? ["#3d6aa8"] : lv === 2 ? ["#3d6aa8", "#b8403a", "#3d6aa8"] : ["#b8403a", "#3d6aa8", "#b8403a", "#3d6aa8"];
  shCols.forEach((c, i) => {
    const u = shCols.length === 1 ? 0.5 : 0.2 + (0.6 * i) / (shCols.length - 1);
    shield(g, L, u, lv === 1 ? 29 : 28, 0.055, 7, c);
  });
  // бойница и окно с огнём изнутри
  if (lv === 1) {
    windowOn(g, L, 0.2, 0.32, 20, 33, { frame: "#5a3a20", mullion: true });
    addTo("windows", { dx: rl(L(0.26, 26.5))[0], dy: rl(L(0.26, 26.5))[1], face: "L", w: 6, h: 11 });
    windowOn(g, L, 0.68, 0.8, 20, 33, { frame: "#5a3a20", mullion: true });
    addTo("windows", { dx: rl(L(0.74, 26.5))[0], dy: rl(L(0.74, 26.5))[1], face: "L", w: 6, h: 11 });
  } else {
    for (const u of lv === 2 ? [0.1, 0.9] : [0.08, 0.92]) slit(g, L, u, 24, 0.018, 12);
    for (const u of [0.1]) slit(g, R, u + 0.74, 26, 0.02, 11);
  }

  // ворота на правой стене
  const du0 = 0.26;
  const du1 = 0.6;
  if (lv === 1) {
    doorOn(g, R, du0, du1, 27, { wood: "#7a4f2a", frame: "#4a2f18", strap: "#3e4350" });
  } else {
    archDoor(g, R, du0, du1, lv === 2 ? 22 : 24, lv === 2 ? 6 : 8, { wood: "#6b4526", frame: lv === 3 ? "#c9ccd4" : "#8e94a0", iron: "#3e4350", portcullis: false });
  }
  // фонари у ворот
  for (const u of lv === 1 ? [0.66] : [0.2, 0.66]) {
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.5;
    const [lx, ly] = R(u, lv === 1 ? 30 : 32);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 1, ly - 3);
    g.stroke();
    lantern(g, lx + 1, ly - 2, 0.7);
    addTo("lamps", { dx: rl([lx + 1, ly + 2])[0], dy: rl([lx + 1, ly + 2])[1] });
  }

  // реквизит слева: стойка с оружием; справа: манекен (проходы перед воротами свободны)
  rack(g, cx - 82, by + 14, 1);
  if (lv >= 2) rack(g, cx - 50, by + 31, 0.9);
  dummy(g, cx + a + 6, by + 22, 1);

  if (lv === 3) {
    // плоская кровля с зубцами и центральным домом-надстройкой под черепицей
    platform(g, geo, h, 3.4, ST);
    const g2: Geo = { cx, by: by - h, a: a * 0.56, b: b * 0.56, h: 14 };
    const L2 = faceL(g2);
    const R2 = faceR(g2);
    wall(g, L2, g2, ST.l[0], ST.l[1]);
    wall(g, R2, g2, ST.r[0], ST.r[1]);
    masonry(g, L2, 0, 1, 0, 14, 5, 5, 5);
    masonry(g, R2, 0, 1, 0, 14, 5, 5, 6, "rgba(25,28,36,0.42)", "rgba(255,255,255,0.05)");
    windowOn(g, L2, 0.4, 0.6, 4, 11, { frame: "#5a3a20", mullion: true, glow: true });
    addTo("windows", { dx: rl(L2(0.5, 7.5))[0], dy: rl(L2(0.5, 7.5))[1], face: "L", w: 6, h: 8 });
    eaveShadow(g, L2, g2, 5, 0.3);
    eaveShadow(g, R2, g2, 5, 0.26);
    gableRoof(g, g2, { r: 19, light: "#c9473a", dark: "#8f2f2a", trim: "#4a2a1a", courses: 4, scallop: true, over: 0.14, gableOver: 0.08 }, (tri) => {
      g.fillStyle = ST.r[0];
      poly(g, tri);
      g.fill();
      masonry(g, R2, 0, 1, 14, 34, 5, 4, 8);
    });
    // знамёна на двух углах кровли
    for (const [px, py] of [[cx - a * 0.88, by - h + b * 0.04], [cx + a * 0.9, by - h + b * 0.02]] as Pt[]) {
      const top = pole(g, px, py + 3, 34);
      addTo("flags", { dx: rl(top)[0], dy: rl(top)[1], color: px < cx ? "#c8301f" : "#2f64b8", len: 22 });
    }
    merlons(g, "L", [cx - a, by - h], a, 6, 8, 3.4, ST, false);
    merlons(g, "R", [cx, by + b - h], a, 6, 8, 3.4, ST, false);
    // жаровни у входа
    brazier(g, cx + a * 0.7, by + b * 0.62, 0.9);
  } else {
    const rc = lv === 1 ? { light: "#cf5446", dark: "#a3382f", trim: "#5a3220" } : { light: "#c0463c", dark: "#8f2f2a", trim: "#4a2a1a" };
    const roof = gableRoof(g, geo, { r: 30, ...rc, courses: lv === 1 ? 5 : 6, scallop: lv === 2, over: 0.14, gableOver: 0.07 }, (tri) => {
      const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
      grd.addColorStop(0, lv === 1 ? "#c7b48b" : ST.r[0]);
      grd.addColorStop(1, lv === 1 ? "#a99468" : ST.r[1]);
      g.fillStyle = grd;
      poly(g, tri);
      g.fill();
      g.save();
      poly(g, tri);
      g.clip();
      if (lv === 1) {
        g.strokeStyle = "rgba(55,32,14,0.3)";
        g.lineWidth = 1;
        for (let i = 1; i < 9; i++) {
          g.beginPath();
          g.moveTo(...R(i / 9, h - 1));
          g.lineTo(...R(i / 9, h + 30));
          g.stroke();
        }
      } else {
        masonry(g, R, 0, 1, h - 1, h + 30, 5.6, 8, 9);
      }
      g.restore();
      // щит со скрещёнными мечами на фронтоне
      crossedSwords(g, R, 0.5, h + 9, lv === 1 ? 0.9 : 1.05);
    });
    // знамя на коньке
    const [qx, qy] = roof.ridge[0];
    const top = pole(g, qx + 7, qy + 3, 24);
    addTo("flags", { dx: rl(top)[0], dy: rl(top)[1], color: "#c8301f", len: 20 });
    if (lv === 2) {
      const [q2x, q2y] = roof.ridge[1];
      const t2 = pole(g, q2x - 7, q2y + 3, 24);
      addTo("flags", { dx: rl(t2)[0], dy: rl(t2)[1], color: "#2f64b8", len: 20 });
    }
    // труба над кухней
    if (lv >= 2) {
      const [px, py] = onSlope(roof, 0.3, 0.45);
      g.fillStyle = "#a39c8c";
      poly(g, [[px - 5, py - 2], [px, py + 1], [px, py - 15], [px - 5, py - 17.5]]);
      g.fill();
      g.fillStyle = "#847d6e";
      poly(g, [[px, py + 1], [px + 5, py - 2], [px + 5, py - 17.5], [px, py - 15]]);
      g.fill();
      g.fillStyle = "#4a4f59";
      poly(g, [[px - 6, py - 17.5], [px, py - 14.5], [px + 6, py - 17.5], [px, py - 20.5]]);
      g.fill();
      addTo("smoke", { dx: rl([px, py - 21])[0], dy: rl([px, py - 21])[1] });
    }
  }
  return done(cv, anchor.ax, anchor.ay);
}

/* ===================== БАШНЯ ===================== */

function drawTower(lv: number): Sprite {
  const H = lv === 1 ? 46 : lv === 2 ? 80 : 94;
  const { cv, g, geo: g0, anchor } = frame(34, 17, H, lv === 1 ? 26 : 0, lv === 1 ? 26 : 40, 8);
  const geo: Geo = { ...g0, h: H };
  const { cx, by, a, b } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  const rl = (p: Pt) => rel(anchor, p);
  start();
  contactShadow(g, geo, 1.15);

  if (lv === 1) {
    // низкий сторожевой пост: каменный низ, деревянный верх, крыша
    const foot = 22;
    wall(g, L, geo, "#b3b8c1", "#8e94a0");
    wall(g, R, geo, "#8f95a1", "#6f7581");
    masonry(g, L, 0, 1, 0, foot, 5.5, 5, 21);
    masonry(g, R, 0, 1, 0, foot, 5.5, 5, 22, "rgba(25,28,36,0.42)", "rgba(255,255,255,0.05)");
    for (const [f, c0, c1] of [[L, "#a07548", "#7d5834"], [R, "#7f5a36", "#62442a"]] as const) {
      const grd = g.createLinearGradient(0, f(0.5, H)[1], 0, f(0.5, foot)[1]);
      grd.addColorStop(0, c0);
      grd.addColorStop(1, c1);
      g.fillStyle = grd;
      quad(g, f, 0, 1, foot, H);
      g.fill();
      planks(g, f, 0, 1, foot, H, 6, 31, "rgba(30,14,6,0.4)", "rgba(255,225,170,0.12)");
      g.fillStyle = "rgba(25,12,6,0.4)";
      quad(g, f, 0, 1, foot - 1, foot + 1.2);
      g.fill();
    }
    quoins(g, geo, 5.5, foot);
    for (const [f, u] of [[L, 0], [L, 1], [R, 1]] as const) cornerPost(g, f, u, foot, H, 3, "#5a3a20");
    eaveShadow(g, L, geo, 8, 0.34);
    eaveShadow(g, R, geo, 8, 0.28);
    windowOn(g, L, 0.34, 0.62, 28, 39, { frame: "#4a2f18", mullion: false, glow: false });
    addTo("windows", { dx: rl(L(0.48, 33.5))[0], dy: rl(L(0.48, 33.5))[1], face: "L", w: 8, h: 9 });
    doorOn(g, R, 0.28, 0.6, 18, { wood: "#6b4526", frame: "#4a2f18", strap: "#3e4350" });
    // факел у двери
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.4;
    const [lx, ly] = R(0.7, 22);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 1, ly - 3);
    g.stroke();
    lantern(g, lx + 1, ly - 2, 0.6);
    addTo("lamps", { dx: rl([lx + 1, ly + 1])[0], dy: rl([lx + 1, ly + 1])[1] });
    // штабель стрел/бочка у входа слева
    const roof = gableRoof(g, geo, { r: 26, light: "#5f8cc2", dark: "#3f6aa0", trim: "#3a2a20", courses: 4, over: 0.18, gableOver: 0.1 }, (tri) => {
      const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
      grd.addColorStop(0, "#8a6038");
      grd.addColorStop(1, "#62442a");
      g.fillStyle = grd;
      poly(g, tri);
      g.fill();
      g.save();
      poly(g, tri);
      g.clip();
      g.strokeStyle = "rgba(30,14,6,0.32)";
      g.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        g.beginPath();
        g.moveTo(...R(i / 6, H - 1));
        g.lineTo(...R(i / 6, H + 26));
        g.stroke();
      }
      g.restore();
    });
    const [qx, qy] = roof.ridge[0];
    const top = pole(g, qx + 5, qy + 2, 24);
    addTo("flags", { dx: rl(top)[0], dy: rl(top)[1], color: "#2f64b8", len: 17 });
    return done(cv, anchor.ax, anchor.ay);
  }

  // уровни 2 и 3: каменная башня
  const plinth = lv === 2 ? 8 : 12;
  const shaft = lv === 3 ? H - 12 : H;
  const geoS: Geo = { ...geo, h: shaft };
  stoneBlock(g, geoS, lv === 3 ? ST3 : ST, 6.2, 5, 31);
  quoins(g, geoS, 6.2);
  // скошенный цоколь: тёмнее, выступает
  const gp: Geo = { ...geo, a: a + 2.2, b: b + 1.1, h: plinth };
  const Lp = faceL(gp);
  const Rp = faceR(gp);
  wall(g, Lp, gp, "#9ea4af", "#80869a");
  wall(g, Rp, gp, "#7d8390", "#626878");
  masonry(g, Lp, 0, 1, 0, plinth, 5.5, 6, 41);
  masonry(g, Rp, 0, 1, 0, plinth, 5.5, 6, 42, "rgba(25,28,36,0.42)", "rgba(255,255,255,0.05)");
  g.fillStyle = "rgba(255,255,255,0.22)";
  quad(g, Lp, 0, 1, plinth - 1.2, plinth);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.12)";
  quad(g, Rp, 0, 1, plinth - 1.2, plinth);
  g.fill();

  // пояс-карниз
  const bz = lv === 2 ? H - 24 : H - 36;
  for (const [f, c] of [[L, "rgba(240,244,250,0.5)"], [R, "rgba(200,206,216,0.35)"]] as const) {
    g.fillStyle = "rgba(25,28,36,0.28)";
    quad(g, f, 0, 1, bz - 3, bz);
    g.fill();
    g.fillStyle = c;
    quad(g, f, 0, 1, bz, bz + 1.4);
    g.fill();
  }
  if (lv === 3) {
    // синяя полоса с золотым кантом под галереей
    for (const [f, c0] of [[L, "#3f6fb8"], [R, "#2f5594"]] as const) {
      g.fillStyle = c0;
      quad(g, f, 0, 1, shaft - 10, shaft - 3);
      g.fill();
      g.fillStyle = "#e8bd4a";
      quad(g, f, 0, 1, shaft - 3, shaft - 1.6);
      g.fill();
      quad(g, f, 0, 1, shaft - 10.2, shaft - 9);
      g.fill();
    }
  }
  eaveShadow(g, L, geoS, 6, 0.3);
  eaveShadow(g, R, geoS, 6, 0.26);

  // бойницы и окно
  slit(g, L, 0.3, lv === 2 ? 40 : 44, 0.03, 15);
  slit(g, L, 0.72, lv === 2 ? 40 : 44, 0.03, 15);
  slit(g, R, 0.5, lv === 2 ? 48 : 52, 0.04, 14);
  windowOn(g, L, 0.44, 0.58, lv === 2 ? H - 20 : H - 31, lv === 2 ? H - 10 : H - 20, { frame: "#3a3f48", mullion: false, glow: true });
  const wy = lv === 2 ? H - 15 : H - 25.5;
  addTo("windows", { dx: rl(L(0.51, wy))[0], dy: rl(L(0.51, wy))[1], face: "L", w: 5, h: 9 });
  // дверь-арка на правой стене
  archDoor(g, R, 0.3, 0.62, lv === 2 ? 14 : 15, 5.5, { wood: "#6b4526", frame: "#8e94a0", iron: "#3e4350", portcullis: false });
  const [lx, ly] = R(0.7, 24);
  g.strokeStyle = "#3a2c1c";
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(lx, ly);
  g.lineTo(lx + 1, ly - 3);
  g.stroke();
  lantern(g, lx + 1, ly - 2, 0.62);
  addTo("lamps", { dx: rl([lx + 1, ly + 1])[0], dy: rl([lx + 1, ly + 1])[1] });

  if (lv === 3) {
    // нависающая галерея с машикулями
    const g2: Geo = { ...geo, a: a + 5, b: b + 2.5, h: H };
    const L2 = faceL(g2);
    const R2 = faceR(g2);
    band(g, L2, shaft - 1, H, "#c4c9d2", "#a3a9b4");
    band(g, R2, shaft - 1, H, "#9ba1ad", "#7d8390");
    masonry(g, L2, 0, 1, shaft - 1, H, 5.5, 7, 51);
    masonry(g, R2, 0, 1, shaft - 1, H, 5.5, 7, 52, "rgba(25,28,36,0.42)", "rgba(255,255,255,0.05)");
    // консоли под галереей
    g.fillStyle = "#8d93a0";
    for (const [f, k] of [[L2, 1], [R2, 0.8]] as const) {
      for (let i = 0; i < 7; i++) {
        const u = (i + 0.5) / 7;
        poly(g, [f(u - 0.03, shaft), f(u + 0.03, shaft), f(u + 0.015, shaft - 5 * k), f(u - 0.015, shaft - 5 * k)]);
        g.fill();
      }
    }
    platform(g, g2, H, 3.6, ST);
    // жаровня и знамя на площадке
    const [bx, bby] = [cx - 2, by - H - 1];
    brazier(g, bx, bby, 0.85);
    addTo("fire", { dx: rl([bx, bby - 17])[0], dy: rl([bx, bby - 17])[1], r: 22 });
    const top = pole(g, cx + a * 0.52, by - H - b * 0.6, 36);
    addTo("flags", { dx: rl(top)[0], dy: rl(top)[1], color: "#2f64b8", len: 20 });
    merlons(g, "L", [cx - g2.a, by - H], g2.a, 4, 8, 3.6, ST, false);
    merlons(g, "R", [cx, by + g2.b - H], g2.a, 4, 8, 3.6, ST, false);
  } else {
    platform(g, geo, H, 3.4, ST);
    const top = pole(g, cx + a * 0.1, by - H - b * 0.64, 30);
    addTo("flags", { dx: rl(top)[0], dy: rl(top)[1], color: "#c8301f", len: 18 });
    merlons(g, "L", [cx - a, by - H], a, 3, 8, 3.4, ST, false);
    merlons(g, "R", [cx, by + b - H], a, 3, 8, 3.4, ST, false);
  }
  return done(cv, anchor.ax, anchor.ay);
}

const ST3 = { ...ST, l: ["#d3c8b4", "#b4a88f"], r: ["#a99d86", "#8b8068"] } as typeof ST;

/* ===================== ЗАМОК ===================== */

interface CT {
  lv: number;
  h: number;
}

/** Угловая башня замка: каменный четырёхгранник; на низких уровнях с пирамидальной крышей, выше - с зубцами. */
function castleTower(g: Ctx, tx: number, ty: number, ct: CT, anchor: { ax: number; ay: number }, flagCol: string) {
  const o: Geo = { cx: tx, by: ty, a: 21, b: 10.5, h: ct.h };
  const L = faceL(o);
  const R = faceR(o);
  const rl = (p: Pt) => rel(anchor, p);
  g.fillStyle = "rgba(25,35,20,0.22)";
  g.beginPath();
  g.ellipse(tx, ty + 4, 26, 11, 0, 0, Math.PI * 2);
  g.fill();
  stoneBlock(g, o, ct.lv === 3 ? ST3 : ST, 6, 4, 61 + Math.round(tx));
  quoins(g, o, 6);
  // цоколь
  const op: Geo = { ...o, a: 23, b: 11.5, h: 6 };
  const Lp = faceL(op);
  const Rp = faceR(op);
  wall(g, Lp, op, "#9ea4af", "#80869a");
  wall(g, Rp, op, "#7d8390", "#626878");
  g.fillStyle = "rgba(255,255,255,0.2)";
  quad(g, Lp, 0, 1, 5, 6);
  g.fill();
  eaveShadow(g, L, o, 6, 0.32);
  eaveShadow(g, R, o, 6, 0.26);
  slit(g, L, 0.5, ct.h * 0.56, 0.06, 13);
  slit(g, R, 0.5, ct.h * 0.5, 0.06, 12);
  if (ct.lv >= 2) {
    g.fillStyle = ct.lv === 3 ? "#3f6fb8" : "#a3a9b4";
    quad(g, L, 0, 1, ct.h - 12, ct.h - 8);
    g.fill();
    g.fillStyle = ct.lv === 3 ? "#2f5594" : "#83899a";
    quad(g, R, 0, 1, ct.h - 12, ct.h - 8);
    g.fill();
    if (ct.lv === 3) {
      g.fillStyle = "#e8bd4a";
      quad(g, L, 0, 1, ct.h - 8, ct.h - 6.8);
      g.fill();
      quad(g, R, 0, 1, ct.h - 8, ct.h - 6.8);
      g.fill();
    }
  }
  if (ct.lv >= 2) {
    let top: Geo = o;
    if (ct.lv === 3) {
      // нависающая галерея с консолями
      top = { ...o, a: 24, b: 12 };
      const L2 = faceL(top);
      const R2 = faceR(top);
      band(g, L2, ct.h - 11, ct.h, "#d3c8b4", "#b4a88f");
      band(g, R2, ct.h - 11, ct.h, "#a99d86", "#8b8068");
      masonry(g, L2, 0, 1, ct.h - 11, ct.h, 5.5, 5, 55);
      masonry(g, R2, 0, 1, ct.h - 11, ct.h, 5.5, 5, 56, "rgba(25,28,36,0.42)", "rgba(255,255,255,0.05)");
      g.fillStyle = "#e8bd4a";
      quad(g, L2, 0, 1, ct.h - 12, ct.h - 10.8);
      g.fill();
      quad(g, R2, 0, 1, ct.h - 12, ct.h - 10.8);
      g.fill();
    }
    platform(g, top, ct.h, 3.2, ST);
    const tp = pole(g, tx + 2, ty - ct.h - 2, ct.lv === 3 ? 30 : 24);
    merlons(g, "L", [tx - top.a, ty - ct.h], top.a, 3, 7, 3.2, ST, false);
    merlons(g, "R", [tx, ty + top.b - ct.h], top.a, 3, 7, 3.2, ST, false);
    return { dx: rl(tp)[0], dy: rl(tp)[1], color: flagCol, len: ct.lv === 3 ? 18 : 15 };
  }
  const top = pyramidRoof(g, o, ct.h, 24, "#5f8cc2", "#3f6aa0", "#3a2a20", 0.2, 5);
  const fp = pole(g, top[0], top[1] + 1, 14);
  return { dx: rl(fp)[0], dy: rl(fp)[1], color: flagCol, len: 14 };
}

function drawCastle(lv: number): Sprite {
  const WH = lv === 1 ? 30 : lv === 2 ? 36 : 40;
  const TH = lv === 1 ? 52 : lv === 2 ? 62 : 72;
  const KH = lv === 1 ? 58 : lv === 2 ? 70 : 82;
  const top0 = lv === 1 ? 120 : lv === 2 ? 130 : 150;
  const { cv, g, geo: g0, anchor } = frame(100, 50, top0 - 52, 0, 0, 0);
  const geo: Geo = { ...g0, h: WH };
  const { cx, by } = geo;
  const rl = (p: Pt) => rel(anchor, p);
  start();
  const A = 82;
  const B = 41;
  contactShadow(g, geo, 1.12);
  const cw: Geo = { cx, by, a: A, b: B, h: WH };
  const L = faceL(cw);
  const R = faceR(cw);
  const flagCols = ["#c8301f", "#2f64b8", "#e8bd4a", "#c8301f"];
  const ct: CT = { lv, h: TH };

  // задняя башня
  const flags: BuildingFx["flags"] = [];
  const fb = castleTower(g, cx, by - B, ct, anchor, flagCols[0]);
  if (fb) flags.push(fb);

  // стены двора (сплошной блок: над ним видны зубцы и верх донжона)
  stoneBlock(g, cw, ST, 6.4, 12, 71);
  quoins(g, cw, 6.4);
  const op: Geo = { ...cw, a: A + 2, b: B + 1, h: 6 };
  const Lp = faceL(op);
  const Rp = faceR(op);
  wall(g, Lp, op, "#9ea4af", "#80869a");
  wall(g, Rp, op, "#7d8390", "#626878");
  g.fillStyle = "rgba(255,255,255,0.2)";
  quad(g, Lp, 0, 1, 5, 6);
  g.fill();
  eaveShadow(g, L, cw, 6, 0.3);
  eaveShadow(g, R, cw, 6, 0.26);
  platform(g, cw, WH, 3.6, ST);

  // донжон
  const kp: Geo = { cx, by, a: 48, b: 24, h: KH };
  const KL = faceL(kp);
  const KR = faceR(kp);
  stoneBlock(g, kp, lv === 3 ? ST3 : ST, 6.4, 7, 81);
  quoins(g, kp, 6.4);
  eaveShadow(g, KL, kp, 6, 0.28);
  eaveShadow(g, KR, kp, 6, 0.24);
  // окна донжона
  const wz0 = WH + 7;
  for (const [f, us, face] of [[KL, [0.22, 0.62], "L"], [KR, [0.3, 0.66], "R"]] as const) {
    for (const u of us) {
      windowOn(g, f, u, u + 0.12, wz0, wz0 + 12, { frame: "#3a3f48", mullion: true, glow: false, shutters: lv >= 2 ? "#3f6fb8" : undefined });
      // свет ночью только в части окон: экономно и без пересвета
      if ((face === "L" && (u < 0.4 || lv >= 2)) || (face === "R" && u > 0.5)) addTo("windows", { dx: rl(f(u + 0.06, wz0 + 6))[0], dy: rl(f(u + 0.06, wz0 + 6))[1], face, w: 6, h: 11 });
    }
  }
  if (lv === 3) {
    // второй ярус окон донжона
    windowOn(g, KL, 0.4, 0.52, KH - 18, KH - 8, { frame: "#e8bd4a", mullion: true, glow: false });
  }
  let kTop: Pt;
  if (lv === 1) {
    const rf = gableRoof(g, kp, { r: 28, light: "#5f8cc2", dark: "#3f6aa0", trim: "#3a2a20", courses: 5, over: 0.14, gableOver: 0.08 }, (tri) => {
      g.fillStyle = ST.r[0];
      poly(g, tri);
      g.fill();
      masonry(g, KR, 0, 1, KH - 1, KH + 28, 6, 5, 9);
    });
    kTop = rf.ridge[0];
    // сначала скат, потом флаг (он сзади над коньком)
    const fp = pole(g, kTop[0] + 6, kTop[1] + 2, 24);
    flags.push({ dx: rl(fp)[0], dy: rl(fp)[1], color: "#c8301f", len: 20 });
  } else if (lv === 2) {
    const rf = gableRoof(g, kp, { r: 32, light: "#4f7fc0", dark: "#2f5594", trim: "#e8bd4a", courses: 6, scallop: true, over: 0.14, gableOver: 0.08 }, (tri) => {
      g.fillStyle = ST.r[0];
      poly(g, tri);
      g.fill();
      masonry(g, KR, 0, 1, KH - 1, KH + 32, 6, 5, 9);
      crossedSwords(g, KR, 0.5, KH + 8, 1.15);
    });
    kTop = rf.ridge[0];
    const fp = pole(g, kTop[0] + 6, kTop[1] + 2, 26);
    flags.push({ dx: rl(fp)[0], dy: rl(fp)[1], color: "#c8301f", len: 22 });
    const fp2 = pole(g, rf.ridge[1][0] - 6, rf.ridge[1][1] + 2, 26);
    flags.push({ dx: rl(fp2)[0], dy: rl(fp2)[1], color: "#2f64b8", len: 22 });
  } else {
    // грандиозный донжон: нависающий зубчатый верх и высокая пирамидальная крыша
    const g2: Geo = { ...kp, a: 51, b: 25.5, h: KH };
    const L2 = faceL(g2);
    const R2 = faceR(g2);
    band(g, L2, KH - 10, KH, "#d3c8b4", "#b4a88f");
    band(g, R2, KH - 10, KH, "#a99d86", "#8b8068");
    masonry(g, L2, 0, 1, KH - 10, KH, 5, 8, 91);
    masonry(g, R2, 0, 1, KH - 10, KH, 5, 8, 92, "rgba(25,28,36,0.42)", "rgba(255,255,255,0.05)");
    g.fillStyle = "#e8bd4a";
    quad(g, L2, 0, 1, KH - 11.2, KH - 10);
    g.fill();
    quad(g, R2, 0, 1, KH - 11.2, KH - 10);
    g.fill();
    platform(g, g2, KH, 3.4, ST);
    const cp: Geo = { cx, by: by - KH, a: 24, b: 12, h: 10 };
    const CL = faceL(cp);
    const CR = faceR(cp);
    wall(g, CL, cp, ST3.l[0], ST3.l[1]);
    wall(g, CR, cp, ST3.r[0], ST3.r[1]);
    masonry(g, CL, 0, 1, 0, 10, 5, 4, 5);
    masonry(g, CR, 0, 1, 0, 10, 5, 4, 6, "rgba(25,28,36,0.42)", "rgba(255,255,255,0.05)");
    const tp = pyramidRoof(g, cp, 10, 26, "#4a7cc0", "#2f5594", "#e8bd4a", 0.2, 6);
    g.fillStyle = "#f2c94a";
    g.beginPath();
    g.arc(tp[0], tp[1] - 1, 2.8, 0, Math.PI * 2);
    g.fill();
    const fp = pole(g, tp[0], tp[1] + 1, 26);
    flags.push({ dx: rl(fp)[0], dy: rl(fp)[1], color: "#c8301f", len: 24 });
    merlons(g, "L", [cx - g2.a, by - KH], g2.a, 5, 8, 3.4, ST, false);
    merlons(g, "R", [cx, by + g2.b - KH], g2.a, 5, 8, 3.4, ST, false);
  }

  // зубцы стены и знамёна на ней
  merlons(g, "L", [cx - A, by - WH], A, 8, 8, 3.6, ST, false);
  merlons(g, "R", [cx, by + B - WH], A, 8, 8, 3.6, ST, false);

  // ворота на правой стене: между передней и правой башнями
  const gu0 = 0.36;
  const gu1 = 0.64;
  archDoor(g, R, gu0, gu1, 20, 8, { wood: "#6b4526", frame: lv === 3 ? "#d3c8b4" : "#b3b8c1", iron: "#3e4350", portcullis: lv >= 2, gold: lv === 3 });
  // знамёна на стене: вертикальные полотнища на левой стене
  const bn = lv === 1 ? [0.5] : lv === 2 ? [0.3, 0.7] : [0.22, 0.5, 0.78];
  bn.forEach((u, i) => banner(g, L, u, WH - 4, lv === 3 ? 22 : 18, i % 2 ? "#2f64b8" : "#c8301f", lv >= 2));
  // фонари у ворот
  for (const u of [0.31, 0.69]) {
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.5;
    const [lx, ly] = R(u, WH - 6);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 1, ly - 3);
    g.stroke();
    lantern(g, lx + 1, ly - 2, 0.75);
    addTo("lamps", { dx: rl([lx + 1, ly + 2])[0], dy: rl([lx + 1, ly + 2])[1] });
  }
  // бойницы стены
  for (const u of [0.15, 0.4, 0.62, 0.86]) slit(g, L, u, 12, 0.02, 12);

  // боковые и передняя башни (спереди)
  const fl = castleTower(g, cx - A, by, ct, anchor, flagCols[1]);
  const fr = castleTower(g, cx + A, by, ct, anchor, flagCols[2]);
  const ff = castleTower(g, cx, by + B, ct, anchor, flagCols[3]);
  for (const f of [fl, fr, ff]) if (f) flags.push(f);
  cur.flags = flags;
  return done(cv, anchor.ax, anchor.ay);
}

/* ===================== реестр ===================== */

const mk = (type: string, drawFn: (lv: number) => Sprite): BuildingDef => ({
  max: 3,
  draw: (l) => {
    const s = drawFn(l);
    save(`${type}:${l}`);
    return s;
  },
  fx: (l) => fxStore.get(`${type}:${l}`) ?? {},
});

export const MIL_DEFS: Record<string, BuildingDef> = {
  barracks: mk("barracks", drawBarracks),
  tower: mk("tower", drawTower),
  castle: mk("castle", drawCastle),
};

export type { Face };
