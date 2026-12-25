/**
 * Остров потерпевших (глава 11 «Кораблекрушение», зона 4): море, песок, джунгли, пещера прилива, маяк, сигнальные огни.
 * Рисуется тем же каркасом, что шахта и храм (kingdomMine.ts): пол - до предметов, предметы - кусочками с глубиной, свет - прорезями тьмы.
 * Всё детерминировано (в кадре нет случайных чисел), пальмы и волны качаются от времени.
 */
import { INTERIORS, ISLE, ISO_X, rng, type InteriorDef, type Rect } from "./kingdomMap";
import { ell, flame, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import type { KingdomWorld } from "./kingdomWorld";
import type { MineLight } from "./kingdomMine";

type PFn = (x: number, y: number) => { X: number; Y: number };
const mk = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: 41, terr: -1, margin, draw });

/** Цвета маяков: порядок на маяке - золото, красный, зелёный, синий (ISLE.beacons = 23, 21, 24, 22). */
const BEACON_COLOR: Record<number, string> = { 21: "#e5483d", 22: "#4aa3f0", 23: "#f0c24a", 24: "#4fd37a" };

const SAND = "#d9c28d";
const GRASS = "#5e9a4a";
const ROCK = "#4a4f57";
const FOAM = "rgba(230,248,255,0.55)";

/** Вид пола участка: 0 песок, 1 трава, 2 камень пещеры. */
const FLOOR = [0, 0, 1, 2, 2, 0, 2, 1, 2, 0] as const;
const FLOOR_COL = [SAND, GRASS, ROCK];

const isNight = (world: KingdomWorld) => world.chapter === 49 && !world.pointSeen(ISLE.zone, 26);

/** Степень тьмы острова: днём почти нет, шторм (глава 41) и ночь (глава 49) темнее, в пещере - глубже. */
export function isleDark(world: KingdomWorld, def: InteriorDef): number {
  if (isNight(world)) return 0.74;
  if (world.chapter === 41) return 0.3;
  const me = world.mySection();
  return me === 3 || me === 4 ? 0.55 : def.dark;
}

function openRects(world: KingdomWorld, def: InteriorDef): { r: Rect; s: number }[] {
  const out: { r: Rect; s: number }[] = [];
  for (const s of def.sections) if (world.zoneOpen(def.id, s.id)) for (const r of s.walk) out.push({ r, s: s.id });
  return out;
}

/** Море, пена и пол открытых участков. */
export function drawIsleFloor(c: CanvasRenderingContext2D, P: PFn, z: number, world: KingdomWorld, def: InteriorDef, now: number, W: number, H: number) {
  const night = isNight(world);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, night ? "#071a2b" : "#17597a");
  g.addColorStop(1, night ? "#05121f" : "#0e3d5a");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // волны: ровные светлые штрихи, плывущие по экрану
  c.strokeStyle = night ? "rgba(140,190,230,0.08)" : "rgba(210,240,255,0.14)";
  c.lineWidth = Math.max(1, z);
  const step = 46 * z;
  const storm = world.chapter === 41 ? 2.2 : 1;
  c.beginPath();
  for (let y = (now / 90) % step; y < H; y += step) {
    for (let x = ((y * 1.7) % 120) - 120; x < W; x += 120 * z) {
      const dy = Math.sin(now / (600 / storm) + x * 0.02 + y * 0.03) * 3 * z * storm;
      c.moveTo(x, y + dy);
      c.lineTo(x + 38 * z, y + dy);
    }
  }
  c.stroke();
  const rects = openRects(world, def);
  const quad = (r: Rect, e: number, fill: string) => poly(c, [P(r.x0 - e, r.y0 - e), P(r.x1 + e, r.y0 - e), P(r.x1 + e, r.y1 + e), P(r.x0 - e, r.y1 + e)], fill);
  for (const { r } of rects) quad(r, 26, "rgba(120,215,225,0.35)");
  for (const { r } of rects) quad(r, 14, FOAM);
  for (const { r, s } of rects) quad(r, 6, FLOOR[s] === 2 ? "#2c2f35" : "#bda877");
  for (const { r, s } of rects) quad(r, 0, FLOOR_COL[FLOOR[s]]);
  // тёмные пятна и травинки, детерминированно
  for (const { r, s } of rects) {
    const rnd = rng(Math.round(r.x0 * 7 + r.y0));
    const n = Math.round(((r.x1 - r.x0) * (r.y1 - r.y0)) / 2600);
    for (let i = 0; i < n; i++) {
      const x = r.x0 + rnd() * (r.x1 - r.x0);
      const y = r.y0 + rnd() * (r.y1 - r.y0);
      const q = P(x, y);
      c.fillStyle = FLOOR[s] === 0 ? "rgba(160,130,80,0.4)" : FLOOR[s] === 1 ? "rgba(40,90,40,0.5)" : "rgba(15,15,18,0.4)";
      c.beginPath();
      c.ellipse(q.X, q.Y, (3 + rnd() * 5) * z, (1.5 + rnd() * 2.5) * z, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  void ISO_X;
}

function palm(x: number, y: number, seed: number): Piece {
  return mk(x, y, 90, ({ c, P, z, now }) => {
    const p = P(x, y);
    const sway = Math.sin(now / 1100 + seed) * 4 * z;
    ell(c, p.X, p.Y, 12 * z, 5 * z, "rgba(0,0,0,0.22)");
    c.strokeStyle = "#7a5a34";
    c.lineWidth = 4 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(p.X, p.Y);
    c.quadraticCurveTo(p.X + 6 * z, p.Y - 28 * z, p.X + 3 * z + sway, p.Y - 56 * z);
    c.stroke();
    const tx = p.X + 3 * z + sway;
    const ty = p.Y - 56 * z;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + seed;
      const dx = Math.cos(a) * 26 * z;
      const dy = Math.sin(a) * 9 * z;
      c.strokeStyle = i % 2 ? "#3f8a3c" : "#2f7a35";
      c.lineWidth = 5 * z;
      c.beginPath();
      c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + dx * 0.6, ty + dy - 10 * z, tx + dx, ty + dy + 6 * z);
      c.stroke();
    }
    c.fillStyle = "#6b4a2a";
    c.beginPath();
    c.arc(tx - 3 * z, ty + 4 * z, 3 * z, 0, Math.PI * 2);
    c.arc(tx + 3 * z, ty + 5 * z, 3 * z, 0, Math.PI * 2);
    c.fill();
  });
}

function rock(x: number, y: number, s: number): Piece {
  return mk(x, y, 60, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y + 2 * z, 16 * s * z, 6 * s * z, "rgba(0,0,0,0.25)");
    ell(c, p.X, p.Y - 7 * s * z, 14 * s * z, 10 * s * z, "#5a5e66");
    ell(c, p.X - 3 * s * z, p.Y - 10 * s * z, 8 * s * z, 5 * s * z, "#7b8089");
  });
}

function crate(x: number, y: number): Piece {
  return mk(x, y, 60, ({ c, P, z }) => {
    prism(c, P, z, x - 16, y - 12, x + 16, y + 12, 0, 20, WOOD, 1);
    prism(c, P, z, x - 17, y - 3, x + 17, y + 3, 8, 3, { l: "#3a2a1a", r: "#2a1d12", t: "#4a3626", line: "rgba(0,0,0,0.3)" });
  });
}

function hull(x: number, y: number): Piece {
  return mk(x + 20, y, 190, ({ c, P, z, world }) => {
    const wet = { l: "#6a4a2c", r: "#4d341e", t: "#84603a", line: "rgba(30,18,8,0.4)" };
    prism(c, P, z, x - 70, y - 26, x + 70, y + 26, 0, 24, wet, 3);
    // шпангоуты сломанных бортов
    for (let i = -3; i <= 3; i++) post(c, P, z, x + i * 22, y - 24, 24, 20 + ((i * 7) & 15), 2.2, wet);
    for (let i = -3; i <= 3; i++) post(c, P, z, x + i * 22, y + 24, 24, 14 + ((i * 11) & 15), 2.2, wet);
    // сломанная мачта и обрывок паруса
    post(c, P, z, x - 20, y, 24, 90, 4, WOOD);
    const q = P(x - 20, y);
    poly(c, [{ X: q.X, Y: q.Y - 112 * z }, { X: q.X + 34 * z, Y: q.Y - 98 * z }, { X: q.X + 26 * z, Y: q.Y - 62 * z }, { X: q.X, Y: q.Y - 70 * z }], "rgba(236,226,200,0.9)");
    void world;
  });
}

function campfire(x: number, y: number, lit: boolean): Piece {
  return mk(x, y, 80, ({ c, P, z, now }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y, 18 * z, 7 * z, "#2e2a26");
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ell(c, p.X + Math.cos(a) * 12 * z, p.Y + Math.sin(a) * 5 * z - 2 * z, 4 * z, 2.5 * z, "#6d6a66");
    }
    c.strokeStyle = "#5b3b1e";
    c.lineWidth = 4 * z;
    c.beginPath();
    c.moveTo(p.X - 11 * z, p.Y - 2 * z);
    c.lineTo(p.X + 11 * z, p.Y - 6 * z);
    c.moveTo(p.X + 11 * z, p.Y - 2 * z);
    c.lineTo(p.X - 11 * z, p.Y - 6 * z);
    c.stroke();
    if (lit) flame(c, p.X, p.Y - 4 * z, z, now, x, 1.4);
  });
}

function tent(x: number, y: number, col: string): Piece {
  return mk(x, y, 100, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y + 2 * z, 30 * z, 9 * z, "rgba(0,0,0,0.22)");
    poly(c, [{ X: p.X - 30 * z, Y: p.Y }, { X: p.X, Y: p.Y - 44 * z }, { X: p.X + 30 * z, Y: p.Y }], col);
    poly(c, [{ X: p.X, Y: p.Y - 44 * z }, { X: p.X + 30 * z, Y: p.Y }, { X: p.X + 8 * z, Y: p.Y + 4 * z }], "rgba(0,0,0,0.22)");
    poly(c, [{ X: p.X - 7 * z, Y: p.Y }, { X: p.X, Y: p.Y - 22 * z }, { X: p.X + 7 * z, Y: p.Y }], "#1d1a17");
  });
}

function lighthouse(x: number, y: number, lens: boolean, lit: boolean): Piece {
  return mk(x, y, 260, ({ c, P, z, now }) => {
    const st = { l: "#d8d2c6", r: "#aaa397", t: "#efe9dc", line: "rgba(60,50,40,0.25)" };
    const red = { l: "#c04a3c", r: "#8f3329", t: "#d8685a", line: "rgba(60,20,10,0.3)" };
    prism(c, P, z, x - 40, y - 40, x + 40, y + 40, 0, 26, st, 2);
    prism(c, P, z, x - 28, y - 28, x + 28, y + 28, 26, 56, st, 2);
    prism(c, P, z, x - 22, y - 22, x + 22, y + 22, 82, 36, red, 1);
    prism(c, P, z, x - 18, y - 18, x + 18, y + 18, 118, 34, st, 1);
    prism(c, P, z, x - 26, y - 26, x + 26, y + 26, 152, 6, red);
    const q = P(x, y);
    if (lens || lit) {
      c.fillStyle = lit ? "rgba(255,238,150,0.95)" : "rgba(150,220,240,0.7)";
      c.beginPath();
      c.arc(q.X, q.Y - 176 * z, 11 * z, 0, Math.PI * 2);
      c.fill();
    }
    if (lit) {
      const a = now / 1300;
      const g = c.createRadialGradient(q.X, q.Y - 176 * z, 6 * z, q.X, q.Y - 176 * z, 190 * z);
      g.addColorStop(0, "rgba(255,240,170,0.5)");
      g.addColorStop(1, "rgba(255,240,170,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(q.X, q.Y - 176 * z);
      c.arc(q.X, q.Y - 176 * z, 190 * z, a - 0.28, a + 0.28);
      c.closePath();
      c.fill();
    }
    poly(c, [{ X: q.X - 22 * z, Y: q.Y - 160 * z }, { X: q.X, Y: q.Y - 196 * z }, { X: q.X + 22 * z, Y: q.Y - 160 * z }], "#3b3f46");
  });
}

function brazier(x: number, y: number, id: number, lit: boolean): Piece {
  return mk(x, y, 90, ({ c, P, z, now }) => {
    const col = BEACON_COLOR[id];
    const iron = { l: "#4a4a52", r: "#33333a", t: "#62626b", line: "#222" };
    prism(c, P, z, x - 12, y - 12, x + 12, y + 12, 0, 8, iron);
    post(c, P, z, x, y, 8, 28, 3, iron);
    prism(c, P, z, x - 15, y - 15, x + 15, y + 15, 36, 8, { ...iron, t: col });
    const q = P(x, y);
    if (lit) {
      const f = 1 + Math.sin(now / 100 + id) * 0.1;
      const g = c.createRadialGradient(q.X, q.Y - 52 * z, 2, q.X, q.Y - 52 * z, 46 * z);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.globalAlpha = 0.85;
      c.fillStyle = g;
      c.beginPath();
      c.arc(q.X, q.Y - 52 * z, 46 * z * f, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
      flame(c, q.X, q.Y - 44 * z, z, now, id, 1.3);
    }
  });
}

function marker(x: number, y: number, kind: string, seen: boolean): Piece {
  const SEEN = "#74dbc6";
  return mk(x, y, 90, ({ c, P, z, now }) => {
    const p = P(x, y);
    const pulse = 0.5 + 0.5 * Math.sin(now / 420 + x);
    if (!seen) {
      c.fillStyle = `rgba(248,210,110,${0.16 + pulse * 0.16})`;
      c.beginPath();
      c.ellipse(p.X, p.Y, 26 * z, 10 * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    const col = seen ? SEEN : "#f8ba62";
    switch (kind) {
      case "tracks": {
        c.fillStyle = "rgba(90,70,40,0.65)";
        for (let i = 0; i < 4; i++) ell(c, p.X + i * 11 * z - 18 * z, p.Y + (i % 2 ? 4 : -4) * z, 4 * z, 2.2 * z, "rgba(90,70,40,0.7)");
        break;
      }
      case "journal":
        prism(c, P, z, x - 9, y - 7, x + 9, y + 7, 0, 4, { l: "#6a3a2a", r: "#4a2a1e", t: "#8a4a38", line: "#000" });
        break;
      case "camp":
        break;
      case "spring": {
        ell(c, p.X, p.Y, 26 * z, 10 * z, "#4d6a55");
        ell(c, p.X, p.Y, 21 * z, 8 * z, `rgba(110,200,230,${0.7 + pulse * 0.2})`);
        break;
      }
      case "vines": {
        c.strokeStyle = "#3d8a3a";
        c.lineWidth = 3 * z;
        for (let i = -1; i <= 1; i++) {
          c.beginPath();
          c.moveTo(p.X + i * 10 * z, p.Y - 70 * z);
          c.quadraticCurveTo(p.X + i * 16 * z + Math.sin(now / 700 + i) * 4 * z, p.Y - 36 * z, p.X + i * 10 * z, p.Y);
          c.stroke();
        }
        break;
      }
      case "claws":
        c.strokeStyle = "rgba(20,20,22,0.7)";
        c.lineWidth = 2.4 * z;
        for (let i = -1; i <= 1; i++) {
          c.beginPath();
          c.moveTo(p.X + i * 7 * z - 8 * z, p.Y - 20 * z);
          c.lineTo(p.X + i * 7 * z + 8 * z, p.Y + 4 * z);
          c.stroke();
        }
        break;
      case "shell":
        ell(c, p.X, p.Y - 6 * z, 18 * z, 11 * z, "#d86a3a");
        ell(c, p.X - 4 * z, p.Y - 9 * z, 9 * z, 5 * z, "#ee9266");
        break;
      case "lever":
        post(c, P, z, x, y, 0, 30, 3, WOOD);
        c.strokeStyle = col;
        c.lineWidth = 4 * z;
        c.beginPath();
        c.moveTo(p.X, p.Y - 28 * z);
        c.lineTo(p.X + (seen ? 14 : -14) * z, p.Y - 48 * z);
        c.stroke();
        break;
      case "tide": {
        ell(c, p.X, p.Y, 30 * z, 11 * z, "#223f55");
        ell(c, p.X, p.Y, 24 * z, 8 * z, `rgba(90,170,210,${0.6 + pulse * 0.2})`);
        break;
      }
      case "idol": {
        const stone = { l: "#6a6f78", r: "#4a4e55", t: "#8a8f98", line: "#222" };
        prism(c, P, z, x - 14, y - 14, x + 14, y + 14, 0, 40, stone, 3);
        prism(c, P, z, x - 18, y - 18, x + 18, y + 18, 40, 14, stone);
        c.fillStyle = col;
        c.fillRect(p.X - 5 * z, p.Y - 36 * z, 3 * z, 5 * z);
        c.fillRect(p.X + 2 * z, p.Y - 36 * z, 3 * z, 5 * z);
        break;
      }
      case "chest":
        prism(c, P, z, x - 22, y - 15, x + 22, y + 15, 0, 19, WOOD);
        prism(c, P, z, x - 22, y - 15, x + 22, y + (seen ? -8 : 15), seen ? 29 : 19, 6, { l: "#6a4a2a", r: "#4a321c", t: "#8a643a", line: "#000" });
        break;
      case "nest": {
        ell(c, p.X, p.Y, 40 * z, 15 * z, "#8c6a46");
        ell(c, p.X, p.Y - 3 * z, 30 * z, 10 * z, "#4a3322");
        for (let i = 0; i < 5; i++) ell(c, p.X + (i - 2) * 9 * z, p.Y - 5 * z, 4 * z, 3 * z, "#e8dcc0");
        break;
      }
      case "pearl": {
        const open = true;
        ell(c, p.X, p.Y, 20 * z, 8 * z, "#e8b8c8");
        if (!seen && open) {
          const g = c.createRadialGradient(p.X, p.Y - 8 * z, 1, p.X, p.Y - 8 * z, 16 * z);
          g.addColorStop(0, "#fff");
          g.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = g;
          c.beginPath();
          c.arc(p.X, p.Y - 8 * z, 16 * z, 0, Math.PI * 2);
          c.fill();
        }
        break;
      }
      case "stairs": {
        const st = { l: "#b8b0a2", r: "#8e877b", t: "#d0c9bb", line: "#222" };
        for (let i = 0; i < 4; i++) prism(c, P, z, x - 22 + i * 10, y - 18, x + 22, y + 18, 0, 6 + i * 6, st);
        break;
      }
      case "watch": {
        post(c, P, z, x, y, 0, 36, 3, WOOD);
        prism(c, P, z, x - 14, y - 14, x + 14, y + 14, 36, 5, WOOD);
        break;
      }
      case "dawn": {
        const g = c.createRadialGradient(p.X, p.Y - 30 * z, 2, p.X, p.Y - 30 * z, 50 * z);
        g.addColorStop(0, seen ? "rgba(255,220,140,0.9)" : "rgba(255,180,100,0.35)");
        g.addColorStop(1, "rgba(255,180,100,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(p.X, p.Y - 30 * z, 50 * z, 0, Math.PI * 2);
        c.fill();
        break;
      }
      case "banner": {
        post(c, P, z, x, y, 0, 80, 2.5, WOOD);
        poly(c, [{ X: p.X, Y: p.Y - 80 * z }, { X: p.X + (seen ? 36 : 6) * z, Y: p.Y - 72 * z + Math.sin(now / 300) * 2 * z }, { X: p.X + (seen ? 34 : 6) * z, Y: p.Y - (seen ? 46 : 62) * z }, { X: p.X, Y: p.Y - (seen ? 52 : 70) * z }], seen ? "#e5483d" : "#aaa");
        break;
      }
      case "signal": {
        ell(c, p.X, p.Y, 30 * z, 11 * z, "#2e2a26");
        for (let i = 0; i < 6; i++) ell(c, p.X + (i - 2.5) * 8 * z, p.Y - 5 * z, 6 * z, 4 * z, "#6a4a2a");
        if (seen) {
          flame(c, p.X - 8 * z, p.Y - 6 * z, z, now, 1, 2.2);
          flame(c, p.X + 10 * z, p.Y - 6 * z, z, now, 2, 2);
        }
        break;
      }
      case "raft": {
        const wd = { l: "#9a6e3e", r: "#74512c", t: "#b78650", line: "rgba(40,24,10,0.35)" };
        prism(c, P, z, x - 44, y - 30, x + 44, y + 30, 0, 7, wd, 2);
        post(c, P, z, x, y, 7, 74, 2.5, WOOD);
        const q = P(x, y);
        poly(c, [{ X: q.X, Y: q.Y - 80 * z }, { X: q.X + 38 * z, Y: q.Y - 56 * z }, { X: q.X, Y: q.Y - 30 * z }], "rgba(240,232,210,0.95)");
        break;
      }
      default:
        break;
    }
  });
}

const cache = new Map<string, Piece[]>();

/** Кусочки острова для открытых участков и осмотренных точек (кэш по маскам). */
export function islePieces(world: KingdomWorld, def: InteriorDef): Piece[] {
  const [open, seen] = world.zones[def.id] ?? [1, 0];
  const key = `${open}:${seen}:${world.chapter >= 49 ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sees = (id: number) => ((seen >> id) & 1) === 1;
  const out: Piece[] = [];
  const opened = (s: number) => ((open >> s) & 1) === 1;
  // пальмы и камни по краям открытых участков
  for (const s of def.sections) {
    if (!opened(s.id)) continue;
    const kind = FLOOR[s.id];
    for (const r of s.walk) {
      const rnd = rng(Math.round(r.x0 * 3 + r.y0 * 5 + 11));
      const n = Math.round(((r.x1 - r.x0 + (r.y1 - r.y0)) / 70));
      for (let i = 0; i < n; i++) {
        const edge = rnd();
        const x = r.x0 + 14 + rnd() * (r.x1 - r.x0 - 28);
        const y = edge < 0.5 ? r.y0 + 10 + rnd() * 16 : r.y1 - 10 - rnd() * 16;
        if (def.points.some((pt) => Math.hypot(pt.x - x, pt.y - y) < 80)) continue;
        if (kind === 2) out.push(rock(x, y, 0.8 + rnd() * 0.8));
        else if (kind === 1 || rnd() < 0.55) out.push(palm(x, y, rnd() * 6));
        else out.push(rock(x, y, 0.5 + rnd() * 0.5));
      }
    }
  }
  if (opened(0)) {
    out.push(hull(11520, 760));
    out.push(crate(11620, 930));
  }
  const pts = def.points;
  for (const pt of pts) {
    if (!opened(pt.section)) continue;
    const id = pt.id;
    if (pt.kind === "fire") out.push(campfire(pt.x, pt.y, sees(id)));
    else if (pt.kind === "camp") {
      out.push(campfire(pt.x - 10, pt.y + 10, true), tent(pt.x + 40, pt.y - 20, "#b9a47a"), tent(pt.x - 56, pt.y - 30, "#8fa070"));
    } else if (pt.kind === "lamp") out.push(lighthouse(pt.x + 50, pt.y - 60, sees(19), sees(20)));
    else if (pt.kind === "beacon") out.push(brazier(pt.x, pt.y, id, sees(id)));
    else if (pt.kind === "wreck" || pt.kind === "crate" || pt.kind === "lens") {
      if (pt.kind === "wreck") continue;
      if (pt.kind === "crate") continue;
      out.push(marker(pt.x, pt.y, "chest", sees(id)));
    } else out.push(marker(pt.x, pt.y, pt.kind, sees(id)));
  }
  out.sort((a, b) => a.d - b.d);
  cache.set(key, out);
  return out;
}

/** Свет острова: костры, маяк, горящие огни, ночью - всё, что горит. */
export function isleLights(world: KingdomWorld, def: InteriorDef): MineLight[] {
  const out: MineLight[] = [];
  const sees = (id: number) => world.pointSeen(def.id, id);
  const open = (s: number) => world.zoneOpen(def.id, s);
  if (open(0) && sees(2)) out.push({ x: 11720, y: 780, r: 190, k: 0.9, tint: "rgba(255,170,80,0.22)" });
  if (open(1) && sees(5)) out.push({ x: 12110, y: 870, r: 200, k: 0.9, tint: "rgba(255,170,80,0.22)" });
  if (open(6) && sees(20)) out.push({ x: 13430, y: 900, r: 360, k: 0.95, tint: "rgba(255,238,150,0.22)" });
  for (const id of ISLE.beacons) if (sees(id)) out.push({ x: def.points[id].x, y: def.points[id].y, r: 150, k: 0.9, tint: BEACON_COLOR[id].replace("#", "#") + "33" });
  if (sees(28)) out.push({ x: 14040, y: 1100, r: 220, k: 0.95, tint: "rgba(255,170,80,0.25)" });
  if (world.chapter === 49 && open(8)) out.push({ x: 13880, y: 800, r: 150, k: 0.8, tint: "rgba(255,200,120,0.16)" });
  return out;
}
