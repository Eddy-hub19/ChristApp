/** Лодка, причал, лук, щит и стрелы: всё рисуется контурами на Canvas в стиле королевства (без картинок). */
import { BOAT_BERTHS, BOAT_CLEARANCE, FOX_BERTHS, FOX_PIER, PIER, BOW, darknessOf } from "./kingdomMap";
import type { ArrowView, BoatView } from "./kingdomWorld";

export type Proj = (x: number, y: number) => { X: number; Y: number };

// ---------------------------------------------------------------------------------------------- лодка

// Длина носа от центра ограничена BOAT_CLEARANCE, как в коллизиях сервера.
const LENGTH_SCALE = BOAT_CLEARANCE / 40;
const BEAM_SCALE = 1.45;
const BERTHS = [...BOAT_BERTHS, ...FOX_BERTHS];
/** Контур корпуса по часовой стрелке в системе лодки (u - вперёд, v - вправо): острый нос, скруглённые борта, короткая корма. */
const HULL: readonly (readonly [number, number])[] = [
  [40, 0],
  [32, 5.5],
  [18, 10],
  [2, 12],
  [-16, 11.5],
  [-29, 8.5],
  [-33, 5],
  [-33, -5],
  [-29, -8.5],
  [-16, -11.5],
  [2, -12],
  [18, -10],
  [32, -5.5],
];
const RIM = 8;

interface Pt {
  X: number;
  Y: number;
}

/** Все точки лодки для кадра: основание (на воде) и верх борта. */
function frame(P: Proj, zoom: number, b: BoatView, now: number) {
  const ca = Math.cos(b.sang);
  const sa = Math.sin(b.sang);
  const bob = Math.sin(now / 640 + b.id * 1.7) * 1.5 * zoom;
  const roll = Math.sin(now / 910 + b.id * 0.9) * 0.9 * zoom;
  const pt = (u: number, v: number, lift = 0): Pt => {
    const q = P(b.x + ca * u * LENGTH_SCALE - sa * v * BEAM_SCALE, b.y + sa * u * LENGTH_SCALE + ca * v * BEAM_SCALE);
    return { X: q.X, Y: q.Y + bob - lift * zoom };
  };
  const rimAt = (v: number) => RIM * zoom + roll * (v / 12);
  const base = HULL.map(([u, v]) => pt(u, v));
  const top = HULL.map(([u, v], i) => ({ X: base[i].X, Y: base[i].Y - rimAt(v) }));
  let area = 0;
  for (let i = 0; i < top.length; i++) {
    const a = top[i];
    const c = top[(i + 1) % top.length];
    area += a.X * c.Y - c.X * a.Y;
  }
  return { pt, base, top, bob, roll, area, rimAt };
}

type Frame = ReturnType<typeof frame>;

/** Грань борта смотрит на камеру (вниз по экрану). */
function nearEdge(f: Frame, i: number) {
  const a = f.top[i];
  const b = f.top[(i + 1) % f.top.length];
  const ny = (b.X - a.X) * (f.area > 0 ? -1 : 1);
  return ny > 0;
}

function poly(c: CanvasRenderingContext2D, pts: Pt[]) {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p.X, p.Y) : c.moveTo(p.X, p.Y)));
  c.closePath();
}

function shade(hex: number[], k: number) {
  return `rgb(${Math.round(hex[0] * k)},${Math.round(hex[1] * k)},${Math.round(hex[2] * k)})`;
}

const WOOD = [168, 112, 60];
/** Уровни обычной лодки: борт (верх/низ), внутренняя сторона, ватерлиния, планширь, штевень. */
const LOOKS = [
  { side: [190, 132, 74], low: [112, 72, 38], inner: [196, 142, 82], line: [57, 102, 111], rail: [232, 188, 118], stem: [150, 100, 52] },
  { side: [164, 98, 58], low: [92, 50, 30], inner: [182, 122, 74], line: [196, 122, 62], rail: [244, 214, 150], stem: [120, 72, 40] },
  { side: [46, 112, 128], low: [24, 58, 80], inner: [176, 118, 80], line: [240, 196, 92], rail: [255, 214, 110], stem: [190, 138, 44] },
] as const;
const lookOf = (lv: number) => LOOKS[Math.max(0, Math.min(2, lv - 1))];

/** Задняя часть лодки: тень, днище с досками, дальние борта изнутри, скамейки, дальнее весло. Рисуется ДО овечек. */
export function drawBoatBack(c: CanvasRenderingContext2D, P: Proj, zoom: number, b: BoatView, now: number, hour: number, lv = 1) {
  const f = frame(P, zoom, b, now);
  const dark = 1 - 0.28 * darknessOf(hour);
  c.save();
  const berth = BERTHS.find((br) => br.x === b.x && br.y === b.y && Math.cos(b.sang - br.ang) > 0.98);
  if (berth && b.speed < 8) {
    const pier = berth.y < FOX_PIER.y0 ? PIER : FOX_PIER;
    const side = Math.sign(b.x - pier.x);
    const post = P(pier.x + side * (pier.half - 5), berth.y);
    const tie = f.pt(15, side * 10, 5);
    c.strokeStyle = shade([224, 193, 141], dark);
    c.lineWidth = 1.8 * zoom;
    c.beginPath();
    c.moveTo(post.X, post.Y - 7 * zoom);
    c.quadraticCurveTo((post.X + tie.X) / 2, (post.Y + tie.Y) / 2 + 4 * zoom, tie.X, tie.Y);
    c.stroke();
  }
  c.fillStyle = "rgba(8,28,48,0.25)";
  poly(c, f.base.map((p) => ({ X: p.X + 2 * zoom, Y: p.Y + 4 * zoom })));
  c.fill();
  // кромка воды вокруг корпуса
  c.strokeStyle = "rgba(212,247,239,0.46)";
  c.lineWidth = Math.max(1, 1.2 * zoom);
  poly(c, f.base);
  c.stroke();
  // днище
  poly(c, f.base.map((p) => ({ X: p.X, Y: p.Y - 1.5 * zoom })));
  c.fillStyle = shade([122, 82, 44], dark);
  c.fill();
  // доски днища: поперечные штрихи
  c.strokeStyle = "rgba(60,36,16,0.5)";
  c.lineWidth = Math.max(1, 0.9 * zoom);
  for (let u = -28; u <= 34; u += 6) {
    const half = u > 28 ? (40 - u) * 0.95 : u < -26 ? 6.5 : 11.2;
    const a = f.pt(u, -half, 1.5);
    const e = f.pt(u, half, 1.5);
    c.beginPath();
    c.moveTo(a.X, a.Y);
    c.lineTo(e.X, e.Y);
    c.stroke();
  }
  // дальние борта: внутренняя сторона
  for (let i = 0; i < HULL.length; i++) {
    if (nearEdge(f, i)) continue;
    const j = (i + 1) % HULL.length;
    poly(c, [f.base[i], f.base[j], f.top[j], f.top[i]]);
    c.fillStyle = shade([...lookOf(lv).inner], dark);
    c.fill();
    c.strokeStyle = "rgba(70,42,20,0.45)";
    c.lineWidth = Math.max(1, 0.9 * zoom);
    c.stroke();
  }
  // скамейки (две: для пилота и пассажира)
  for (const u of [0, -26]) {
    const a = f.pt(u + 3.4, -11, 4);
    const bq = f.pt(u + 3.4, 11, 4);
    const cq = f.pt(u - 3.4, 11, 4);
    const dq = f.pt(u - 3.4, -11, 4);
    poly(c, [a, bq, cq, dq]);
    c.fillStyle = shade([212, 160, 96], dark);
    c.fill();
    c.strokeStyle = shade([110, 70, 34], dark);
    c.lineWidth = Math.max(1, 1 * zoom);
    c.stroke();
    // торцы скамейки
    const a2 = f.pt(u + 3.4, 11, 1.5);
    const d2 = f.pt(u - 3.4, 11, 1.5);
    poly(c, [bq, cq, d2, a2]);
    c.fillStyle = shade([120, 78, 40], dark);
    c.fill();
  }
  oars(c, f, b, zoom, now, false, dark);
  c.restore();
}

/** Передняя часть: ближние борта снаружи с досками, планширь, нос, вёсла, кильватер. Рисуется ПОСЛЕ овечек. */
export function drawBoatFront(c: CanvasRenderingContext2D, P: Proj, zoom: number, b: BoatView, now: number, hour: number, lv = 1) {
  const f = frame(P, zoom, b, now);
  const dark = 1 - 0.28 * darknessOf(hour);
  const look = lookOf(lv);
  const col = (v: readonly number[]) => shade([...v], dark);
  c.save();
  // ближние борта
  for (let i = 0; i < HULL.length; i++) {
    if (!nearEdge(f, i)) continue;
    const j = (i + 1) % HULL.length;
    poly(c, [f.base[i], f.base[j], f.top[j], f.top[i]]);
    const g = c.createLinearGradient(0, Math.min(f.top[i].Y, f.top[j].Y), 0, Math.max(f.base[i].Y, f.base[j].Y));
    g.addColorStop(0, col(look.side));
    g.addColorStop(1, col(look.low));
    c.fillStyle = g;
    c.fill();
    // две доски обшивки
    c.strokeStyle = "rgba(60,34,14,0.55)";
    c.lineWidth = Math.max(1, 0.9 * zoom);
    for (const k of [0.34, 0.68]) {
      c.beginPath();
      c.moveTo(f.top[i].X + (f.base[i].X - f.top[i].X) * k, f.top[i].Y + (f.base[i].Y - f.top[i].Y) * k);
      c.lineTo(f.top[j].X + (f.base[j].X - f.top[j].X) * k, f.top[j].Y + (f.base[j].Y - f.top[j].Y) * k);
      c.stroke();
    }
    c.strokeStyle = col(look.line);
    c.lineWidth = (lv > 1 ? 2.6 : 1.9) * zoom;
    c.beginPath();
    c.moveTo(f.base[i].X, f.base[i].Y - 1.2 * zoom);
    c.lineTo(f.base[j].X, f.base[j].Y - 1.2 * zoom);
    c.stroke();
    // гвозди
    c.fillStyle = "rgba(40,24,10,0.5)";
    const mx = (f.top[i].X + f.top[j].X) / 2;
    const my = (f.top[i].Y + f.top[j].Y) / 2 + 3 * zoom;
    c.fillRect(mx - 0.8 * zoom, my, 1.6 * zoom, 1.6 * zoom);
  }
  oars(c, f, b, zoom, now, true, dark);
  // планширь по всему контуру
  poly(c, f.top);
  c.strokeStyle = col(look.rail);
  c.lineWidth = Math.max(1.4, (lv > 1 ? 3 : 2) * zoom);
  c.lineJoin = "round";
  c.stroke();
  // форштевень: заострённый нос с небольшим загибом
  const tip = f.top[0];
  const stem = f.pt(40, 0, RIM + 4);
  c.strokeStyle = col(look.stem);
  c.lineWidth = Math.max(1.5, 2.4 * zoom);
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(tip.X, tip.Y);
  c.lineTo(stem.X, stem.Y);
  c.stroke();
  c.fillStyle = col(look.rail);
  c.beginPath();
  c.arc(stem.X, stem.Y, (lv > 1 ? 2.4 : 1.6) * zoom, 0, Math.PI * 2);
  c.fill();
  if (lv >= 3) boatDeco(c, f, zoom, now, b.id, hour, dark);
  // кильватер: расходящийся след за кормой, пока лодка идёт
  if (b.speed > 18) {
    const k = Math.min(1, b.speed / 150);
    const s1 = f.pt(-33, -5, 0);
    const s2 = f.pt(-33, 5, 0);
    const w1 = f.pt(-33 - 34 * k, -20 * k - 6, 0);
    const w2 = f.pt(-33 - 34 * k, 20 * k + 6, 0);
    c.strokeStyle = `rgba(255,255,255,${0.55 * k})`;
    c.lineWidth = Math.max(1, 1.4 * zoom);
    c.beginPath();
    c.moveTo(s1.X, s1.Y);
    c.lineTo(w1.X, w1.Y);
    c.moveTo(s2.X, s2.Y);
    c.lineTo(w2.X, w2.Y);
    c.stroke();
    // пена у носа
    const bow = f.pt(40, 0, 0);
    c.strokeStyle = `rgba(255,255,255,${0.5 * k})`;
    c.beginPath();
    c.ellipse(bow.X, bow.Y, (5 + 5 * k) * zoom, 2.4 * zoom, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

/** III уровень: носовой завиток, кормовой флажок, фонарь и золотые медальоны. */
function boatDeco(c: CanvasRenderingContext2D, f: Frame, zoom: number, now: number, id: number, hour: number, dark: number) {
  const gold = shade([255, 214, 110], dark);
  const stem = f.pt(40, 0, RIM + 4);
  c.strokeStyle = gold;
  c.lineWidth = Math.max(1.2, 1.8 * zoom);
  c.beginPath();
  c.arc(stem.X, stem.Y - 4 * zoom, 4 * zoom, Math.PI * 0.5, Math.PI * 1.9);
  c.stroke();
  c.fillStyle = gold;
  for (const [u, v] of [[18, 10], [-16, 11.5], [18, -10], [-16, -11.5]] as const) {
    const p = f.pt(u, v, RIM * 0.55);
    c.beginPath();
    c.arc(p.X, p.Y, 1.5 * zoom, 0, Math.PI * 2);
    c.fill();
  }
  const foot = f.pt(-31, 0, RIM);
  const top = { X: foot.X, Y: foot.Y - 26 * zoom };
  c.strokeStyle = shade([92, 60, 32], dark);
  c.lineWidth = Math.max(1.4, 2 * zoom);
  c.beginPath();
  c.moveTo(foot.X, foot.Y);
  c.lineTo(top.X, top.Y);
  c.lineTo(top.X + 6 * zoom, top.Y);
  c.stroke();
  const wave = Math.sin(now / 260 + id) * 2 * zoom;
  c.fillStyle = shade([180, 52, 64], dark);
  c.beginPath();
  c.moveTo(top.X, top.Y - 1 * zoom);
  c.lineTo(top.X - 13 * zoom, top.Y + 2 * zoom + wave);
  c.lineTo(top.X, top.Y + 6 * zoom);
  c.closePath();
  c.fill();
  const lx = top.X + 6 * zoom;
  const ly = top.Y + 6 * zoom;
  const night = darknessOf(hour);
  if (night > 0.15) {
    const glow = c.createRadialGradient(lx, ly, 0, lx, ly, 20 * zoom);
    glow.addColorStop(0, `rgba(255,200,100,${0.55 * night})`);
    glow.addColorStop(1, "rgba(255,200,100,0)");
    c.fillStyle = glow;
    c.fillRect(lx - 20 * zoom, ly - 20 * zoom, 40 * zoom, 40 * zoom);
  }
  c.fillStyle = "#ffd67a";
  c.fillRect(lx - 2.6 * zoom, ly - 3 * zoom, 5.2 * zoom, 6.4 * zoom);
  c.strokeStyle = shade([60, 44, 26], dark);
  c.lineWidth = Math.max(1, 1 * zoom);
  c.strokeRect(lx - 2.6 * zoom, ly - 3 * zoom, 5.2 * zoom, 6.4 * zoom);
}

/** Два весла в уключинах: на ходу гребут по очереди, на стоянке подняты внутрь. `near` - рисуем ближнее к камере или дальнее. */
function oars(c: CanvasRenderingContext2D, f: Frame, b: BoatView, zoom: number, now: number, nearPass: boolean, dark: number) {
  void now;
  for (const side of [-1, 1]) {
    const lockU = -3;
    const lockV = side * 12.4;
    const lock = f.pt(lockU, lockV, RIM - 1);
    // сторона ближняя, если уключина ниже по экрану, чем центр лодки
    const centre = f.pt(lockU, 0, RIM - 1);
    const isNear = lock.Y >= centre.Y;
    if (isNear !== nearPass) continue;
    const rowing = b.speed > 12;
    const phase = b.oar + (side > 0 ? 0 : Math.PI);
    const swing = rowing ? Math.sin(phase) * 0.62 : -0.95;
    const dip = rowing ? Math.max(0, Math.cos(phase)) : 0;
    const L = 31;
    const tip = rowing
      ? f.pt(lockU + L * Math.sin(swing), lockV + side * L * Math.cos(swing), (1 - dip) * 5 - 0.5)
      : f.pt(-25, lockV * 0.42, 5);
    const inner = f.pt(lockU - 11 * Math.sin(swing), lockV - side * 11 * Math.cos(swing), RIM + 2);
    c.lineCap = "round";
    c.strokeStyle = shade([226, 190, 130], dark);
    c.lineWidth = Math.max(1.4, 2.2 * zoom);
    c.beginPath();
    c.moveTo(inner.X, inner.Y);
    c.lineTo(lock.X, lock.Y);
    c.lineTo(tip.X, tip.Y);
    c.stroke();
    // лопасть
    const dx = tip.X - lock.X;
    const dy = tip.Y - lock.Y;
    const len = Math.hypot(dx, dy) || 1;
    const bx = tip.X - (dx / len) * 6 * zoom;
    const by = tip.Y - (dy / len) * 6 * zoom;
    c.strokeStyle = shade([196, 142, 82], dark);
    c.lineWidth = Math.max(2, 4 * zoom);
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(tip.X, tip.Y);
    c.stroke();
    if (rowing && dip > 0.2) {
      c.strokeStyle = `rgba(255,255,255,${0.6 * dip})`;
      c.lineWidth = Math.max(1, 1.2 * zoom);
      c.beginPath();
      c.ellipse(tip.X, tip.Y + 1 * zoom, (4 + 4 * dip) * zoom, 1.8 * zoom, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // уключина
    c.fillStyle = shade([90, 56, 28], dark);
    c.beginPath();
    c.arc(lock.X, lock.Y, 1.8 * zoom, 0, Math.PI * 2);
    c.fill();
  }
}

// ---------------------------------------------------------------------------------------------- лук, щит, стрелы

/** Лук в руке: дуга перед овечкой, тетива натягивается за время перезарядки и срывается при выстреле. `a` - экранный угол взгляда. */
export function drawBow(c: CanvasRenderingContext2D, X: number, Y: number, r: number, a: number, shotAgo: number, now: number) {
  const reload = Math.max(0, Math.min(1, shotAgo / BOW.shootMs));
  const snap = shotAgo >= 0 && shotAgo < 130 ? 1 - shotAgo / 130 : 0;
  // тетива оттянута к груди к концу перезарядки; в момент выстрела - щелчок и дрожь
  const pull = shotAgo < 0 || shotAgo >= BOW.shootMs ? 0.92 : reload * reload * 0.92;
  c.save();
  c.translate(X, Y - r * 0.2);
  c.scale(1, 0.86);
  c.rotate(a);
  c.lineCap = "round";
  const bx = r * 1.25;
  const lim = r * 1.05;
  // древко дуги
  c.strokeStyle = "#7a4a22";
  c.lineWidth = r * 0.2;
  c.beginPath();
  c.moveTo(bx - r * 0.35, -lim);
  c.quadraticCurveTo(bx + r * 0.62, 0, bx - r * 0.35, lim);
  c.stroke();
  c.strokeStyle = "#c58a4a";
  c.lineWidth = r * 0.07;
  c.beginPath();
  c.moveTo(bx - r * 0.3, -lim * 0.95);
  c.quadraticCurveTo(bx + r * 0.52, 0, bx - r * 0.3, lim * 0.95);
  c.stroke();
  // рукоять
  c.strokeStyle = "#3d2a18";
  c.lineWidth = r * 0.24;
  c.beginPath();
  c.moveTo(bx + r * 0.1, -r * 0.16);
  c.lineTo(bx + r * 0.1, r * 0.16);
  c.stroke();
  // тетива
  const tx = bx - r * 0.35 - pull * r * 0.85 + Math.sin(now / 22) * snap * r * 0.25;
  c.strokeStyle = "#f2efe0";
  c.lineWidth = Math.max(1, r * 0.05);
  c.beginPath();
  c.moveTo(bx - r * 0.35, -lim);
  c.lineTo(tx, 0);
  c.lineTo(bx - r * 0.35, lim);
  c.stroke();
  // стрела на тетиве (пока есть что выпускать; в миг щелчка её уже нет)
  if (shotAgo < 0 || shotAgo >= 130) {
    c.strokeStyle = "#e0c58a";
    c.lineWidth = Math.max(1, r * 0.07);
    c.beginPath();
    c.moveTo(tx, 0);
    c.lineTo(bx + r * 0.75, 0);
    c.stroke();
    c.fillStyle = "#cfd6dd";
    c.beginPath();
    c.moveTo(bx + r * 0.72, -r * 0.1);
    c.lineTo(bx + r * 1.0, 0);
    c.lineTo(bx + r * 0.72, r * 0.1);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/**
 * Сторона тела (-1 / +1), на которую от взгляда `a` откладывается угол `k`: выбирается нижняя на экране,
 * чтобы снаряжение никогда не висело над головой. При равенстве (взгляд строго вверх/вниз) - правая.
 */
export function lowerFlank(a: number, k: number): 1 | -1 {
  return Math.sin(a + k) >= Math.sin(a - k) - 0.04 ? 1 : -1;
}

/**
 * Деревянный щит с металлической окантовкой. `raised` - поднят: держится на нижнем боку чуть впереди, лицо открыто;
 * иначе убран: висит на бедре сзади, маленький. `hit` 0..1 - отдача от удара. `a` - экранный угол взгляда.
 */
export function drawShield(c: CanvasRenderingContext2D, X: number, Y: number, r: number, a: number, raised: boolean, hit: number, now: number) {
  const k = raised ? 1.2 : 1.95;
  const ang = a + lowerFlank(a, k) * k;
  const off = raised ? r * 1.1 : r * 0.88;
  const sx = X + Math.cos(ang) * off - Math.cos(a) * hit * r * 0.25;
  const sy = Y - r * 0.1 + Math.sin(ang) * off * 0.86 - Math.sin(a) * hit * r * 0.2;
  const R = r * (raised ? 0.56 : 0.46);
  c.save();
  c.translate(sx, sy);
  if (raised) c.rotate(Math.sin(now / 90) * hit * 0.15);
  // тень от щита
  c.fillStyle = "rgba(0,0,0,0.18)";
  c.beginPath();
  c.ellipse(1, R * 0.15, R * 0.95, R * 1.0, 0, 0, Math.PI * 2);
  c.fill();
  // металлическая окантовка
  c.fillStyle = "#9aa6b4";
  c.beginPath();
  c.ellipse(0, 0, R * 0.92, R, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#e3eaf2";
  c.lineWidth = Math.max(1, R * 0.07);
  c.stroke();
  // деревянное полотно из досок
  c.save();
  c.beginPath();
  c.ellipse(0, 0, R * 0.76, R * 0.84, 0, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = "#b07a42";
  c.fillRect(-R, -R, R * 2, R * 2);
  c.strokeStyle = "rgba(70,40,16,0.6)";
  c.lineWidth = Math.max(1, R * 0.07);
  for (const k of [-0.45, 0, 0.45]) {
    c.beginPath();
    c.moveTo(k * R, -R);
    c.lineTo(k * R, R);
    c.stroke();
  }
  c.strokeStyle = "rgba(255,230,180,0.35)";
  c.beginPath();
  c.moveTo(-0.3 * R, -R * 0.7);
  c.lineTo(-0.3 * R, R * 0.5);
  c.stroke();
  c.restore();
  // умбон (металлическая бляха)
  c.fillStyle = "#cfd8e2";
  c.beginPath();
  c.arc(0, 0, R * 0.2, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#6b7684";
  c.lineWidth = Math.max(1, R * 0.05);
  c.stroke();
  if (hit > 0) {
    c.strokeStyle = `rgba(255,244,190,${hit})`;
    c.lineWidth = Math.max(1.5, R * 0.1);
    c.beginPath();
    c.ellipse(0, 0, R * (1.05 + (1 - hit) * 0.5), R * (1.1 + (1 - hit) * 0.5), 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

/** Стрела в полёте или воткнувшаяся: оперение, древко, наконечник; тень на земле. `X/Y` - экранная точка земли, `ang` - экранный угол. */
export function drawArrow(c: CanvasRenderingContext2D, a: ArrowView, X: number, Y: number, ang: number, zoom: number, now: number) {
  const stuck = a.endAt > 0 && a.endKind === 2;
  const fade = a.endAt > 0 && a.endKind !== 2 ? Math.max(0, 1 - (now - a.endAt) / 200) : stuck ? Math.max(0, Math.min(1, (2400 - (now - a.endAt)) / 600)) : 1;
  if (fade <= 0) return;
  const h = stuck ? 3 : 15;
  const len = 17 * zoom;
  c.save();
  c.globalAlpha = fade;
  // тень на земле
  if (!stuck) {
    c.fillStyle = "rgba(20,40,20,0.25)";
    c.beginPath();
    c.ellipse(X, Y, len * 0.5, len * 0.16, ang, 0, Math.PI * 2);
    c.fill();
  }
  c.translate(X, Y - h * zoom);
  c.rotate(ang);
  c.lineCap = "round";
  c.strokeStyle = "#8a5a2b";
  c.lineWidth = Math.max(1.4, 1.8 * zoom);
  c.beginPath();
  c.moveTo(-len * 0.5, 0);
  c.lineTo(len * 0.5, 0);
  c.stroke();
  c.fillStyle = "#d6dde5";
  c.beginPath();
  c.moveTo(len * 0.46, -2.4 * zoom);
  c.lineTo(len * 0.72, 0);
  c.lineTo(len * 0.46, 2.4 * zoom);
  c.closePath();
  c.fill();
  c.fillStyle = "#f4efe2";
  c.beginPath();
  c.moveTo(-len * 0.5, 0);
  c.lineTo(-len * 0.72, -2.8 * zoom);
  c.lineTo(-len * 0.4, 0);
  c.lineTo(-len * 0.72, 2.8 * zoom);
  c.closePath();
  c.fill();
  c.restore();
  void now;
}
