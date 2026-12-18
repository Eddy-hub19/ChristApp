/**
 * Глава 29: древний остров. Земля (каменные дороги, плиты площадей, мох, трещины) рисуется в спрайте острова (`ancientGround`), крупные предметы -
 * «кусочки» с глубиной, как лес, крепость и горный остров: большой закрытый храм с анимированными каменными воротами, разрушенные колонны, арки,
 * статуи, остатки домов, светящиеся глифы, завал над первой табличкой, механизм, каменные диски, нажимные плиты, алтарь, фреска и колонна порядка.
 * Палитра приглушённая сине-зелёная и песочная (тайна и древность, не ужас). Всё детерминировано; состояние берётся из `world.anc`.
 */
import { ANCIENT, ANCIENT_TABLETS_MASK, ISO_X, ISO_Y, TEMPLE_BODY, TEMPLE_ENTRANCE, TERRITORIES, LANDINGS, landingGeom, guardCount, guardSpot, rng } from "./kingdomMap";
import { ell, post, prism, poly, type Cols, type Piece, type PieceEnv } from "./kingdomFort";
import type { CaveMobView, KingdomWorld } from "./kingdomWorld";

type XY = readonly [number, number];
const P2 = (x: number, y: number): [number, number] => [(x - y) * ISO_X, (x + y) * ISO_Y];

// ---------------------------------------------------------------------------------------------- планировка

/** Основная каменная дорога от причала через площадь стражей к воротам храма и ответвления к завалу, механизму, алтарю и шестерням. */
export const ANCIENT_ROAD: readonly XY[] = [[4452, 1680], [4520, 1676], [4590, 1690], [4660, 1704], [4725, 1692], [4790, 1650], [4830, 1590], [4830, 1520], [4830, 1450]];
export const ANCIENT_BRANCHES: readonly (readonly XY[])[] = [
  [[4590, 1690], [4584, 1610], [4574, 1535], [4560, 1470]],
  [[4640, 1760], [4650, 1830], [4690, 1895]],
  [[4725, 1692], [4800, 1722], [4900, 1726], [5000, 1748], [5075, 1780]],
  [[4800, 1722], [4872, 1840], [4940, 1925]],
  [[5000, 1748], [5086, 1830], [5120, 1885]],
  [[4830, 1560], [4700, 1560]],
  [[4830, 1560], [4975, 1560]],
  [[5000, 1748], [5060, 1700], [5070, 1630]],
  [[4690, 1895], [4745, 1945]],
  [[4640, 1760], [4560, 1850]],
];
/** Светящиеся глифовые камни (по ним же играют «пинги»): место, символ. */
export const ANCIENT_GLYPHS: readonly { x: number; y: number; sym: number }[] = [
  { x: 4468, y: 1650, sym: 0 }, { x: 4468, y: 1712, sym: 1 }, { x: 4640, y: 1640, sym: 3 }, { x: 4760, y: 1780, sym: 2 }, { x: 4620, y: 1580, sym: 4 }, { x: 4720, y: 1610, sym: 5 },
  { x: 4905, y: 1650, sym: 0 }, { x: 4985, y: 1640, sym: 1 }, { x: 5150, y: 1790, sym: 4 }, { x: 4880, y: 1795, sym: 3 }, { x: 4585, y: 1940, sym: 2 }, { x: 4985, y: 1990, sym: 5 },
  { x: 4770, y: 1450, sym: 4 }, { x: 4890, y: 1450, sym: 2 }, { x: 4540, y: 1560, sym: 1 }, { x: 5110, y: 1540, sym: 0 },
];

const AMBER = "255,190,90";
const CYAN = "120,205,255";

const STONE: Cols = { l: "#8d9996", r: "#6c7977", t: "#aab6b0", line: "rgba(28,44,46,0.3)" };
const STONE_D: Cols = { l: "#7a8886", r: "#5d6a69", t: "#97a39f", line: "rgba(28,44,46,0.32)" };
const SAND: Cols = { l: "#baa982", r: "#968764", t: "#d1c398", line: "rgba(70,56,30,0.3)" };
const DARK: Cols = { l: "#3c4a4c", r: "#2c3839", t: "#4d5d5e", line: "rgba(10,20,22,0.4)" };
const MOSS = "#5f8a62";
const MOSS_D = "#476e4d";

const mk = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: ANCIENT.chapter, terr: ANCIENT.territory, margin, draw });

function segDist(x: number, y: number, a: XY, b: XY): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
}
function nearLine(x: number, y: number, line: readonly XY[], r: number): boolean {
  for (let i = 0; i + 1 < line.length; i++) if (segDist(x, y, line[i], line[i + 1]) < r) return true;
  return false;
}

// ---------------------------------------------------------------------------------------------- глифы

/** Шесть древних символов: 0 солнце, 1 луна, 2 волна, 3 лист, 4 звезда, 5 гора. Рисуются штрихом в квадрате [-s, s], стиль задаёт вызывающий. */
export function glyphPath(c: CanvasRenderingContext2D, sym: number, s: number) {
  c.beginPath();
  switch (((sym % 6) + 6) % 6) {
    case 0:
      c.arc(0, 0, s * 0.42, 0, Math.PI * 2);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        c.moveTo(Math.cos(a) * s * 0.58, Math.sin(a) * s * 0.58);
        c.lineTo(Math.cos(a) * s * 0.92, Math.sin(a) * s * 0.92);
      }
      break;
    case 1:
      c.arc(0, 0, s * 0.7, -Math.PI * 0.62, Math.PI * 0.62);
      c.arc(s * 0.32, 0, s * 0.56, Math.PI * 0.55, -Math.PI * 0.55, true);
      break;
    case 2:
      for (let k = -1; k <= 1; k++) {
        c.moveTo(-s * 0.9, k * s * 0.5);
        for (let i = 1; i <= 4; i++) c.quadraticCurveTo(-s * 0.9 + (i - 0.5) * s * 0.45, k * s * 0.5 + (i % 2 ? -s * 0.26 : s * 0.26), -s * 0.9 + i * s * 0.45, k * s * 0.5);
      }
      break;
    case 3:
      c.moveTo(0, -s * 0.95);
      c.quadraticCurveTo(s * 0.8, -s * 0.2, 0, s * 0.8);
      c.quadraticCurveTo(-s * 0.8, -s * 0.2, 0, -s * 0.95);
      c.moveTo(0, -s * 0.7);
      c.lineTo(0, s * 1.0);
      break;
    case 4:
      c.moveTo(0, -s);
      c.quadraticCurveTo(s * 0.12, -s * 0.12, s, 0);
      c.quadraticCurveTo(s * 0.12, s * 0.12, 0, s);
      c.quadraticCurveTo(-s * 0.12, s * 0.12, -s, 0);
      c.quadraticCurveTo(-s * 0.12, -s * 0.12, 0, -s);
      break;
    default:
      c.moveTo(-s * 0.95, s * 0.6);
      c.lineTo(-s * 0.3, -s * 0.7);
      c.lineTo(s * 0.15, s * 0.1);
      c.lineTo(s * 0.5, -s * 0.3);
      c.lineTo(s * 0.95, s * 0.6);
      c.closePath();
      c.moveTo(-s * 0.45, -s * 0.38);
      c.lineTo(-s * 0.15, -s * 0.38);
      break;
  }
}

function engrave(c: CanvasRenderingContext2D, sym: number, X: number, Y: number, s: number, col: string, w: number) {
  c.save();
  c.translate(X, Y);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = "round";
  c.lineJoin = "round";
  glyphPath(c, sym, s);
  c.stroke();
  c.restore();
}

/** Плоскость земли: рисуем в мировых единицах (u вдоль x, v вдоль y). */
function onGround(e: PieceEnv, x: number, y: number, fn: () => void) {
  const { c, P, z } = e;
  const o = P(x, y);
  c.save();
  c.transform(ISO_X * z, ISO_Y * z, -ISO_X * z, ISO_Y * z, o.X, o.Y);
  fn();
  c.restore();
}

/** Вертикальная плоскость лицом к +y (левая грань призмы): u вдоль x, v вверх, в мировых единицах. */
function onFace(e: PieceEnv, x: number, y: number, base: number, fn: () => void) {
  const { c, P, z } = e;
  const o = P(x, y);
  c.save();
  c.transform(ISO_X * z, ISO_Y * z, 0, -z, o.X, o.Y - base * z);
  fn();
  c.restore();
}

/** Голубовато-янтарное сияние глифа ночью (и слабое днём не нужно: днём глифы просто светлее). */
function glyphLight(e: PieceEnv, X: number, Y: number, r: number, k: number, amber: number) {
  if (e.night < 0.1 || k <= 0.02) return;
  const { c, z, now } = e;
  const pulse = 0.85 + Math.sin(now / 900 + X * 0.01) * 0.15;
  e.lights.push(() => {
    const g = c.createRadialGradient(X, Y, 1, X, Y, r * z);
    g.addColorStop(0, `rgba(${amber > 0.5 ? AMBER : CYAN},${0.42 * e.night * k * pulse})`);
    g.addColorStop(0.5, `rgba(${amber > 0.5 ? CYAN : AMBER},${0.14 * e.night * k * pulse})`);
    g.addColorStop(1, "rgba(120,200,255,0)");
    c.fillStyle = g;
    c.fillRect(X - r * z, Y - r * z, r * 2 * z, r * 2 * z);
  });
}

// ---------------------------------------------------------------------------------------------- земля острова

/** Земля древнего острова: песчаная земля, пятна мха, каменные дороги из плит с трещинами и травой, мощёные площади, камешки. Вызывается из `islandSprite` внутри обрезки по острову. */
export function ancientGround(g: CanvasRenderingContext2D, r: () => number) {
  const R = TERRITORIES[ANCIENT.territory].rect;
  const pt = (x: number, y: number) => P2(x, y);
  // мох и сухая земля пятнами
  for (let i = 0; i < 90; i++) {
    const [x, y] = pt(R.x0 + 30 + r() * (R.x1 - R.x0 - 60), R.y0 + 30 + r() * (R.y1 - R.y0 - 60));
    g.fillStyle = ["rgba(86,128,98,0.32)", "rgba(160,146,104,0.26)", "rgba(70,104,92,0.3)", "rgba(120,150,120,0.24)"][Math.floor(r() * 4)];
    g.beginPath();
    g.ellipse(x, y, 12 + r() * 30, 5 + r() * 12, r() * 0.4, 0, Math.PI * 2);
    g.fill();
  }
  const quad = (x0: number, y0: number, x1: number, y1: number, fill: string, stroke?: string) => {
    const pts = [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];
    g.fillStyle = fill;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 1.4;
      g.stroke();
    }
  };
  // заброшенные мощёные площади: у причала, площадь стражей, двор плит у храма, двор алтаря, площадка механизма
  const pla = ANCIENT.plaza;
  g.fillStyle = "rgba(120,132,128,0.78)";
  g.beginPath();
  g.ellipse(...pt(pla.x, pla.y), 150, 78, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(150,162,156,0.62)";
  g.beginPath();
  g.ellipse(...pt(pla.x, pla.y), 122, 62, 0, 0, Math.PI * 2);
  g.fill();
  quad(4640, 1480, 5010, 1590, "rgba(128,140,136,0.78)", "rgba(40,56,58,0.4)");
  quad(4975, 1590, 5185, 1830, "rgba(126,138,132,0.76)", "rgba(40,56,58,0.4)");
  quad(4610, 1850, 4790, 1950, "rgba(132,142,134,0.74)", "rgba(40,56,58,0.4)");
  quad(4452, 1640, 4540, 1720, "rgba(130,140,134,0.7)", "rgba(40,56,58,0.4)");
  quad(4700, 1330, 4960, 1470, "rgba(120,132,128,0.78)", "rgba(40,56,58,0.4)");
  // швы плит на площадях
  g.strokeStyle = "rgba(36,52,54,0.32)";
  g.lineWidth = 1;
  for (const [x0, y0, x1, y1] of [[4640, 1480, 5010, 1590], [4975, 1590, 5185, 1830], [4610, 1850, 4790, 1950], [4700, 1330, 4960, 1470]] as const) {
    g.beginPath();
    for (let x = x0; x <= x1; x += 36) {
      g.moveTo(...pt(x, y0));
      g.lineTo(...pt(x, y1));
    }
    for (let y = y0; y <= y1; y += 36) {
      g.moveTo(...pt(x0, y));
      g.lineTo(...pt(x1, y));
    }
    g.stroke();
  }
  // каменные дороги: тёмная кромка, плиты, светлая середина и швы
  g.lineCap = "round";
  g.lineJoin = "round";
  const stroke = (line: readonly XY[], widths: [number, string][]) => {
    const pts = line.map(([x, y]) => pt(x, y));
    for (const [w, col] of widths) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  };
  for (const br of ANCIENT_BRANCHES) stroke(br, [[24, "rgba(44,60,60,0.5)"], [18, "rgba(136,148,142,0.9)"], [10, "rgba(166,176,168,0.62)"]]);
  stroke(ANCIENT_ROAD, [[38, "rgba(44,60,60,0.55)"], [30, "rgba(136,148,142,0.92)"], [18, "rgba(170,180,172,0.7)"]]);
  // швы поперёк дорог (плиты) и трава в трещинах
  for (const line of [ANCIENT_ROAD, ...ANCIENT_BRANCHES]) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      for (let d = 8; d < len; d += 22) {
        const t = d / len;
        const cx = ax + (bx - ax) * t;
        const cy = ay + (by - ay) * t;
        g.strokeStyle = "rgba(36,52,54,0.36)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(...pt(cx + nx * 12, cy + ny * 12));
        g.lineTo(...pt(cx - nx * 12, cy - ny * 12));
        g.stroke();
        if (r() < 0.35) {
          const [gx, gy] = pt(cx + (r() - 0.5) * 20, cy + (r() - 0.5) * 20);
          g.strokeStyle = r() < 0.5 ? "rgba(88,140,96,0.85)" : "rgba(120,168,110,0.8)";
          g.lineWidth = 1.3;
          g.beginPath();
          g.moveTo(gx, gy);
          g.lineTo(gx + (r() - 0.5) * 4, gy - 3 - r() * 4);
          g.moveTo(gx + 2, gy);
          g.lineTo(gx + 2 + (r() - 0.5) * 4, gy - 2 - r() * 3);
          g.stroke();
        }
      }
    }
  }
  // мох на дорогах и площадях: пятна поверх плит
  for (let i = 0; i < 110; i++) {
    const line = i % 3 === 0 ? ANCIENT_ROAD : ANCIENT_BRANCHES[i % ANCIENT_BRANCHES.length];
    const k = Math.floor(r() * (line.length - 1));
    const t = r();
    const [x, y] = pt(line[k][0] + (line[k + 1][0] - line[k][0]) * t + (r() - 0.5) * 30, line[k][1] + (line[k + 1][1] - line[k][1]) * t + (r() - 0.5) * 30);
    g.fillStyle = r() < 0.5 ? "rgba(80,126,90,0.5)" : "rgba(104,146,98,0.42)";
    g.beginPath();
    g.ellipse(x, y, 4 + r() * 9, 2 + r() * 4, 0, 0, Math.PI * 2);
    g.fill();
  }
  // россыпь камешков и трава
  for (let i = 0; i < 200; i++) {
    const [x, y] = pt(R.x0 + 30 + r() * (R.x1 - R.x0 - 60), R.y0 + 30 + r() * (R.y1 - R.y0 - 60));
    g.fillStyle = r() < 0.5 ? "rgba(98,104,98,0.55)" : "rgba(186,180,156,0.5)";
    g.beginPath();
    g.ellipse(x, y, 1.6 + r() * 2.2, 1 + r() * 1.2, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 110; i++) {
    const [x, y] = pt(R.x0 + 40 + r() * (R.x1 - R.x0 - 80), R.y0 + 40 + r() * (R.y1 - R.y0 - 80));
    g.strokeStyle = r() < 0.5 ? "rgba(74,120,86,0.5)" : "rgba(140,176,120,0.45)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 4, y - 4 - r() * 4);
    g.moveTo(x + 3, y);
    g.lineTo(x + 3 + (r() - 0.5) * 4, y - 3 - r() * 3);
    g.stroke();
  }
  // вырезанные в площади круги и символы (рисунок на земле)
  g.strokeStyle = "rgba(40,60,64,0.5)";
  g.lineWidth = 1.6;
  g.beginPath();
  g.ellipse(...pt(pla.x, pla.y), 62, 31, 0, 0, Math.PI * 2);
  g.ellipse(...pt(pla.x, pla.y), 38, 19, 0, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    g.moveTo(...pt(pla.x + Math.cos(a) * 38, pla.y + Math.sin(a) * 38));
    g.lineTo(...pt(pla.x + Math.cos(a) * 62, pla.y + Math.sin(a) * 62));
  }
  g.stroke();
  // кромка причала: ступени к воде
  for (const l of LANDINGS) {
    if (l.territory !== ANCIENT.territory) continue;
    const geo = landingGeom(l);
    quad(geo.walk.x0 + 70, geo.walk.y0 - 6, geo.walk.x0 + 130, geo.walk.y1 + 6, "rgba(134,146,140,0.8)", "rgba(40,56,58,0.4)");
  }
}

// ---------------------------------------------------------------------------------------------- предметы

function ivy(c: CanvasRenderingContext2D, X: number, Y: number, h: number, z: number, seed: number, now: number) {
  c.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    const sway = Math.sin(now / 1900 + seed + k) * 0.8 * z;
    const x0 = X + (k - 1) * 3.4 * z;
    c.strokeStyle = k === 1 ? MOSS_D : MOSS;
    c.lineWidth = 1.4 * z;
    c.beginPath();
    c.moveTo(x0, Y);
    c.quadraticCurveTo(x0 + 3 * z + sway, Y - h * 0.5, x0 - 1 * z + sway, Y - h * (0.7 + 0.1 * k));
    c.stroke();
    c.fillStyle = "#76a678";
    for (let j = 1; j <= 3; j++) {
      c.beginPath();
      c.ellipse(x0 + (j % 2 ? 2 : -2) * z + sway * (j / 3), Y - h * (0.2 + j * 0.17), 2 * z, 1.2 * z, 0.5, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function column(x: number, y: number, h: number, seed: number, broken = false): Piece {
  return mk(x, y, h + 30, (e) => {
    const { c, P, z, now } = e;
    const p = P(x, y);
    ell(c, p.X + 4 * z, p.Y + 2 * z, 15 * z, 5.5 * z, "rgba(10,25,25,0.28)");
    const cols = seed % 2 ? STONE : STONE_D;
    prism(c, P, z, x - 9, y - 9, x + 9, y + 9, 0, 6, cols);
    prism(c, P, z, x - 6.5, y - 6.5, x + 6.5, y + 6.5, 6, h - 12, cols, 3);
    if (broken) {
      // сколотый верх и обломок рядом
      const top = P(x, y);
      poly(c, [{ X: top.X - 6.5 * z, Y: top.Y - (h - 6) * z }, { X: top.X - 2 * z, Y: top.Y - (h + 1) * z }, { X: top.X + 1 * z, Y: top.Y - (h - 4) * z }, { X: top.X + 6.5 * z, Y: top.Y - (h + 2) * z }, { X: top.X + 6.5 * z, Y: top.Y - (h - 6) * z }], cols.t);
      prism(c, P, z, x + 14, y + 6, x + 26, y + 14, 0, 6, STONE_D);
    } else {
      prism(c, P, z, x - 9, y - 9, x + 9, y + 9, h - 6, 6, cols);
      prism(c, P, z, x - 11, y - 11, x + 11, y + 11, h, 3, cols);
    }
    // мох у основания и плющ
    ell(c, p.X - 2 * z, p.Y - 1 * z, 10 * z, 3 * z, "rgba(95,138,98,0.7)");
    ivy(c, p.X + 4 * z, p.Y - 2 * z, h * 0.7 * z, z, seed, now);
    // трещина
    c.strokeStyle = "rgba(20,34,36,0.4)";
    c.lineWidth = 0.9 * z;
    c.beginPath();
    c.moveTo(p.X - 1 * z, p.Y - (h * 0.7) * z);
    c.lineTo(p.X + 2 * z, p.Y - (h * 0.5) * z);
    c.lineTo(p.X - 1 * z, p.Y - (h * 0.3) * z);
    c.stroke();
  });
}

function fallenColumn(x: number, y: number, len: number): Piece {
  return mk(x, y, 60, (e) => {
    const { c, P, z } = e;
    const p = P(x + len / 2, y);
    ell(c, p.X + 3 * z, p.Y + 2 * z, (len * 0.5 + 6) * z, 6 * z, "rgba(10,25,25,0.26)");
    prism(c, P, z, x, y - 7, x + len, y + 7, 0, 12, STONE_D, 2);
    prism(c, P, z, x + len * 0.28, y - 8, x + len * 0.34, y + 8, 0, 4, MOSSCOLS);
    c.fillStyle = "rgba(95,138,98,0.55)";
    c.beginPath();
    c.ellipse(p.X, p.Y - 11 * z, len * 0.22 * z, 2.4 * z, -0.1, 0, Math.PI * 2);
    c.fill();
  });
}
const MOSSCOLS: Cols = { l: "#628a63", r: "#4c7250", t: "#78a678", line: "rgba(20,40,24,0.3)" };

/** Арка поперёк дороги: два столба и перемычка, одна половина может быть обрушена. */
function arch(x: number, y: number, across: "x" | "y", broken: boolean): Piece {
  return mk(x, y, 110, (e) => {
    const { c, P, z, now } = e;
    const hw = 26;
    const ax = across === "y" ? x : x - hw;
    const ay = across === "y" ? y - hw : y;
    const bx = across === "y" ? x : x + hw;
    const by = across === "y" ? y + hw : y;
    for (const [px, py] of [[ax, ay], [bx, by]] as const) {
      const p = P(px, py);
      ell(c, p.X + 4 * z, p.Y + 2 * z, 14 * z, 5 * z, "rgba(10,25,25,0.26)");
      prism(c, P, z, px - 8, py - 8, px + 8, py + 8, 0, 8, STONE);
      prism(c, P, z, px - 6, py - 6, px + 6, py + 6, 8, 58, STONE, 4);
      prism(c, P, z, px - 8, py - 8, px + 8, py + 8, 66, 6, STONE);
    }
    if (!broken) {
      // перемычка с ключевым камнем и глифом
      const a = P(ax, ay);
      const b = P(bx, by);
      const mx = (a.X + b.X) / 2;
      const my = (a.Y + b.Y) / 2;
      c.fillStyle = STONE.t;
      c.beginPath();
      c.moveTo(a.X, a.Y - 72 * z);
      c.quadraticCurveTo(mx, my - 100 * z, b.X, b.Y - 72 * z);
      c.lineTo(b.X, b.Y - 62 * z);
      c.quadraticCurveTo(mx, my - 88 * z, a.X, a.Y - 62 * z);
      c.closePath();
      c.fill();
      c.strokeStyle = STONE.line;
      c.lineWidth = z;
      c.stroke();
      engrave(c, 0, mx, my - 83 * z, 5 * z, "rgba(40,60,64,0.8)", 1.1 * z);
      ivy(c, mx - 10 * z, my - 66 * z, 20 * z, z, x, now);
    } else {
      // обломки лежат на земле
      prism(c, P, z, (ax + bx) / 2 - 12, (ay + by) / 2 - 6, (ax + bx) / 2 + 2, (ay + by) / 2 + 6, 0, 8, STONE_D);
      prism(c, P, z, (ax + bx) / 2 + 8, (ay + by) / 2 + 8, (ax + bx) / 2 + 22, (ay + by) / 2 + 18, 0, 6, STONE_D);
    }
    ivy(c, P(ax, ay).X, P(ax, ay).Y - 6 * z, 46 * z, z, x + 3, now);
  });
}

function statue(x: number, y: number, seed: number, mirror = false): Piece {
  return mk(x, y, 100, (e) => {
    const { c, P, z, night } = e;
    const p = P(x, y);
    ell(c, p.X + 4 * z, p.Y + 2 * z, 15 * z, 5.5 * z, "rgba(10,25,25,0.28)");
    prism(c, P, z, x - 12, y - 12, x + 12, y + 12, 0, 14, STONE_D, 1);
    const s = mirror ? -1 : 1;
    const X = p.X;
    const Y = p.Y - 14 * z;
    // фигура в длинном одеянии с поднятой рукой
    c.fillStyle = STONE.l;
    c.beginPath();
    c.moveTo(X - 10 * z, Y);
    c.quadraticCurveTo(X - 9 * z, Y - 26 * z, X - 5 * z, Y - 42 * z);
    c.lineTo(X + 5 * z, Y - 42 * z);
    c.quadraticCurveTo(X + 9 * z, Y - 26 * z, X + 10 * z, Y);
    c.closePath();
    c.fill();
    c.fillStyle = STONE.r;
    c.beginPath();
    c.moveTo(X + 1 * z, Y);
    c.lineTo(X + 1 * z, Y - 42 * z);
    c.lineTo(X + 5 * z, Y - 42 * z);
    c.quadraticCurveTo(X + 9 * z, Y - 26 * z, X + 10 * z, Y);
    c.closePath();
    c.fill();
    // поднятая рука с шаром
    c.strokeStyle = STONE.l;
    c.lineWidth = 3.4 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(X + s * 5 * z, Y - 38 * z);
    c.lineTo(X + s * 13 * z, Y - 50 * z);
    c.stroke();
    ell(c, X + s * 13 * z, Y - 54 * z, 3.4 * z, 3.4 * z, seed % 2 ? "#aebcb6" : "#d3c79c");
    // голова с капюшоном
    ell(c, X, Y - 47 * z, 6.2 * z, 7 * z, STONE.t);
    ell(c, X + 1.5 * z, Y - 46 * z, 3.6 * z, 5 * z, STONE_D.r);
    // мох на плечах, трещина
    ell(c, X - 4 * z, Y - 41 * z, 5 * z, 1.8 * z, "rgba(95,138,98,0.75)");
    c.strokeStyle = "rgba(20,34,36,0.4)";
    c.lineWidth = 0.9 * z;
    c.beginPath();
    c.moveTo(X - 3 * z, Y - 30 * z);
    c.lineTo(X, Y - 22 * z);
    c.lineTo(X - 2 * z, Y - 12 * z);
    c.stroke();
    // символ на цоколе
    engrave(c, seed, p.X - 5 * z, p.Y - 6 * z, 3.4 * z, night > 0.2 ? `rgba(${CYAN},0.95)` : "rgba(40,60,64,0.7)", 0.9 * z);
    if (night > 0.2) glyphLight(e, p.X - 5 * z, p.Y - 6 * z, 48, 0.6, 0);
  });
}

/** Остатки дома: низкие стены с проёмами, провалившаяся крыша, плющ. */
function ruinHouse(x: number, y: number, w: number, d: number, seed: number): Piece {
  return mk(x + w / 2, y + d, 90, (e) => {
    const { c, P, z, now } = e;
    ell(c, P(x + w / 2, y + d / 2).X + 4 * z, P(x + w / 2, y + d / 2).Y + 2 * z, (w * 0.6) * z, (d * 0.3) * z, "rgba(10,25,25,0.2)");
    // пол
    const f = [P(x, y), P(x + w, y), P(x + w, y + d), P(x, y + d)];
    poly(c, f, "rgba(120,126,112,0.6)");
    // стены: задняя высокая, боковые с проёмами, передняя низкая
    prism(c, P, z, x, y, x + w, y + 7, 0, 34, SAND, 3);
    prism(c, P, z, x, y, x + 7, y + d, 0, 28, SAND, 3);
    prism(c, P, z, x + w - 7, y + 2, x + w, y + d * 0.45, 0, 20, SAND, 2);
    prism(c, P, z, x + w - 7, y + d * 0.7, x + w, y + d, 0, 12, SAND, 1);
    prism(c, P, z, x, y + d - 6, x + w * 0.35, y + d, 0, 12, SAND, 1);
    prism(c, P, z, x + w * 0.7, y + d - 6, x + w, y + d, 0, 8, SAND, 1);
    // обрушенный балок и обломки
    prism(c, P, z, x + w * 0.3, y + d * 0.4, x + w * 0.3 + 34, y + d * 0.4 + 5, 0, 5, WOODC);
    prism(c, P, z, x + w * 0.5, y + d * 0.65, x + w * 0.5 + 12, y + d * 0.65 + 9, 0, 6, STONE_D);
    const t = P(x + 3, y + 3);
    ivy(c, t.X, t.Y - 4 * z, 30 * z, z, seed, now);
    ivy(c, P(x + w - 4, y + 5).X, P(x + w - 4, y + 5).Y - 4 * z, 22 * z, z, seed + 2, now);
    c.fillStyle = "rgba(95,138,98,0.7)";
    c.beginPath();
    c.ellipse(P(x + w * 0.5, y + 4).X, P(x + w * 0.5, y + 4).Y - 34 * z, w * 0.18 * z, 2.2 * z, 0, 0, Math.PI * 2);
    c.fill();
  });
}
const WOODC: Cols = { l: "#7a6446", r: "#5c4a33", t: "#8f7753", line: "rgba(30,20,10,0.3)" };

/** Глифовый камень: невысокая стела, символ которой светится (ночью голубовато-янтарным). */
function glyphStone(x: number, y: number, sym: number, seed: number): Piece {
  return mk(x, y, 90, (e) => {
    const { c, P, z, now, night } = e;
    const p = P(x, y);
    ell(c, p.X + 3 * z, p.Y + 2 * z, 11 * z, 4 * z, "rgba(10,25,25,0.26)");
    prism(c, P, z, x - 7, y - 5, x + 7, y + 5, 0, 36, STONE, 3);
    prism(c, P, z, x - 5, y - 4, x + 5, y + 4, 36, 6, STONE);
    const wave = 0.65 + 0.35 * Math.sin(now / 1300 + seed * 1.7);
    const glow = night > 0.1 ? 0.55 + 0.45 * wave : 0.28 + 0.2 * wave;
    const amber = seed % 3 === 0;
    const col = amber ? `rgba(${AMBER},${glow})` : `rgba(${CYAN},${glow})`;
    engrave(c, sym, p.X - 3 * z, p.Y - 22 * z, 5.2 * z, col, 1.5 * z);
    c.shadowColor = amber ? `rgba(${AMBER},0.9)` : `rgba(${CYAN},0.9)`;
    c.shadowBlur = (night > 0.1 ? 8 : 3) * z;
    engrave(c, sym, p.X - 3 * z, p.Y - 22 * z, 5.2 * z, col, 0.9 * z);
    c.shadowBlur = 0;
    ell(c, p.X - 2 * z, p.Y - 1 * z, 9 * z, 2.6 * z, "rgba(95,138,98,0.65)");
    glyphLight(e, p.X - 3 * z, p.Y - 22 * z, 80, 0.9 * wave, amber ? 1 : 0);
  });
}

function tree(x: number, y: number, s: number, seed: number): Piece {
  return mk(x, y, 70 * s + 20, ({ c, P, z, now }) => {
    const p = P(x, y);
    ell(c, p.X + 5 * z, p.Y + 2 * z, 18 * s * z, 6 * s * z, "rgba(10,25,25,0.26)");
    // кривой ствол, густая синевато-зелёная крона
    c.strokeStyle = "#6a5a44";
    c.lineWidth = 4.2 * s * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(p.X, p.Y);
    c.quadraticCurveTo(p.X + 6 * s * z, p.Y - 14 * s * z, p.X - 2 * s * z, p.Y - 28 * s * z);
    c.stroke();
    const wind = Math.sin(now / 2100 + seed * 1.7) * 1.4 * z;
    for (const [dx, dy, r, col] of [[-8, -34, 12, "#4f7e6c"], [8, -36, 11, "#5b8d76"], [0, -44, 12, "#68a082"], [-2, -30, 11, "#437462"]] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(p.X + (dx + wind * 0.4) * s * z, p.Y + dy * s * z, r * s * z, r * 0.82 * s * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "rgba(220,240,226,0.2)";
    c.beginPath();
    c.ellipse(p.X - 3 * s * z, p.Y - 48 * s * z, 6 * s * z, 3 * s * z, 0, 0, Math.PI * 2);
    c.fill();
  });
}

function mossRock(x: number, y: number, s: number, seed: number): Piece {
  return mk(x, y, 50 * s, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X + 3 * z, p.Y + 2 * z, 18 * s * z, 6 * s * z, "rgba(10,25,25,0.24)");
    c.fillStyle = ["#7f8b87", "#737f7c", "#8a968f"][seed % 3];
    c.beginPath();
    c.moveTo(p.X - 16 * s * z, p.Y);
    c.lineTo(p.X - 17 * s * z, p.Y - 9 * s * z);
    c.lineTo(p.X - 6 * s * z, p.Y - 19 * s * z);
    c.lineTo(p.X + 8 * s * z, p.Y - 17 * s * z);
    c.lineTo(p.X + 17 * s * z, p.Y - 8 * s * z);
    c.lineTo(p.X + 15 * s * z, p.Y);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.beginPath();
    c.moveTo(p.X + 2 * s * z, p.Y - 18 * s * z);
    c.lineTo(p.X + 17 * s * z, p.Y - 8 * s * z);
    c.lineTo(p.X + 15 * s * z, p.Y);
    c.lineTo(p.X + 2 * s * z, p.Y);
    c.closePath();
    c.fill();
    c.fillStyle = MOSS;
    c.beginPath();
    c.ellipse(p.X - 4 * s * z, p.Y - 17 * s * z, 10 * s * z, 3 * s * z, 0, 0, Math.PI * 2);
    c.fill();
  });
}

// ---------------------------------------------------------------------------------------------- храм

/** Точка на фасаде храма: x в мире, h - высота. */
function facadePt(e: PieceEnv, x: number, h: number, off = 0) {
  const p = e.P(x, TEMPLE_BODY.y1 + off);
  return { X: p.X, Y: p.Y - h * e.z };
}

function drawGateLeaf(e: PieceEnv, cx: number, side: -1 | 1, shift: number, glow: number) {
  const { c, z, now } = e;
  const half = TEMPLE_BODY.gateHalf;
  const x0 = side < 0 ? cx - half - shift : cx + shift;
  const x1 = x0 + half;
  const H = 62;
  const a = facadePt(e, x0, 0, 1.5);
  const b = facadePt(e, x1, 0, 1.5);
  const a2 = facadePt(e, x0, H, 1.5);
  const b2 = facadePt(e, x1, H, 1.5);
  poly(c, [a, b, b2, a2], side < 0 ? "#8a9792" : "#7c8985");
  c.strokeStyle = "rgba(24,40,42,0.5)";
  c.lineWidth = 1.1 * z;
  c.beginPath();
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    c.moveTo(a.X + (a2.X - a.X) * t, a.Y + (a2.Y - a.Y) * t);
    c.lineTo(b.X + (b2.X - b.X) * t, b.Y + (b2.Y - b.Y) * t);
  }
  c.stroke();
  // половина большого символа: на каждой створке своя; светится, когда ворота открываются
  const mid = { X: (a.X + b2.X) / 2, Y: (a.Y + b2.Y) / 2 };
  const pulse = 0.6 + 0.4 * Math.sin(now / 700 + (side + 1));
  const col = glow > 0.02 ? `rgba(${side < 0 ? CYAN : AMBER},${0.35 + 0.65 * glow * pulse})` : "rgba(34,52,56,0.7)";
  c.save();
  c.beginPath();
  c.moveTo(a.X, a.Y);
  c.lineTo(b.X, b.Y);
  c.lineTo(b2.X, b2.Y);
  c.lineTo(a2.X, a2.Y);
  c.closePath();
  c.clip();
  if (glow > 0.02) {
    c.shadowColor = `rgba(${side < 0 ? CYAN : AMBER},0.9)`;
    c.shadowBlur = 8 * z * glow;
  }
  engrave(c, side < 0 ? 0 : 1, side < 0 ? mid.X + 6 * z : mid.X - 6 * z, mid.Y - 2 * z, 15 * z, col, 1.8 * z);
  engrave(c, side < 0 ? 4 : 5, mid.X, mid.Y + 18 * z, 6 * z, col, 1.3 * z);
  c.restore();
  c.shadowBlur = 0;
}

/** Большой закрытый храм: ступенчатое основание, колонный фасад, каменные ворота-створки (анимация `gateProgress`), светящиеся символы, плющ. */
function temple(): Piece {
  const B = TEMPLE_BODY;
  const cx = (B.x0 + B.x1) / 2;
  return mk(cx, B.y1 + 14, 230, (e) => {
    const { c, P, z, now, night, world } = e;
    const prog = world.gateProgress(now);
    const eased = prog < 0.5 ? 2 * prog * prog : 1 - Math.pow(-2 * prog + 2, 2) / 2;
    const deciphered = (world.anc.f & 1) !== 0;
    const half = B.gateHalf;
    // тень и ступени
    const sp = P(cx, B.y1 + 10);
    ell(c, sp.X + 10 * z, sp.Y + 2 * z, 150 * z, 26 * z, "rgba(10,25,25,0.26)");
    prism(c, P, z, B.x0 - 26, B.y0 - 6, B.x1 + 26, B.y1 + 24, 0, 8, STONE_D, 1);
    prism(c, P, z, B.x0 - 14, B.y0 - 4, B.x1 + 14, B.y1 + 14, 8, 8, STONE, 1);
    // свет из открытых ворот на ступенях
    if (eased > 0.02) {
      const gx = facadePt(e, cx, 0, 18);
      const g = c.createRadialGradient(gx.X, gx.Y, 2, gx.X, gx.Y, 90 * z);
      g.addColorStop(0, `rgba(${AMBER},${0.5 * eased})`);
      g.addColorStop(0.5, `rgba(${CYAN},${0.22 * eased})`);
      g.addColorStop(1, "rgba(120,200,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(gx.X, gx.Y, 92 * z, 34 * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    // тело, пояс с символами, три яруса крыши
    prism(c, P, z, B.x0, B.y0, B.x1, B.y1, 16, 76, SAND, 5);
    prism(c, P, z, B.x0 - 6, B.y0 - 6, B.x1 + 6, B.y1 + 6, 92, 8, STONE);
    prism(c, P, z, B.x0 + 10, B.y0 + 6, B.x1 - 10, B.y1 - 6, 100, 22, STONE, 2);
    prism(c, P, z, B.x0 + 40, B.y0 + 14, B.x1 - 40, B.y1 - 14, 122, 22, STONE_D, 2);
    prism(c, P, z, B.x0 + 78, B.y0 + 22, B.x1 - 78, B.y1 - 22, 144, 22, STONE, 1);
    // навершие: кристалл-эмблема, светится при расшифровке и ночью
    const top = P(cx, (B.y0 + B.y1) / 2);
    const ty = top.Y - 176 * z;
    const lit = deciphered || prog > 0 ? 1 : 0.25;
    const pul = 0.7 + 0.3 * Math.sin(now / 800);
    c.fillStyle = `rgba(${CYAN},${0.45 + 0.4 * lit * pul})`;
    c.beginPath();
    c.moveTo(top.X, ty - 22 * z);
    c.lineTo(top.X + 8 * z, ty);
    c.lineTo(top.X, ty + 12 * z);
    c.lineTo(top.X - 8 * z, ty);
    c.closePath();
    c.fill();
    c.strokeStyle = `rgba(${AMBER},${0.5 + 0.4 * lit})`;
    c.lineWidth = 1.2 * z;
    c.stroke();
    glyphLight(e, top.X, ty, 150, 0.5 + 0.5 * lit, 0);
    // сам фасад: створки и проём
    const o0 = facadePt(e, cx - half, 0, 1);
    const o1 = facadePt(e, cx + half, 0, 1);
    const o2 = facadePt(e, cx + half, 62, 1);
    const o3 = facadePt(e, cx - half, 62, 1);
    const dark = c.createLinearGradient(0, o3.Y, 0, o0.Y);
    dark.addColorStop(0, "#0d1719");
    dark.addColorStop(1, "#1d2d30");
    c.fillStyle = dark;
    c.beginPath();
    c.moveTo(o0.X, o0.Y);
    c.lineTo(o1.X, o1.Y);
    c.lineTo(o2.X, o2.Y);
    c.lineTo(o3.X, o3.Y);
    c.closePath();
    c.fill();
    if (eased > 0.02) {
      // тёплый свет в глубине и лестница вниз
      const mid = { X: (o0.X + o2.X) / 2, Y: (o0.Y + o2.Y) / 2 };
      const g = c.createRadialGradient(mid.X, mid.Y + 8 * z, 2, mid.X, mid.Y + 8 * z, 48 * z);
      g.addColorStop(0, `rgba(${AMBER},${0.55 * eased})`);
      g.addColorStop(0.6, `rgba(${CYAN},${0.28 * eased})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.save();
      c.beginPath();
      c.moveTo(o0.X, o0.Y);
      c.lineTo(o1.X, o1.Y);
      c.lineTo(o2.X, o2.Y);
      c.lineTo(o3.X, o3.Y);
      c.closePath();
      c.clip();
      c.fillStyle = g;
      c.fillRect(mid.X - 60 * z, mid.Y - 60 * z, 120 * z, 120 * z);
      c.strokeStyle = `rgba(${AMBER},${0.3 * eased})`;
      c.lineWidth = z;
      for (let i = 0; i < 4; i++) {
        const a = facadePt(e, cx - half, 6 + i * 5, 1);
        const b = facadePt(e, cx + half, 6 + i * 5, 1);
        c.beginPath();
        c.moveTo(a.X, a.Y);
        c.lineTo(b.X, b.Y);
        c.stroke();
      }
      c.restore();
    }
    // створки: расходятся в стороны, глифы разгораются
    const shift = eased * half * 0.92;
    c.save();
    const cl0 = facadePt(e, cx - half * 3, 0, 1);
    const cl1 = facadePt(e, cx + half * 3, 0, 1);
    const cl2 = facadePt(e, cx + half * 3, 70, 1);
    const cl3 = facadePt(e, cx - half * 3, 70, 1);
    c.beginPath();
    c.moveTo(cl0.X, cl0.Y);
    c.lineTo(cl1.X, cl1.Y);
    c.lineTo(cl2.X, cl2.Y);
    c.lineTo(cl3.X, cl3.Y);
    c.closePath();
    c.clip();
    const glow = Math.max(prog > 0 ? 0.4 + 0.6 * eased : 0, deciphered ? 0.35 : 0);
    drawGateLeaf(e, cx, -1, shift, glow);
    drawGateLeaf(e, cx, 1, shift, glow);
    c.restore();
    // портал: перемычка и косяки
    const lt0 = facadePt(e, cx - half - 8, 62);
    const lt1 = facadePt(e, cx + half + 8, 62);
    poly(c, [lt0, lt1, { X: lt1.X, Y: lt1.Y - 10 * z }, { X: lt0.X, Y: lt0.Y - 10 * z }], STONE.t);
    for (const sx of [cx - half - 8, cx + half + 2]) {
      const a = facadePt(e, sx, 0);
      const b = facadePt(e, sx + 6, 0);
      poly(c, [a, b, { X: b.X, Y: b.Y - 62 * z }, { X: a.X, Y: a.Y - 62 * z }], STONE.r);
    }
    // колонны фасада
    for (const dx of [-98, -72, -46, 46, 72, 98]) post(c, P, z, cx + dx, B.y1 + 8, 16, 76, 4.6, STONE);
    for (const dx of [-98, -72, -46, 46, 72, 98]) {
      const p = P(cx + dx, B.y1 + 8);
      prism(c, P, z, cx + dx - 6, B.y1 + 2, cx + dx + 6, B.y1 + 14, 92, 5, STONE);
      if ((dx + 98) % 3 === 0) ivy(c, p.X, p.Y - 18 * z, 46 * z, z, dx, now);
    }
    // фриз с символами над порталом и на боковых пилонах
    const fr = facadePt(e, cx, 84);
    for (let i = -3; i <= 3; i++) {
      const g = facadePt(e, cx + i * 24, 80);
      const gc = glow > 0.02 ? `rgba(${i % 2 ? AMBER : CYAN},${0.35 + 0.6 * glow})` : "rgba(40,60,64,0.65)";
      engrave(c, i + 3, g.X, g.Y, 4.2 * z, gc, 1.1 * z);
    }
    void fr;
    // мох на ступенях и трещины на теле
    c.fillStyle = "rgba(95,138,98,0.6)";
    for (const [dx, w] of [[-120, 30], [-64, 18], [70, 24], [124, 22]] as const) {
      const m = facadePt(e, cx + dx, 6, 12);
      c.beginPath();
      c.ellipse(m.X, m.Y, w * z * 0.5, 2.4 * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    const cr = facadePt(e, B.x0 + 24, 70);
    c.strokeStyle = "rgba(20,34,36,0.4)";
    c.lineWidth = z;
    c.beginPath();
    c.moveTo(cr.X, cr.Y);
    c.lineTo(cr.X + 3 * z, cr.Y + 12 * z);
    c.lineTo(cr.X - 2 * z, cr.Y + 26 * z);
    c.stroke();
    // свет открытых ворот ночью и пыль, оседающая у входа
    if (eased > 0.02) {
      const gx = facadePt(e, cx, 20, 6);
      glyphLight(e, gx.X, gx.Y, 160, eased, 1);
      if (prog < 1) {
        c.fillStyle = "rgba(200,190,160,0.25)";
        for (let i = 0; i < 9; i++) {
          const t = ((now / 1400 + i * 0.37) % 1);
          const ddx = (i - 4) * 9 * z;
          c.beginPath();
          c.ellipse(gx.X + ddx + Math.sin(i + now / 400) * 3 * z, gx.Y - t * 26 * z + 8 * z, (4 + t * 5) * z, (2 + t * 3) * z, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    void night;
  });
}

// ---------------------------------------------------------------------------------------------- загадки и сюжетные предметы

/** Нажимная плита: плоская плита с символом; верная по порядку горит голубовато-янтарным, ошибка - краткая красноватая вспышка. */
function plate(i: number): Piece {
  const o = ANCIENT.plates.at[i];
  return mk(o.x, o.y, 60, (e) => {
    const { c, now, world, P, z } = e;
    const lit = world.anc.p > ANCIENT.plates.order.indexOf(i) && ANCIENT.plates.order.indexOf(i) >= 0;
    const since = now - (world.ancAt.plates.get(i) ?? -1e9);
    const wrong = Math.max(0, 1 - (now - world.ancAt.wrong) / 700);
    const press = Math.max(0, 1 - since / 260);
    const solved = world.platesSolved();
    onGround(e, o.x, o.y, () => {
      const r = ANCIENT.plates.r;
      c.fillStyle = "rgba(20,34,36,0.45)";
      c.fillRect(-r - 2, -r - 2 + press * 2, r * 2 + 4, r * 2 + 4);
      c.fillStyle = lit ? (solved ? "#cfd9c8" : "#bcd0d2") : "#97a4a0";
      c.fillRect(-r, -r + press * 2, r * 2, r * 2);
      c.strokeStyle = "rgba(30,48,50,0.55)";
      c.lineWidth = 1.4;
      c.strokeRect(-r + 3, -r + 3 + press * 2, r * 2 - 6, r * 2 - 6);
      if (wrong > 0.02) {
        c.fillStyle = `rgba(220,120,70,${0.4 * wrong})`;
        c.fillRect(-r, -r, r * 2, r * 2);
      }
      if (lit) {
        const g = c.createRadialGradient(0, 0, 2, 0, 0, r * 1.5);
        g.addColorStop(0, `rgba(${AMBER},${0.5 + 0.2 * Math.sin(now / 500 + i)})`);
        g.addColorStop(1, `rgba(${CYAN},0)`);
        c.fillStyle = g;
        c.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 3);
      }
      engrave(c, i, 0, 0, r * 0.62, lit ? `rgba(${AMBER},0.95)` : "rgba(36,54,58,0.75)", 2.2);
    });
    if (lit) {
      const p = P(o.x, o.y);
      glyphLight(e, p.X, p.Y, 70, 0.8, 1);
    }
    void z;
  }, -40);
}

/** Каменный диск: невысокий барабан, на верхней грани и на лице - текущий символ; поворот анимируется. */
function disc(i: number): Piece {
  const o = ANCIENT.discs.at[i];
  return mk(o.x, o.y, 70, (e) => {
    const { c, P, z, now, world } = e;
    const p = P(o.x, o.y);
    const v = world.anc.d[i] ?? 0;
    const turn = Math.max(0, 1 - (now - (world.ancAt.discs.get(i) ?? -1e9)) / 380);
    const solved = world.discSolved();
    ell(c, p.X + 3 * z, p.Y + 2 * z, 18 * z, 6.5 * z, "rgba(10,25,25,0.28)");
    prism(c, P, z, o.x - 14, o.y - 8, o.x + 14, o.y + 8, 0, 12, STONE_D, 1);
    // диск стоит на ребре перед основанием и «переворачивается» при повороте (сжатие по ширине)
    const sq = Math.abs(Math.cos(turn * Math.PI));
    const cy = p.Y - 28 * z;
    c.fillStyle = solved ? "#bfcdc0" : "#a9b5b0";
    c.beginPath();
    c.ellipse(p.X, cy, 15 * z * Math.max(0.12, sq), 16 * z, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(30,48,50,0.6)";
    c.lineWidth = 1.5 * z;
    c.stroke();
    c.beginPath();
    c.ellipse(p.X, cy, 11 * z * Math.max(0.12, sq), 12 * z, 0, 0, Math.PI * 2);
    c.stroke();
    if (sq > 0.3) {
      const col = solved ? `rgba(${AMBER},${0.9 + 0.1 * Math.sin(now / 400 + i)})` : "rgba(36,54,58,0.85)";
      c.save();
      c.translate(p.X, cy);
      c.scale(sq, 1);
      engrave(c, v, 0, 0, 8 * z, col, 1.6 * z);
      c.restore();
    }
    if (solved) glyphLight(e, p.X, cy, 70, 0.8, 1);
    ivy(c, p.X + 12 * z, p.Y - 2 * z, 14 * z, z, i, now);
  });
}

/** Фреска: стена с четырьмя красочными символами в верном порядке - подсказка к дискам. */
function fresco(): Piece {
  const x0 = 5035;
  const x1 = 5125;
  const y = 1598;
  return mk((x0 + x1) / 2, y, 120, (e) => {
    const { c, P, z, now } = e;
    prism(c, P, z, x0 - 6, y - 6, x1 + 6, y + 6, 0, 8, STONE_D, 1);
    prism(c, P, z, x0, y - 4, x1, y + 4, 8, 64, SAND, 3);
    prism(c, P, z, x0 - 4, y - 5, x1 + 4, y + 5, 72, 6, STONE);
    onFace(e, x0, y + 4, 16, () => {
      const w = x1 - x0;
      c.fillStyle = "#d9cca2";
      c.fillRect(4, 4, w - 8, 42);
      c.strokeStyle = "rgba(60,48,26,0.55)";
      c.lineWidth = 1;
      c.strokeRect(4, 4, w - 8, 42);
      ANCIENT.discs.solution.forEach((sym, k) => {
        const cx = 14 + k * ((w - 28) / 3);
        c.fillStyle = ["#5f8fa8", "#4f8a76", "#c3a05a", "#7a9a5a"][k];
        c.beginPath();
        c.arc(cx, 25, 10, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "rgba(255,248,226,0.95)";
        c.lineWidth = 1.6;
        c.save();
        c.translate(cx, 25);
        c.lineCap = "round";
        c.lineJoin = "round";
        glyphPath(c, sym, 7);
        c.stroke();
        c.restore();
        if (k < 3) {
          c.fillStyle = "rgba(90,70,40,0.6)";
          c.fillRect(cx + 13, 24, 6, 2);
        }
      });
    });
    const p = P((x0 + x1) / 2, y);
    ivy(c, P(x0 + 4, y + 5).X, P(x0 + 4, y + 5).Y - 8 * z, 40 * z, z, 3, now);
    ell(c, p.X, p.Y - 1 * z, 40 * z, 3 * z, "rgba(95,138,98,0.45)");
  });
}

/** Колонна порядка: высокий столб, на котором сверху вниз вырезаны символы плит в верном порядке наступания. */
function pillar(): Piece {
  const x = 4830;
  const y = 1590;
  return mk(x, y, 130, (e) => {
    const { c, P, z, now, night } = e;
    const p = P(x, y);
    ell(c, p.X + 4 * z, p.Y + 2 * z, 15 * z, 5.5 * z, "rgba(10,25,25,0.28)");
    prism(c, P, z, x - 12, y - 12, x + 12, y + 12, 0, 8, STONE_D);
    prism(c, P, z, x - 9, y - 9, x + 9, y + 9, 8, 86, STONE, 4);
    prism(c, P, z, x - 11, y - 11, x + 11, y + 11, 94, 6, STONE);
    onFace(e, x - 9, y + 9, 10, () => {
      ANCIENT.plates.order.forEach((sym, k) => {
        const yy = 78 - k * 16;
        c.save();
        c.translate(9, yy);
        c.strokeStyle = night > 0.2 ? `rgba(${CYAN},0.95)` : "rgba(34,52,56,0.85)";
        c.lineWidth = 1.5;
        c.lineCap = "round";
        c.lineJoin = "round";
        glyphPath(c, sym, 5);
        c.stroke();
        c.restore();
        if (k < 4) {
          c.strokeStyle = night > 0.2 ? `rgba(${AMBER},0.8)` : "rgba(34,52,56,0.55)";
          c.beginPath();
          c.moveTo(9, yy - 7);
          c.lineTo(9, yy - 9);
          c.moveTo(7, yy - 8.4);
          c.lineTo(9, yy - 10);
          c.lineTo(11, yy - 8.4);
          c.stroke();
        }
      });
    });
    ivy(c, p.X + 8 * z, p.Y - 2 * z, 40 * z, z, 7, now);
    if (night > 0.2) glyphLight(e, p.X, p.Y - 60 * z, 90, 0.8, 0);
  });
}

/** Валун завала: пока цел, закрывает табличку; расчищаемый трясётся, расчищенный раскалывается и исчезает. */
function rubble(i: number): Piece {
  const o = ANCIENT.rubble[i];
  return mk(o.x, o.y, 60, (e) => {
    const { c, P, z, now, world } = e;
    const gone = (world.anc.r >> i) & 1;
    const since = now - (world.ancAt.rubble.get(i) ?? -1e9);
    if (gone && since > 700) return;
    const job = world.ancJobs.has(i);
    const p = P(o.x, o.y);
    const fade = gone ? Math.max(0, 1 - since / 700) : 1;
    const shake = job ? Math.sin(now / 38) * 1.4 * z : 0;
    c.save();
    c.globalAlpha = fade;
    ell(c, p.X + 3 * z, p.Y + 2 * z, 26 * z, 9 * z, "rgba(10,25,25,0.28)");
    const s = 1.1 + (i % 3) * 0.12;
    const tone = ["#858f8a", "#78837f", "#919a93"][i % 3];
    c.fillStyle = tone;
    c.beginPath();
    c.moveTo(p.X - 22 * s * z + shake, p.Y);
    c.lineTo(p.X - 24 * s * z + shake, p.Y - 14 * s * z);
    c.lineTo(p.X - 8 * s * z + shake, p.Y - 30 * s * z - (gone ? since * 0.02 * z : 0));
    c.lineTo(p.X + 10 * s * z + shake, p.Y - 28 * s * z);
    c.lineTo(p.X + 24 * s * z + shake, p.Y - 12 * s * z);
    c.lineTo(p.X + 20 * s * z + shake, p.Y);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(0,0,0,0.2)";
    c.beginPath();
    c.moveTo(p.X + 2 * s * z, p.Y - 29 * s * z);
    c.lineTo(p.X + 24 * s * z, p.Y - 12 * s * z);
    c.lineTo(p.X + 20 * s * z, p.Y);
    c.lineTo(p.X + 2 * s * z, p.Y);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.16)";
    c.beginPath();
    c.moveTo(p.X - 22 * s * z, p.Y - 13 * s * z);
    c.lineTo(p.X - 8 * s * z, p.Y - 29 * s * z);
    c.lineTo(p.X + 4 * s * z, p.Y - 27 * s * z);
    c.lineTo(p.X - 8 * s * z, p.Y - 14 * s * z);
    c.closePath();
    c.fill();
    if (i % 2 === 0) {
      c.fillStyle = MOSS;
      c.beginPath();
      c.ellipse(p.X - 4 * s * z, p.Y - 28 * s * z, 11 * s * z, 3 * s * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    if (job) {
      c.fillStyle = "rgba(210,200,170,0.35)";
      for (let k = 0; k < 4; k++) {
        const t = ((now / 500 + k * 0.25) % 1);
        c.beginPath();
        c.ellipse(p.X + (k - 1.5) * 8 * z, p.Y - t * 22 * z, (3 + t * 3) * z, (1.5 + t * 2) * z, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
}

/** Плита-табличка: стоит на постаменте, скрыта (завал, ниша, площадь) до получения; при получении взлетает и гаснет. Видна только в анимации получения. */
function tabletSlab(e: PieceEnv, x: number, y: number, k: number, rise: number, idx: number) {
  const { c, P, z, now } = e;
  const p = P(x, y);
  const Y = p.Y - (26 + rise * 26) * z;
  const w = 11 * z;
  const h = 16 * z;
  c.save();
  c.globalAlpha = Math.max(0, 1 - Math.max(0, rise - 0.7) / 0.3);
  c.fillStyle = "#b2bfb4";
  c.beginPath();
  c.roundRect(p.X - w, Y - h, w * 2, h * 2, 2 * z);
  c.fill();
  c.strokeStyle = "rgba(34,52,56,0.7)";
  c.lineWidth = 1.2 * z;
  c.stroke();
  c.shadowColor = `rgba(${AMBER},0.95)`;
  c.shadowBlur = 10 * z;
  engrave(c, [4, 1, 0][idx] ?? k, p.X, Y, 6 * z, `rgba(${AMBER},${0.85 + 0.15 * Math.sin(now / 200)})`, 1.4 * z);
  c.restore();
  c.shadowBlur = 0;
}

/** Постамент таблички с анимацией получения. Ниша механизма и постамент площади рисуются здесь же. */
function tabletPlinth(i: number): Piece {
  const o = ANCIENT.tablets[i];
  return mk(o.x, o.y, 90, (e) => {
    const { c, P, z, now, world } = e;
    const since = now - (world.ancAt.tablets.get(i) ?? -1e9);
    const got = (world.anc.t >> i) & 1;
    const p = P(o.x, o.y);
    if (i === 2) {
      // постамент стражей на площади: низкий, виден всегда; после победы на нём остаётся светящийся след
      prism(c, P, z, o.x - 14, o.y - 14, o.x + 14, o.y + 14, 0, 12, STONE, 2);
      engrave(c, 2, p.X - 3 * z, p.Y - 13 * z, 4 * z, got ? `rgba(${AMBER},0.9)` : "rgba(36,54,58,0.6)", 1.2 * z);
    } else if (i === 0) {
      prism(c, P, z, o.x - 14, o.y - 10, o.x + 14, o.y + 10, 0, 10, STONE, 2);
      ell(c, p.X, p.Y - 10 * z, 8 * z, 2.6 * z, got ? `rgba(${AMBER},0.4)` : "rgba(36,54,58,0.4)");
    }
    if (got && since < 3600) tabletSlab(e, o.x, o.y, i, Math.min(1, since / 3200), i);
    if (got && since < 4200) glyphLight(e, p.X, p.Y - 30 * z, 110, Math.max(0, 1 - since / 4200), 1);
  });
}

/** Шестерня на земле: бронзовая, поблёскивает, пока не подобрана. */
function looseGear(i: number): Piece {
  const o = ANCIENT.gears[i];
  return mk(o.x, o.y, 50, (e) => {
    const { c, P, z, now, world } = e;
    if ((world.anc.g >> i) & 1) {
      const since = now - (world.ancAt.gears.get(i) ?? -1e9);
      if (since > 600) return;
    }
    const p = P(o.x, o.y);
    const lift = (world.anc.g >> i) & 1 ? Math.min(1, (now - (world.ancAt.gears.get(i) ?? -1e9)) / 600) : 0;
    ell(c, p.X + 2 * z, p.Y + 2 * z, 14 * z, 5 * z, "rgba(10,25,25,0.26)");
    c.save();
    c.globalAlpha = 1 - lift;
    drawGear(c, p.X, p.Y - (7 + lift * 24) * z, 11 * z, 8, now / 4000 + i, "#b4864a", "#6f4f2a");
    c.restore();
    const tw = 0.5 + 0.5 * Math.sin(now / 320 + i * 2);
    if (!lift) {
      c.fillStyle = `rgba(255,236,170,${0.35 + 0.5 * tw})`;
      c.beginPath();
      c.moveTo(p.X + 10 * z, p.Y - 20 * z);
      c.lineTo(p.X + 12 * z, p.Y - 16 * z);
      c.lineTo(p.X + 16 * z, p.Y - 14 * z);
      c.lineTo(p.X + 12 * z, p.Y - 12 * z);
      c.lineTo(p.X + 10 * z, p.Y - 8 * z);
      c.lineTo(p.X + 8 * z, p.Y - 12 * z);
      c.lineTo(p.X + 4 * z, p.Y - 14 * z);
      c.lineTo(p.X + 8 * z, p.Y - 16 * z);
      c.closePath();
      c.fill();
    }
  });
}

function drawGear(c: CanvasRenderingContext2D, X: number, Y: number, r: number, teeth: number, ang: number, fill: string, edge: string) {
  c.save();
  c.translate(X, Y);
  c.rotate(ang);
  c.fillStyle = fill;
  c.strokeStyle = edge;
  c.lineWidth = Math.max(1, r * 0.12);
  c.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const rr = i % 2 ? r * 0.82 : r * 1.12;
    c.lineTo(Math.cos(a - Math.PI / teeth / 2) * rr, Math.sin(a - Math.PI / teeth / 2) * rr);
    c.lineTo(Math.cos(a + Math.PI / teeth / 2) * rr, Math.sin(a + Math.PI / teeth / 2) * rr);
  }
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = edge;
  c.beginPath();
  c.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.18)";
  c.beginPath();
  c.arc(-r * 0.2, -r * 0.2, r * 0.45, Math.PI, Math.PI * 1.7);
  c.fill();
  c.restore();
}

/** Древний механизм: каркас с тремя гнёздами под шестерни; вставленные вращаются, восстановленный гудит, светится и открывает нишу с табличкой. */
function machine(): Piece {
  const M = ANCIENT.machine;
  const x0 = M.x - 52;
  const x1 = M.x + 52;
  const y = M.y;
  return mk(M.x, y + 8, 130, (e) => {
    const { c, P, z, now, world, night } = e;
    const placed = world.anc.gp;
    const done = world.machineSolved();
    const run = done ? 1 : 0;
    ell(c, P(M.x, y).X + 6 * z, P(M.x, y).Y + 4 * z, 66 * z, 14 * z, "rgba(10,25,25,0.28)");
    prism(c, P, z, x0 - 6, y - 10, x1 + 6, y + 14, 0, 10, STONE_D, 1);
    prism(c, P, z, x0, y - 6, x1, y + 6, 10, 64, DARK, 3);
    prism(c, P, z, x0 - 4, y - 8, x1 + 4, y + 8, 74, 8, STONE);
    // гнёзда и шестерни на лицевой стороне
    onFace(e, x0, y + 6, 10, () => {
      const w = x1 - x0;
      c.fillStyle = "#1e2c2f";
      c.fillRect(4, 6, w - 8, 52);
      for (let k = 0; k < 3; k++) {
        const cx = 18 + k * ((w - 36) / 2);
        const cy = 30 + (k === 1 ? 6 : -2);
        c.fillStyle = "#14201f";
        c.beginPath();
        c.arc(cx, cy, 14, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "rgba(180,134,74,0.55)";
        c.lineWidth = 1.2;
        c.stroke();
        if ((placed >> k) & 1) {
          const dir = k === 1 ? -1 : 1;
          drawGear(c, cx, cy, 11.5, 8, (run ? now / 1400 : 0.25) * dir + k, "#b4864a", "#6f4f2a");
        } else {
          c.fillStyle = "#6f4f2a";
          c.beginPath();
          c.arc(cx, cy, 2.6, 0, Math.PI * 2);
          c.fill();
        }
      }
      // рычаг сбоку и стрелка-индикатор
      c.strokeStyle = "#8a6a3a";
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(w - 8, 54);
      c.lineTo(w - 8 + (run ? 6 : -6), 36);
      c.stroke();
      c.fillStyle = run ? `rgba(${AMBER},${0.8 + 0.2 * Math.sin(now / 260)})` : "#3a4a4a";
      c.beginPath();
      c.arc(w - 8 + (run ? 6 : -6), 34, 3.6, 0, Math.PI * 2);
      c.fill();
    });
    // трубы и боковая шестерня на торце
    const sp = P(x1 + 4, y);
    drawGear(c, sp.X + 6 * z, sp.Y - 40 * z, 8 * z, 7, run ? -now / 1800 : 0.6, "#8d6a3c", "#5a4020");
    const topP = P(M.x, y);
    for (const dx of [-30, 14]) {
      c.fillStyle = "#4a5a58";
      c.fillRect(topP.X + dx * z * 0.8 - 3 * z, topP.Y - 96 * z, 6 * z, 22 * z);
      if (run) {
        const t = ((now / 900 + dx) % 1);
        c.fillStyle = `rgba(210,220,214,${0.3 * (1 - t)})`;
        c.beginPath();
        c.ellipse(topP.X + dx * z * 0.8, topP.Y - (100 + t * 24) * z, (3 + t * 5) * z, (2 + t * 3) * z, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
    if (run) glyphLight(e, topP.X, topP.Y - 40 * z, 120, 0.7, 1);
    ivy(c, P(x0 + 3, y + 7).X, P(x0 + 3, y + 7).Y - 12 * z, 44 * z, z, 5, now);
    void night;
  });
}

/** Ниша с табличкой возле механизма: каменная дверца поднимается, когда механизм восстановлен. */
function niche(): Piece {
  const o = ANCIENT.tablets[1];
  const x0 = o.x - 28;
  const x1 = o.x + 28;
  const y = o.y - 14;
  return mk(o.x, o.y, 100, (e) => {
    const { c, P, z, now, world } = e;
    const open = world.machineSolved();
    const k = open ? Math.min(1, (now - world.ancAt.mech) / 1600) : 0;
    prism(c, P, z, x0 - 6, y - 8, x1 + 6, y + 12, 0, 6, STONE_D);
    prism(c, P, z, x0, y - 6, x1, y + 6, 6, 52, STONE, 3);
    prism(c, P, z, x0 - 4, y - 8, x1 + 4, y + 8, 58, 6, STONE);
    onFace(e, x0, y + 6, 12, () => {
      c.fillStyle = "#12201f";
      c.fillRect(10, 2, x1 - x0 - 20, 34);
      if (open) {
        const g = c.createRadialGradient((x1 - x0) / 2, 18, 1, (x1 - x0) / 2, 18, 26);
        g.addColorStop(0, `rgba(${AMBER},${0.5 * k})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(10, 2, x1 - x0 - 20, 34);
      }
      // дверца: поднимается вверх
      c.fillStyle = "#8a9893";
      c.fillRect(10, 2 + k * 32, x1 - x0 - 20, 34 - k * 32);
      c.strokeStyle = "rgba(28,44,46,0.6)";
      c.lineWidth = 1.2;
      c.strokeRect(10, 2 + k * 32, x1 - x0 - 20, 34 - k * 32);
      if (k < 0.8) {
        c.save();
        c.translate((x1 - x0) / 2, 19 + k * 32);
        c.strokeStyle = open ? `rgba(${AMBER},0.9)` : "rgba(36,54,58,0.7)";
        c.lineWidth = 1.5;
        c.lineCap = "round";
        glyphPath(c, 5, 8);
        c.stroke();
        c.restore();
      }
    });
    const p = P(o.x, o.y);
    ivy(c, P(x1 - 3, y + 7).X, P(x1 - 3, y + 7).Y - 8 * z, 30 * z, z, 11, now);
    const got = (world.anc.t >> 1) & 1;
    if (open && !got && k > 0.7) tabletSlab(e, o.x, o.y + 4, 1, 0, 1);
    void p;
  });
}

/** Алтарь: плита с тремя гнёздами для табличек; полученные видны в гнёздах, расшифровка зажигает луч света вверх. */
function altar(): Piece {
  const A = ANCIENT.altar;
  return mk(A.x, A.y, 160, (e) => {
    const { c, P, z, now, world, night } = e;
    const p = P(A.x, A.y);
    ell(c, p.X + 5 * z, p.Y + 3 * z, 44 * z, 12 * z, "rgba(10,25,25,0.28)");
    prism(c, P, z, A.x - 36, A.y - 20, A.x + 36, A.y + 20, 0, 8, STONE_D, 1);
    prism(c, P, z, A.x - 28, A.y - 14, A.x + 28, A.y + 14, 8, 16, STONE, 2);
    prism(c, P, z, A.x - 32, A.y - 17, A.x + 32, A.y + 17, 24, 5, SAND);
    const dec = (world.anc.f & 1) !== 0;
    const pul = 0.7 + 0.3 * Math.sin(now / 600);
    // три гнезда
    for (let k = 0; k < 3; k++) {
      const sx = A.x - 20 + k * 20;
      const q = P(sx, A.y + 4);
      const got = (world.anc.t >> k) & 1;
      c.fillStyle = "#223033";
      c.beginPath();
      c.ellipse(q.X, q.Y - 29 * z, 6.4 * z, 2.8 * z, 0, 0, Math.PI * 2);
      c.fill();
      if (got) {
        c.fillStyle = dec ? `rgba(${AMBER},${0.75 + 0.25 * pul})` : "#b2bfb4";
        c.beginPath();
        c.roundRect(q.X - 5 * z, q.Y - 44 * z, 10 * z, 15 * z, 1.5 * z);
        c.fill();
        c.strokeStyle = "rgba(34,52,56,0.7)";
        c.lineWidth = z;
        c.stroke();
        engrave(c, [4, 1, 0][k], q.X, q.Y - 36 * z, 3.4 * z, dec ? "rgba(255,246,214,0.95)" : "rgba(36,54,58,0.8)", z);
      }
    }
    if (dec) {
      // луч света вверх
      const g = c.createLinearGradient(0, p.Y - 28 * z, 0, p.Y - 150 * z);
      g.addColorStop(0, `rgba(${AMBER},${0.5 * pul})`);
      g.addColorStop(1, `rgba(${CYAN},0)`);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(p.X - 14 * z, p.Y - 28 * z);
      c.lineTo(p.X + 14 * z, p.Y - 28 * z);
      c.lineTo(p.X + 5 * z, p.Y - 150 * z);
      c.lineTo(p.X - 5 * z, p.Y - 150 * z);
      c.closePath();
      c.fill();
      glyphLight(e, p.X, p.Y - 40 * z, 130, 0.9, 1);
    } else if (night > 0.2 && world.anc.t === ANCIENT_TABLETS_MASK) glyphLight(e, p.X, p.Y - 36 * z, 80, 0.5, 0);
    for (let k = 0; k < 4; k++) engrave(c, k + 2, P(A.x - 30 + k * 20, A.y + 18).X, P(A.x - 30 + k * 20, A.y + 18).Y - 12 * z, 3 * z, "rgba(36,54,58,0.55)", z);
    ivy(c, P(A.x + 33, A.y + 15).X, P(A.x + 33, A.y + 15).Y - 4 * z, 22 * z, z, 13, now);
  });
}

/** Обелиск у причала: светящийся указатель на дорогу, чтобы пристань и начало пути находились сразу. */
function beacon(x: number, y: number, seed: number): Piece {
  return mk(x, y, 120, (e) => {
    const { c, P, z, now, night } = e;
    const p = P(x, y);
    ell(c, p.X + 3 * z, p.Y + 2 * z, 10 * z, 3.6 * z, "rgba(10,25,25,0.26)");
    prism(c, P, z, x - 6, y - 6, x + 6, y + 6, 0, 6, STONE_D);
    prism(c, P, z, x - 4, y - 4, x + 4, y + 4, 6, 46, STONE, 3);
    const pul = 0.7 + 0.3 * Math.sin(now / 700 + seed);
    c.fillStyle = `rgba(${seed ? AMBER : CYAN},${0.55 + 0.4 * pul})`;
    c.beginPath();
    c.moveTo(p.X, p.Y - 64 * z);
    c.lineTo(p.X + 5 * z, p.Y - 56 * z);
    c.lineTo(p.X, p.Y - 50 * z);
    c.lineTo(p.X - 5 * z, p.Y - 56 * z);
    c.closePath();
    c.fill();
    glyphLight(e, p.X, p.Y - 56 * z, 100, night > 0.1 ? 1 : 0.2, seed);
  });
}

/** Дремлющий страж на кольце площади: каменное изваяние, пробуждается (исчезает) вместе с волной. */
function dormant(i: number): Piece {
  const sp = guardSpot(i);
  const kind = ANCIENT.guards.kinds[i];
  return mk(sp.x, sp.y, 90, (e) => {
    const { c, P, z, now, world } = e;
    const n = guardCount(world.solo);
    if (world.anc.t & 4) {
      // побеждены: груда камней
      const p = P(sp.x, sp.y);
      ell(c, p.X + 2 * z, p.Y + 1 * z, 14 * z, 5 * z, "rgba(10,25,25,0.22)");
      c.fillStyle = "#7a8682";
      c.beginPath();
      c.ellipse(p.X - 5 * z, p.Y - 4 * z, 8 * z, 5 * z, 0.2, 0, Math.PI * 2);
      c.ellipse(p.X + 6 * z, p.Y - 3 * z, 6 * z, 4 * z, -0.2, 0, Math.PI * 2);
      c.fill();
      return;
    }
    if (world.anc.guards && i < n) return;
    const p = P(sp.x, sp.y);
    ell(c, p.X + 3 * z, p.Y + 2 * z, 16 * z, 5.5 * z, "rgba(10,25,25,0.26)");
    prism(c, P, z, sp.x - 12, sp.y - 10, sp.x + 12, sp.y + 10, 0, 6, STONE_D);
    const dummy = { id: i, kind, x: 0, y: 0, tx: 0, ty: 0, hp: 1, ang: i * 1.7, mode: 0, hitAt: -1e9, biteAt: -1e9, swoopAt: -1e9, walk: 0 } satisfies CaveMobView;
    c.save();
    c.translate(p.X, p.Y - 6 * z);
    drawGuardBody(c, z, dummy, now, true);
    c.restore();
  });
}

// ---------------------------------------------------------------------------------------------- стражи (мобы)

/** Каменные стражи рисуются с центром в точке (0, 0) уже перенесённого контекста; dormant - не светятся глаза. */
function drawGuardBody(c: CanvasRenderingContext2D, z: number, m: CaveMobView, now: number, dormant: boolean) {
  const face = Math.cos(m.ang) - Math.sin(m.ang) >= 0 ? 1 : -1;
  const hurt = !dormant && now - m.hitAt < 140;
  const stone = hurt ? "#d8d2c8" : "#8e9a95";
  const stoneD = hurt ? "#bdb4a8" : "#6b7773";
  const eye = dormant ? "#3c4a48" : `rgba(${AMBER},${0.8 + 0.2 * Math.sin(now / 170 + m.id)})`;
  c.scale(face, 1);
  if (m.kind === 2) {
    // голем: массивные ноги, торс из блоков, руки-глыбы, голова-шлем, янтарные глаза
    const wind = !dormant && m.mode === 1;
    const slam = !dormant ? Math.max(0, 1 - (now - m.biteAt) / 260) : 0;
    const step = dormant ? 0 : Math.sin(m.walk * 0.09) * 3;
    const u = z;
    c.fillStyle = stoneD;
    c.fillRect(-12 * u, -14 * u + step * 0.3 * u, 9 * u, 14 * u);
    c.fillRect(3 * u, -14 * u - step * 0.3 * u, 9 * u, 14 * u);
    c.fillStyle = stone;
    c.beginPath();
    c.roundRect(-14 * u, -36 * u, 28 * u, 24 * u, 3 * u);
    c.fill();
    c.fillStyle = stoneD;
    c.fillRect(2 * u, -36 * u, 12 * u, 24 * u);
    // руки: поднятые при замахе, ударяют вниз
    const lift = wind ? 1 : slam > 0 ? -0.4 : 0;
    for (const s of [-1, 1] as const) {
      c.save();
      c.translate(s * 16 * u, -32 * u);
      c.rotate(s * (0.15 + (wind ? -2.5 : slam > 0 ? 0.5 : 0)) + (wind ? 0 : 0.05 * step));
      c.fillStyle = s < 0 ? stone : stoneD;
      c.fillRect(-4 * u, 0, 8 * u, 22 * u);
      c.fillStyle = stone;
      c.beginPath();
      c.roundRect(-6 * u, 18 * u, 12 * u, 10 * u, 2 * u);
      c.fill();
      c.restore();
    }
    void lift;
    c.fillStyle = stone;
    c.beginPath();
    c.roundRect(-8 * u, -50 * u, 16 * u, 15 * u, 3 * u);
    c.fill();
    c.fillStyle = "#1f2a29";
    c.fillRect(-6 * u, -45 * u, 12 * u, 4 * u);
    c.fillStyle = eye;
    c.beginPath();
    c.arc(-3 * u, -43 * u, 1.7 * u, 0, Math.PI * 2);
    c.arc(3 * u, -43 * u, 1.7 * u, 0, Math.PI * 2);
    c.fill();
    if (!dormant) {
      c.shadowColor = `rgba(${AMBER},0.9)`;
      c.shadowBlur = 6 * u;
      c.fill();
      c.shadowBlur = 0;
    }
    // руны и мох
    engrave(c, 0, 0, -24 * u, 5 * u, dormant ? "rgba(40,60,64,0.6)" : `rgba(${CYAN},0.85)`, 1.1 * u);
    c.fillStyle = "rgba(95,138,98,0.75)";
    c.beginPath();
    c.ellipse(-6 * u, -36 * u, 6 * u, 2 * u, 0, 0, Math.PI * 2);
    c.fill();
  } else {
    // сторож: каменный пёс, быстрый, с янтарными глазами
    const u = z;
    const bite = dormant ? 0 : Math.max(0, 1 - (now - m.biteAt) / 220);
    const run = dormant ? 0 : Math.sin(m.walk * 0.35) * 0.5;
    c.translate(bite * 5 * u, 0);
    for (const [dx, ph] of [[-8, 0], [-3, Math.PI], [5, Math.PI * 0.5], [10, Math.PI * 1.5]] as const) {
      const sw = Math.sin(m.walk * 0.35 + ph) * 3 * u * (dormant ? 0 : 1);
      c.strokeStyle = stoneD;
      c.lineWidth = 3 * u;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(dx * u, -7 * u);
      c.lineTo(dx * u + sw, 0);
      c.stroke();
    }
    c.fillStyle = stone;
    c.beginPath();
    c.ellipse(0, -11 * u, 13 * u, 7 * u, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = stoneD;
    c.beginPath();
    c.ellipse(3 * u, -8 * u, 10 * u, 4 * u, 0, 0, Math.PI);
    c.fill();
    // голова с вытянутой мордой
    c.fillStyle = stone;
    c.beginPath();
    c.ellipse(13 * u, -14 * u, 6.5 * u, 5 * u, 0.2, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(19 * u, -12 * u, 4.5 * u, 3 * u, 0.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = stoneD;
    c.beginPath();
    c.moveTo(10 * u, -18 * u);
    c.lineTo(11 * u, -25 * u);
    c.lineTo(15 * u, -19 * u);
    c.closePath();
    c.fill();
    c.fillStyle = eye;
    c.beginPath();
    c.arc(15 * u, -15 * u, 1.5 * u, 0, Math.PI * 2);
    c.fill();
    if (bite > 0.2) {
      c.fillStyle = "#e6e0d2";
      c.fillRect(20 * u, -10 * u, 2 * u, 3 * u);
    }
    c.strokeStyle = stoneD;
    c.lineWidth = 3 * u;
    c.beginPath();
    c.moveTo(-12 * u, -12 * u);
    c.quadraticCurveTo(-19 * u, -14 * u + run * 4 * u, -21 * u, -20 * u);
    c.stroke();
    engrave(c, 3, -2 * u, -12 * u, 3.6 * u, dormant ? "rgba(40,60,64,0.55)" : `rgba(${CYAN},0.8)`, 0.9 * u);
  }
}

/** Страж руин (моб сервера, виды 2 голем и 3 сторож): центр - точка на земле. */
export function drawAncientGuard(c: CanvasRenderingContext2D, X: number, Y: number, z: number, m: CaveMobView, now: number) {
  const big = m.kind === 2;
  ell(c, X, Y + 2 * z, (big ? 18 : 15) * z, (big ? 6 : 4.5) * z, "rgba(0,0,0,0.32)");
  c.save();
  c.translate(X, Y);
  drawGuardBody(c, z, m, now, false);
  c.restore();
}

// ---------------------------------------------------------------------------------------------- сборка острова

let cache: Piece[] | null = null;

/** Все кусочки древнего острова (отсортированы по глубине). */
export function ancientPieces(): Piece[] {
  if (cache) return cache;
  const out: Piece[] = [];
  const R = TERRITORIES[ANCIENT.territory].rect;
  out.push(temple(), machine(), niche(), altar(), fresco(), pillar());
  ANCIENT.plates.at.forEach((_, i) => out.push(plate(i)));
  ANCIENT.discs.at.forEach((_, i) => out.push(disc(i)));
  ANCIENT.rubble.forEach((_, i) => out.push(rubble(i)));
  ANCIENT.tablets.forEach((_, i) => out.push(tabletPlinth(i)));
  ANCIENT.gears.forEach((_, i) => out.push(looseGear(i)));
  ANCIENT.guards.kinds.forEach((_, i) => out.push(dormant(i)));
  ANCIENT_GLYPHS.forEach((g, i) => out.push(glyphStone(g.x, g.y, g.sym, i)));
  out.push(beacon(4474, 1646, 0), beacon(4474, 1716, 1));
  // колонная аллея к храму, колонны площади, упавшие колонны
  const cols: [number, number, number, boolean][] = [
    [4795, 1612, 66, false], [4865, 1612, 58, true], [4790, 1660, 62, false], [4880, 1664, 44, true], [4772, 1560, 70, false], [4888, 1556, 52, true],
    [4572, 1640, 60, false], [4574, 1730, 46, true], [4786, 1700, 68, false], [4650, 1620, 40, true], [4720, 1800, 56, false], [4620, 1852, 64, false],
    [5000, 1810, 60, true], [5150, 1700, 66, false], [5148, 1650, 50, true], [4985, 1980, 58, false], [4710, 1380, 62, false], [4950, 1385, 62, true], [4730, 1450, 48, true], [4930, 1452, 56, false],
    [4540, 1980, 52, true], [4830, 1900, 64, false], [5060, 1900, 46, true],
  ];
  const raster = (piece: Piece, bounds: NonNullable<Piece["raster"]>, sway = false): Piece => ({ ...piece, raster: bounds, sway });
  cols.forEach(([x, y, h, br], i) => out.push(raster(column(x, y, h, i, br), [-32, -h - 16, 48, 22])));
  out.push(fallenColumn(4690, 1640, 46), fallenColumn(4905, 1600, 52), fallenColumn(5000, 1930, 44), fallenColumn(4580, 1580, 38), fallenColumn(4800, 1960, 40));
  for (const piece of out.slice(-5)) piece.raster = [-55, -42, 90, 50];
  // арки: у причала (целая), восточная над шестерёнкой (обрушена), у алтаря (целая)
  out.push(arch(4560, 1680, "y", false), arch(5120, 1855, "x", true), arch(4990, 1748, "y", false), arch(4830, 1650, "x", false));
  for (const piece of out.slice(-4)) {
    piece.raster = [-58, -108, 64, 34];
    piece.rasterPeriod = 400;
  }
  // статуи вдоль дороги и у храма
  out.push(statue(4770, 1440, 0), statue(4890, 1440, 1, true), statue(4600, 1650, 2), statue(4940, 1730, 3, true), statue(5150, 1620, 4), statue(4520, 1760, 5), statue(4760, 1870, 3, true));
  // остатки домов: у берега (рядом шестерня 0), южный ряд (шестерня 1), восточный и северо-западный
  out.push(ruinHouse(4490, 1880, 66, 48, 0), ruinHouse(4940, 1960, 70, 46, 1), ruinHouse(5100, 1950, 60, 44, 2), ruinHouse(4500, 1520, 52, 40, 3), ruinHouse(4560, 1950, 60, 40, 4), ruinHouse(5120, 1480, 54, 40, 5));
  for (const piece of out.slice(-6)) {
    piece.raster = [-78, -92, 110, 44];
    piece.rasterPeriod = 400;
  }
  // растительность по сетке с детерминированным разбросом: старые деревья у краёв, мшистые камни
  const r = rng(0x2a9c1e5b);
  const obstacles: XY[] = [
    ...ANCIENT_GLYPHS.map((g) => [g.x, g.y] as XY), ...ANCIENT.rubble.map((o) => [o.x, o.y] as XY), ...ANCIENT.gears.map((o) => [o.x, o.y] as XY), ...ANCIENT.plates.at.map((o) => [o.x, o.y] as XY),
    ...ANCIENT.discs.at.map((o) => [o.x, o.y] as XY), ...cols.map(([x, y]) => [x, y] as XY), [ANCIENT.altar.x, ANCIENT.altar.y], [ANCIENT.machine.x, ANCIENT.machine.y], [ANCIENT.plaza.x, ANCIENT.plaza.y],
    [TEMPLE_ENTRANCE.x, TEMPLE_ENTRANCE.y], [4830, 1380], [5080, 1600], ...ANCIENT.points.map((o) => [o.x, o.y] as XY),
  ];
  const placed: XY[] = [];
  let guard = 0;
  while (placed.length < 54 && guard++ < 4000) {
    const x = Math.round(R.x0 + 50 + r() * (R.x1 - R.x0 - 100));
    const y = Math.round(R.y0 + 50 + r() * (R.y1 - R.y0 - 100));
    const edge = Math.max(Math.abs(x - (R.x0 + R.x1) / 2), Math.abs(y - (R.y0 + R.y1) / 2)) / 380;
    if (r() > 0.18 + edge * 0.95) continue;
    if (nearLine(x, y, ANCIENT_ROAD, 50) || ANCIENT_BRANCHES.some((br) => nearLine(x, y, br, 40))) continue;
    if (x > TEMPLE_BODY.x0 - 50 && x < TEMPLE_BODY.x1 + 50 && y < TEMPLE_BODY.y1 + 60) continue;
    if (Math.hypot(x - ANCIENT.plaza.x, y - ANCIENT.plaza.y) < 170) continue;
    if (x > 4640 && x < 5010 && y > 1480 && y < 1590) continue;
    if (x > 4975 && x < 5185 && y > 1590 && y < 1830) continue;
    if (x > 4610 && x < 4790 && y > 1850 && y < 1980) continue;
    if (obstacles.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < 60)) continue;
    if (placed.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < 54)) continue;
    placed.push([x, y]);
    if (placed.length % 4 === 0) out.push(raster(mossRock(x, y, 0.8 + r() * 0.6, placed.length), [-34, -38, 38, 18]));
    else out.push(raster(tree(x, y, 0.8 + r() * 0.55, placed.length), [-35, -84, 38, 16], true));
  }
  out.sort((p, q) => p.d - q.d);
  cache = out;
  return out;
}

// ---------------------------------------------------------------------------------------------- атмосфера

const FLIES = (() => {
  const r = rng(0x77aa31);
  const R = TERRITORIES[ANCIENT.territory].rect;
  return Array.from({ length: 46 }, () => ({ x: R.x0 + 40 + r() * (R.x1 - R.x0 - 80), y: R.y0 + 40 + r() * (R.y1 - R.y0 - 80), ph: r() * 6.28, sp: 0.4 + r() * 0.8, amber: r() < 0.5 }));
})();

/** Мягкий туман и пылинки над островом (до ночного затемнения): дрейфующие сине-зелёные пятна и частицы света в воздухе. */
export function ancientFog(c: CanvasRenderingContext2D, scr: (x: number, y: number) => { X: number; Y: number }, z: number, W: number, H: number, now: number, night: number) {
  const R = TERRITORIES[ANCIENT.territory].rect;
  for (let i = 0; i < 7; i++) {
    const wx = R.x0 + ((i * 0.173 + now / 160000 + Math.sin(i * 2.1) * 0.1) % 1) * (R.x1 - R.x0);
    const wy = R.y0 + 90 + ((i * 331) % 560) + Math.sin(now / 7000 + i) * 30;
    const p = scr(wx, wy);
    const rad = (160 + (i % 3) * 40) * z;
    if (p.X < -rad || p.X > W + rad || p.Y < -rad || p.Y > H + rad) continue;
    const g = c.createRadialGradient(p.X, p.Y, 4, p.X, p.Y, rad);
    g.addColorStop(0, `rgba(190,214,214,${0.1 + 0.07 * night})`);
    g.addColorStop(1, "rgba(190,214,214,0)");
    c.fillStyle = g;
    c.fillRect(p.X - rad, p.Y - rad, rad * 2, rad * 2);
  }
  // пылинки в лучах: мелкие светлые точки, медленно плывут вверх
  c.fillStyle = "rgba(240,232,200,0.5)";
  for (let i = 0; i < FLIES.length; i += 2) {
    const f = FLIES[i];
    const wx = f.x + Math.sin(now / 3200 * f.sp + f.ph) * 26;
    const wy = f.y + Math.cos(now / 4100 * f.sp + f.ph) * 14;
    const p = scr(wx, wy);
    if (p.X < -10 || p.X > W + 10 || p.Y < -30 || p.Y > H + 10) continue;
    const lift = ((now / 9000 * f.sp + f.ph) % 1) * 22 * z;
    c.globalAlpha = 0.25 + 0.3 * Math.abs(Math.sin(now / 1100 + f.ph));
    c.beginPath();
    c.arc(p.X, p.Y - 8 * z - lift, 1.1 * z, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

/** Светлячки и огоньки глифов ночью (поверх тьмы): мерцающие голубые и янтарные точки над руинами. */
export function ancientFlies(c: CanvasRenderingContext2D, scr: (x: number, y: number) => { X: number; Y: number }, z: number, W: number, H: number, now: number, night: number) {
  if (night < 0.12) return;
  for (let i = 0; i < FLIES.length; i++) {
    const f = FLIES[i];
    const wx = f.x + Math.sin(now / 2600 * f.sp + f.ph) * 34;
    const wy = f.y + Math.cos(now / 3300 * f.sp + f.ph * 1.3) * 20;
    const p = scr(wx, wy);
    if (p.X < -20 || p.X > W + 20 || p.Y < -40 || p.Y > H + 20) continue;
    const blink = Math.max(0, Math.sin(now / 700 * f.sp + f.ph * 3));
    const a = night * (0.15 + 0.85 * blink);
    const col = f.amber ? AMBER : CYAN;
    const yy = p.Y - (14 + Math.sin(now / 1500 + f.ph) * 6) * z;
    const g = c.createRadialGradient(p.X, yy, 0, p.X, yy, 9 * z);
    g.addColorStop(0, `rgba(${col},${0.9 * a})`);
    g.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = g;
    c.fillRect(p.X - 9 * z, yy - 9 * z, 18 * z, 18 * z);
  }
}

/** Все виды атмосферных эффектов зависят от ANCIENT.chapter: функция для безопасной проверки видимости острова. */
export function ancientVisible(world: KingdomWorld): boolean {
  const me = world.me;
  if (!me || world.chapter < ANCIENT.chapter) return false;
  const R = TERRITORIES[ANCIENT.territory].rect;
  return me.x >= R.x0 - 500 && me.x <= R.x1 + 500 && me.y >= R.y0 - 500 && me.y <= R.y1 + 500;
}
