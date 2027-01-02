/**
 * Клиент механик топей (глава 14): разбор `ex.bog`, кадра `bf` и кнопки действий. Геометрия - копия `BOG` из
 * apps/backend/src/kingdom/kingdom.swamp.ts; проверяет всё сервер, здесь только «что показать».
 */
type Spot = readonly [number, number];
type Circle = readonly [number, number, number];

export const BOG = {
  reach: 55,
  helpReach: 90,
  poison: [[15480, 1965, 40], [15610, 1775, 36], [15940, 1900, 40]] as readonly Circle[],
  sluices: [[15740, 1880], [15880, 1720], [16030, 1880]] as readonly Spot[],
  spring: [15770, 1760] as Spot,
  altar: [15880, 1870] as Spot,
  mire: [[16505, 1935, 36], [16615, 1940, 36], [16560, 1850, 36]] as readonly Circle[],
  ropeOrder: [13, 12, 14] as const,
  posts: { 12: [16450, 1880], 13: [16560, 1990], 14: [16670, 1890] } as Record<number, Spot>,
  leech: [[16880, 1920, 45], [16985, 2075, 45], [16780, 2060, 40]] as readonly Circle[],
  herbs: [[17470, 1940], [17580, 2050], [17690, 1950]] as readonly Spot[],
  cauldron: [17240, 2110] as Spot,
  steles: [[17810, 1880], [17920, 1990]] as readonly Spot[],
  mirrorGoal: [2, 1] as const,
  door: [18030, 1890] as Spot,
  mechanism: [18150, 1820] as Spot,
} as const;

/** Точки, которые проходятся только механикой: кнопки «осмотреть» у них нет. */
export const BOG_POINTS: readonly number[] = [6, 7, 8, 9, 10, 11, 12, 13, 14, 21, 22, 23, 24, 25, 26, 27, 28, 29];

export interface BogSheep {
  slot: number;
  stuck: boolean;
  leeches: number;
  boots: boolean;
  antidote: number;
  regen: number;
  /** До какого момента (часы клиента) действуют противоядие и настой. */
  immuneUntil: number;
  regenUntil: number;
}

export interface BogState {
  key: number;
  sluices: number;
  channels: number;
  herbs: number;
  pot: number[];
  mirrors: [number, number];
  repair: number;
  waves: number;
  wave: boolean;
  wisps: [number, number, number][];
  ropes: number;
  sheep: BogSheep[];
}

export interface BogFrame {
  pot: number;
  repair: number;
  fog: Circle[];
  /** слот -> [погружение % или -1, действие 0..3, прогресс пиявки %]. */
  sheep: Map<number, [number, number, number]>;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function parseBog(raw: unknown, now: number): BogState | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  const mirrors = list(m.m);
  return {
    key: num(m.k),
    sluices: num(m.s),
    channels: num(m.c),
    herbs: num(m.h),
    pot: list(m.p).map(num),
    mirrors: [num(mirrors[0]), num(mirrors[1])],
    repair: num(m.r),
    waves: num(m.w),
    wave: m.wv === 1,
    wisps: list(m.wl).map((w) => [num(list(w)[0]), num(list(w)[1]), num(list(w)[2])]),
    ropes: num(m.mr),
    sheep: list(m.sl).map((row) => {
      const [slot, stuck, leeches, boots, antidote, regen, immune, regenMs] = list(row).map(num);
      return { slot, stuck: stuck === 1, leeches, boots: boots === 1, antidote, regen, immuneUntil: now + immune, regenUntil: now + regenMs };
    }),
  };
}

export function parseBogFrame(e: readonly unknown[]): BogFrame {
  const sheep: BogFrame["sheep"] = new Map();
  for (let i = 9; i + 3 < e.length; i += 4) sheep.set(num(e[i]), [num(e[i + 1]), num(e[i + 2]), num(e[i + 3])]);
  return {
    pot: num(e[1]),
    repair: num(e[2]),
    fog: [[num(e[3]), num(e[4]), num(e[5])], [num(e[6]), num(e[7]), num(e[8])]],
    sheep,
  };
}

export type BogAction =
  | "pull" | "help" | "pluck" | "antidote" | "regen" | "key" | "insert" | "stir" | "repair"
  | "craft:boots" | "craft:regen"
  | `sluice:${number}` | `rope:${number}` | `pick:${number}` | `brew:${number}` | `turn:${number}`;

export interface BogWho {
  slot: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

export function bogActions(s: BogState, me: BogWho, others: readonly { slot: number; x: number; y: number }[], seen: (id: number) => boolean): BogAction[] {
  if (seen(29)) return [];
  const mine = s.sheep.find((v) => v.slot === me.slot);
  if (mine?.stuck) return ["pull"];
  const near = (p: readonly [number, number] | Circle, r: number = BOG.reach) => Math.hypot(me.x - p[0], me.y - p[1]) <= r;
  const out: BogAction[] = [];
  const inNeed = others.some((o) => {
    const v = s.sheep.find((q) => q.slot === o.slot);
    return o.slot !== me.slot && !!v && (v.stuck || v.leeches > 0) && Math.hypot(o.x - me.x, o.y - me.y) <= BOG.helpReach;
  });
  if (inNeed) out.push("help");
  if (mine?.leeches) out.push("pluck");
  if (mine?.antidote && (mine.leeches || [...BOG.poison, ...BOG.leech].some((p) => near(p, p[2] + 60)))) out.push("antidote");
  if (mine?.regen && me.hp < me.maxHp) out.push("regen");
  if (!s.key && seen(5) && !seen(6) && near(BOG.spring)) out.push("key");
  if (seen(6) && !seen(7) && near(BOG.altar)) out.push("insert");
  if (seen(7) && !seen(8)) BOG.sluices.forEach((p, i) => near(p) && out.push(`sluice:${i}`));
  if (seen(11))
    BOG.ropeOrder.forEach((id, n) => {
      if (!seen(id) && (n === 0 || seen(BOG.ropeOrder[n - 1])) && near(BOG.posts[id])) out.push(`rope:${id}`);
    });
  if (seen(20)) BOG.herbs.forEach((p, i) => !(s.herbs & (1 << i)) && !s.pot.includes(i) && near(p) && out.push(`pick:${i}`));
  if (near(BOG.cauldron)) {
    // заказы травницы - после разговора с ней (точка 20)
    if (seen(20)) {
      if (!mine?.boots) out.push("craft:boots");
      out.push("craft:regen");
    }
    if (s.pot.length >= 3) out.push("stir");
    else for (let i = 0; i < 3; i++) if (s.herbs & (1 << i)) out.push(`brew:${i}`);
  }
  if (seen(23)) BOG.steles.forEach((p, i) => !seen(24 + i) && near(p) && out.push(`turn:${i}`));
  if (seen(26) && near(BOG.mechanism)) out.push("repair");
  return out;
}
