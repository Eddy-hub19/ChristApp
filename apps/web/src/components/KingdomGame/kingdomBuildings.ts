import {
  barrel, contactShadow, cornerPost, crate, doorOn, eaveShadow, faceL, faceR, gableRoof, lantern, makeCanvas, masonry, planks, poly, quad, sack, seeded,
  shade, stoneChimney, wall, windowOn, BSS, frame, done, onSlope, rel, type BuildingDef, type BuildingFx, type Ctx, type Geo, type Pt,
} from "./kingdomBuild";
import { FARM_DEFS } from "./kingdomBuildingsFarm";
import { MIL_DEFS } from "./kingdomBuildingsMil";
import { CIV_DEFS } from "./kingdomBuildingsCiv";
import type { Sprite } from "./kingdomSprites";

/**
 * Здания «Королевства» с видимыми уровнями. Размеры основы (a, b) и точка привязки те же, что у прежних спрайтов:
 * коллизии, зоны взаимодействия и сортировка по глубине не меняются. Каждый (тип, уровень) рисуется один раз и хранится в кэше модуля.
 */

export type LeveledType = "house" | "forge" | "storage";

/** Окно жилого дома относительно точки привязки спрайта (px спрайта до зума): сюда ставится ночное свечение. */
export const HOUSE_WINDOW = { dx: -31.2, dy: -25.1 };

const fxCache = new Map<string, BuildingFx>();
let curFx: BuildingFx = {};

const DEFS: Record<string, BuildingDef> = {
  house: { max: 3, draw: (l) => drawHouse(l) },
  forge: { max: 3, draw: (l) => drawForge(l) },
  storage: { max: 7, draw: (l) => drawStorage(l) },
  ...FARM_DEFS,
  ...MIL_DEFS,
  ...CIV_DEFS,
};

/** Типы, у которых есть уровневые спрайты из этого модуля. */
export const maxOf = (type: string): number => DEFS[type]?.max ?? 1;
export const hasLeveled = (type: string): boolean => type in DEFS;

const cache = new Map<string, Sprite>();

function lvOf(type: string, level: number) {
  const d = DEFS[type];
  return Math.min(d.max, Math.max(1, Math.floor(level) || 1));
}

/** Спрайт здания нужного уровня (уровень вне диапазона прижимается к границам). Рисуется один раз, дальше из кэша. */
export function leveledSprite(type: string, level: number): Sprite {
  const lv = lvOf(type, level);
  const key = `${type}:${lv}`;
  let s = cache.get(key);
  if (!s) {
    curFx = {};
    s = DEFS[type].draw(lv);
    fxCache.set(key, DEFS[type].fx ? DEFS[type].fx!(lv) : curFx);
    cache.set(key, s);
  }
  return s;
}

/** Точки живых эффектов (окна, огонь, дым, флаги) нужного уровня. */
export function buildingFx(type: string, level: number): BuildingFx {
  leveledSprite(type, level);
  return fxCache.get(`${type}:${lvOf(type, level)}`) ?? {};
}

export const houseSprite = (level = 1) => leveledSprite("house", level);
export const forgeSprite = (level = 1) => leveledSprite("forge", level);
export const storageSprite = (level = 1) => leveledSprite("storage", level);

export function clearBuildingCache() {
  cache.clear();
  fxCache.clear();
}

/* ===================== ЖИЛОЙ ДОМ ===================== */

function drawHouse(level: number): Sprite {
  const { cv, g, geo, anchor } = frame(60, 30, 44, 38, 10);
  const { cx, by, a, b, h } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  const lv = level;
  contactShadow(g, geo);

  // каменный фундамент (невысокий, только чтобы дом «сидел» на земле)
  const foot = lv >= 3 ? 7 : 4;
  // левая стена: светлая
  const wl = lv === 1 ? ["#e8c78f", "#cfa56c"] : lv === 2 ? ["#efd6a2", "#d6b27a"] : ["#f6e8cb", "#dfc898"];
  const wr = lv === 1 ? ["#c79a62", "#a87a48"] : lv === 2 ? ["#cfa66e", "#b08150"] : ["#e1cfa6", "#c4aa7c"];
  wall(g, L, geo, wl[0], wl[1]);
  wall(g, R, geo, wr[0], wr[1]);
  planks(g, L, 0, 1, foot, h, lv === 3 ? 6.5 : 7, 11);
  planks(g, R, 0, 1, foot, h, lv === 3 ? 6.5 : 7, 12, "rgba(55,32,14,0.4)", "rgba(255,240,205,0.08)");
  // фундамент
  for (const [f, c0, c1] of [[L, "#a6a9ae", "#8b8f96"], [R, "#8b8f96", "#70747c"]] as const) {
    const grd = g.createLinearGradient(0, f(0.5, foot)[1], 0, f(0.5, 0)[1]);
    grd.addColorStop(0, c0);
    grd.addColorStop(1, c1);
    g.fillStyle = grd;
    quad(g, f, 0, 1, 0, foot);
    g.fill();
    masonry(g, f, 0, 1, 0, foot, foot / (lv >= 3 ? 2 : 1), 7, 5);
  }
  // деревянный каркас
  const timber = lv === 1 ? "#7a5230" : "#6a4426";
  if (lv >= 2) {
    for (const f of [L, R]) {
      g.fillStyle = timber;
      quad(g, f, 0, 1, h - 5, h - 1.5);
      g.fill();
      g.fillStyle = "rgba(255,225,170,0.22)";
      quad(g, f, 0, 1, h - 2.4, h - 1.5);
      g.fill();
    }
    cornerPost(g, L, 0, foot, h, 3.4, timber);
    cornerPost(g, L, 1, foot, h, 3.4, timber);
    cornerPost(g, R, 1, foot, h, 3.4, timber);
  } else {
    cornerPost(g, L, 0, foot, h, 3, "#8a5f37");
    cornerPost(g, L, 1, foot, h, 3, "#8a5f37");
    cornerPost(g, R, 1, foot, h, 3, "#7a5230");
  }
  if (lv >= 3) {
    // фахверк на левой стене: стойки и косые подкосы вокруг окна
    g.strokeStyle = timber;
    g.lineWidth = 2.2;
    for (const u of [0.2, 0.8]) {
      g.beginPath();
      g.moveTo(...L(u, foot));
      g.lineTo(...L(u, h - 5));
      g.stroke();
    }
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(...L(0.2, foot + 8));
    g.lineTo(...L(0.08, foot + 20));
    g.moveTo(...L(0.8, foot + 8));
    g.lineTo(...L(0.92, foot + 20));
    g.stroke();
  }
  eaveShadow(g, L, geo, 9, 0.34);
  eaveShadow(g, R, geo, 9, 0.28);

  // окно (левая стена) и дверь (правая, под фронтоном)
  windowOn(g, L, 0.36, 0.6, 14, 32, {
    frame: lv === 1 ? "#6b4526" : "#fff1d8",
    shutters: lv >= 2 ? (lv === 3 ? "#4f8a5a" : "#7a5230") : undefined,
    box: lv >= 3,
  });
  curFx.windows = [{ dx: rel(anchor, L(0.48, 23))[0], dy: rel(anchor, L(0.48, 23))[1], face: "L" }];
  doorOn(g, R, 0.3, 0.58, 28, { wood: lv === 1 ? "#7a4f2a" : "#6b4526", frame: lv >= 2 ? "#4a2f18" : "#5a3a20", strap: lv >= 2 ? "#3e4350" : undefined });
  if (lv >= 3) {
    // второе окошко на фронтоне-стене справа от двери
    windowOn(g, R, 0.7, 0.86, 16, 28, { frame: "#fff1d8", mullion: true });
    const w2 = rel(anchor, R(0.78, 22));
    curFx.windows!.push({ dx: w2[0], dy: w2[1], face: "R", w: 7, h: 9 });
  }
  if (lv >= 2) {
    // фонарь у входа на кронштейне
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    const [lx, ly] = R(0.66, 31);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 1, ly - 3);
    g.stroke();
    lantern(g, lx + 1, ly - 2, 0.7);
    const lp = rel(anchor, [lx + 1, ly + 1]);
    curFx.lamps = [{ dx: lp[0], dy: lp[1] }];
  }

  const roofCol =
    lv === 1
      ? { light: "#d66a4a", dark: "#b24a33", trim: "#6b3a22" }
      : lv === 2
        ? { light: "#d9593f", dark: "#a63a28", trim: "#5a3220" }
        : { light: "#c9472f", dark: "#8f2f22", trim: "#4a2a1a" };
  const roof = gableRoof(
    g,
    geo,
    { r: 38, ...roofCol, courses: lv === 1 ? 4 : 5, scallop: lv >= 2, over: 0.15, gableOver: 0.08 },
    (tri) => {
      const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
      grd.addColorStop(0, wr[0]);
      grd.addColorStop(1, wr[1]);
      g.fillStyle = grd;
      poly(g, tri);
      g.fill();
      // вертикальная обшивка фронтона
      g.save();
      poly(g, tri);
      g.clip();
      g.strokeStyle = "rgba(55,32,14,0.32)";
      g.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        const u = i / 8;
        g.beginPath();
        g.moveTo(...R(u, h - 1));
        g.lineTo(...R(u, h + 38));
        g.stroke();
      }
      g.restore();
      // круглое слуховое окошко (с уровня 2)
      if (lv >= 2) {
        const [wx, wy] = R(0.5, h + 11);
        g.fillStyle = "#6a4426";
        g.beginPath();
        g.ellipse(wx, wy, 5.4, 6.4, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#cfeaf7";
        g.beginPath();
        g.ellipse(wx, wy, 3.6, 4.6, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#6a4426";
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(wx, wy - 4.6);
        g.lineTo(wx, wy + 4.6);
        g.stroke();
      }
    },
  );
  if (lv >= 3) {
    const [px, py] = onSlope(roof, 0.28, 0.42);
    stoneChimney(g, px, py + 3, 6.4, 17, "#c9c2b2", "#a39c8c");
    const sp = rel(anchor, [px, py - 14]);
    curFx.smoke = [{ dx: sp[0], dy: sp[1] }];
  }
  return done(cv, anchor.ax, anchor.ay);
}

/* ===================== КУЗНИЦА ===================== */

function drawForge(level: number): Sprite {
  const { cv, g, geo, anchor } = frame(66, 33, 38, 26, 30);
  const { cx, by, a, b, h } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  const lv = level;
  contactShadow(g, geo, 1.12);

  const stoneL = lv === 1 ? ["#a7aeb8", "#8c939e"] : ["#9ea6b1", "#818994"];
  const stoneR = lv === 1 ? ["#838a96", "#6a717d"] : ["#7b838f", "#626976"];
  wall(g, L, geo, stoneL[0], stoneL[1]);
  wall(g, R, geo, stoneR[0], stoneR[1]);
  if (lv === 1) {
    // нижняя часть - камень, верхняя - тёмное дерево
    masonry(g, L, 0, 1, 0, 17, 5.6, 7, 21);
    masonry(g, R, 0, 1, 0, 17, 5.6, 7, 22);
    for (const [f, c0, c1] of [[L, "#6a4a30", "#52382a"], [R, "#54392a", "#412b20"]] as const) {
      const grd = g.createLinearGradient(0, f(0.5, h)[1], 0, f(0.5, 17)[1]);
      grd.addColorStop(0, c0);
      grd.addColorStop(1, c1);
      g.fillStyle = grd;
      quad(g, f, 0, 1, 17, h);
      g.fill();
      planks(g, f, 0, 1, 17, h, 6.5, 31, "rgba(25,12,6,0.42)", "rgba(255,225,170,0.10)");
      g.fillStyle = "rgba(25,12,6,0.4)";
      quad(g, f, 0, 1, 16, 18.2);
      g.fill();
    }
  } else {
    masonry(g, L, 0, 1, 0, h, 6.2, lv === 2 ? 8 : 9, 21);
    masonry(g, R, 0, 1, 0, h, 6.2, lv === 2 ? 8 : 9, 22);
  }
  // угловые камни
  for (const [f, u] of [[L, 0], [L, 1], [R, 1]] as const) cornerPost(g, f, u, 0, h, 4.2, lv >= 3 ? "#4a4f59" : "#b8bfc9", "rgba(20,22,28,0.35)");
  if (lv >= 3) {
    // железные скобы по стенам
    g.strokeStyle = "#3a3f48";
    g.lineWidth = 2;
    for (const f of [L, R]) for (const z of [9, 27]) {
      g.beginPath();
      g.moveTo(...f(0, z));
      g.lineTo(...f(1, z));
      g.stroke();
    }
  }
  eaveShadow(g, L, geo, 8, 0.36);
  eaveShadow(g, R, geo, 8, 0.3);

  // горн: арочный зев в правой стене, раскалённый
  const mouth = (u0: number, u1: number, z1: number) => {
    // каменный портал
    g.fillStyle = lv >= 2 ? "#5a606b" : "#4c525c";
    quad(g, R, u0 - 0.05, u1 + 0.05, 0, z1 + 4);
    g.fill();
    const glowC = R((u0 + u1) / 2, 6);
    const grd = g.createRadialGradient(glowC[0], glowC[1], 1, glowC[0], glowC[1], 30);
    grd.addColorStop(0, "#fff7c4");
    grd.addColorStop(0.28, "#ffb84a");
    grd.addColorStop(0.65, "#d9561e");
    grd.addColorStop(1, "#4a1a0e");
    g.fillStyle = grd;
    quad(g, R, u0, u1, 0, z1);
    g.fill();
    // тёмный свод и угли
    g.fillStyle = "rgba(20,8,4,0.55)";
    quad(g, R, u0, u1, z1 - 7, z1);
    g.fill();
    g.fillStyle = "#2a1308";
    quad(g, R, u0, u1, 0, 3);
    g.fill();
    g.fillStyle = "#ff9a3a";
    for (let i = 0; i < 5; i++) {
      const [ex, ey] = R(u0 + ((u1 - u0) * (i + 0.5)) / 5, 2);
      g.beginPath();
      g.arc(ex, ey, 1.2, 0, Math.PI * 2);
      g.fill();
    }
    // верхний камень портала (замковый)
    g.fillStyle = "#9097a2";
    quad(g, R, (u0 + u1) / 2 - 0.05, (u0 + u1) / 2 + 0.05, z1, z1 + 5);
    g.fill();
  };
  mouth(0.22, 0.58, 24);
  const fp = rel(anchor, R(0.4, 12));
  curFx.fire = [{ dx: fp[0], dy: fp[1], r: 30 }];
  const fw = rel(anchor, L(0.635, 22.5));
  curFx.windows = [{ dx: fw[0], dy: fw[1], face: "L", w: 7, h: 9 }];

  // окошко на левой стене с решёткой
  windowOn(g, L, 0.55, 0.72, 16, 29, { frame: "#3a3f48", mullion: true, glow: true });
  // инструменты на левой стене: молот и клещи на гвоздях
  g.strokeStyle = "#5a3a1f";
  g.lineWidth = 2.2;
  const [hx, hy] = L(0.24, 28);
  g.beginPath();
  g.moveTo(hx, hy);
  g.lineTo(hx + 2, hy + 13);
  g.stroke();
  g.fillStyle = "#3b4048";
  g.fillRect(hx - 5, hy - 3, 10, 5);
  g.strokeStyle = "#3b4048";
  g.lineWidth = 1.7;
  const [tx, ty] = L(0.36, 29);
  g.beginPath();
  g.moveTo(tx, ty);
  g.lineTo(tx - 2, ty + 12);
  g.moveTo(tx + 3, ty);
  g.lineTo(tx + 5, ty + 12);
  g.stroke();

  // реквизит перед стенами
  // уголь
  g.fillStyle = "#23252b";
  g.beginPath();
  g.ellipse(cx - 44, by + 24, 13, 5.5, 0, 0, Math.PI * 2);
  g.fill();
  const rr = seeded(7);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = i % 3 ? "#34373f" : "#444851";
    g.beginPath();
    g.arc(cx - 52 + rr() * 17, by + 20 + rr() * 5, 2 + rr() * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  // бочка с водой
  barrel(g, cx - 18, by + b + 9, 1.05, "#7a5a3a", "#3a3f48");
  // наковальня на колоде
  const ax = cx + 40;
  const ay = by + b + 4;
  g.fillStyle = "rgba(25,35,20,0.3)";
  g.beginPath();
  g.ellipse(ax + 2, ay + 1, 13, 4.2, 0, 0, Math.PI * 2);
  g.fill();
  const log = g.createLinearGradient(ax - 8, 0, ax + 8, 0);
  log.addColorStop(0, "#8a5f37");
  log.addColorStop(1, "#5e3d22");
  g.fillStyle = log;
  g.beginPath();
  g.roundRect(ax - 8, ay - 11, 16, 12, 3);
  g.fill();
  g.fillStyle = "#c9a06c";
  g.beginPath();
  g.ellipse(ax, ay - 11, 8, 3, 0, 0, Math.PI * 2);
  g.fill();
  // наковальня
  g.fillStyle = "#4a505a";
  poly(g, [[ax - 11, ay - 17], [ax + 11, ay - 17], [ax + 6, ay - 13], [ax - 5, ay - 13]]);
  g.fill();
  g.fillStyle = "#363b43";
  g.fillRect(ax - 4, ay - 13, 8, 3.4);
  g.fillStyle = "#6a717c";
  poly(g, [[ax - 11, ay - 17], [ax + 11, ay - 17], [ax + 15, ay - 19], [ax - 15, ay - 19]]);
  g.fill();
  g.fillStyle = "#8b92a0";
  g.fillRect(ax - 9, ay - 19, 12, 1.2);
  // молот на колоде
  g.strokeStyle = "#5a3a1f";
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(ax + 5, ay - 12.5);
  g.lineTo(ax + 15, ay - 8);
  g.stroke();
  g.fillStyle = "#3b4048";
  g.fillRect(ax + 13, ay - 12, 4.5, 5.5);
  // раскалённая заготовка
  g.fillStyle = "#ff8a2e";
  g.fillRect(ax - 7, ay - 20.4, 8, 1.6);

  if (lv >= 2) {
    // мехи у стены
    const bx = cx + a - 8;
    const byy = by + 6;
    g.fillStyle = "#6a4426";
    poly(g, [[bx - 9, byy], [bx + 3, byy + 6], [bx + 3, byy - 9], [bx - 9, byy - 15]]);
    g.fill();
    g.fillStyle = "#b58a58";
    poly(g, [[bx - 7, byy - 2], [bx + 1, byy + 2], [bx + 1, byy - 7], [bx - 7, byy - 11]]);
    g.fill();
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(bx - 3, byy - 9);
    g.lineTo(bx - 3, byy);
    g.stroke();
  }

  const roofCol = lv === 1 ? { light: "#59616c", dark: "#3d434c", trim: "#2c3037" } : lv === 2 ? { light: "#4d5560", dark: "#343a43", trim: "#262a31" } : { light: "#464d58", dark: "#2d323b", trim: "#1f2227" };
  const roof = gableRoof(g, geo, { r: 26, ...roofCol, courses: 5, over: 0.12, gableOver: 0.06 }, (tri) => {
    const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
    grd.addColorStop(0, stoneR[0]);
    grd.addColorStop(1, stoneR[1]);
    g.fillStyle = grd;
    poly(g, tri);
    g.fill();
    g.save();
    poly(g, tri);
    g.clip();
    masonry(g, R, 0.0, 1, h - 1, h + 26, 6.2, 8, 25);
    g.restore();
  });
  // главная труба: широкая каменная, над горном
  const [px, py] = onSlope(roof, 0.62, 0.3);
  const chH = lv >= 3 ? 32 : 26;
  stoneChimney(g, px, py + 4, lv >= 2 ? 9 : 8, chH, "#9da4af", "#7b828e", lv >= 3 ? "#7a3b2a" : "#4a4f59");
  const sm = rel(anchor, [px, py + 4 - chH - 2]);
  curFx.smoke = [{ dx: sm[0], dy: sm[1] }];
  if (lv >= 3) {
    const [qx, qy] = onSlope(roof, 0.22, 0.4);
    stoneChimney(g, qx, qy + 3, 5.2, 14, "#9da4af", "#7b828e", "#4a4f59");
    const sm2 = rel(anchor, [qx, qy + 3 - 16]);
    curFx.smoke!.push({ dx: sm2[0], dy: sm2[1] });
    // вывеска-наковальня над входом
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    const [sx, sy] = R(0.85, h - 4);
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(sx + 9, sy + 2);
    g.stroke();
    g.fillStyle = "#2f343b";
    g.fillRect(sx + 4, sy + 4, 11, 4);
    g.fillRect(sx + 7, sy + 8, 5, 2.4);
  }
  return done(cv, anchor.ax, anchor.ay);
}

/* ===================== СКЛАД ===================== */

function drawStorage(level: number): Sprite {
  const { cv, g, geo, anchor } = frame(76, 38, 38, 34, 14, level >= 6 ? 76 : 30);
  const { cx, by, a, b, h } = geo;
  const L = faceL(geo);
  const R = faceR(geo);
  const lv = level;
  contactShadow(g, geo, 1.06);

  const wl = ["#dcbb8a", "#c19a68"];
  const wr = ["#b88f5e", "#9b7347"];
  wall(g, L, geo, wl[0], wl[1]);
  wall(g, R, geo, wr[0], wr[1]);
  const foot = lv >= 3 ? 8 : 4;
  planks(g, L, 0, 1, foot, h, 8, 41);
  planks(g, R, 0, 1, foot, h, 8, 42, "rgba(55,32,14,0.4)", "rgba(255,240,205,0.07)");
  // цоколь: у 3+ - каменный
  for (const [f, c0, c1] of [[L, "#a6a9ae", "#878b92"], [R, "#8b8f96", "#6d7179"]] as const) {
    const grd = g.createLinearGradient(0, f(0.5, foot)[1], 0, f(0.5, 0)[1]);
    grd.addColorStop(0, c0);
    grd.addColorStop(1, c1);
    g.fillStyle = grd;
    quad(g, f, 0, 1, 0, foot);
    g.fill();
    masonry(g, f, 0, 1, 0, foot, foot >= 8 ? 4 : 4, 9, 43);
  }
  const timber = "#6a4426";
  cornerPost(g, L, 0, foot, h, 3.6, timber);
  cornerPost(g, L, 1, foot, h, 3.6, timber);
  cornerPost(g, R, 1, foot, h, 3.6, timber);
  // балки каркаса на длинной стене
  g.strokeStyle = timber;
  g.lineWidth = 2.4;
  for (const u of [0.34, 0.67]) {
    g.beginPath();
    g.moveTo(...L(u, foot));
    g.lineTo(...L(u, h));
    g.stroke();
  }
  if (lv >= 4) {
    g.strokeStyle = "#3e4350";
    g.lineWidth = 1.8;
    for (const z of [foot + 8, h - 9]) {
      g.beginPath();
      g.moveTo(...L(0, z));
      g.lineTo(...L(1, z));
      g.moveTo(...R(0, z));
      g.lineTo(...R(1, z));
      g.stroke();
    }
  }
  if (lv >= 5) {
    // каменные угловые блоки
    for (const [f, u] of [[L, 0], [L, 1], [R, 1]] as const) {
      for (let z = foot; z < h - 2; z += 7) {
        g.fillStyle = (z / 7) % 2 ? "#b9b6ad" : "#a8a59c";
        quad(g, (uu, zz) => f(u === 0 ? uu * 0.07 : 1 - 0.07 + uu * 0.07, zz), 0, 1, z, Math.min(z + 6, h));
        g.fill();
      }
    }
  }
  eaveShadow(g, L, geo, 9, 0.34);
  eaveShadow(g, R, geo, 9, 0.28);

  // высокое окошко на длинной стене
  windowOn(g, L, 0.42, 0.58, 18, 29, { frame: "#5a3a20", mullion: false });
  // широкие двустворчатые ворота на правой стене с крестовыми связями
  const du0 = 0.16;
  const du1 = 0.64;
  g.fillStyle = "#4a2f18";
  quad(g, R, du0 - 0.03, du1 + 0.03, 0, 31);
  g.fill();
  const dg = g.createLinearGradient(0, R(0.4, 28)[1], 0, R(0.4, 0)[1]);
  dg.addColorStop(0, "#8a5d34");
  dg.addColorStop(1, "#6a4426");
  g.fillStyle = dg;
  quad(g, R, du0, du1, 0, 28);
  g.fill();
  const mid = (du0 + du1) / 2;
  g.strokeStyle = "rgba(30,14,6,0.55)";
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(...R(mid, 0));
  g.lineTo(...R(mid, 28));
  g.stroke();
  // доски створок
  g.strokeStyle = "rgba(30,14,6,0.28)";
  g.lineWidth = 0.9;
  for (let i = 1; i < 8; i++) {
    const u = du0 + ((du1 - du0) * i) / 8;
    if (Math.abs(u - mid) < 0.005) continue;
    g.beginPath();
    g.moveTo(...R(u, 0));
    g.lineTo(...R(u, 28));
    g.stroke();
  }
  // крестовые связи (Z-образные)
  g.strokeStyle = "#4a2f18";
  g.lineWidth = 2.2;
  for (const [u0, u1] of [[du0 + 0.02, mid - 0.02], [mid + 0.02, du1 - 0.02]]) {
    g.beginPath();
    g.moveTo(...R(u0, 3));
    g.lineTo(...R(u1, 25));
    g.moveTo(...R(u0, 25));
    g.lineTo(...R(u1, 3));
    g.stroke();
  }
  // петли и кольцо
  g.fillStyle = lv >= 3 ? "#3e4350" : "#5a4a3a";
  for (const u of [du0 + 0.01, du1 - 0.01]) {
    for (const z of [6, 22]) {
      const [hx, hy] = R(u, z);
      g.fillRect(hx - 1.5, hy - 1.5, 3, 3);
    }
  }
  g.strokeStyle = "#2f333a";
  g.lineWidth = 1.2;
  const [rx, ry] = R(mid - 0.025, 12);
  g.beginPath();
  g.arc(rx, ry, 2.4, 0, Math.PI * 2);
  g.stroke();
  // порог
  g.fillStyle = "#b9b3a6";
  quad(g, R, du0 - 0.05, du1 + 0.05, -2.6, 0.6);
  g.fill();

  // реквизит: количество растёт с уровнем; ворота и проход перед ними свободны
  barrel(g, cx - 64, by + 14, 1.05);
  if (lv >= 2) sack(g, cx - 49, by + 22, 1);
  if (lv >= 3) crate(g, cx - 38, by + 30, 1);
  if (lv >= 4) barrel(g, cx - 79, by + 9, 1, "#8a5a32");
  if (lv >= 5) sack(g, cx - 24, by + 38, 1.05, "#cfd8b0");
  crate(g, cx + 70, by + 17, 1.05);
  if (lv >= 2) sack(g, cx + 84, by + 12, 1, "#cfd8b0");
  if (lv >= 3) crate(g, cx + 70, by + 6, 1.05);
  if (lv >= 5) barrel(g, cx + 58, by + 28, 1.05, "#7a5a3a");
  if (lv >= 4) {
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    const [lx, ly] = R(0.7, 31);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 1, ly - 3);
    g.stroke();
    lantern(g, lx + 1, ly - 2, 0.7);
    const lp = rel(anchor, [lx + 1, ly + 1]);
    curFx.lamps = [{ dx: lp[0], dy: lp[1] }];
  }

  const roofCol =
    lv <= 2
      ? { light: "#9a6b48", dark: "#74492c", trim: "#4a2f1c" }
      : lv <= 4
        ? { light: "#8795a4", dark: "#667482", trim: "#434d58" }
        : { light: "#7d8d9f", dark: "#5c6b7b", trim: "#3a424d" };
  const roof = gableRoof(g, geo, { r: 34, ...roofCol, courses: 5, scallop: lv <= 2 ? false : false, over: 0.12, gableOver: 0.06 }, (tri) => {
    const grd = g.createLinearGradient(0, tri[2][1], 0, tri[0][1]);
    grd.addColorStop(0, wr[0]);
    grd.addColorStop(1, wr[1]);
    g.fillStyle = grd;
    poly(g, tri);
    g.fill();
    g.save();
    poly(g, tri);
    g.clip();
    g.strokeStyle = "rgba(55,32,14,0.3)";
    g.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      g.beginPath();
      g.moveTo(...R(i / 10, h - 1));
      g.lineTo(...R(i / 10, h + 34));
      g.stroke();
    }
    g.restore();
    if (lv >= 2) {
      // чердачный люк с блоком-подъёмником
      g.fillStyle = "#4a2f18";
      quad(g, R, 0.38, 0.62, h + 4, h + 17);
      g.fill();
      g.fillStyle = "#2a1a0e";
      quad(g, R, 0.4, 0.6, h + 5.5, h + 15.5);
      g.fill();
      g.strokeStyle = "#4a2f18";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(...R(0.5, h + 5.5));
      g.lineTo(...R(0.5, h + 15.5));
      g.stroke();
    }
  });
  if (lv >= 2) {
    // подъёмная балка с блоком
    const [ax, ay] = roof.apexGable;
    g.strokeStyle = "#4a2f18";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(ax - 1, ay + 5);
    g.lineTo(ax + 11, ay + 11);
    g.stroke();
    g.strokeStyle = "#cdb98a";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ax + 11, ay + 11);
    g.lineTo(ax + 11, ay + 23);
    g.stroke();
    g.fillStyle = "#6a4426";
    g.fillRect(ax + 9, ay + 23, 4, 3);
  }
  if (lv >= 5) {
    // флажок на коньке
    const [fx, fy] = roof.ridge[0];
    g.strokeStyle = "#3a2c1c";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(fx + 6, fy + 1);
    g.lineTo(fx + 6, fy - 17);
    g.stroke();
    g.fillStyle = "#c8553d";
    poly(g, [[fx + 6, fy - 17], [fx + 19, fy - 13], [fx + 6, fy - 9]]);
    g.fill();
  }
  if (lv >= 6) storageTop(g, lv, cx, by, L, R, h);
  return done(cv, anchor.ax, anchor.ay);
}

/** Уровни 6-7: каменные контрфорсы с железом, боковые навесы с ящиками и декор. */
function storageTop(g: Ctx, lv: number, cx: number, by: number, L: ReturnType<typeof faceL>, R: ReturnType<typeof faceR>, h: number) {
  const buttress = (f: ReturnType<typeof faceL>, u: number) => {
    g.fillStyle = "#a9a69d";
    quad(g, f, u - 0.035, u + 0.035, 0, h - 8);
    g.fill();
    g.strokeStyle = "rgba(40,36,30,0.45)";
    g.lineWidth = 0.9;
    for (let z = 6; z < h - 8; z += 6) {
      g.beginPath();
      g.moveTo(...f(u - 0.035, z));
      g.lineTo(...f(u + 0.035, z));
      g.stroke();
    }
    g.fillStyle = "#3e4350";
    quad(g, f, u - 0.045, u + 0.045, h - 9, h - 6);
    g.fill();
  };
  for (const u of [0.18, 0.83]) buttress(L, u);
  if (lv >= 7) buttress(R, 0.88);

  const shed = (x: number, y: number, roof: string, trim: string) => {
    g.fillStyle = "rgba(25,35,20,0.22)";
    g.beginPath();
    g.ellipse(x + 2, y + 2, 26, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#5a3a20";
    g.lineWidth = 2.6;
    for (const [px, py, z] of [[-19, -6, 25], [19, -6, 25]] as const) {
      g.beginPath();
      g.moveTo(x + px, y + py);
      g.lineTo(x + px, y + py - z);
      g.stroke();
    }
    crate(g, x - 10, y - 2, 0.95);
    crate(g, x + 6, y - 1, 1);
    crate(g, x - 2, y - 13, 0.8, "#a9773f");
    g.lineWidth = 2.6;
    for (const [px, py, z] of [[-22, 6, 21], [22, 6, 21]] as const) {
      g.beginPath();
      g.moveTo(x + px, y + py);
      g.lineTo(x + px, y + py - z);
      g.stroke();
    }
    g.fillStyle = roof;
    poly(g, [[x - 22, y - 34], [x + 22, y - 34], [x + 27, y - 15], [x - 27, y - 15]]);
    g.fill();
    g.strokeStyle = trim;
    g.lineWidth = 1.2;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(x + i * 8.5, y - 34);
      g.lineTo(x + i * 10.5, y - 15);
      g.stroke();
    }
    g.fillStyle = trim;
    g.fillRect(x - 28, y - 16, 56, 3);
  };
  shed(cx + 94, by + 14, "#8795a4", "#434d58");
  if (lv >= 7) {
    shed(cx - 96, by + 14, "#9a5a44", "#5a2f22");
    barrel(g, cx - 68, by + 34, 0.9, "#8a5a32");
    // знамя на стене и фонарь у ворот
    const [bx, byy] = L(0.56, h - 4);
    g.fillStyle = "#2f5f98";
    poly(g, [[bx - 6, byy], [bx + 6, byy + 3], [bx + 6, byy + 21], [bx, byy + 17], [bx - 6, byy + 18]]);
    g.fill();
    g.strokeStyle = "#f2c66a";
    g.lineWidth = 1.2;
    g.stroke();
    g.fillStyle = "#f2c66a";
    g.beginPath();
    g.arc(bx, byy + 9, 2.6, 0, Math.PI * 2);
    g.fill();
    const [lx, ly] = R(0.09, 30);
    lantern(g, lx, ly, 0.7);
  }
}

export type { Ctx };
export { shade };
