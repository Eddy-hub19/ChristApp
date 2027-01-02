/**
 * Кафе (глава 13): разбор `ex.cr` (кто внутри и что в лапах) и `ex.cs` (занятые станции), кнопки действий.
 * Зеркало правил `kingdom.cafe.stations.ts`; окончательно всё решает сервер.
 */
import { CAFE_LAYOUT, STAGES, SUPPLY_CODES, type CafeState } from "./kingdomCafeScene";
import { DISHES, type StationKind } from "./kingdomCafeArt";

export const STATIONS: readonly StationKind[] = ["board", "pot", "kettle", "oven", "juicer", "pan"];
/** Шаги блюд по порядку `DISHES`. */
export const RECIPES: readonly (readonly StationKind[])[] = [["board"], ["pot"], ["kettle"], ["board", "oven"], ["board", "pot"], ["board", "oven"], ["board", "pot"], ["board", "oven"], ["board", "pan"], ["juicer"]];
const NEEDS: readonly Partial<Record<(typeof SUPPLY_CODES)[number], number>>[] = [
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

export interface CafeHand {
  /** 1 продукт (`i` в `SUPPLY_CODES`), 2 заготовка блюда `i`, 3 готовое блюдо `i`. */
  k: number;
  i: number;
  n: number;
}
export interface CafeJob {
  station: StationKind;
  dish: number;
  /** 0 ручная работа, 1 готовится, 2 готово, 3 сгорело. */
  st: number;
  pct: number;
}
export interface Kitchen {
  inside: number;
  hands: Map<number, CafeHand>;
  jobs: CafeJob[];
}

export function parseKitchen(cr: readonly number[], cs: readonly number[]): Kitchen {
  const hands = new Map<number, CafeHand>();
  for (let i = 1; i + 3 < cr.length; i += 4) hands.set(cr[i], { k: cr[i + 1], i: cr[i + 2], n: cr[i + 3] });
  const jobs: CafeJob[] = [];
  for (let i = 0; i + 3 < cs.length; i += 4) if (STATIONS[cs[i]]) jobs.push({ station: STATIONS[cs[i]], dish: cs[i + 1], st: cs[i + 2], pct: cs[i + 3] });
  return { inside: cr[0] ?? 0, hands, jobs };
}

export type CafeAction = "enter" | "leave" | "gather" | "store" | "drop" | "build" | "buy" | `cook:${number}` | "put" | "collect" | `tray:${number}` | "serve" | "clean" | "sail" | "visit";

const near = (x: number, y: number, p: readonly [number, number], r: number = CAFE_LAYOUT.reach) => Math.hypot(x - p[0], y - p[1]) <= r;
const TABLE_REACH = CAFE_LAYOUT.reach + 20;

/** Действия внутри кафе; `(x, y)` - местные координаты. `canSail` - главы норы позади и корабль цел. */
export function cafeActions(k: Kitchen, s: CafeState | null, slot: number, x: number, y: number, canSail: boolean): CafeAction[] {
  const out: CafeAction[] = [];
  const S = CAFE_LAYOUT.stations;
  const hand = k.hands.get(slot);
  const stage = s?.st ?? 0;
  const open = stage >= STAGES.length;
  const busy = (station: StationKind) => k.jobs.some((j) => j.station === station);
  if (near(x, y, CAFE_LAYOUT.inside)) {
    out.push("leave");
    if (canSail) out.push("sail");
  }
  if (!hand && Object.values(CAFE_LAYOUT.supply).some((p) => near(x, y, p))) out.push("gather");
  if (hand?.k === 1 && near(x, y, S.pantry)) out.push("store");
  if (near(x, y, CAFE_LAYOUT.tray)) {
    if (!open) out.push("build");
    if (s && !s.bought && s.coins >= s.price) out.push("buy");
    if (!hand) s?.ready.forEach((n, i) => {
      if (n > [...k.hands.values()].filter((h) => h.k === 3 && h.i === i).length) out.push(`tray:${i}`);
    });
  }
  if (open) {
    if (!hand)
      RECIPES.forEach((recipe, i) => {
        const st = recipe[0];
        const have = Object.entries(NEEDS[i]).every(([code, n]) => (s!.inv[code] ?? 0) >= n);
        if (i < (s!.open || 4) && have && !busy(st) && near(x, y, S[st])) out.push(`cook:${i}`);
      });
    if (hand?.k === 2) {
      const station = RECIPES[hand.i]?.[hand.n];
      if (station && !busy(station) && near(x, y, S[station])) out.push("put");
    }
    if (k.jobs.some((j) => j.st >= 2 && near(x, y, S[j.station]) && (j.st === 3 || !hand))) out.push("collect");
  }
  const table = CAFE_LAYOUT.tables.findIndex((t) => near(x, y, t, TABLE_REACH));
  const guest = table < 0 ? undefined : s?.g.find((g) => g.table === table);
  if (guest?.st === 3) out.push("clean");
  if (guest?.st === 1 && hand?.k === 3 && DISHES[hand.i] === guest.dish) out.push("serve");
  if (hand) out.push("drop");
  return out;
}
