/**
 * Нора Варрен (глава 12 «Королевство кроликов», зона 5): подземный город кроликов - земляные ходы, фонари, морковные кладовые, лунные грядки,
 * тёмные ходы с плесенью, зал совета и праздничная площадь. Тот же каркас, что у шахты и острова: пол до предметов, кусочки с глубиной, прорези света.
 */
import { INTERIORS, rng, type InteriorDef, type Rect } from "./kingdomMap";
import { ell, flame, post, prism, poly, WOOD, type Piece } from "./kingdomFort";
import type { KingdomWorld } from "./kingdomWorld";
import type { MineLight } from "./kingdomMine";
import { drawRabbit, type RabbitRole } from "./kingdomRabbitArt";
import { drawGateHint, drawWarrenGate } from "./kingdomWarrenGate";
import { drawGateItems, GATE } from "./kingdomMaze";
import { CAFE_LAYOUT } from "./kingdomCafeScene";
import { drawBeamBoard, drawCarry, drawCompost, drawFan, drawMirror, drawMoonDial, drawRotBox, drawTorchHolder, drawTorchStand, drawValve, drawValveScheme, MIRRORS, TORCHES, VENT, type TrialRow } from "./kingdomTrials";

type PFn = (x: number, y: number) => { X: number; Y: number };
const mk = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: 51, terr: -1, margin, draw });

export const EARTH = ["#7a5a3c", "#7a5a3c", "#8a6a48", "#6e5236", "#74583c", "#566b3c", "#3d3a36", "#6a5238", "#7d6a52", "#8e6e48"];
const FLAG: Record<number, string> = { 12: "#e5483d", 13: "#f0c24a", 14: "#4fd37a" };
const BED: Record<number, string> = { 15: "#cfe8ff", 16: "#6a8ad8", 17: "#f6f0c0" };

/** Тьма: нора тёмная, тёмные ходы (57) почти чёрные, праздник (60) светлее. */
export function warrenDark(world: KingdomWorld, def: InteriorDef): number {
  const s = world.mySection();
  if (s === 6) return 0.82;
  if (world.chapter === 60 || s === 9) return 0.28;
  return def.dark;
}

function openRects(world: KingdomWorld, def: InteriorDef): { r: Rect; s: number }[] {
  const out: { r: Rect; s: number }[] = [];
  for (const s of def.sections) if (world.zoneOpen(def.id, s.id)) for (const r of s.walk) out.push({ r, s: s.id });
  return out;
}

export function drawWarrenFloor(c: CanvasRenderingContext2D, P: PFn, z: number, world: KingdomWorld, def: InteriorDef, now: number, W: number, H: number) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1c130c");
  g.addColorStop(1, "#0d0906");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const rects = openRects(world, def);
  const quad = (r: Rect, e: number, fill: string) => poly(c, [P(r.x0 - e, r.y0 - e), P(r.x1 + e, r.y0 - e), P(r.x1 + e, r.y1 + e), P(r.x0 - e, r.y1 + e)], fill);
  for (const { r } of rects) quad(r, 16, "#2c1e13");
  for (const { r } of rects) quad(r, 8, "#3a2a1b");
  for (const { r, s } of rects) quad(r, 0, EARTH[s]);
  for (const { r, s } of rects) {
    // ковровая дорожка в тронном зале и на площади праздника
    if (s === 2 || s === 8 || s === 9) quad({ x0: r.x0, y0: r.y0 + 90, x1: r.x1, y1: r.y1 - 90 }, 0, s === 9 ? "#a8553a" : "#7d2b32");
    const rnd = rng(Math.round(r.x0 * 5 + r.y0));
    const n = Math.round(((r.x1 - r.x0) * (r.y1 - r.y0)) / 2400);
    for (let i = 0; i < n; i++) {
      const q = P(r.x0 + rnd() * (r.x1 - r.x0), r.y0 + rnd() * (r.y1 - r.y0));
      c.fillStyle = "rgba(30,18,8,0.28)";
      c.beginPath();
      c.ellipse(q.X, q.Y, (3 + rnd() * 6) * z, (1.5 + rnd() * 2.5) * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    if (s === 5) {
      // лунные грядки: рыхлая тёмная земля
      for (let k = 0; k < 3; k++) quad({ x0: r.x0 + 60 + k * 100, y0: r.y0 + 40, x1: r.x0 + 120 + k * 100, y1: r.y1 - 40 }, 0, "#3d2e1e");
    }
  }
  void now;
}

/** Житель Варрена: тот же кролик, что в катсценах; `pose` 1 - радостно подпрыгивает и машет. */
function rabbit(x: number, y: number, col: string, seed: number, pose = 0, role: RabbitRole = "folk"): Piece {
  return mk(x, y, 90, ({ c, P, z, now }) => {
    const p = P(x, y);
    const hop = pose === 1 ? Math.max(0, Math.sin(now / 260 + seed)) * 7 * z : 0;
    drawRabbit(c, p.X, p.Y - hop, 19 * z, { role, fur: col, face: seed % 2 ? -1 : 1, time: now / 1000, wave: pose, joy: pose === 1, seed: seed * 0.37 });
  });
}

/** Нора жителя у дальней стены: круглая дверь, тёплое окошко, земляной навес. */
function home(x: number, y: number, seed: number): Piece {
  const door = ["#c0563f", "#3d6fb4", "#e0a030", "#7a3f8f", "#3f8f4f"][seed % 5];
  return mk(x, y, 120, ({ c, P, z, now }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y - 20 * z, 38 * z, 34 * z, "#5a402a");
    ell(c, p.X, p.Y - 46 * z, 30 * z, 10 * z, "#6f8a3c");
    ell(c, p.X - 8 * z, p.Y - 15 * z, 15 * z, 19 * z, "#e9d6ac");
    ell(c, p.X - 8 * z, p.Y - 15 * z, 11 * z, 15 * z, door);
    ell(c, p.X - 3 * z, p.Y - 14 * z, 2 * z, 2 * z, "#f8e890");
    ell(c, p.X + 18 * z, p.Y - 24 * z, 8 * z, 8 * z, "#6a4a2c");
    ell(c, p.X + 18 * z, p.Y - 24 * z, 6 * z, 6 * z, `rgba(255,214,110,${0.85 + Math.sin(now / 300 + seed) * 0.1})`);
  });
}

function lantern(x: number, y: number, seed: number): Piece {
  return mk(x, y, 90, ({ c, P, z, now }) => {
    const p = P(x, y);
    post(c, P, z, x, y, 0, 58, 2, WOOD);
    c.fillStyle = "#3a2a1a";
    c.fillRect(p.X - 7 * z, p.Y - 70 * z, 14 * z, 14 * z);
    const f = 0.8 + Math.sin(now / 120 + seed) * 0.1;
    c.fillStyle = `rgba(255,200,100,${f})`;
    c.fillRect(p.X - 5 * z, p.Y - 68 * z, 10 * z, 10 * z);
  });
}

function shroom(x: number, y: number, seed: number, glow: boolean): Piece {
  return mk(x, y, 60, ({ c, P, z, now }) => {
    const p = P(x, y);
    const k = glow ? 0.6 + 0.3 * Math.sin(now / 500 + seed) : 0.2;
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * 9 * z;
      const h = (8 + ((seed + i) % 3) * 4) * z;
      c.fillStyle = "#d8d0c0";
      c.fillRect(p.X + dx - 1.3 * z, p.Y - h, 2.6 * z, h);
      ell(c, p.X + dx, p.Y - h, 6 * z, 3.4 * z, glow ? `rgba(110,230,220,${0.55 + k * 0.4})` : "#8a5a3a");
    }
  });
}

function root(x: number, y: number, seed: number): Piece {
  return mk(x, y, 80, ({ c, P, z, now }) => {
    const p = P(x, y);
    c.strokeStyle = "#4a3320";
    c.lineWidth = 2.6 * z;
    c.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(p.X + i * 5 * z, p.Y - 120 * z);
      c.quadraticCurveTo(p.X + (i * 5 + Math.sin(now / 1400 + seed + i) * 3) * z, p.Y - 80 * z, p.X + (i - 1) * 7 * z, p.Y - (60 + i * 14) * z);
      c.stroke();
    }
  });
}

function marker(x: number, y: number, id: number, kind: string, seen: boolean): Piece[] {
  const col = seen ? "#74dbc6" : "#f8ba62";
  const wood = { l: "#8a5a34", r: "#6b4526", t: "#a8743f", line: "rgba(40,24,10,0.3)" };
  const body = mk(x, y, kind === "gate" ? 170 : 110, ({ c, P, z, now, world }) => {
    const p = P(x, y);
    const pulse = 0.5 + 0.5 * Math.sin(now / 420 + x);
    if (!seen) {
      c.fillStyle = `rgba(248,210,110,${0.14 + pulse * 0.14})`;
      c.beginPath();
      c.ellipse(p.X, p.Y, 26 * z, 10 * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    switch (kind) {
      case "gate":
        drawWarrenGate(c, p.X, p.Y, z * 0.8, { gears: seen ? 3 : (world.warren?.installed ?? 0), open: seen ? 1 : 0 }, now);
        if (!seen) drawGateHint(c, p.X + 100 * z, p.Y - 70 * z, z);
        break;
      case "lantern":
        post(c, P, z, x, y, 0, 40, 2.5, WOOD);
        c.fillStyle = seen ? "rgba(255,210,120,0.95)" : "#4a3a2a";
        c.fillRect(p.X - 6 * z, p.Y - 52 * z, 12 * z, 12 * z);
        break;
      case "map":
        prism(c, P, z, x - 22, y - 14, x + 22, y + 14, 0, 22, wood, 1);
        poly(c, [{ X: p.X - 18 * z, Y: p.Y - 24 * z }, { X: p.X + 14 * z, Y: p.Y - 27 * z }, { X: p.X + 18 * z, Y: p.Y - 22 * z }, { X: p.X - 14 * z, Y: p.Y - 19 * z }], "#e8dcb8");
        break;
      case "mushroom":
        break;
      case "door":
        prism(c, P, z, x - 22, y - 6, x + 22, y + 6, 0, 64, wood, 3);
        c.fillStyle = col;
        c.beginPath();
        c.arc(p.X + 12 * z, p.Y - 28 * z, 2.5 * z, 0, Math.PI * 2);
        c.fill();
        break;
      case "throne": {
        const red = { l: "#8a2f36", r: "#5f2026", t: "#a8454d", line: "#000" };
        prism(c, P, z, x - 20, y - 18, x + 20, y + 18, 0, 20, wood, 1);
        prism(c, P, z, x - 18, y - 16, x + 18, y + 16, 20, 8, red);
        prism(c, P, z, x - 18, y - 18, x + 18, y - 12, 28, 54, red);
        break;
      }
      case "petition":
        prism(c, P, z, x - 10, y - 8, x + 10, y + 8, 0, 3, { l: "#e8dcb8", r: "#c8b890", t: "#f4ecd0", line: "#000" });
        break;
      case "seal":
        ell(c, p.X, p.Y - 3 * z, 12 * z, 5 * z, seen ? "#4aa88f" : "#a83a3a");
        ell(c, p.X, p.Y - 6 * z, 8 * z, 3 * z, seen ? "#74dbc6" : "#d04848");
        break;
      case "carrot":
        prism(c, P, z, x - 22, y - 15, x + 22, y + 15, 0, 18, wood, 1);
        for (let i = -2; i <= 2; i++) {
          poly(c, [{ X: p.X + i * 8 * z - 3 * z, Y: p.Y - 18 * z }, { X: p.X + i * 8 * z + 3 * z, Y: p.Y - 18 * z }, { X: p.X + i * 8 * z, Y: p.Y - 36 * z }], "#e8832a");
          ell(c, p.X + i * 8 * z, p.Y - 38 * z, 3 * z, 3 * z, "#4fa03a");
        }
        break;
      case "rot": {
        prism(c, P, z, x - 22, y - 15, x + 22, y + 15, 0, 18, wood, 1);
        ell(c, p.X, p.Y - 22 * z, 22 * z, 8 * z, seen ? "#6fa04a" : "#7a9a3a");
        for (let i = 0; i < 4; i++) ell(c, p.X + (i - 1.5) * 10 * z, p.Y - 26 * z, 4 * z, 3 * z, "#c8e070");
        break;
      }
      case "vent":
      case "lever":
        post(c, P, z, x, y, 0, 32, 3, WOOD);
        c.strokeStyle = col;
        c.lineWidth = 4 * z;
        c.beginPath();
        c.moveTo(p.X, p.Y - 30 * z);
        c.lineTo(p.X + (seen ? 14 : -14) * z, p.Y - 50 * z);
        c.stroke();
        break;
      case "flag":
        post(c, P, z, x, y, 0, 70, 2.5, WOOD);
        poly(c, [{ X: p.X, Y: p.Y - 70 * z }, { X: p.X + 34 * z, Y: p.Y - 62 * z + Math.sin(now / 250 + id) * 3 * z }, { X: p.X, Y: p.Y - 48 * z }], seen ? "#74dbc6" : FLAG[id] ?? "#ddd");
        break;
      case "bed": {
        prism(c, P, z, x - 30, y - 22, x + 30, y + 22, 0, 8, { l: "#4a3622", r: "#33241a", t: "#5a432a", line: "#000" });
        const flower = seen ? "#74dbc6" : BED[id] ?? "#ddd";
        for (let i = -1; i <= 1; i++) {
          c.strokeStyle = "#4fa03a";
          c.lineWidth = 2 * z;
          c.beginPath();
          c.moveTo(p.X + i * 12 * z, p.Y - 8 * z);
          c.lineTo(p.X + i * 12 * z, p.Y - 26 * z);
          c.stroke();
          ell(c, p.X + i * 12 * z, p.Y - 28 * z, 5 * z, 5 * z, flower);
          ell(c, p.X + i * 12 * z, p.Y - 28 * z, 2 * z, 2 * z, "#f8e890");
        }
        break;
      }
      case "torch":
        post(c, P, z, x, y, 0, 46, 3, WOOD);
        if (seen) flame(c, p.X, p.Y - 46 * z, z, now, id, 1.6);
        break;
      case "nest": {
        ell(c, p.X, p.Y, 34 * z, 12 * z, "#3a4a22");
        ell(c, p.X, p.Y - 6 * z, 26 * z, 12 * z, "#6a8a34");
        for (let i = 0; i < 4; i++) ell(c, p.X + (i - 1.5) * 12 * z, p.Y - 14 * z, 5 * z, 4 * z, "#c8e070");
        break;
      }
      case "cleared":
        poly(c, [{ X: p.X - 5 * z, Y: p.Y }, { X: p.X, Y: p.Y - 22 * z }, { X: p.X + 5 * z, Y: p.Y }], seen ? "#4fa03a" : "#6a5a3a");
        ell(c, p.X, p.Y - 24 * z, 7 * z, 5 * z, seen ? "#6fd04a" : "#5a4a2a");
        break;
      case "clue": {
        for (let i = 0; i < 4; i++) ell(c, p.X + (i - 1.5) * 10 * z, p.Y + (i % 2 ? 3 : -3) * z, 3.4 * z, 2 * z, "rgba(60,40,20,0.7)");
        ell(c, p.X, p.Y - 5 * z, 8 * z, 3 * z, seen ? "#74dbc6" : "#d8cfc0");
        break;
      }
      case "accuse":
        post(c, P, z, x, y, 0, 52, 2.5, WOOD);
        prism(c, P, z, x - 16, y - 3, x + 16, y + 3, 52, 18, wood);
        break;
      case "table":
        prism(c, P, z, x - 50, y - 18, x + 50, y + 18, 0, 24, wood, 1);
        break;
      case "pact":
        prism(c, P, z, x - 12, y - 9, x + 12, y + 9, 0, 3, { l: "#e8dcb8", r: "#c8b890", t: "#f4ecd0", line: "#000" });
        ell(c, p.X + 6 * z, p.Y - 5 * z, 4 * z, 2 * z, seen ? "#4aa88f" : "#a83a3a");
        break;
      case "vote":
        for (let i = -1; i <= 1; i++) {
          ell(c, p.X + i * 14 * z, p.Y - 9 * z, 7 * z, 10 * z, i === 0 ? "#6aa0d8" : "#d8a06a");
          ell(c, p.X + i * 14 * z, p.Y - 17 * z, 5 * z, 2 * z, "#222");
        }
        break;
      case "stage": {
        prism(c, P, z, x - 56, y - 30, x + 56, y + 30, 0, 14, wood, 2);
        const q = P(x, y);
        for (let i = -3; i <= 3; i++) poly(c, [{ X: q.X + i * 16 * z - 5 * z, Y: q.Y - 56 * z }, { X: q.X + i * 16 * z + 5 * z, Y: q.Y - 56 * z }, { X: q.X + i * 16 * z, Y: q.Y - 46 * z }], ["#e5483d", "#f0c24a", "#4fa3f0", "#4fd37a"][((i % 4) + 4) % 4]);
        break;
      }
      case "feast":
        prism(c, P, z, x - 50, y - 20, x + 50, y + 20, 0, 22, wood, 1);
        for (let i = -2; i <= 2; i++) ell(c, p.X + i * 16 * z, p.Y - 26 * z, 6 * z, 4 * z, i % 2 ? "#e8832a" : "#d8c070");
        break;
      case "gift": {
        const gold = { l: "#c89a30", r: "#8e6a1c", t: "#e8c050", line: "#000" };
        prism(c, P, z, x - 22, y - 15, x + 22, y + 15, 0, 19, gold);
        prism(c, P, z, x - 22, y - 15, x + 22, y + (seen ? -8 : 15), seen ? 29 : 19, 6, gold);
        break;
      }
      default:
        break;
    }
  });
  return [body];
}

const cache = new Map<string, Piece[]>();

/** Вход в кафе: навес в полоску, тёплая дверь и вывеска с морковкой. */
function drawCafeDoor(c: CanvasRenderingContext2D, p: { X: number; Y: number }, z: number, now: number) {
  ell(c, p.X, p.Y - 26 * z, 44 * z, 44 * z, "#5a402a");
  ell(c, p.X, p.Y - 22 * z, 24 * z, 30 * z, `rgba(255,200,110,${0.85 + Math.sin(now / 400) * 0.1})`);
  for (let i = 0; i < 6; i++) ell(c, p.X + (i - 2.5) * 13 * z, p.Y - 58 * z, 8 * z, 10 * z, i % 2 ? "#fdf6e6" : "#d8485c");
  c.fillStyle = "#c9975a";
  c.fillRect(p.X - 22 * z, p.Y - 92 * z, 44 * z, 20 * z);
  c.fillStyle = "#f08a2a";
  c.beginPath();
  c.moveTo(p.X - 12 * z, p.Y - 88 * z);
  c.lineTo(p.X + 12 * z, p.Y - 82 * z);
  c.lineTo(p.X - 12 * z, p.Y - 76 * z);
  c.fill();
}

/** Предметы головоломок 54-58: стоят на своих местах из геометрии сервера и читают состояние каждый кадр. */
function trialPieces(world: KingdomWorld, def: InteriorDef, opened: (s: number) => boolean, sees: (id: number) => boolean, out: Piece[]) {
  type Draw = (c: CanvasRenderingContext2D, X: number, Y: number, z: number, t: TrialRow, now: number) => void;
  const put = (at: readonly [number, number], draw: Draw, margin = 140, dd = 0) =>
    out.push(mk(at[0], at[1], margin, ({ c, P, z, now, world: w }) => {
      if (!w.trials) return;
      const p = P(at[0], at[1]);
      draw(c, p.X, p.Y, z, w.trials, now);
    }, dd));
  if (opened(3)) {
    VENT.rot.forEach((p, n) => put(p, (c, X, Y, z, t, now) => {
      if (!(t.rot & (1 << n)) && ![...t.hands.values()].some((h) => h.what === 1 && h.rot === n)) drawRotBox(c, X, Y, z, now);
    }));
    put(VENT.compost, (c, X, Y, z) => drawCompost(c, X, Y, z));
    VENT.valves.forEach((p, i) => put(p, (c, X, Y, z, t) => drawValve(c, X, Y, z, t.valves[i])));
    put([16275, 780], (c, X, Y, z) => drawValveScheme(c, X, Y - 70 * z, z), 160);
    put(VENT.fan, (c, X, Y, z, _t, now) => drawFan(c, X, Y, z, sees(11), now), 170);
  }
  if (opened(5)) {
    put(MIRRORS.dial, (c, X, Y, z, t) => drawMoonDial(c, X, Y, z, t.moon));
    MIRRORS.spots.forEach((p, i) => put(p, (c, X, Y, z, t) => drawMirror(c, X, Y, z, !!(t.mirrors & (1 << i)))));
    put([16920, 660], (c, X, Y, z, t) => drawBeamBoard(c, X, Y - 110 * z, z, t, sees), 240);
  }
  if (opened(6)) {
    put(TORCHES.stand, (c, X, Y, z) => drawTorchStand(c, X, Y, z));
    TORCHES.holders.forEach((p, i) => put(p, (c, X, Y, z, t, now) => drawTorchHolder(c, X, Y, z, !!(t.torches & (1 << i)), now)));
  }
  // ноша рисуется после всех, чтобы не пряталась за соседними предметами
  const mid = def.sections[4].checkpoint;
  out.push({ ...mk(mid.x, mid.y, 4000, ({ c, P, z, now, world: w }) => {
    for (const pl of w.players) {
      const h = pl?.online ? w.trials?.hands.get(pl.slot) : undefined;
      if (!h) continue;
      const p = P(pl.x, pl.y);
      drawCarry(c, p.X, p.Y, z, h.what, now);
    }
  }), d: 1e7 });
}

export function warrenPieces(world: KingdomWorld, def: InteriorDef): Piece[] {
  const [open, seen] = world.zones[def.id] ?? [1, 0];
  const key = `${open}:${seen}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sees = (id: number) => ((seen >> id) & 1) === 1;
  const opened = (s: number) => ((open >> s) & 1) === 1;
  const out: Piece[] = [];
  for (const s of def.sections) {
    if (!opened(s.id)) continue;
    const r = s.walk[0];
    const rnd = rng(s.id * 31 + 7);
    out.push(lantern(r.x0 + 30, r.y0 + 20, s.id), lantern(r.x1 - 30, r.y1 - 20, s.id + 9));
    // норы жителей вдоль дальней стены, где нет точек задания
    for (const [i, x] of [r.x0 + 110, r.x1 - 110].entries()) if (!def.points.some((p) => Math.hypot(p.x - x, p.y - r.y0) < 90)) out.push(home(x, r.y0 + 4, s.id * 2 + i));
    for (let i = 0; i < 4; i++) out.push(root(r.x0 + 40 + rnd() * (r.x1 - r.x0 - 80), r.y0 + 6, i + s.id));
    const glow = s.id === 1 || s.id === 5 || s.id === 6;
    for (let i = 0; i < (glow ? 5 : 2); i++) {
      const x = r.x0 + 24 + rnd() * (r.x1 - r.x0 - 48);
      const y = i % 2 ? r.y1 - 12 : r.y0 + 14;
      if (def.points.some((p) => Math.hypot(p.x - x, p.y - y) < 60)) continue;
      out.push(shroom(x, y, i + s.id, glow));
    }
  }
  for (const pt of def.points) {
    if (!opened(pt.section)) continue;
    out.push(...marker(pt.x, pt.y, pt.id, pt.kind, sees(pt.id)));
    const cols = ["#d8c8b0", "#b8a088", "#e8e0d0", "#a89078"];
    const rab = (dx: number, dy: number, i: number, pose = 0, role: RabbitRole = "folk") => out.push(rabbit(pt.x + dx, pt.y + dy, cols[(pt.id + i) % 4], pt.id + i, pose, role));
    if (pt.kind === "scouts") (rab(-40, -26, 0, 0, "sailor"), rab(46, -20, 1, 0, "guard"));
    if (pt.kind === "gate") rab(-80, 30, 2, 0, "guard");
    if (pt.kind === "throne") rab(0, -4, 3, 0, "queen");
    if (pt.kind === "carrot") (rab(-50, 18, 0, 0, "cook"), rab(54, 12, 1));
    if (pt.kind === "flag" && pt.id === 12) rab(-36, 18, 2, 1);
    if (pt.kind === "bed" && pt.id === 15) rab(-48, 28, 3);
    if (pt.kind === "table") (rab(-56, 30, 0), rab(56, 30, 1), rab(-30, -32, 2), rab(30, -32, 3));
    if (pt.kind === "stage" || pt.kind === "feast") (rab(-70, 34, 0, 1), rab(70, 34, 1, 1), rab(0, 44, 2, 1));
  }
  // рычаг, клин, шестерни и ноша овечек: всегда поверх пола и самих овечек у брамы
  if (!sees(0))
    out.push({ ...mk(GATE.socket[0], GATE.socket[1], 520, ({ c, P, z, now, world: w }) => {
      if (w.warren) drawGateItems(c, P, z, w.warren, w.players, now);
    }), d: GATE.gears[2][0] + GATE.gears[2][1] });
  trialPieces(world, def, opened, sees, out);
  if (opened(2))
    out.push(mk(CAFE_LAYOUT.door[0], CAFE_LAYOUT.door[1], 160, ({ c, P, z, now, world: w }) => {
      if (w.kitchen) drawCafeDoor(c, P(CAFE_LAYOUT.door[0], CAFE_LAYOUT.door[1]), z, now);
    }));
  out.sort((a, b) => a.d - b.d);
  cache.set(key, out);
  return out;
}

export function warrenLights(world: KingdomWorld, def: InteriorDef): MineLight[] {
  const out: MineLight[] = [];
  for (const s of def.sections) {
    if (!world.zoneOpen(def.id, s.id)) continue;
    const r = s.walk[0];
    out.push({ x: r.x0 + 30, y: r.y0 + 20, r: 190, k: 0.88, tint: "rgba(255,180,90,0.2)" }, { x: r.x1 - 30, y: r.y1 - 20, r: 190, k: 0.88, tint: "rgba(255,180,90,0.2)" });
    if (s.id === 1 || s.id === 5) out.push({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, r: 130, k: 0.6, tint: "rgba(110,230,220,0.12)" });
  }
  const t = world.pointSeen(def.id, 18) ? def.points[18] : null;
  if (t) out.push({ x: t.x, y: t.y, r: 230, k: 0.95, tint: "rgba(255,170,80,0.25)" });
  return out;
}
void INTERIORS;
