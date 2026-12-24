/**
 * Сюжетные зоны блоков 3+ (острова, норы, болота...): правила глав поверх интерьерной системы (kingdom.config.ts INTERIORS).
 * Одна запись = одна большая глава: диапазон внутренних глав, куда игроков переносит сюжет, какие точки запускают волны врагов,
 * какие открываются только после победы, какие нужно осматривать строго по порядку, какие требуют другую точку.
 * Логика - в kingdom.room.ts (`stepStory`, `inspectStory`); клиент зеркалит только диапазоны (STORY_RANGES в kingdomMap.ts).
 */
export interface WaveRule {
  /** Вокруг какой точки зоны рождаются противники. */
  at: number;
  n: number;
  nSolo: number;
  rounds: number;
}
export interface StoryMob {
  hp: number;
  speed: number;
  aggro: number;
  leash: number;
  biteRange: number;
  biteMs: number;
  dmg: number;
}
export interface StoryZone {
  zone: number;
  /** Главы, в которые сюжет держит игроков в зоне (выход закрыт). */
  from: number;
  to: number;
  /** Веха `ms`, после которой сюжет переносит в зону (нет - переносит сразу с главы `from`). */
  gate?: number;
  /** Точка -> волна, которую она запускает. */
  waves?: Record<number, WaveRule>;
  /** Точка -> точка, которая должна быть осмотрена, а волна побеждена. */
  after?: Record<number, number>;
  /** Точка -> точка, которая должна быть осмотрена раньше. */
  needs?: Record<number, number>;
  /** Последовательности точек: осматривать строго по порядку, ошибка гасит всё. */
  orders?: readonly { seq: readonly number[]; /** Время на всю последовательность, мс (нет - без ограничения). */ limit?: number }[];
  mob: StoryMob;
}

const crab: StoryMob = { hp: 5, speed: 112, aggro: 260, leash: 520, biteRange: 30, biteMs: 1000, dmg: 1 };
const mold: StoryMob = { hp: 6, speed: 100, aggro: 250, leash: 520, biteRange: 30, biteMs: 1100, dmg: 1 };

/** Глава 11 «Кораблекрушение»: гнездо крабов (15), ночная вахта (25: три волны), маяки по порядку, сигнал перед плотом. */
const CH11: StoryZone = {
  zone: 4,
  from: 41,
  to: 50,
  gate: 16,
  waves: { 15: { at: 15, n: 5, nSolo: 3, rounds: 1 }, 25: { at: 25, n: 5, nSolo: 3, rounds: 3 } },
  after: { 16: 15, 26: 25 },
  needs: { 29: 28 },
  orders: [{ seq: [23, 21, 24, 22] }],
  mob: crab,
};

/** Глава 12 «Королевство кроликов»: гонка по флагам на время (12-14), лунные грядки по порядку (16, 15, 17), плесневики в тёмных ходах (19), улики -> обвинение, совет по порядку. */
const CH12: StoryZone = {
  zone: 5,
  from: 51,
  to: 60,
  waves: { 19: { at: 19, n: 4, nSolo: 2, rounds: 2 } },
  after: { 20: 19 },
  needs: { 22: 21, 23: 22, 25: 24, 26: 25, 29: 28 },
  orders: [{ seq: [12, 13, 14], limit: 9000 }, { seq: [16, 15, 17] }],
  mob: mold,
};

const leech: StoryMob = { hp: 6, speed: 104, aggro: 260, leash: 520, biteRange: 30, biteMs: 1050, dmg: 1 };

/** Глава 13 «Проклятые болота»: блуждающие огни по порядку на время (10, 9, 11), кочки по порядку (13, 12, 14), пиявки (15), травы, башня, сердце топи (27: три волны). */
const CH13: StoryZone = {
  zone: 6,
  from: 61,
  to: 70,
  waves: { 15: { at: 15, n: 4, nSolo: 2, rounds: 2 }, 27: { at: 27, n: 5, nSolo: 3, rounds: 3 } },
  after: { 16: 15, 28: 27 },
  needs: { 7: 6, 8: 7, 19: 18, 20: 19, 25: 24, 26: 25, 29: 28 },
  orders: [{ seq: [10, 9, 11], limit: 15000 }, { seq: [13, 12, 14] }],
  mob: leech,
};

export const STORY_ZONES: readonly StoryZone[] = [CH11, CH12, CH13];

export const storyOfZone = (zone: number): StoryZone | undefined => STORY_ZONES.find((s) => s.zone === zone);
export const storyOfChapter = (chapter: number): StoryZone | undefined => STORY_ZONES.find((s) => chapter >= s.from && chapter <= s.to);
