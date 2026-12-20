import { GARDEN, bedPos, gardenBedsOf } from "./kingdomMap";

/** Огород в мире: инструмент в лапах, удержание кнопки и выбор ближайшей подходящей грядки. Чистая логика (без Canvas и сети). */

/** 1 мотыга, 2 семена, 3 лейка, 4 сбор урожая (ножницы, если они есть у королевства, иначе лапы). */
export type FarmTool = 1 | 2 | 3 | 4;
export const FARM_TOOLS: readonly { id: FarmTool; key: "hoe" | "seed" | "can" | "shears"; op: "T" | "S" | "A" | "V"; emoji: string }[] = [
  { id: 1, key: "hoe", op: "T", emoji: "⛏️" },
  { id: 2, key: "seed", op: "S", emoji: "🌱" },
  { id: 3, key: "can", op: "A", emoji: "🚿" },
  { id: 4, key: "shears", op: "V", emoji: "✂️" },
];
/** Пауза между двумя действиями одного игрока, мс (удар мотыги, струя, посадка). Сервер дополнительно проверяет каждое действие по состоянию. */
export const FARM_MS = 340;
/** Пока бесконечно не пришёл ответ сервера, ту же грядку повторно не трогаем столько мс. */
export const FARM_PENDING_MS = 900;
/** Инструмент достаётся (показывается в лапах), когда игрок ближе этого к открытой грядке. */
export const FARM_SHOW_DIST = 110;

export interface FarmBed {
  c: number;
  soil: number;
}

export interface FarmView {
  x: number;
  y: number;
  /** Сколько грядок открыто (по уровню огорода). */
  open: number;
  beds: readonly FarmBed[];
  stage: (i: number) => number;
  /** Сколько мс грядка ещё останется политой. */
  wetLeft: (i: number) => number;
  pending: ReadonlyMap<number, number>;
  now: number;
}

/** Нужна ли грядке работа этим инструментом (зеркало проверок сервера, чтобы не слать заведомо лишнее). */
export function bedWants(tool: FarmTool, bed: FarmBed, stage: number, wetLeft: number): boolean {
  switch (tool) {
    case 1:
      return !bed.soil && !bed.c;
    case 2:
      return !!bed.soil && !bed.c;
    case 3:
      return bed.c > 0 && stage < 4 && wetLeft < GARDEN.wetMs / 2;
    case 4:
      return bed.c > 0 && stage >= 4;
  }
}

/** Ближайшая к овечке грядка в радиусе работы, которой нужен этот инструмент; -1 если таких нет. */
export function pickBed(tool: FarmTool, v: FarmView): number {
  let best = -1;
  let bestD = GARDEN.reach * GARDEN.reach;
  const open = Math.min(v.open, v.beds.length);
  for (let i = 0; i < open; i++) {
    if ((v.pending.get(i) ?? 0) > v.now) continue;
    const p = bedPos(i);
    const d = (p.x - v.x) ** 2 + (p.y - v.y) ** 2;
    if (d >= bestD) continue;
    if (!bedWants(tool, v.beds[i], v.stage(i), v.wetLeft(i))) continue;
    best = i;
    bestD = d;
  }
  return best;
}

/** Есть ли открытая грядка рядом (показывать панель инструментов). */
export function nearOpenBed(x: number, y: number, level: number, dist = FARM_SHOW_DIST): boolean {
  const open = gardenBedsOf(level);
  for (let i = 0; i < open; i++) {
    const p = bedPos(i);
    if ((p.x - x) ** 2 + (p.y - y) ** 2 < dist * dist) return true;
  }
  return false;
}
