/**
 * Клиент главы 16: разбор `ex.deep` и кадра `xg`, кнопки действий. Геометрия - копия `DEEP` из
 * apps/backend/src/kingdom/kingdom.deep.ts; всё проверяет сервер, здесь только «что показать».
 */
import type { Diver } from "./kingdomOath";

type Spot = readonly [number, number];
type Box = readonly [number, number, number, number];

export const DEEP = {
  reach: 55,
  /** Всё восточнее - под водой. */
  waterX: 15420,
  pockets: [[15430, 4380, 55], [15740, 4430, 55], [16080, 4380, 55], [16420, 4330, 55], [16760, 4280, 55], [17100, 4230, 55], [17440, 4280, 55], [17780, 4330, 55], [18120, 4380, 55], [18420, 4470, 50]] as readonly (readonly [number, number, number])[],
  armor: [15090, 4390] as Spot,
  currents: [
    { box: [15500, 4250, 15600, 4510] as Box },
    { box: [17840, 4200, 17990, 4460] as Box },
  ],
  bells: { spots: { 6: [15770, 4380], 7: [15880, 4490], 8: [15990, 4390] } as Record<number, Spot>, order: [7, 6, 8] as const },
  pearls: {
    spots: [[16760, 4370], [16950, 4180], [17060, 4370]] as readonly Spot[],
    pedestals: { 15: [16790, 4230], 16: [16900, 4340], 17: [17010, 4240] } as Record<number, Spot>,
    goal: { 16: 0, 15: 1, 17: 2 } as Record<number, number>,
  },
  wheels: { spots: { 18: [17130, 4180], 19: [17240, 4290] } as Record<number, Spot> },
  lights: { spots: { 21: [17470, 4230], 22: [17580, 4340], 23: [17690, 4240] } as Record<number, Spot>, order: [22, 21, 23] as const },
  boss: {
    at: [18310, 4350] as Spot,
    lunge: { warnMs: 900, r: 44 },
    shock: { warnMs: 1500, r: 66 },
    whirl: { warnMs: 1200, r: 75 },
  },
  song: { spots: [[18150, 4290], [18420, 4290], [18150, 4480]] as readonly Spot[] },
} as const;

/** Точки только через механику. */
export const DEEP_POINTS: readonly number[] = [6, 7, 8, 15, 16, 17, 18, 19, 21, 22, 23, 27, 28];

export interface DeepState {
  bells: number;
  lights: number;
  wheels: number[];
  /** [слот, жемчужина в лапах]. */
  carried: number[][];
  song: number;
  hp: number;
  hpMax: number;
  phase: number;
  coral: boolean[];
  divers: Diver[];
}

export interface DeepFrame {
  current: [boolean, boolean];
  openMs: number;
  /** Водоворот: 0 нет, 1 собирается, 2 тянет. */
  whirl: { x: number; y: number; state: number };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function parseDeep(raw: unknown): DeepState | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  const bs = list(m.bs);
  return {
    bells: num(m.bl),
    lights: num(m.lt),
    wheels: list(m.w).map(num),
    carried: list(m.pr).map((r) => list(r).map(num)),
    song: num(m.sg),
    hp: num(bs[0]),
    hpMax: num(bs[1]),
    phase: num(bs[2]),
    coral: list(m.c).map((v) => v === 1),
    divers: list(m.br).map((row) => {
      const [slot, under, air, mask, gift] = list(row).map(num);
      return { slot, under: under === 1, air, mask: mask === 1, gift: gift === 1 };
    }),
  };
}

export const parseDeepFrame = (e: readonly unknown[]): DeepFrame => ({
  current: [e[1] === 1, e[2] === 1],
  openMs: num(e[3]),
  whirl: { x: num(e[4]), y: num(e[5]), state: num(e[6]) },
});

export type DeepAction =
  | "mask" | "armor"
  | `bell:${number}` | `take:${number}` | `place:${number}` | `wheel:${number}` | `light:${number}` | `song:${number}`;

export function deepActions(s: DeepState, me: { slot: number; x: number; y: number }, seen: (id: number) => boolean): DeepAction[] {
  const near = (p: Spot) => Math.hypot(me.x - p[0], me.y - p[1]) <= DEEP.reach;
  const out: DeepAction[] = [];
  if (near(DEEP.armor)) {
    if (!s.divers.find((d) => d.slot === me.slot)?.mask && !seen(29)) out.push("mask");
    if (!s.coral[me.slot]) out.push("armor");
  }
  for (const id of [6, 7, 8]) if (seen(5) && !seen(id) && near(DEEP.bells.spots[id])) out.push(`bell:${id}`);
  const hand = s.carried.find((c) => c[0] === me.slot)?.[1];
  if (seen(14)) {
    if (hand === undefined)
      DEEP.pearls.spots.forEach((p, i) => {
        const placed = Object.entries(DEEP.pearls.goal).some(([id, g]) => g === i && seen(Number(id)));
        if (!placed && !s.carried.some((c) => c[1] === i) && near(p)) out.push(`take:${i}`);
      });
    else for (const id of [15, 16, 17]) if (!seen(id) && near(DEEP.pearls.pedestals[id])) out.push(`place:${id}`);
  }
  for (const id of [18, 19]) if (seen(15) && seen(16) && seen(17) && !seen(19) && near(DEEP.wheels.spots[id])) out.push(`wheel:${id}`);
  for (const id of [21, 22, 23]) if (seen(20) && !seen(id) && near(DEEP.lights.spots[id])) out.push(`light:${id}`);
  if (seen(27) && !seen(28))
    DEEP.song.spots.forEach((p, i) => {
      if (near(p)) out.push(`song:${i}`);
    });
  return out;
}
