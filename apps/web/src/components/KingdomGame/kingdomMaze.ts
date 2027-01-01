/**
 * Глава 13, головоломки Варрена (51-52) на клиенте: зеркало геометрии из `kingdom.warren.ts`, разбор `ex.wp`, доступные действия,
 * предметы у брамы и вид лабиринта сверху. Правила и проходимость решает сервер; пройденные клетки отмечаются только здесь.
 */
import { drawSheep } from "./tutorial/intro/cinematic/crew";
import { TAU } from "./tutorial/intro/cinematic/iso";
import { drawGear, drawGateLever } from "./kingdomWarrenGate";

export const GATE = {
  lever: [15380, 625] as const,
  socket: [15090, 680] as const,
  wedge: [15200, 845] as const,
  /** 0 малая, 1 средняя, 2 большая. */
  gears: [[15060, 830], [15250, 615], [15370, 845]] as const,
  order: [2, 0, 1] as const,
  reach: 45,
  socketReach: 70,
} as const;

export const GEAR_SIZE = [11, 15, 19] as const;

export const MAZE = {
  origin: { x: 22000, y: 0 },
  cell: 80,
  map: [
    "###############",
    "#S#g2..G..#...#",
    "#.###.###.#.#.#",
    "#...#.#b3...#.#",
    "###.#.#######.#",
    "#r#.#...#...#.#",
    "#1#.###.#.#.#B#",
    "#...#...#.#...#",
    "#.###.###.#####",
    "#...R.#......E#",
    "###############",
  ] as readonly string[],
} as const;

const HUES: Record<string, string> = { r: "#e5604d", g: "#6fd06a", b: "#5aa8f0" };

export type WarrenAction = "gear" | "drop" | "wedge" | "lever" | "install" | "crank" | "enter" | "leave";

export interface WarrenRow {
  installed: number;
  wedged: boolean;
  held: boolean;
  pieces: number;
  switches: number;
  inside: number;
  /** Что в руках: слот → 1..3 шестерня, 4 клин. */
  hands: Map<number, number>;
}

export function parseWarren(v: readonly number[]): WarrenRow {
  const hands = new Map<number, number>();
  for (let i = 6; i + 1 < v.length; i += 2) hands.set(v[i], v[i + 1]);
  return { installed: v[0] ?? 0, wedged: v[1] === 1, held: v[2] === 1, pieces: v[3] ?? 0, switches: v[4] ?? 0, inside: v[5] ?? 0, hands };
}

const near = (x: number, y: number, p: readonly [number, number], r: number = GATE.reach) => Math.hypot(x - p[0], y - p[1]) <= r;

/** Свободные шестерни: не в гнёздах и не в руках. */
const lyingGears = (w: WarrenRow) => {
  const placed: readonly number[] = GATE.order.slice(0, w.installed);
  const carried = [...w.hands.values()].map((h) => h - 1);
  return [0, 1, 2].filter((i) => !placed.includes(i) && !carried.includes(i));
};

export function warrenActions(w: WarrenRow, slot: number, x: number, y: number, gateOpen: boolean, mazeDone: boolean, nearMap: boolean): WarrenAction[] {
  if (w.inside & (1 << slot)) return ["leave"];
  const out: WarrenAction[] = [];
  if (nearMap && !mazeDone) out.push("enter");
  if (gateOpen) return out;
  const hand = w.hands.get(slot) ?? 0;
  if (!w.wedged && hand !== 1 && hand !== 2 && hand !== 3 && near(x, y, GATE.lever)) out.push("lever");
  if (!hand && lyingGears(w).some((i) => near(x, y, GATE.gears[i]))) out.push("gear");
  if (!hand && !w.wedged && ![...w.hands.values()].includes(4) && near(x, y, GATE.wedge)) out.push("wedge");
  if (near(x, y, GATE.socket, GATE.socketReach)) {
    if (hand >= 1 && hand <= 3) out.push("install");
    else if (w.installed === 3) out.push("crank");
  }
  if (hand) out.push("drop");
  return out;
}

// ---------------------------------------------------------------- предметы у брамы

type Scr = (x: number, y: number) => { X: number; Y: number };

function wedgeShape(c: CanvasRenderingContext2D, x: number, y: number, z: number) {
  c.fillStyle = "#b98a4a";
  c.beginPath();
  c.moveTo(x - 13 * z, y);
  c.lineTo(x + 13 * z, y);
  c.lineTo(x + 13 * z, y - 15 * z);
  c.closePath();
  c.fill();
}

/** Рычаг, клин и лежащие шестерни перед брамой; над овечками - то, что они несут. */
export function drawGateItems(c: CanvasRenderingContext2D, P: Scr, z: number, w: WarrenRow, players: readonly { slot: number; x: number; y: number; online: boolean }[], now: number) {
  const L = P(...GATE.lever);
  drawGateLever(c, L.X, L.Y, z, w.held || w.wedged, w.wedged);
  for (const i of lyingGears(w)) {
    const p = P(GATE.gears[i][0], GATE.gears[i][1]);
    c.fillStyle = "rgba(0,0,0,0.3)";
    c.beginPath();
    c.ellipse(p.X, p.Y, GEAR_SIZE[i] * z, GEAR_SIZE[i] * 0.4 * z, 0, 0, TAU);
    c.fill();
    drawGear(c, p.X, p.Y - GEAR_SIZE[i] * 0.7 * z, GEAR_SIZE[i] * z, 0.2 * i, "#c9a15a");
  }
  if (!w.wedged && ![...w.hands.values()].includes(4)) {
    const p = P(...GATE.wedge);
    wedgeShape(c, p.X, p.Y, z);
  }
  for (const pl of players) {
    const hand = w.hands.get(pl.slot);
    if (!pl.online || !hand) continue;
    const p = P(pl.x, pl.y);
    const y = p.Y - (62 + Math.sin(now / 300) * 2) * z;
    if (hand === 4) wedgeShape(c, p.X, y, z);
    else drawGear(c, p.X, y, GEAR_SIZE[hand - 1] * z, 0, "#e0b96a");
  }
}

// ---------------------------------------------------------------- лабиринт

const visited = new Set<number>();

const tile = (cx: number, cy: number) => MAZE.map[cy]?.[cx] ?? "#";

export interface MazePlayer {
  slot: number;
  x: number;
  y: number;
  ang: number;
  skin: number;
  online: boolean;
}

/** Лабиринт занимает весь экран: камера следует за своей овечкой, пройденные клетки остаются отмеченными. */
export function drawMaze(c: CanvasRenderingContext2D, W: number, H: number, w: WarrenRow, players: readonly MazePlayer[], you: number, now: number, dpr: number) {
  const C = MAZE.cell;
  const cols = MAZE.map[0].length;
  const rows = MAZE.map.length;
  const s = Math.max(0.55, Math.min(1, Math.min(W / (cols * C), H / (rows * C))));
  const local = (p: MazePlayer) => [p.x - MAZE.origin.x, p.y - MAZE.origin.y] as const;
  const me = players.find((p) => p.slot === you);
  const [mx, my] = me ? local(me) : [C * 1.5, C * 1.5];
  const cam = (pos: number, view: number, size: number) => (size * s <= view ? (size * s - view) / 2 : Math.max(0, Math.min(size * s - view, pos * s - view / 2)));
  const ox = -cam(mx, W, cols * C);
  const oy = -cam(my, H, rows * C);
  if (me) visited.add(Math.floor(my / C) * cols + Math.floor(mx / C));
  c.fillStyle = "#120c07";
  c.fillRect(0, 0, W, H);
  const S = C * s;
  const lift = 24 * s;
  const oval = (x: number, y: number, rx: number, ry: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fill();
  };
  // рядами сверху вниз: стены ближнего ряда закрывают всё дальнее
  for (let cy = 0; cy < rows; cy++) {
    const y = oy + cy * S;
    for (let cx = 0; cx < cols; cx++) {
      const x = ox + cx * S;
      const t = tile(cx, cy);
      if (t === "#") continue;
      c.fillStyle = (cx + cy) % 2 ? "#6a5038" : "#715640";
      c.fillRect(x, y, S + 1, S + 1);
      if (visited.has(cy * cols + cx)) {
        for (const [px, py] of [[0.36, 0.44], [0.6, 0.62]]) oval(x + px * S, y + py * S, 5 * s, 7 * s, "rgba(255,230,170,0.35)");
      }
    }
    for (let cx = 0; cx < cols; cx++) {
      const x = ox + cx * S;
      const cxm = x + S / 2;
      const cym = y + S / 2;
      const t = tile(cx, cy);
      if (t === "#") {
        c.fillStyle = "#3a2a1a";
        c.fillRect(x, y - lift, S + 1, S + 1);
        c.fillStyle = "#55402a";
        c.fillRect(x + 3 * s, y - lift + 3 * s, S - 6 * s, S - 6 * s);
        if ((cx * 7 + cy * 13) % 5 === 0) oval(cxm, cym - lift, 12 * s, 7 * s, "#5f7a38");
        if (tile(cx, cy + 1) !== "#") {
          c.fillStyle = "#2a1d11";
          c.fillRect(x, y + S - lift, S + 1, lift);
        }
        continue;
      }
      const color = HUES[t.toLowerCase()];
      const bit = color ? 1 << "rgb".indexOf(t.toLowerCase()) : 0;
      if (t === "R" || t === "G" || t === "B") {
        const open = !!(w.switches & bit);
        c.fillStyle = color;
        c.globalAlpha = open ? 0.3 : 1;
        c.fillRect(x + 4 * s, open ? y + S - 12 * s : y - lift * 0.6, S - 8 * s, open ? 10 * s : S * 0.8);
        c.globalAlpha = 1;
        if (!open) oval(cxm, cym - lift * 0.4, 9 * s, 9 * s, "#2a1d11");
      } else if (color) {
        const lit = !!(w.switches & bit);
        if (lit) oval(cxm, cym, 30 * s, 20 * s, `${color}55`);
        c.fillStyle = "#e8e0d0";
        c.fillRect(cxm - 5 * s, cym - 14 * s, 10 * s, 22 * s);
        oval(cxm, cym - 16 * s, 22 * s, (lit ? 11 : 15) * s, color);
        for (const dx of [-10, 2, 11]) oval(cxm + dx * s, cym - 19 * s, 3 * s, 2.4 * s, "#fff");
      } else if ("123".includes(t) && !(w.pieces & (1 << "123".indexOf(t)))) {
        const bob = Math.sin(now / 320 + cx) * 4 * s;
        oval(cxm, cym, 24 * s, 12 * s, "rgba(255,220,130,0.3)");
        c.fillStyle = "#f0e2b8";
        c.fillRect(cxm - 15 * s, cym - 24 * s + bob, 30 * s, 22 * s);
        c.strokeStyle = "#8a5a32";
        c.lineWidth = 2 * s;
        c.beginPath();
        c.moveTo(cxm - 10 * s, cym - 18 * s + bob);
        c.lineTo(cxm, cym - 10 * s + bob);
        c.lineTo(cxm + 10 * s, cym - 16 * s + bob);
        c.stroke();
      } else if (t === "E") {
        const ready = w.pieces === 7;
        oval(cxm, cym - 8 * s, 28 * s, 34 * s, "#5a402a");
        oval(cxm, cym - 6 * s, 19 * s, 25 * s, ready ? `rgba(255,214,120,${0.75 + Math.sin(now / 220) * 0.2})` : "#150d07");
      }
    }
    for (const p of players) {
      if (!p.online || !(w.inside & (1 << p.slot))) continue;
      const [px, py] = local(p);
      if (Math.floor(py / C) !== cy) continue;
      drawSheep(c, p.skin, ox + px * s, oy + py * s + 14 * s, 24 * s, p.ang, { time: now / 1000 + p.slot, dpr, index: p.slot });
    }
  }
  if (me) {
    const g = c.createRadialGradient(ox + mx * s, oy + my * s, 100 * s, ox + mx * s, oy + my * s, 520 * s);
    g.addColorStop(0, "rgba(10,6,3,0)");
    g.addColorStop(1, "rgba(10,6,3,0.78)");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  // сколько частей карты собрано
  for (let i = 0; i < 3; i++) {
    const x = W / 2 + (i - 1) * 30;
    c.fillStyle = w.pieces & (1 << i) ? "#f0e2b8" : "rgba(240,226,184,0.22)";
    c.fillRect(x - 11, 64, 22, 16);
  }
}
