/** Река, берега, лодка, поплавок и следы лис: всё рисуется на клиенте, на сервере ничего из этого нет. */
import { BAY, SEA, BOAT, DOCK_SITE, FOX_PIER, LANDING, ISO_X, ISO_Y, NAV, PIER, RIVER, TERRITORIES, darknessOf, inWater, insideRects, landingGeom, nearestWater, openLandings, riverRects, warmthOf, type Pier, type Rect } from "./kingdomMap";
import type { KingdomWorld, PlayerView } from "./kingdomWorld";
import { VALLEY } from "./winter/config";

export type Proj = (x: number, y: number) => { X: number; Y: number };

/**
 * Изометрическая проекция линейна: X = ox + x*ax + y*bx, Y = oy + x*ay + y*by. Три вызова P за функцию вместо тысяч
 * (P создаёт объект на каждый вызов). Общий объект: читать поля в локальные переменные сразу, функции не вложены друг в друга.
 */
const aff = { ox: 0, oy: 0, ax: 0, ay: 0, bx: 0, by: 0 };
function affine(P: Proj) {
  const o = P(0, 0), a = P(1, 0), b = P(0, 1);
  aff.ox = o.X; aff.oy = o.Y;
  aff.ax = a.X - o.X; aff.ay = a.Y - o.Y;
  aff.bx = b.X - o.X; aff.by = b.Y - o.Y;
  return aff;
}

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const DAY = [52, 140, 196];
const DUSK = [196, 112, 96];
const NIGHT = [14, 28, 66];
const MORN = [128, 176, 206];

/** Цвет воды по времени суток: утро - светло-голубая, день - синяя, вечер - тёплая розовая, ночь - тёмная. */
export function waterColor(h: number): number[] {
  const dark = darknessOf(h);
  const warm = warmthOf(h);
  let col = mix(DAY, NIGHT, dark);
  if (warm > 0) col = mix(col, h < 12 ? MORN : DUSK, Math.min(1, warm) * 0.85);
  return col;
}

type Point = { X: number; Y: number };
type Coord = readonly [number, number];

const channel = NAV[0];
// Отмели обрамляют судоходную часть. Координаты суши, островов и фарватера остаются прежними.
const west: Coord[] = [[1081, 1598], [1070, 1700], [1062, 1800], [1077, 1920], [1070, 2050], [1051, 2200], [1076, 2350], [1062, 2480], [1082, 2620], [1114, 2707]];
const east: Coord[] = [[1720, 1596], [1782, 1704], [1796, 1826], [1765, 1955], [1783, 2080], [1763, 2230], [1795, 2374], [1785, 2510], [1798, 2630], [1758, 2712]];
const shore: Coord[] = [...west, [1230, 2722], [1370, 2715], [1550, 2724], ...[...east].reverse(), [1640, 1587], [1515, 1588], [1375, 1592], [1230, 1586]];
const ripples: Coord[] = [];
for (let y = channel.y0 + 30; y < channel.y1; y += 46) {
  for (let x = channel.x0 + (y * 7) % 61; x < channel.x1; x += 83) ripples.push([x, y]);
}

function visible(p: Point, W: number, H: number, margin: number) {
  return p.X >= -margin && p.X <= W + margin && p.Y >= -margin && p.Y <= H + margin;
}

const contourXY = new Float64Array(shore.length * 2);

function contour(c: CanvasRenderingContext2D, P: Proj, inset = 0) {
  const { ox, oy, ax, ay, bx, by } = affine(P);
  const n = shore.length;
  const xy = contourXY;
  for (let i = 0; i < n; i++) {
    const [sx, sy] = shore[i];
    const x = sx + (1420 - sx) * inset, y = sy + (2150 - sy) * inset;
    xy[i * 2] = ox + x * ax + y * bx;
    xy[i * 2 + 1] = oy + x * ay + y * by;
  }
  c.beginPath();
  c.moveTo((xy[(n - 1) * 2] + xy[0]) / 2, (xy[(n - 1) * 2 + 1] + xy[1]) / 2);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    c.quadraticCurveTo(xy[i * 2], xy[i * 2 + 1], (xy[i * 2] + xy[j * 2]) / 2, (xy[i * 2 + 1] + xy[j * 2 + 1]) / 2);
  }
  c.closePath();
}

export function drawWater(c: CanvasRenderingContext2D, P: Proj, zoom: number, W: number, H: number, world: KingdomWorld, now: number, decorNow = now) {
  const r = channel;
  const left = P(1040, 2730), right = P(1810, 1570);
  if (left.X > W || right.X < 0 || P(1040, 1570).Y > H || P(1810, 2730).Y < 0) return;
  const h = world.hour(now);
  const night = darknessOf(h);
  const col = waterColor(h);
  const t = decorNow / 1000;
  const rgb = (v: number[]) => `rgb(${v.join(",")})`;
  c.save();
  contour(c, P);
  const water = c.createLinearGradient(left.X, left.Y, right.X, right.Y);
  water.addColorStop(0, rgb(mix(col, [79, 163, 155], 0.28 - night * 0.19)));
  water.addColorStop(0.55, rgb(col));
  water.addColorStop(1, rgb(mix(col, [21, 68, 112], 0.27)));
  c.fillStyle = water;
  c.fill();
  c.clip();
  contour(c, P, 0.021);
  c.lineWidth = 25 * zoom;
  c.strokeStyle = `rgba(128,206,180,${0.14 - night * 0.07})`;
  c.stroke();
  c.lineWidth = 12 * zoom;
  c.strokeStyle = `rgba(158,218,192,${0.14 - night * 0.07})`;
  c.stroke();

  const light = mix(col, [226, 252, 255], 0.42 - 0.16 * night);
  c.strokeStyle = `rgba(${light.join(",")},0.45)`;
  c.lineWidth = Math.max(0.7, 1.3 * zoom);
  c.lineCap = "round";
  c.beginPath();
  const { ox, oy, ax, ay, bx, by } = affine(P);
  const margin = 38 * zoom;
  for (let i = 0; i < ripples.length; i++) {
    const wx = ripples[i][0], wy = ripples[i][1];
    const X = ox + wx * ax + wy * bx, Y = oy + wx * ay + wy * by;
    if (X < -margin || X > W + margin || Y < -margin || Y > H + margin) continue;
    const ph = Math.sin(t * 0.75 + wx * 0.013 + wy * 0.011);
    const len = (12 + 7 * ph) * zoom;
    c.moveTo(X - len + ph * 6 * zoom, Y);
    c.quadraticCurveTo(X, Y - (1.8 + ph) * zoom, X + len + ph * 6 * zoom, Y);
  }
  c.stroke();

  if (world.sites[DOCK_SITE]?.built) drawPierWater(c, P, zoom, W, H, PIER, night, t);
  if (world.territoryOpen(FOX_PIER.territory)) drawPierWater(c, P, zoom, W, H, FOX_PIER, night, t);
  // рыбы: иногда выпрыгивают (по детерминированному расписанию, без серверных сущностей)
  for (let i = 0; i < 5; i++) {
    const period = 7 + i * 1.7;
    const k = ((t + i * 3.1) % period) / period;
    if (k > 0.07) continue;
    const slot = Math.floor((t + i * 3.1) / period);
    const fx = r.x0 + 60 + ((slot * 131 + i * 197) % (r.x1 - r.x0 - 120));
    const fy = r.y0 + 100 + ((slot * 277 + i * 331) % (r.y1 - r.y0 - 200));
    const f = k / 0.07;
    const p = P(fx, fy);
    if (!visible(p, W, H, 38 * zoom)) continue;
    const arc = Math.sin(f * Math.PI);
    c.fillStyle = i % 5 === 0 ? "#f4c542" : "#c9d6e0";
    c.beginPath();
    c.ellipse(p.X, p.Y - arc * 14 * zoom, 6 * zoom, 2.6 * zoom, f * 1.2 - 0.6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.beginPath();
    c.ellipse(p.X, p.Y, (4 + 10 * f) * zoom, (2 + 4 * f) * zoom, 0, 0, Math.PI * 2);
    c.stroke();
  }
  // кильватер
  for (const w of world.wake) {
    const age = (now - w.born) / 1800;
    if (age >= 1) continue;
    const p = P(w.x, w.y);
    if (!visible(p, W, H, 42 * zoom)) continue;
    c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - age)})`;
    c.beginPath();
    c.ellipse(p.X, p.Y, (5 + 16 * age) * zoom, (2.5 + 8 * age) * zoom, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

function drawPierWater(c: CanvasRenderingContext2D, P: Proj, z: number, W: number, H: number, pier: Pier, night: number, t: number) {
  const { x, shore, direction, half } = pier;
  const tip = direction === 1 ? pier.y1 : pier.y0;
  const mid = P(x, (shore + tip) / 2);
  if (!visible(mid, W, H, 160 * z)) return;
  const trace = (spread: number, offset: number) => {
    const a = P(x - half - spread, shore), b = P(x + half + spread, shore);
    const d = P(x + half + spread, tip + spread * direction), e = P(x - half - spread, tip + spread * direction);
    polygon(c, [{ X: a.X + offset, Y: a.Y + 20 * z }, { X: b.X + offset, Y: b.Y + 20 * z },
      { X: d.X + offset, Y: d.Y + 20 * z }, { X: e.X + offset, Y: e.Y + 20 * z }]);
    c.fill();
  };
  c.fillStyle = "rgba(8,28,42,0.13)";
  trace(9, 9 * z);
  c.fillStyle = "rgba(8,25,36,0.29)";
  trace(1, 4 * z);
  c.strokeStyle = "rgba(194,237,226,0.24)";
  c.lineWidth = z;
  const supportCount = Math.ceil(Math.abs(tip - shore) / 58);
  for (let i = 1; i <= supportCount; i++) {
    const y = shore + (tip - shore - direction * 11) * i / supportCount;
    for (const dx of [5 - half, half - 5]) {
      const p = P(x + dx, y);
      c.beginPath();
      c.ellipse(p.X, p.Y + 23 * z, 8 * z, 2.2 * z, 0, 0, Math.PI);
      c.stroke();
    }
  }
  if (night < 0.05) return;
  const p = P(x + half, tip + direction * 20);
  c.save();
  c.translate(p.X, p.Y + 19 * z);
  c.scale(z, z * 0.44);
  const glow = c.createRadialGradient(0, 0, 1, 0, 0, 65);
  glow.addColorStop(0, `rgba(249,182,98,${0.45 * night})`);
  glow.addColorStop(0.45, `rgba(250,173,90,${0.19 * night})`);
  glow.addColorStop(1, "rgba(241,148,74,0)");
  c.fillStyle = glow;
  c.fillRect(-65, -65, 130, 130);
  c.restore();
  c.lineWidth = Math.max(0.8, 1.6 * z);
  for (let i = 0; i < 7; i++) {
    const wave = Math.sin(t * 1.8 + i * 1.6);
    const X = p.X + (i * 2 + wave * 4 - 7) * z, Y = p.Y + (2 + i * 4.5) * z;
    const w = (8 + (i % 3) * 4 + wave * 3) * z;
    c.strokeStyle = `rgba(255,216,151,${(0.38 - i * 0.045) * night})`;
    c.beginPath();
    c.moveTo(X - w, Y);
    c.quadraticCurveTo(X, Y - z, X + w, Y);
    c.stroke();
  }
}

function polygon(c: CanvasRenderingContext2D, points: Point[]) {
  c.beginPath();
  c.moveTo(points[0].X, points[0].Y);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i].X, points[i].Y);
  c.closePath();
}

/** Камни на суше: без пены и отражения в воде. */
const SHORE_ROCK = 3;
/** На столько камень отступает от края острова вглубь. */
const SHORE_IN = 28;

/** Точка на острове, с запасом от кромки под сам камень. */
function onIsland(x: number, y: number) {
  return TERRITORIES.some(({ rect: r }) => x > r.x0 + 18 && x < r.x1 - 18 && y > r.y0 + 18 && y < r.y1 - 18);
}

const bankDetails: { x: number; y: number; k: number; kind: number }[] = [];
for (const [index, bank] of [west, east].entries()) {
  for (let i = 0; i < bank.length - 1; i++) {
    const [xa, ya] = bank[i], [xb, yb] = bank[i + 1];
    for (let j = 0; j < 3; j++) {
      const k = i * 3 + j + index * 7;
      const t = (j + 0.24 + (k * 11 % 7) / 16) / 3;
      const inset = (index ? -1 : 1) * (28 + k * 13 % 21);
      const wy = ya + (yb - ya) * t;
      const wx = xa + (xb - xa) * t + inset;
      const x = index ? Math.min(wx, channel.x1 + 8) : Math.max(wx, channel.x0 + 7);
      const kind = (k * 7 % 13) % 3;
      // камни лежат на берегу, а не в воде: по другую сторону кромки
      const landX = xa + (xb - xa) * t - (index ? -1 : 1) * 22;
      // после разлива за старой кромкой не везде суша: камень кладём только на остров, иначе на его месте камыш
      if (kind !== 0) bankDetails.push({ x, y: wy, k, kind });
      else if (onIsland(landX, wy)) bankDetails.push({ x: landX, y: wy, k, kind: SHORE_ROCK });
      else bankDetails.push({ x, y: wy, k, kind: 1 });
    }
  }
}
for (const [x, y] of [[1165, 1672], [1200, 1664], [1458, 1669], [1525, 1657], [1594, 1654],
  [1278, 2675], [1350, 2683], [1400, 2686], [1631, 2683], [1675, 2675], [1730, 2681]]) {
  // у этих отмелей берега рядом нет: вместо камней камыш
  bankDetails.push({ x, y, k: x + y, kind: x % 3 || 1 });
}

function ellipse(c: CanvasRenderingContext2D, X: number, Y: number, rx: number, ry: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(X, Y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

/** Камни, камыш и пена в отдельных мелководных пятнах вдоль русла. */
export function drawBanks(c: CanvasRenderingContext2D, P: Proj, z: number, W: number, H: number, now: number) {
  drawBankList(c, P, z, W, H, now, bankDetails);
}

/** Камень отмели: две закрашенные грани по неизменным контурам (без временных массивов и объектов). */
const ROCK_BASE = [-1, 0.2, -0.55, -0.8, 0.25, -1, 0.85, -0.53, 1, 0.3, 0.32, 0.65, -0.7, 0.55];
const ROCK_LIGHT = [-1, 0.2, -0.55, -0.8, 0.25, -1, 0.85, -0.53, 0.32, -0.25, -0.55, -0.05];
function rockFace(c: CanvasRenderingContext2D, pts: number[], X: number, Y: number, size: number, ox: number, oy: number, r: number, fill: string) {
  c.beginPath();
  c.moveTo(X + (ox + pts[0] * r) * size, Y + (oy + pts[1] * r) * size);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(X + (ox + pts[i] * r) * size, Y + (oy + pts[i + 1] * r) * size);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
function bankRock(c: CanvasRenderingContext2D, X: number, Y: number, size: number, ox: number, oy: number, r: number) {
  rockFace(c, ROCK_BASE, X, Y, size, ox, oy, r, "#62747a");
  rockFace(c, ROCK_LIGHT, X, Y, size, ox, oy, r, "#a5aea4");
}

function drawBankList(c: CanvasRenderingContext2D, P: Proj, z: number, W: number, H: number, now: number, details: { x: number; y: number; k: number; kind: number }[]) {
  c.save();
  c.lineCap = "round";
  const { ox, oy, ax, ay, bx, by } = affine(P);
  const margin = 36 * z;
  for (let d = 0; d < details.length; d++) {
    const { x, y, k, kind } = details[d];
    const X = ox + x * ax + y * bx, Y = oy + x * ay + y * by;
    if (X < -margin || X > W + margin || Y < -margin || Y > H + margin) continue;
    const size = (0.75 + (k * 3 % 8) * 0.065) * z;
    if (kind === SHORE_ROCK) {
      ellipse(c, X + 2 * size, Y + 2 * size, 13 * size, 5 * size, "rgba(31,62,40,0.24)");
      bankRock(c, X, Y, size, 7, 1, 4);
      bankRock(c, X, Y, size, -3, -1, 8);
      continue;
    }
    c.strokeStyle = "rgba(215,244,234,0.38)";
    c.lineWidth = size;
    c.beginPath();
    c.ellipse(X, Y + 3 * size, 16 * size, 5 * size, -0.14, 0.08 + Math.sin(now / 1300 + k) * 0.24, 2.65);
    c.stroke();
    if (kind === 2) continue;
    {
      ellipse(c, X, Y + size, 12 * size, 4 * size, "rgba(54,81,59,0.43)");
      for (let i = -2; i <= 2; i++) {
        const bx = X + i * 3 * size;
        const h = (15 + (k + (i + 2) * 7) % 11) * size;
        const lean = (i * 2 + Math.sin(now / 920 + k) * 2.1) * size;
        c.strokeStyle = i % 2 ? "#a4a655" : "#597545";
        c.lineWidth = 1.75 * size;
        c.beginPath();
        c.moveTo(bx, Y);
        c.quadraticCurveTo(bx + lean * 0.3, Y - h * 0.65, bx + lean, Y - h);
        c.moveTo(bx, Y - h * 0.32);
        c.quadraticCurveTo(bx + i * 3 * size, Y - h * 0.64, bx + (i * 4 + 2) * size, Y - h * 0.49);
        c.stroke();
        if (i % 2 === 0) {
          c.strokeStyle = "#775337";
          c.lineWidth = 3 * size;
          c.beginPath();
          c.moveTo(bx + lean, Y - h - 3 * size);
          c.lineTo(bx + lean * 0.86, Y - h + 2 * size);
          c.stroke();
        }
      }
    }
  }
  c.restore();
}

export function drawPierLantern(c: CanvasRenderingContext2D, P: Proj, z: number, pier: Pier, night: number) {
  const tip = pier.direction === 1 ? pier.y1 : pier.y0;
  const p = P(pier.x + pier.half - 5, tip - pier.direction * 13);
  const { X, Y } = p;
  if (night > 0.04) {
    const light = c.createRadialGradient(X, Y - 22 * z, 0, X, Y - 22 * z, 39 * z);
    light.addColorStop(0, `rgba(255,200,106,${0.43 * night})`);
    light.addColorStop(1, "rgba(255,183,89,0)");
    c.fillStyle = light;
    c.fillRect(X - 39 * z, Y - 61 * z, 78 * z, 78 * z);
  }
  c.fillStyle = "#53382c";
  c.fillRect(X - 2 * z, Y - 24 * z, 4 * z, 24 * z);
  c.fillRect(X - 5 * z, Y - 30 * z, 10 * z, 13 * z);
  c.fillStyle = night > 0.25 ? "#ffe6a6" : "#cda35f";
  c.fillRect(X - 3 * z, Y - 27 * z, 6 * z, 7 * z);
  c.fillStyle = "#71503c";
  c.fillRect(X - 6 * z, Y - 31 * z, 12 * z, 2 * z);
}

function fishingPoint(world: KingdomWorld, p: PlayerView) {
  const wp = nearestWater(world.chapter, p.x + Math.cos(p.ang) * 90, p.y + Math.sin(p.ang) * 90);
  const pier = wp.y < FOX_PIER.y0 ? PIER : FOX_PIER;
  const open = pier === PIER ? world.sites[DOCK_SITE]?.built : world.territoryOpen(FOX_PIER.territory);
  if (open && wp.y >= pier.y0 && wp.y <= pier.y1 && Math.abs(wp.x - pier.x) <= pier.half) {
    wp.x = pier.x + (pier.half + 7) * (wp.x < pier.x ? -1 : 1);
  }
  return wp;
}

/** Поплавок и брызги. Позиция поплавка - вычисляется на клиенте: точка воды перед рыбаком. */
export function drawFishing(c: CanvasRenderingContext2D, P: Proj, zoom: number, world: KingdomWorld, now: number) {
  for (const [slot, f] of world.fishing) {
    const p: PlayerView | undefined = world.players[slot];
    if (!p) continue;
    const wp = fishingPoint(world, p);
    const q = P(wp.x, wp.y);
    const bite = f.st === 2;
    const dip = bite ? Math.sin(now / 55) * 3 * zoom : Math.sin(now / 400) * 1 * zoom;
    const s = P(p.x, p.y);
    c.strokeStyle = "rgba(240,240,240,0.7)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(s.X, s.Y - 20 * zoom);
    c.quadraticCurveTo((s.X + q.X) / 2, Math.min(s.Y, q.Y) - 24 * zoom, q.X, q.Y + dip);
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.6)";
    c.beginPath();
    c.ellipse(q.X, q.Y + dip + 2 * zoom, (6 + ((now / 120) % 5)) * zoom, 3 * zoom, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#e84a3a";
    c.beginPath();
    c.arc(q.X, q.Y + dip - 2 * zoom, 3.4 * zoom, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.fillRect(q.X - 3.4 * zoom, q.Y + dip - 3 * zoom, 6.8 * zoom, 1.4 * zoom);
    if (bite) {
      c.fillStyle = "#fff";
      c.font = `700 ${Math.round(16 * zoom)}px system-ui, sans-serif`;
      c.textAlign = "center";
      c.fillText("!", s.X, s.Y - 52 * zoom);
    }
  }
  for (const ct of world.catches) {
    const p = world.players[ct.slot];
    if (!p) continue;
    const k = (now - ct.born) / 1400;
    const wp = fishingPoint(world, p);
    const q = P(wp.x, wp.y);
    const s = P(p.x, p.y);
    const X = q.X + (s.X - q.X) * Math.min(1, k * 1.4);
    const Y = q.Y + (s.Y - q.Y) * Math.min(1, k * 1.4) - Math.sin(Math.min(1, k * 1.4) * Math.PI) * 30 * zoom;
    c.fillStyle = ct.code === "g" ? "#f6c93a" : ct.code === "o" ? "#c46a3a" : "#aab4bd";
    c.beginPath();
    c.ellipse(X, Y, 8 * zoom, 3.6 * zoom, k * 6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`;
    c.beginPath();
    c.ellipse(q.X, q.Y, (6 + 18 * k) * zoom, (3 + 8 * k) * zoom, 0, 0, Math.PI * 2);
    c.stroke();
  }
}

export { BOAT };


/** Сколько длится разлив реки на экране, мс. */
export const RIVER_MS = 6500;
const RIVER_CENTER = { x: 1420, y: 2150 };
const RIVER_REACH = 4600;

interface RiverCache {
  key: Rect[];
  ripples: Map<number, Map<number, Coord[]>>;
  decor: { x: number; y: number; k: number; kind: number }[];
  jumps: Coord[];
}
let riverCache: RiverCache | null = null;
const WAVE_CELL = 180;
/** Линии пены вдоль краёв территорий: [x0, y0, x1, y1, передний край 0|1] подряд, считаются один раз. */
const FOAM = TERRITORIES.filter((tr) => tr.id !== BAY.territory).map((tr) => {
  const R = tr.rect;
  return { chapter: tr.chapter, edges: [R.x0, R.y0, R.x1, R.y0, 0, R.x0, R.y0, R.x0, R.y1, 0, R.x0, R.y1, R.x1, R.y1, 1, R.x1, R.y0, R.x1, R.y1, 1] };
});

const rippleIndex = (ripples: Coord[]) => {
  const index: RiverCache["ripples"] = new Map();
  for (const point of ripples) {
    const [x, y] = point;
    const sx = Math.floor((x - y) * ISO_X / WAVE_CELL);
    const sy = Math.floor((x + y) * ISO_Y / WAVE_CELL);
    let column = index.get(sx);
    if (!column) index.set(sx, column = new Map());
    let bucket = column.get(sy);
    if (!bucket) column.set(sy, bucket = []);
    bucket.push(point);
  }
  return index;
};

function riverData(rects: Rect[], chapter: number): RiverCache {
  if (riverCache && riverCache.key === rects) return riverCache;
  const ripples: Coord[] = [];
  const decor: RiverCache["decor"] = [];
  const bridges = TERRITORIES.filter((t) => t.bridge).map((t) => t.bridge!.rect);
  const landings = openLandings(chapter).map((l) => landingGeom(l).deck);
  for (const r of rects) {
    for (let y = Math.ceil(r.y0 / 46) * 46 + 23; y < r.y1; y += 46) {
      for (let x = r.x0 + ((y * 7) % 61); x < r.x1; x += 83) ripples.push([x, y]);
    }
  }
  // камыш и камни вдоль берегов открытых островов (главным образом на дальней стороне, чтобы не лезть на борт острова)
  let k = 0;
  for (const t of TERRITORIES) {
    if (t.chapter > chapter) continue;
    const R = t.rect;
    for (const edge of ["n", "w", "s", "e"] as const) {
      const horiz = edge === "n" || edge === "s";
      const a0 = horiz ? R.x0 : R.y0, a1 = horiz ? R.x1 : R.y1;
      for (let a = a0 + 60; a < a1 - 40; a += 130 + ((k * 17) % 70)) {
        k++;
        const out = edge === "n" || edge === "w" ? 22 + (k * 13) % 30 : 120 + (k * 13) % 50;
        const x = horiz ? a : edge === "w" ? R.x0 - out : R.x1 + out;
        const y = horiz ? (edge === "n" ? R.y0 - out : R.y1 + out) : a;
        if (!inWater(chapter, x, y)) continue;
        if ([...bridges, ...landings].some((b) => x > b.x0 - 90 && x < b.x1 + 90 && y > b.y0 - 90 && y < b.y1 + 90)) continue;
        if (insideRects(x, y, NAV)) continue;
        const kind = (k * 7 % 13) % 3;
        if (kind !== 0) decor.push({ x, y, k, kind });
        // камень переезжает на остров; у бухты берег неровный, там свои камни (kingdomBay)
        else if (t.id !== BAY.territory) {
          const sx = horiz ? a : edge === "w" ? R.x0 + SHORE_IN : R.x1 - SHORE_IN;
          const sy = horiz ? (edge === "n" ? R.y0 + SHORE_IN : R.y1 - SHORE_IN) : a;
          decor.push({ x: sx, y: sy, k, kind: SHORE_ROCK });
        }
      }
    }
  }
  const jumps: Coord[] = [];
  for (let i = 0; i < 6; i++) {
    const r = rects[(i * 5 + 1) % rects.length];
    jumps.push([r.x0 + (r.x1 - r.x0) * (0.3 + (i % 3) * 0.2), r.y0 + (r.y1 - r.y0) * (0.35 + (i % 2) * 0.3)]);
  }
  riverCache = { key: rects, ripples: rippleIndex(ripples), decor, jumps };
  return riverCache;
}

/** Разлившаяся река: вода между островами. Волна разлива идёт от старого русла, потом вода остаётся навсегда. */
/**
 * Вода до края экрана: за пределами речных прямоугольников оставался светлый фон («белые квадраты»).
 * Тот же градиент, что у реки, поэтому шва на границе нет; волны и рябь рисует drawRiver поверх.
 */
export function drawWaterBackdrop(c: CanvasRenderingContext2D, P: Proj, W: number, H: number, world: KingdomWorld, now: number) {
  const h = world.hour(now);
  const night = darknessOf(h);
  const col = waterColor(h);
  const rgb = (v: number[]) => `rgb(${v.join(",")})`;
  const left = P(-200, 4900), right = P(3300, -200);
  const g = c.createLinearGradient(left.X, left.Y, right.X, right.Y);
  g.addColorStop(0, rgb(mix(col, [79, 163, 155], 0.28 - night * 0.19)));
  g.addColorStop(0.55, rgb(col));
  g.addColorStop(1, rgb(mix(col, [21, 68, 112], 0.27)));
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

const SEA_STEP_X = 150;
const SEA_STEP_Y = 120;

/** Рябь открытого моря вне разлива: считается только для видимого куска, в общий путь волн. */
function seaRipples(c: CanvasRenderingContext2D, ox: number, oy: number, sx: number, sy: number, zoom: number, W: number, H: number, t: number, river: Rect[], chapter: number, stride: number) {
  // мировые координаты углов экрана
  const wx = (X: number, Y: number) => ((X - ox) / sx + (Y - oy) / sy) / 2;
  const wy = (X: number, Y: number) => ((Y - oy) / sy - (X - ox) / sx) / 2;
  const x0 = Math.max(SEA.x0, wx(0, 0)), x1 = Math.min(SEA.x1, wx(W, H));
  const y0 = Math.max(SEA.y0, wy(W, 0)), y1 = Math.min(SEA.y1, wy(0, H));
  const step = stride > 1 ? 1.5 : 1;
  const dx = SEA_STEP_X * step, dy = SEA_STEP_Y * step;
  const lands = TERRITORIES.filter((tr) => tr.chapter <= chapter).map((tr) => tr.rect);
  for (let gy = Math.floor(y0 / dy) * dy; gy <= y1; gy += dy) {
    for (let gx = Math.floor(x0 / dx) * dx; gx <= x1; gx += dx) {
      const x = gx + ((gy * 7) % 97), y = gy + ((gx * 5) % 61);
      const X = ox + (x - y) * sx, Y = oy + (x + y) * sy;
      if (X < -40 || X > W + 40 || Y < -40 || Y > H + 40) continue;
      if (insideRects(x, y, river) || insideRects(x, y, lands)) continue;
      const ph = Math.sin(t * 0.75 + x * 0.013 + y * 0.011);
      const len = (12 + 7 * ph) * zoom;
      c.moveTo(X - len + ph * 6 * zoom, Y);
      c.quadraticCurveTo(X, Y - (1.8 + ph) * zoom, X + len + ph * 6 * zoom, Y);
    }
  }
}

/** Стена тумана на краю мира: видно, где море кончается. */
function seaFog(c: CanvasRenderingContext2D, P: Proj, zoom: number, W: number, H: number, t: number, night: number, valley: boolean) {
  const tone = night > 0.5 ? "120,140,165" : "225,238,242";
  const R = 190 * zoom;
  // Снежная долина уходит западнее моря: стена тумана отодвигается за её лес
  const west = valley ? VALLEY.rect.x0 - 160 : SEA.x0;
  const puff = (x: number, y: number, i: number) => {
    if (valley && x > VALLEY.rect.x0 - 100 && x < VALLEY.rect.x1 && y > VALLEY.rect.y0 - 100 && y < VALLEY.rect.y1 + 100) return;
    // восточный край проходит вплотную к дальним островам: туман не ложится на сушу
    if (TERRITORIES.some((tr) => x > tr.rect.x0 - 150 && x < tr.rect.x1 + 150 && y > tr.rect.y0 - 150 && y < tr.rect.y1 + 150)) return;
    const q = P(x + Math.sin(t * 0.21 + i) * 26, y + Math.cos(t * 0.17 + i * 2) * 26);
    if (q.X < -R || q.X > W + R || q.Y < -R || q.Y > H + R) return;
    const g = c.createRadialGradient(q.X, q.Y, 0, q.X, q.Y, R);
    g.addColorStop(0, `rgba(${tone},0.75)`);
    g.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = g;
    c.fillRect(q.X - R, q.Y - R, R * 2, R * 2);
  };
  let i = 0;
  for (let x = west; x <= SEA.x1; x += 170) {
    puff(x, SEA.y0 - 60, i++);
    puff(x, SEA.y1 + 60, i++);
  }
  for (let y = SEA.y0 + 170; y < SEA.y1; y += 170) {
    puff(west - 60, y, i++);
    puff(SEA.x1 + 60, y, i++);
  }
}

export function drawRiver(c: CanvasRenderingContext2D, P: Proj, zoom: number, W: number, H: number, world: KingdomWorld, now: number, decorNow = now, rippleStride = 1) {
  const rects = riverRects(world.chapter);
  if (!rects.length) return;
  const since = world.riverAt ? now - world.riverAt : Infinity;
  const k = Math.min(1, since / RIVER_MS);
  const data = riverData(rects, world.chapter);
  const h = world.hour(now);
  const night = darknessOf(h);
  const col = waterColor(h);
  const t = decorNow / 1000;
  const rgb = (v: number[]) => `rgb(${v.join(",")})`;
  const left = P(-200, 4900), right = P(3300, -200);
  const deep = c.createLinearGradient(left.X, left.Y, right.X, right.Y);
  deep.addColorStop(0, rgb(mix(col, [79, 163, 155], 0.28 - night * 0.19)));
  deep.addColorStop(0.55, rgb(col));
  deep.addColorStop(1, rgb(mix(col, [21, 68, 112], 0.27)));
  const E = 2;
  const zero = P(0, 0);
  const waveMargin = 38 * zoom;
  const cell = WAVE_CELL * zoom;
  const minX = Math.floor((-waveMargin - zero.X) / cell);
  const maxX = Math.floor((W + waveMargin - zero.X) / cell);
  const minY = Math.floor((-waveMargin - zero.Y) / cell);
  const maxY = Math.floor((H + waveMargin - zero.Y) / cell);
  const sx = ISO_X * zoom;
  const sy = ISO_Y * zoom;
  const spanX = E * 2 * sx, spanY = E * 2 * sy;
  const paint = () => {
    // Прямоугольники разлива задают геометрию воды, а не видимую линию берега.
    // Не обводим их: сплошной фон уже совпадает с градиентом воды.
    const all = new Path2D();
    for (const r of rects) {
      const min = zero.X + (r.x0 - r.y1) * sx - spanX;
      const max = zero.X + (r.x1 - r.y0) * sx + spanX;
      const top = zero.Y + (r.x0 + r.y0) * sy - spanY;
      const bottom = zero.Y + (r.x1 + r.y1) * sy + spanY;
      if (max < -40 || min > W + 40 || bottom < -40 || top > H + 40) continue;
      all.moveTo(zero.X + (r.x0 - r.y0) * sx, top);
      all.lineTo(max, zero.Y + (r.x1 + r.y0) * sy);
      all.lineTo(zero.X + (r.x1 - r.y1) * sx, bottom);
      all.lineTo(min, zero.Y + (r.x0 + r.y1) * sy);
      all.closePath();
    }
    c.fillStyle = deep;
    c.fill(all);
  };
  c.save();
  if (k < 1) {
    const ease = 1 - Math.pow(1 - k, 2.2);
    const ring = (rad: number) => {
      c.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const q = P(RIVER_CENTER.x + Math.cos(a) * rad, RIVER_CENTER.y + Math.sin(a) * rad);
        if (i) c.lineTo(q.X, q.Y);
        else c.moveTo(q.X, q.Y);
      }
      c.closePath();
    };
    const rad = ease * RIVER_REACH;
    c.save();
    ring(rad * 1.06);
    c.clip();
    c.globalAlpha = 0.45;
    paint();
    c.restore();
    c.save();
    ring(rad);
    c.clip();
    paint();
    c.restore();
  } else paint();

  // блики, пена у берегов, рыбы
  const alpha = k < 1 ? 0.4 + 0.6 * k : 1;
  const light = mix(col, [226, 252, 255], 0.42 - 0.16 * night);
  c.strokeStyle = `rgba(${light.join(",")},${0.45 * alpha})`;
  c.lineWidth = Math.max(0.7, 1.3 * zoom);
  c.lineCap = "round";
  c.beginPath();
  for (let bx = minX; bx <= maxX; bx++) {
    const column = data.ripples.get(bx);
    if (!column) continue;
    for (let by = minY; by <= maxY; by++) {
      const bucket = column.get(by);
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i += rippleStride) {
        const wx = bucket[i][0], wy = bucket[i][1];
        if (k < 1 && Math.hypot(wx - RIVER_CENTER.x, wy - RIVER_CENTER.y) > k * RIVER_REACH) continue;
        const X = zero.X + (wx - wy) * sx;
        const Y = zero.Y + (wx + wy) * sy;
        if (X < -waveMargin || X > W + waveMargin || Y < -waveMargin || Y > H + waveMargin) continue;
        const ph = Math.sin(t * 0.75 + wx * 0.013 + wy * 0.011);
        const len = (12 + 7 * ph) * zoom;
        c.moveTo(X - len + ph * 6 * zoom, Y);
        c.quadraticCurveTo(X, Y - (1.8 + ph) * zoom, X + len + ph * 6 * zoom, Y);
      }
    }
  }
  if (world.chapter >= BAY.chapter) seaRipples(c, zero.X, zero.Y, sx, sy, zoom, W, H, t, rects, world.chapter, rippleStride);
  c.stroke();
  if (world.chapter >= BAY.chapter) seaFog(c, P, zoom, W, H, t, night, world.winter.on("valley"));
  // пена вдоль островов: у дальних краёв на линии берега, у передних - у подножия обрыва
  c.strokeStyle = `rgba(230,250,244,${(0.5 - night * 0.25) * alpha})`;
  c.lineWidth = 2.2 * zoom;
  c.setLineDash([18 * zoom, 14 * zoom]);
  const front = 48 * zoom;
  for (const tr of FOAM) {
    if (tr.chapter > world.chapter) continue;
    const e = tr.edges;
    for (let i = 0; i < e.length; i += 5) {
      const ax = zero.X + (e[i] - e[i + 1]) * sx, ay = zero.Y + (e[i] + e[i + 1]) * sy;
      const bx = zero.X + (e[i + 2] - e[i + 3]) * sx, by = zero.Y + (e[i + 2] + e[i + 3]) * sy;
      if (Math.max(ax, bx) < -40 || Math.min(ax, bx) > W + 40 || Math.max(ay, by) + front < -40 || Math.min(ay, by) - 40 > H) continue;
      const dy = e[i + 4] ? front : -1;
      c.lineDashOffset = -t * 6 * zoom;
      c.beginPath();
      c.moveTo(ax, ay + dy);
      c.lineTo(bx, by + dy);
      c.stroke();
    }
  }
  c.setLineDash([]);
  for (let i = 0; i < data.jumps.length; i++) {
    const period = 8 + i * 1.9;
    const q = ((t + i * 2.7) % period) / period;
    if (q > 0.07) continue;
    const f = q / 0.07;
    const [fx, fy] = data.jumps[i];
    if (k < 1 && Math.hypot(fx - RIVER_CENTER.x, fy - RIVER_CENTER.y) > k * RIVER_REACH) continue;
    const p = P(fx, fy);
    if (!visible(p, W, H, 38 * zoom)) continue;
    const arc = Math.sin(f * Math.PI);
    c.fillStyle = i % 4 === 0 ? "#f4c542" : "#c9d6e0";
    c.beginPath();
    c.ellipse(p.X, p.Y - arc * 14 * zoom, 6 * zoom, 2.6 * zoom, f * 1.2 - 0.6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.beginPath();
    c.ellipse(p.X, p.Y, (4 + 10 * f) * zoom, (2 + 4 * f) * zoom, 0, 0, Math.PI * 2);
    c.stroke();
  }
  // кильватер лодок на новой воде рисуется тем же списком, что и на старом русле
  for (const w of world.wake) {
    if (insideRects(w.x, w.y, NAV)) continue;
    const age = (now - w.born) / 1800;
    if (age >= 1) continue;
    const p = P(w.x, w.y);
    if (!visible(p, W, H, 42 * zoom)) continue;
    c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - age)})`;
    c.beginPath();
    c.ellipse(p.X, p.Y, (5 + 16 * age) * zoom, (2.5 + 8 * age) * zoom, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  // фонари мини-причалов ночью
  if (night > 0.05) {
    for (const l of openLandings(world.chapter)) {
      const g = landingGeom(l);
      const p = P(g.tip.x - g.dir[0] * 14, g.tip.y - g.dir[1] * 14);
      if (!visible(p, W, H, 80 * zoom)) continue;
      const glow = c.createRadialGradient(p.X, p.Y - 30 * zoom, 0, p.X, p.Y - 30 * zoom, 46 * zoom);
      glow.addColorStop(0, `rgba(255,200,106,${0.4 * night})`);
      glow.addColorStop(1, "rgba(255,183,89,0)");
      c.fillStyle = glow;
      c.fillRect(p.X - 46 * zoom, p.Y - 76 * zoom, 92 * zoom, 92 * zoom);
    }
  }
}

/** Камыш и камни на берегах новой воды (после островов, как у старого русла). */
export function drawRiverBanks(c: CanvasRenderingContext2D, P: Proj, z: number, W: number, H: number, world: KingdomWorld, now: number, decorNow = now) {
  const rects = riverRects(world.chapter);
  if (!rects.length) return;
  const k = world.riverAt ? Math.min(1, (now - world.riverAt) / RIVER_MS) : 1;
  const decor = riverData(rects, world.chapter).decor;
  const list = k >= 1 ? decor : decor.filter((d) => Math.hypot(d.x - RIVER_CENTER.x, d.y - RIVER_CENTER.y) <= k * RIVER_REACH);
  drawBankList(c, P, z, W, H, decorNow, list);
}

void RIVER;
void LANDING;
