/**
 * Клиент главы 15: разбор `ex.oath` и кадра `xf`, кнопки действий. Геометрия - копия `OATH` из
 * apps/backend/src/kingdom/kingdom.oath.ts; всё проверяет сервер, здесь только «что показать».
 */
type Spot = readonly [number, number];
type Box = readonly [number, number, number, number];

export const OATH = {
  reach: 55,
  water: [[15140, 3000, 15390, 3260], [17460, 2940, 17700, 3200]] as readonly Box[],
  arches: [[15235, 3000, 15275, 3260], [17515, 2940, 17550, 3200]] as readonly Box[],
  pockets: [[17640, 3170, 40]] as readonly (readonly [number, number, number])[],
  mask: [15090, 3080] as Spot,
  roots: [[15770, 3080], [15880, 3190], [15990, 3090]] as readonly Spot[],
  rootOrder: [7, 6, 8] as const,
  sluiceOrder: [10, 9, 11] as const,
  sluices: { 10: [16220, 3130], 9: [16110, 3020], 11: [16330, 3030] } as Record<number, Spot>,
  platform: 60,
  floodBox: [16020, 2940, 16420, 3200] as Box,
  mirrors: { 15: [16790, 3140], 16: [16900, 3250], 17: [17010, 3150] } as Record<number, Spot>,
  mirrorGoal: { 15: 1, 16: 7, 17: 6 } as Record<number, number>,
  mirrorStart: { 15: 4, 16: 2, 17: 1 } as Record<number, number>,
  torches: { 18: [17130, 3080], 19: [17240, 3190], 20: [17350, 3090] } as Record<number, Spot>,
  vents: { 20: [17300, 3130, 34], 18: [17175, 3130, 34], 19: [17240, 3120, 34] } as Record<number, readonly [number, number, number]>,
  boss: [18270, 3190] as Spot,
  arena: [18060, 3060, 18460, 3320] as Box,
  mechanisms: [[18100, 3095], [18430, 3095], [18430, 3295]] as readonly Spot[],
  rootR: 50,
  rootWarnMs: 1300,
  floodSplit: 18270,
  floodWarnMs: 2000,
  tiles: [[18140, 3130], [18140, 3250], [18230, 3100], [18320, 3280], [18380, 3150], [18380, 3240]] as readonly Spot[],
  tileR: 46,
  light: [2, 5, 7] as const,
} as const;

/** Точки только через механику и точки, которые видно лишь под водой. */
export const OATH_POINTS: readonly number[] = [6, 7, 8, 9, 10, 11, 15, 16, 17, 18, 19, 20, 27, 28];
export const OATH_UNDER: readonly number[] = [1, 2, 21, 22];

export interface Diver {
  slot: number;
  under: boolean;
  air: number;
  mask: boolean;
  /** Морской дар: воздух не расходуется. */
  gift?: boolean;
}

export interface OathState {
  channel: number;
  mirrors: number[];
  light: number[];
  hp: number;
  hpMax: number;
  phase: number;
  divers: Diver[];
  /** Огнестойкие доспехи по слотам. */
  armor: boolean[];
}

export interface OathFrame {
  level: number;
  growth: number;
  hot: number;
  warn: number;
  floodSide: number;
  openMs: number;
  /** плита -> 1 трещит, 2 провалена. */
  tiles: Map<number, number>;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function parseOath(raw: unknown): OathState | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  const bs = list(m.bs);
  return {
    channel: typeof m.ch === "number" ? m.ch : -1,
    mirrors: list(m.m).map(num),
    light: list(m.l).map(num),
    hp: num(bs[0]),
    hpMax: num(bs[1]),
    phase: num(bs[2]),
    armor: list(m.f).map((v) => v === 1),
    divers: list(m.br).map((row) => {
      const [slot, under, air, mask, gift] = list(row).map(num);
      return { slot, under: under === 1, air, mask: mask === 1, gift: gift === 1 };
    }),
  };
}

export function parseOathFrame(e: readonly unknown[]): OathFrame {
  const tiles = new Map<number, number>();
  for (let i = 7; i + 1 < e.length; i += 2) tiles.set(num(e[i]), num(e[i + 1]));
  return { level: num(e[1]), growth: num(e[2]), hot: num(e[3]), warn: num(e[4]), floodSide: typeof e[5] === "number" ? e[5] : -1, openMs: num(e[6]), tiles };
}

export type OathAction =
  | "mask" | "armor" | "dive" | "surface"
  | `channel:${number}` | `sluice:${number}` | `mirror:${number}` | `torch:${number}` | `open:${number}` | `align:${number}`;

export const inBox = (x: number, y: number, [x0, y0, x1, y1]: Box) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

export function oathActions(s: OathState, me: { slot: number; x: number; y: number }, seen: (id: number) => boolean): OathAction[] {
  const near = (p: Spot) => Math.hypot(me.x - p[0], me.y - p[1]) <= OATH.reach;
  const out: OathAction[] = [];
  const diver = s.divers.find((d) => d.slot === me.slot);
  if (diver?.under) {
    if (!OATH.arches.some((r) => inBox(me.x, me.y, r))) out.push("surface");
  } else if (OATH.water.some((r) => inBox(me.x, me.y, r))) out.push("dive");
  if (seen(29)) return out;
  if (!diver?.mask && near(OATH.mask)) out.push("mask");
  if (seen(5) && !s.armor[me.slot] && near(OATH.mask)) out.push("armor");
  if (seen(5))
    OATH.roots.forEach((p, i) => {
      const n = OATH.rootOrder.indexOf((6 + i) as 6 | 7 | 8);
      if (!seen(6 + i) && s.channel !== i && (n === 0 || seen(OATH.rootOrder[n - 1])) && near(p)) out.push(`channel:${i}`);
    });
  if (seen(8))
    OATH.sluiceOrder.forEach((id, n) => {
      if (!seen(id) && (n === 0 || seen(OATH.sluiceOrder[n - 1])) && near(OATH.sluices[id])) out.push(`sluice:${id}`);
    });
  for (const id of [15, 16, 17]) if (seen(14) && !seen(id) && near(OATH.mirrors[id])) out.push(`mirror:${id}`);
  // порядок факелов игрок узнаёт по вспышкам решёток - предлагаем любой незажжённый
  if (seen(15) && seen(16) && seen(17)) for (const id of [18, 19, 20]) if (!seen(id) && near(OATH.torches[id])) out.push(`torch:${id}`);
  OATH.mechanisms.forEach((p, i) => {
    if (!near(p)) return;
    if (seen(26) && !seen(27)) out.push(`open:${i}`);
    else if (seen(27) && !seen(28)) out.push(`align:${i}`);
  });
  return out;
}
