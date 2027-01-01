/**
 * Глава 13, подглавы 54-58 на клиенте: зеркало геометрии из `kingdom.warren.trials.ts`, разбор `ex.wq`, доступные действия,
 * предметы головоломок в норе и трасса гонок сверху. Правила решает сервер.
 */
import { drawSheep } from "./tutorial/intro/cinematic/crew";
import { TAU } from "./tutorial/intro/cinematic/iso";
import { flame } from "./kingdomPirateArt";
import { drawRabbit } from "./kingdomRabbitArt";
import type { MazePlayer } from "./kingdomMaze";

export const VENT = {
  rot: [[16060, 800], [16150, 1000], [16300, 800], [16390, 995]] as const,
  compost: [16040, 1000] as const,
  valves: [[16170, 900], [16240, 900], [16310, 900], [16380, 900]] as const,
  answer: [1, 3, 2, 1] as const,
  fan: [16390, 800] as const,
  reach: 30,
} as const;

export const MIRRORS = {
  size: 5,
  rows: [0, 2, 4] as const,
  mirrors: [[1, 0], [1, 2], [3, 2]] as const,
  beds: [
    { point: 16, out: "bottom", at: 3 },
    { point: 15, out: "top", at: 1 },
    { point: 17, out: "top", at: 3 },
  ] as const,
  dial: [16750, 690] as const,
  spots: [[16820, 870], [16920, 690], [17050, 870]] as const,
  reach: 40,
} as const;

export const TORCHES = {
  stand: [17130, 680] as const,
  holders: [[17070, 830], [17260, 625], [17410, 830]] as const,
  reach: 45,
} as const;

export const SUSPECTS = ["lopukh", "baker", "guard"] as const;
export const EVIDENCE = ["document", "footprint", "seeds"] as const;

export const RACE = {
  origin: { x: 24000, y: 0 },
  cell: 70,
  map: [
    "####################",
    "#S....~~...1..~~...#",
    "#.....pp......pp..3#",
    "#.....~~......~~...#",
    "#..L..bb...#..~~...#",
    "#.....~~...#..~~...#",
    "#.....~~...#..bb.2.#",
    "#.....~~......~~.L.#",
    "####################",
  ] as readonly string[],
  enter: [16450, 790] as const,
  /** За сколько кролик-соперник проходит трассу (как на сервере). */
  rabbitMs: 26_000,
} as const;

export type TrialAction = "rot" | "compost" | `valve:${number}` | "fan" | "race" | "leave" | "moon" | `mirror:${number}` | "torch" | "mount" | `suspect:${string}` | `evidence:${string}`;

export interface TrialRow {
  rot: number;
  valves: number[];
  moon: number;
  mirrors: number;
  torches: number;
  bridge: boolean;
  platforms: boolean;
  inside: number;
  /** Слот → что в лапах (1 ящик гнили, 2 факел) и номер ящика. */
  hands: Map<number, { what: number; rot: number }>;
}

export function parseTrials(v: readonly number[]): TrialRow {
  const hands = new Map<number, { what: number; rot: number }>();
  for (let i = 11; i + 2 < v.length; i += 3) hands.set(v[i], { what: v[i + 1], rot: v[i + 2] });
  return { rot: v[0] ?? 0, valves: [v[1] ?? 0, v[2] ?? 0, v[3] ?? 0, v[4] ?? 0], moon: v[5] ?? 1, mirrors: v[6] ?? 0, torches: v[7] ?? 0, bridge: v[8] === 1, platforms: v[9] === 1, inside: v[10] ?? 0, hands };
}

const near = (x: number, y: number, p: readonly [number, number], r: number) => Math.hypot(x - p[0], y - p[1]) <= r;

const rotLeft = (t: TrialRow, n: number) => !(t.rot & (1 << n)) && ![...t.hands.values()].some((h) => h.what === 1 && h.rot === n);

/** `seen` - отмеченные точки норы, `open` - открытые участки; `pick` - выбранный подозреваемый. */
export function trialActions(t: TrialRow, slot: number, x: number, y: number, seen: (id: number) => boolean, open: (section: number) => boolean, accusePoint: { x: number; y: number; r: number }, pick: string): TrialAction[] {
  if (t.inside & (1 << slot)) return ["leave"];
  const out: TrialAction[] = [];
  const hand = t.hands.get(slot)?.what ?? 0;
  if (open(4) && near(x, y, RACE.enter, 100)) out.push("race");
  if (!hand && VENT.rot.some((p, n) => rotLeft(t, n) && near(x, y, p, VENT.reach))) out.push("rot");
  if (hand === 1 && near(x, y, VENT.compost, VENT.reach + 10)) out.push("compost");
  if (!seen(11)) {
    VENT.valves.forEach((p, i) => {
      if (near(x, y, p, VENT.reach)) out.push(`valve:${i}`);
    });
    if (near(x, y, VENT.fan, VENT.reach + 10)) out.push("fan");
  }
  if (!seen(17)) {
    if (near(x, y, MIRRORS.dial, MIRRORS.reach)) out.push("moon");
    MIRRORS.spots.forEach((p, i) => {
      if (near(x, y, p, MIRRORS.reach)) out.push(`mirror:${i}`);
    });
  }
  if (!hand && !seen(18) && near(x, y, TORCHES.stand, TORCHES.reach)) out.push("torch");
  if (hand === 2 && TORCHES.holders.some((p, n) => !(t.torches & (1 << n)) && near(x, y, p, TORCHES.reach))) out.push("mount");
  if (seen(21) && seen(22) && !seen(23) && near(x, y, [accusePoint.x, accusePoint.y], accusePoint.r + 30))
    out.push(...(pick ? EVIDENCE.map((e) => `evidence:${e}` as const) : SUSPECTS.map((s) => `suspect:${s}` as const)));
  return out;
}

/** Путь лунного луча по полю 5x5: бит 1 - зеркало «\», 0 - «/». */
export function traceBeam(moon: number, mirrors: number): [number, number][] {
  let x = 0;
  let y: number = MIRRORS.rows[moon] ?? 2;
  let dx = 1;
  let dy = 0;
  const path: [number, number][] = [[-1, y]];
  for (let i = 0; i < 40 && x >= 0 && y >= 0 && x < MIRRORS.size && y < MIRRORS.size; i++) {
    path.push([x, y]);
    const m = MIRRORS.mirrors.findIndex(([mx, my]) => mx === x && my === y);
    if (m >= 0) [dx, dy] = mirrors & (1 << m) ? [dy, dx] : [-dy, -dx];
    x += dx;
    y += dy;
  }
  path.push([x, y]);
  return path;
}

// ---------------------------------------------------------------- предметы в норе

type Ctx = CanvasRenderingContext2D;

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

function rect(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function line(c: Ctx, color: string, width: number, pts: [number, number][]) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

/** Ящик с гнилью: плесень и мухи. */
export function drawRotBox(c: Ctx, x: number, y: number, z: number, now: number) {
  oval(c, x, y, 16 * z, 6 * z, "rgba(0,0,0,0.3)");
  rect(c, x - 13 * z, y - 18 * z, 26 * z, 18 * z, "#7a5230");
  oval(c, x, y - 18 * z, 13 * z, 5 * z, "#7a9a3a");
  for (const dx of [-6, 3, 8]) oval(c, x + dx * z, y - 21 * z, 3.4 * z, 2.6 * z, "#c8e070");
  for (let i = 0; i < 3; i++) oval(c, x + Math.sin(now / 200 + i * 2) * 14 * z, y - (30 + Math.cos(now / 260 + i) * 7) * z, 1.4 * z, 1.4 * z, "#1c1c1c");
}

export function drawCompost(c: Ctx, x: number, y: number, z: number) {
  oval(c, x, y, 28 * z, 11 * z, "#3d2c1a");
  oval(c, x, y - 5 * z, 20 * z, 9 * z, "#54401f");
  for (const [dx, dy] of [[-8, -8], [6, -10], [12, -4]]) oval(c, x + dx * z, y + dy * z, 3 * z, 2 * z, "#6fa04a");
}

/** Колено трубы, положение 0..3 - четверть оборота. */
export function drawValve(c: Ctx, x: number, y: number, z: number, turn: number) {
  oval(c, x, y, 17 * z, 7 * z, "rgba(0,0,0,0.3)");
  rect(c, x - 3 * z, y - 16 * z, 6 * z, 16 * z, "#5a6470");
  const a = (turn * Math.PI) / 2;
  const cy = y - 24 * z;
  oval(c, x, cy, 14 * z, 14 * z, "#3c444e");
  line(c, "#d9a441", 7 * z, [[x + Math.cos(a) * 13 * z, cy + Math.sin(a) * 13 * z], [x, cy], [x + Math.cos(a + Math.PI / 2) * 13 * z, cy + Math.sin(a + Math.PI / 2) * 13 * z]]);
}

/** Схема труб на стене: как должны стоять колена. */
export function drawValveScheme(c: Ctx, x: number, y: number, z: number) {
  rect(c, x - 56 * z, y - 14 * z, 112 * z, 28 * z, "#e8dcb8");
  VENT.answer.forEach((turn, i) => {
    const px = x + (i - 1.5) * 26 * z;
    const a = (turn * Math.PI) / 2;
    line(c, "#7a5a34", 3 * z, [[px + Math.cos(a) * 9 * z, y + Math.sin(a) * 9 * z], [px, y], [px + Math.cos(a + Math.PI / 2) * 9 * z, y + Math.sin(a + Math.PI / 2) * 9 * z]]);
  });
}

export function drawFan(c: Ctx, x: number, y: number, z: number, on: boolean, now: number) {
  oval(c, x, y, 20 * z, 8 * z, "rgba(0,0,0,0.3)");
  rect(c, x - 4 * z, y - 30 * z, 8 * z, 30 * z, "#6b4526");
  const cy = y - 44 * z;
  oval(c, x, cy, 22 * z, 22 * z, "#4d341e");
  const a = on ? now / 90 : 0.4;
  for (let i = 0; i < 4; i++) {
    const b = a + (i * TAU) / 4;
    oval(c, x + Math.cos(b) * 10 * z, cy + Math.sin(b) * 10 * z, 8 * z, 6 * z, "#c9b184");
  }
  oval(c, x, cy, 4 * z, 4 * z, "#3a2a1a");
  if (on)
    for (let i = 0; i < 3; i++) {
      const k = (now / 700 + i / 3) % 1;
      line(c, `rgba(220,240,255,${0.6 * (1 - k)})`, 2 * z, [[x - (26 + k * 60) * z, cy + (i - 1) * 12 * z], [x - (44 + k * 60) * z, cy + (i - 1) * 12 * z]]);
    }
}

/** Диск луны: три фазы, выбранная светится. */
export function drawMoonDial(c: Ctx, x: number, y: number, z: number, phase: number) {
  rect(c, x - 3 * z, y - 30 * z, 6 * z, 30 * z, "#6b4526");
  oval(c, x, y - 44 * z, 22 * z, 22 * z, "#1b2748");
  oval(c, x, y - 44 * z, 13 * z, 13 * z, "#f6f0c0");
  if (phase !== 1) oval(c, x + (phase === 0 ? 7 : -7) * z, y - 44 * z, 12 * z, 12 * z, "#1b2748");
}

export function drawMirror(c: Ctx, x: number, y: number, z: number, back: boolean) {
  oval(c, x, y, 16 * z, 6 * z, "rgba(0,0,0,0.3)");
  rect(c, x - 3 * z, y - 14 * z, 6 * z, 14 * z, "#6b4526");
  const s = back ? 1 : -1;
  line(c, "#c9a15a", 9 * z, [[x - 13 * z, y - (28 + 13 * s) * z], [x + 13 * z, y - (28 - 13 * s) * z]]);
  line(c, "#dff4ff", 4 * z, [[x - 12 * z, y - (28 + 12 * s) * z], [x + 12 * z, y - (28 - 12 * s) * z]]);
}

/** Схема луча на стене: поле, зеркала, луч и три грядки (горит цель - следующая неполитая). */
export function drawBeamBoard(c: Ctx, x: number, y: number, z: number, t: TrialRow, seen: (id: number) => boolean) {
  const S = 15 * z;
  const x0 = x - S * 2.5;
  const y0 = y - S * 2.5;
  const at = (cx: number, cy: number): [number, number] => [x0 + (cx + 0.5) * S, y0 + (cy + 0.5) * S];
  rect(c, x0 - S, y0 - S, S * 7, S * 7, "#1b2748");
  rect(c, x0, y0, S * 5, S * 5, "#24345e");
  const goal = MIRRORS.beds.find((b) => !seen(b.point));
  for (const b of MIRRORS.beds) {
    const [px, py] = at(b.at, b.out === "top" ? -1 : MIRRORS.size);
    oval(c, px, py, 6 * z, 6 * z, seen(b.point) ? "#74dbc6" : b === goal ? "#ffd75e" : "#5a6a8a");
  }
  line(c, "rgba(255,244,180,0.95)", 3 * z, traceBeam(t.moon, t.mirrors).map(([cx, cy]) => at(cx, cy)));
  MIRRORS.mirrors.forEach(([mx, my], i) => {
    const [px, py] = at(mx, my);
    const s = t.mirrors & (1 << i) ? 1 : -1;
    line(c, "#dff4ff", 3 * z, [[px - 6 * z, py - 6 * z * s], [px + 6 * z, py + 6 * z * s]]);
    c.fillStyle = "#fff";
    c.font = `700 ${Math.round(9 * z)}px system-ui, sans-serif`;
    c.fillText(String(i + 1), px + 7 * z, py - 5 * z);
  });
}

export function drawTorchHolder(c: Ctx, x: number, y: number, z: number, lit: boolean, now: number) {
  rect(c, x - 3 * z, y - 40 * z, 6 * z, 40 * z, "#6b4526");
  rect(c, x - 8 * z, y - 46 * z, 16 * z, 7 * z, "#3a3a40");
  if (lit) flame(c, x, y - 46 * z, 12 * z, now / 1000, 2);
}

export function drawTorchStand(c: Ctx, x: number, y: number, z: number) {
  rect(c, x - 16 * z, y - 12 * z, 32 * z, 12 * z, "#5a3b28");
  for (const dx of [-9, 0, 9]) line(c, "#a8743f", 4 * z, [[x + dx * z, y - 10 * z], [x + dx * 1.5 * z, y - 38 * z]]);
}

/** Ноша над головой: ящик гнили или горящий факел. */
export function drawCarry(c: Ctx, x: number, y: number, z: number, what: number, now: number) {
  if (what === 1) drawRotBox(c, x, y - 56 * z, z, now);
  else {
    line(c, "#a8743f", 4 * z, [[x + 8 * z, y - 44 * z], [x + 14 * z, y - 70 * z]]);
    flame(c, x + 14 * z, y - 70 * z, 9 * z, now / 1000, 1.5);
  }
}

// ---------------------------------------------------------------- трасса гонок

/** Путь кролика-соперника по клеткам трассы: старт, три флага и финиш. */
const RIVAL_PATH: readonly (readonly [number, number])[] = [[1.5, 1.5], [6, 2.5], [9, 2.5], [12.5, 1.5], [15, 3], [16.5, 6], [18.5, 2.5]];

function drawRival(c: Ctx, ox: number, oy: number, s: number, W: number, left: number, now: number) {
  const done = Math.max(0, Math.min(1, 1 - left / RACE.rabbitMs));
  const len = RIVAL_PATH.slice(1).map((p, i) => Math.hypot(p[0] - RIVAL_PATH[i][0], p[1] - RIVAL_PATH[i][1]));
  let go = done * len.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < len.length - 1 && go > len[i]) go -= len[i++];
  const [a, b] = [RIVAL_PATH[i], RIVAL_PATH[i + 1]];
  const k = Math.min(1, go / len[i]);
  const x = ox + (a[0] + (b[0] - a[0]) * k) * RACE.cell * s;
  const y = oy + (a[1] + (b[1] - a[1]) * k) * RACE.cell * s;
  const hop = done < 1 ? Math.abs(Math.sin(now / 120)) * 12 * s : 0;
  oval(c, x, y + 12 * s, 16 * s, 6 * s, "rgba(0,0,0,0.3)");
  drawRabbit(c, x, y + 12 * s - hop, 14 * s, { role: "folk", face: b[0] < a[0] ? -1 : 1, time: now / 1000, joy: done >= 1, seed: 7 });
  // сколько секунд у кролика до финиша
  c.font = "700 20px system-ui, sans-serif";
  c.textAlign = "center";
  c.lineWidth = 4;
  c.strokeStyle = "rgba(20,12,7,0.9)";
  const label = `🐇 ${Math.ceil(Math.max(0, left) / 1000)}`;
  c.strokeText(label, W / 2, 132);
  c.fillStyle = "#fdf6e3";
  c.fillText(label, W / 2, 132);
}

export function drawRace(c: Ctx, W: number, H: number, t: TrialRow, players: readonly MazePlayer[], you: number, now: number, dpr: number, rabbitUntil = 0) {
  const C = RACE.cell;
  const cols = RACE.map[0].length;
  const rows = RACE.map.length;
  const s = Math.max(0.6, Math.min(1, Math.min(W / (cols * C), H / (rows * C))));
  const S = C * s;
  const me = players.find((p) => p.slot === you);
  const mx = me ? me.x - RACE.origin.x : C * 1.5;
  const my = me ? me.y - RACE.origin.y : C * 1.5;
  const cam = (pos: number, view: number, size: number) => (size * s <= view ? (size * s - view) / 2 : Math.max(0, Math.min(size * s - view, pos * s - view / 2)));
  const ox = -cam(mx, W, cols * C);
  const oy = -cam(my, H, rows * C);
  rect(c, 0, 0, W, H, "#120c07");
  for (let cy = 0; cy < rows; cy++)
    for (let cx = 0; cx < cols; cx++) {
      const x = ox + cx * S;
      const y = oy + cy * S;
      const ch = RACE.map[cy][cx];
      const mid: [number, number] = [x + S / 2, y + S / 2];
      const water = ch === "~" || ch === "p" || ch === "b";
      if (ch === "#") {
        rect(c, x, y, S + 1, S + 1, "#3a2a1a");
        rect(c, x + 4 * s, y + 4 * s, S - 8 * s, S - 8 * s, "#55402a");
        continue;
      }
      rect(c, x, y, S + 1, S + 1, water ? "#25607a" : (cx + cy) % 2 ? "#6a5038" : "#715640");
      if (water) line(c, "rgba(200,235,255,0.35)", 2 * s, [[x + 8 * s + Math.sin(now / 400 + cx + cy) * 6 * s, y + S * 0.4], [x + 34 * s + Math.sin(now / 400 + cx + cy) * 6 * s, y + S * 0.4]]);
      if (ch === "p") {
        if (t.platforms) {
          oval(c, mid[0], mid[1] + Math.sin(now / 250 + cx) * 3 * s, 30 * s, 22 * s, "#5c9a4c");
          line(c, "#b9dc8a", 3 * s, [[mid[0] - 22 * s, mid[1]], [mid[0] + 22 * s, mid[1]]]);
        } else oval(c, mid[0], mid[1], 24 * s, 16 * s, "rgba(92,154,76,0.25)");
      } else if (ch === "b") {
        if (t.bridge) for (let i = 0; i < 4; i++) rect(c, x + i * (S / 4) + 2 * s, y + 10 * s, S / 4 - 4 * s, S - 20 * s, "#a8743f");
        else for (const px of [x, x + S - 8 * s]) rect(c, px, y + 10 * s, 8 * s, S - 20 * s, "#6b4526");
      } else if (ch === "L") {
        oval(c, mid[0], mid[1], 20 * s, 12 * s, "#4d341e");
        line(c, "#c9975a", 6 * s, [mid, [mid[0] + (t.bridge ? 16 : -16) * s, mid[1] - 24 * s]]);
        oval(c, mid[0] + (t.bridge ? 16 : -16) * s, mid[1] - 24 * s, 7 * s, 7 * s, "#d8485c");
      } else if ("123".includes(ch)) {
        rect(c, mid[0] - 2 * s, mid[1] - 40 * s, 4 * s, 48 * s, "#8a5a32");
        c.fillStyle = ["#e5483d", "#f0c24a", "#4fd37a"]["123".indexOf(ch)];
        c.beginPath();
        c.moveTo(mid[0], mid[1] - 40 * s);
        c.lineTo(mid[0] + 28 * s, mid[1] - 30 * s + Math.sin(now / 200) * 3 * s);
        c.lineTo(mid[0], mid[1] - 20 * s);
        c.fill();
      } else if (ch === "S") oval(c, mid[0], mid[1], 24 * s, 16 * s, "rgba(255,255,255,0.25)");
    }
  if (rabbitUntil) drawRival(c, ox, oy, s, W, rabbitUntil - now, now);
  for (const p of players) {
    if (!p.online || !(t.inside & (1 << p.slot))) continue;
    drawSheep(c, p.skin, ox + (p.x - RACE.origin.x) * s, oy + (p.y - RACE.origin.y) * s + 12 * s, 22 * s, p.ang, { time: now / 1000 + p.slot, dpr, index: p.slot });
  }
}
