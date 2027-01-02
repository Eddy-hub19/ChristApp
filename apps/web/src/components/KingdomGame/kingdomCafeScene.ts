/**
 * Кафе в Варрене (глава 13), своя карта: зеркало геометрии из `kingdom.cafe.layout.ts`, разбор события `cf` и вид зала сверху.
 * Стройка видна по этапам: участок → пол и стойка → кухня → зал. Состояние и действия - на сервере, здесь только рисунок.
 */
import { flatFit } from "./kingdomFlatCamera";
import { drawSheep } from "./tutorial/intro/cinematic/crew";
import { TAU } from "./tutorial/intro/cinematic/iso";
import { DISHES, drawCafeTable, drawDish, drawOrderBubble, drawStation, type DishId, type StationKind } from "./kingdomCafeArt";
import { drawRabbit, FUR } from "./kingdomRabbitArt";
import type { MazePlayer } from "./kingdomMaze";
import type { CafeHand, CafeJob, Kitchen } from "./kingdomCafeOps";

/** Продукты и материалы в порядке номеров сервера. */
export const SUPPLY_CODES = ["carrot", "cabbage", "greens", "mushroom", "flour", "water", "apple", "berry", "wood", "stone"] as const;

export const CAFE_LAYOUT = {
  origin: { x: 26000, y: 0 },
  w: 1140,
  h: 640,
  inside: [450, 600] as const,
  door: [15830, 940] as const,
  reach: 45,
  counter: { y0: 190, y1: 220, x0: 40, x1: 860, gap: [40, 130] as const },
  tray: [450, 240] as const,
  stations: { pantry: [80, 80], board: [220, 80], pot: [340, 80], kettle: [460, 80], oven: [580, 80], juicer: [700, 80], pan: [820, 80] } as const,
  tables: [[180, 340], [450, 340], [720, 340], [180, 500], [450, 500], [720, 500]] as const,
  supply: { carrot: [950, 90], cabbage: [950, 190], greens: [950, 290], mushroom: [950, 390], flour: [950, 490], water: [1070, 490], apple: [950, 580], berry: [1070, 580], wood: [1070, 150], stone: [1070, 300] } as const,
} as const;

/** Что нужно на блюдо (по номерам блюд; зеркало сервера). */
export const NEEDS: readonly Partial<Record<(typeof SUPPLY_CODES)[number], number>>[] = [
  { carrot: 1, cabbage: 1, greens: 1 },
  { berry: 2, water: 1 },
  { greens: 1, water: 1 },
  { flour: 1, apple: 2 },
  { mushroom: 2, water: 1 },
  { flour: 2, water: 1 },
  { carrot: 1, cabbage: 1, mushroom: 1 },
  { flour: 1, carrot: 2 },
  { flour: 1, berry: 2 },
  { carrot: 2 },
];

export interface CafeGuest {
  id: number;
  table: number;
  dish: DishId;
  /** 0 идёт, 1 ждёт, 2 ест, 3 грязный стол. */
  st: number;
  /** Сколько мс оставалось до смены состояния в момент отправки. */
  left: number;
}

export interface CafeState {
  st: number;
  inv: Record<string, number>;
  /** Готовые блюда на раздаче: количество по номерам блюд. */
  ready: number[];
  g: CafeGuest[];
  coins: number;
  served: number;
  price: number;
  /** Сколько блюд открыто. */
  open: number;
  bought: boolean;
  /** Когда состояние получено (часы клиента). */
  at: number;
}

/** Стоимость этапов стройки (зеркало `CAFE.stages` сервера) и сроки гостя. */
export const STAGES = [{ wood: 20, stone: 20 }, { wood: 20, stone: 10 }, { wood: 20, stone: 10 }] as const;
const WALK_MS = 4000;
const PATIENCE_MS = { solo: 90_000, coop: 60_000 } as const;

export function parseCafe(v: unknown, at: number): CafeState | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Partial<Record<keyof CafeState, unknown>>;
  const num = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);
  const guests = (Array.isArray(m.g) ? m.g : []).map((raw) => {
    const q = raw as Record<string, unknown>;
    return { id: num(q.id), table: num(q.table), dish: DISHES[num(q.dish)] ?? DISHES[0], st: num(q.st), left: num(q.left) };
  });
  return { st: num(m.st), inv: (m.inv as Record<string, number>) ?? {}, ready: Array.isArray(m.ready) ? m.ready.map(num) : [], g: guests.filter((q) => CAFE_LAYOUT.tables[q.table]), coins: num(m.coins), served: num(m.served), price: num(m.price), open: num(m.open), bought: !!m.bought, at };
}

/** Остаток времени гостя сейчас. */
const leftNow = (s: CafeState, g: CafeGuest, now: number) => Math.max(0, g.left - (now - s.at));

export const patienceOf = (s: CafeState, g: CafeGuest, now: number, solo: boolean) => Math.min(1, leftNow(s, g, now) / (solo ? PATIENCE_MS.solo : PATIENCE_MS.coop));

type Ctx = CanvasRenderingContext2D;

/** Над станцией: ход работы, готовое блюдо (мигает) или гарь. */
function jobMark(c: Ctx, x: number, y: number, z: number, job: CafeJob, now: number) {
  const dish = DISHES[job.dish];
  if (!dish) return;
  oval(c, x, y, 19 * z, 19 * z, job.st === 3 ? "#3a3a40" : job.st === 2 ? `rgba(190,240,150,${0.8 + Math.sin(now / 130) * 0.2})` : "#fdf6e6");
  if (job.st === 3) {
    for (let i = 0; i < 3; i++) {
      const k = (now / 900 + i / 3) % 1;
      oval(c, x + Math.sin(k * 6 + i) * 6 * z, y - k * 30 * z, (4 + k * 6) * z, (4 + k * 6) * z, `rgba(60,60,66,${0.7 * (1 - k)})`);
    }
    return;
  }
  drawDish(c, dish, x, y, 11 * z);
  c.lineWidth = 3.5 * z;
  // готовое подгорает: кольцо краснеет по мере ожидания
  c.strokeStyle = job.st === 2 ? (job.pct > 60 ? "#d8485c" : "#4fae4a") : "#e8b23a";
  c.beginPath();
  c.arc(x, y, 20 * z, -Math.PI / 2, -Math.PI / 2 + TAU * (job.st === 2 ? 1 - job.pct / 100 : job.pct / 100));
  c.stroke();
}

/** Ноша: продукт охапкой, заготовка на доске или блюдо. */
function carried(c: Ctx, x: number, y: number, z: number, hand: CafeHand) {
  if (hand.k === 1) {
    const color = FOOD[SUPPLY_CODES[hand.i]] ?? "#ddd";
    for (const [dx, dy] of [[-8, 0], [8, 0], [0, -9]]) oval(c, x + dx * z, y + dy * z, 7 * z, 7 * z, color);
    return;
  }
  const dish = DISHES[hand.i];
  if (!dish) return;
  oval(c, x, y + 7 * z, 19 * z, 6 * z, hand.k === 2 ? "#c9975a" : "#d6dbe0");
  if (hand.k === 2) for (const [dx, color] of [[-7, "#f3ead2"], [5, "#f08a2a"]] as const) oval(c, x + dx * z, y + 2 * z, 7 * z, 5 * z, color);
  else drawDish(c, dish, x, y, 14 * z);
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

const FOOD: Record<string, string> = { carrot: "#f08a2a", cabbage: "#8fcf6a", greens: "#3f8f4f", mushroom: "#a8724a", flour: "#f3ead2", water: "#5aa8f0", apple: "#d8483c", berry: "#7a3f8f", wood: "#8a5a32", stone: "#9aa0a8" };

/** Грядка, мешок, бочка или штабель снабжения. */
function supply(c: Ctx, x: number, y: number, z: number, key: string) {
  const color = FOOD[key];
  oval(c, x, y + 4 * z, 34 * z, 11 * z, "rgba(0,0,0,0.28)");
  if (key === "flour") {
    oval(c, x, y - 14 * z, 22 * z, 20 * z, "#d8c9a4");
    oval(c, x, y - 30 * z, 10 * z, 6 * z, color);
  } else if (key === "water") {
    c.fillStyle = "#8a5a32";
    c.fillRect(x - 18 * z, y - 30 * z, 36 * z, 30 * z);
    oval(c, x, y - 30 * z, 18 * z, 7 * z, color);
  } else if (key === "wood") {
    for (const [dx, dy] of [[-14, -6], [2, -6], [-6, -17]]) {
      oval(c, x + dx * z, y + dy * z, 10 * z, 8 * z, color);
      oval(c, x + dx * z, y + dy * z, 5 * z, 4 * z, "#d8a86a");
    }
  } else if (key === "stone") {
    for (const [dx, dy, r] of [[-12, -6, 12], [9, -7, 14], [-1, -18, 10]]) oval(c, x + dx * z, y + dy * z, r * z, r * 0.75 * z, color);
  } else {
    c.fillStyle = "#5a3b28";
    c.fillRect(x - 30 * z, y - 12 * z, 60 * z, 14 * z);
    for (let i = 0; i < 5; i++) {
      const dx = (i - 2) * 11 * z;
      oval(c, x + dx, y - 16 * z, 6 * z, 5 * z, "#4fa03a");
      oval(c, x + dx + 2 * z, y - 13 * z, 4.4 * z, 4.4 * z, color);
    }
  }
}

export interface CafeDraw {
  state: CafeState | null;
  players: readonly MazePlayer[];
  you: number;
  inside: number;
  solo: boolean;
  now: number;
  /** Занятые станции и то, что в лапах. */
  kitchen?: Kitchen | null;
}

export function drawCafe(c: Ctx, W: number, H: number, d: CafeDraw, dpr: number) {
  const L = CAFE_LAYOUT;
  const { state, now } = d;
  const st = state?.st ?? 0;
  const fit = flatFit(W, H, L.w, L.h, 0.55, 1.1);
  const z = fit.z;
  const me = d.players.find((p) => p.slot === d.you);
  const mx = me ? me.x - L.origin.x : L.inside[0];
  const my = me ? me.y - L.origin.y : L.inside[1];
  const [ox, oy] = fit.at(mx, my);
  const at = (x: number, y: number): [number, number] => [ox + x * z, oy + y * z];
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(ox + x * z, oy + y * z, w * z + 1, h * z + 1);
  };
  c.fillStyle = "#1a110a";
  c.fillRect(0, 0, W, H);
  rect(0, 0, L.w, L.h, "#6e5236");
  // зал: до пола - разметка участка, после - доски
  if (st >= 1) {
    rect(20, 20, 870, L.h - 40, "#b08055");
    for (let y = 52; y < L.h - 24; y += 32) rect(20, y, 870, 2, "rgba(90,56,28,0.45)");
    rect(20, -46, 870, 66, "#7d5a3a");
    for (let x = 60; x < 880; x += 160) {
      const [px, py] = at(x, -14);
      oval(c, px, py, 16 * z, 18 * z, "#3a2a1a");
      oval(c, px, py, 12 * z, 14 * z, `rgba(255,214,130,${0.75 + Math.sin(now / 320 + x) * 0.12})`);
    }
    rect(L.counter.gap[1], L.counter.y0, L.counter.x1 - L.counter.gap[1], L.counter.y1 - L.counter.y0, "#8a5a32");
    rect(L.counter.gap[1], L.counter.y0 - 8, L.counter.x1 - L.counter.gap[1], 12, "#c9975a");
    const [tx, ty] = at(...L.tray);
    oval(c, tx, ty - 18 * z, 30 * z, 10 * z, "#d6dbe0");
  } else {
    c.setLineDash([12 * z, 9 * z]);
    c.strokeStyle = "#f0dcb0";
    c.lineWidth = 3 * z;
    c.strokeRect(ox + 20 * z, oy + 20 * z, 870 * z, (L.h - 40) * z);
    c.setLineDash([]);
    for (const [x, y] of [[20, 20], [890, 20], [20, L.h - 20], [890, L.h - 20]]) {
      const [px, py] = at(x, y);
      c.fillStyle = "#8a5a32";
      c.fillRect(px - 4 * z, py - 34 * z, 8 * z, 34 * z);
      oval(c, px, py - 34 * z, 6 * z, 4 * z, "#f08a2a");
    }
  }
  for (const [key, p] of Object.entries(L.supply)) {
    const [px, py] = at(p[0], p[1]);
    supply(c, px, py, z, key);
  }
  if (st >= 2)
    for (const [key, p] of Object.entries(L.stations)) {
      const [px, py] = at(p[0], p[1]);
      if (key === "pantry") {
        c.fillStyle = "#6b4526";
        c.fillRect(px - 34 * z, py - 58 * z, 68 * z, 60 * z);
        // на полках видно, чего сколько есть
        Object.entries(state?.inv ?? {}).filter(([food]) => food !== "wood" && food !== "stone").slice(0, 8).forEach(([food, n], i) => {
          for (let k = 0; k < Math.min(3, n); k++) oval(c, px + (-24 + (i % 4) * 16 + k * 3) * z, py + (-40 + Math.floor(i / 4) * 24 - k * 3) * z, 5 * z, 5 * z, FOOD[food] ?? "#ddd");
        });
      } else {
        const job = d.kitchen?.jobs.find((j) => j.station === key);
        drawStation(c, px, py, z, key as StationKind, !!job && job.st < 2, now);
        if (job) jobMark(c, px, py - 78 * z, z, job, now);
      }
    }
  // столы, гости и овечки - по глубине
  const items: { y: number; draw: () => void }[] = [];
  if (st >= 3)
    L.tables.forEach((p, i) => {
      const g = state?.g.find((q) => q.table === i);
      items.push({
        y: p[1],
        draw: () => {
          const [px, py] = at(p[0], p[1]);
          const seated = g && (g.st === 1 || g.st === 2);
          if (seated) drawRabbit(c, px - 46 * z, py - 4 * z, 24 * z, { fur: FUR[g.id % FUR.length], time: now / 1000, seed: g.id * 0.7, joy: g.st === 2 });
          drawCafeTable(c, px, py, z, { dish: g?.st === 2 ? g.dish : undefined, dirty: g?.st === 3 });
          if (g?.st === 1) drawOrderBubble(c, px - 46 * z, py - 82 * z, z, g.dish, patienceOf(state!, g, now, d.solo), now);
          if (g?.st === 2) oval(c, px - 34 * z, py - (58 + Math.abs(Math.sin(now / 240)) * 8) * z, 4 * z, 4 * z, "#e5604d");
        },
      });
      if (g?.st === 0) {
        // гость идёт от двери к своему столу
        const k = 1 - Math.min(1, leftNow(state!, g, now) / WALK_MS);
        const gx = L.inside[0] + (p[0] - 46 - L.inside[0]) * k;
        const gy = L.inside[1] + (p[1] - L.inside[1]) * k;
        items.push({
          y: gy,
          draw: () => {
            const [px, py] = at(gx, gy);
            drawRabbit(c, px, py - Math.abs(Math.sin(now / 130)) * 7 * z, 24 * z, { fur: FUR[g.id % FUR.length], time: now / 1000, seed: g.id * 0.7, face: p[0] < L.inside[0] ? -1 : 1 });
          },
        });
      }
    });
  for (const p of d.players) {
    if (!p.online || !(d.inside & (1 << p.slot))) continue;
    const x = p.x - L.origin.x;
    const y = p.y - L.origin.y;
    const hand = d.kitchen?.hands.get(p.slot);
    items.push({
      y,
      draw: () => {
        const [px, py] = at(x, y);
        drawSheep(c, p.skin, px, py, 26 * z, p.ang, { time: now / 1000 + p.slot, dpr, index: p.slot });
        if (hand) carried(c, px, py - 62 * z, z, hand);
      },
    });
  }
  for (const it of items.sort((a, b) => a.y - b.y)) it.draw();
  // готовые блюда ждут на раздаче
  let slot = 0;
  state?.ready.forEach((n, i) => {
    if (n <= 0 || !DISHES[i] || slot >= 10) return;
    const [px, py] = at(L.tray[0] - 260 + slot++ * 58, L.counter.y0 + 4);
    drawDish(c, DISHES[i], px, py - 8 * z, 16 * z);
    if (n > 1) {
      c.fillStyle = "#fdf6e6";
      c.font = `700 ${Math.round(13 * z)}px system-ui, sans-serif`;
      c.textAlign = "center";
      c.fillText(`×${n}`, px + 18 * z, py + 6 * z);
    }
  });
  // стройка: сколько материалов собрано на следующий этап
  const cost = STAGES[st];
  if (state && cost) {
    const [px, py] = at(455, L.h / 2);
    c.fillStyle = "#fdf6e6";
    c.font = `700 ${Math.round(22 * z)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.fillText(`🪵 ${state.inv.wood ?? 0}/${cost.wood}   🪨 ${state.inv.stone ?? 0}/${cost.stone}`, px, py);
  }
  // что нужно для заказов: блюдо и его продукты (сколько есть / сколько надо)
  if (state && st >= STAGES.length) {
    const ordered = [...new Set(state.g.filter((g) => g.st <= 1).map((g) => DISHES.indexOf(g.dish)))].filter((i) => i >= 0 && !state.ready[i]).slice(0, 3);
    const u = W > 700 ? 1 : 0.8;
    ordered.forEach((dish, row) => {
      const need = Object.entries(NEEDS[dish]);
      const w = (54 + need.length * 66) * u;
      const x = (W - w) / 2;
      const y = H - (W > 700 ? 104 : 190) - row * 36 * u;
      c.fillStyle = "rgba(20,12,6,0.8)";
      c.fillRect(x, y - 16 * u, w, 32 * u);
      drawDish(c, DISHES[dish], x + 24 * u, y - 2 * u, 14 * u);
      need.forEach(([food, n], j) => {
        const fx = x + (66 + j * 66) * u;
        supply(c, fx, y + 5 * u, 0.36 * u, food);
        const have = state.inv[food] ?? 0;
        c.fillStyle = have >= n ? "#a6e27a" : "#ffb4a8";
        c.font = `700 ${Math.round(13 * u)}px system-ui, sans-serif`;
        c.textAlign = "left";
        c.fillText(`${have}/${n}`, fx + 16 * u, y + 5 * u);
      });
    });
  }
  // копилка на новый корабль: сколько заработано и сколько нужно
  if (state && state.price > 0 && !state.bought) {
    const w = Math.min(260, W * 0.6);
    const x = (W - w) / 2;
    c.fillStyle = "rgba(20,12,6,0.75)";
    c.fillRect(x - 8, 60, w + 16, 30);
    c.fillStyle = "#4d341e";
    c.fillRect(x, 78, w, 6);
    c.fillStyle = "#f0c24a";
    c.fillRect(x, 78, w * Math.min(1, state.coins / state.price), 6);
    c.fillStyle = "#fdf6e6";
    c.font = "700 13px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillText(`⛵ ${Math.floor(state.coins)} / ${state.price} 🥕`, W / 2, 74);
  }
}
