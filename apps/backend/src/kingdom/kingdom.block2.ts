/**
 * Блок 2 кампании: глава 10 «За горизонтом» (внутренние главы 31-40). Данные и настройки; логика - в kingdom.expedition.ts.
 * Блок помечен `staged`: пока не опубликован, его видят только аккаунты из закрытого списка (kingdom.preview.ts).
 */
import { BIGPIER_SITE, SHIPSTORE_SITE, SHIPYARD_SITE, type ChapterDef, type GoalDef } from './kingdom.config';

/** Награды в рубинах за подглавы 31-40. Предварительные: магазин и валюта будут переработаны, поэтому цифры живут в конфигурации. */
export const BLOCK2_REWARDS: Record<number, number> = { 31: 200, 32: 210, 33: 220, 34: 230, 35: 240, 36: 250, 37: 260, 38: 270, 39: 280, 40: 400 };

/** Переопределение наград без релиза: `KINGDOM_BLOCK2_REWARDS='{"31":150,"40":300}'`. Неверные значения игнорируются. */
export function rewardsFromEnv(env: Record<string, string | undefined> = process.env): Record<number, number> {
  const out: Record<number, number> = { ...BLOCK2_REWARDS };
  const raw = env.KINGDOM_BLOCK2_REWARDS;
  if (!raw) return out;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    for (const [k, v] of Object.entries(o)) {
      const id = Number(k);
      if (Number.isInteger(id) && out[id] !== undefined && typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100_000) out[id] = Math.round(v);
    }
  } catch {
    /* оставляем значения по умолчанию */
  }
  return out;
}
const REWARDS = rewardsFromEnv();
const rub = (id: number) => REWARDS[id];

/** Вехи главы 10 (биты `ms`). */
export const MS = { temple: 1, mapFound: 2, mapGiven: 3, studied: 4, mentions: 5, site: 6, plan: 7 } as const;
/** Сколько упоминаний островов нужно найти на карте (маска битов 0..2). */
export const MENTIONS_MASK = 7;
/** Места для порта на карте: допустимо только место `BAY_SITE`. */
export const PORT_SITES = 3;
export const BAY_SITE = 1;

/** Ратуша: карта сдаётся и изучается рядом с ней (не дальше этого от площадки). */
export const TOWNHALL_REACH = 150;

// ---------------------------------------------------------------------------------------------- верфь (10.3-10.4)

/** Корабельные материалы: коды предметов (в рюкзаке и складе верфи). Свободные коды проверяет тест уникальности. */
export const SHIP_CODES = ['P', 'F', 'R', 'S'] as const;
export type ShipCode = (typeof SHIP_CODES)[number];

/** Рецепты верфи: из чего (коды общего склада), сколько единиц даёт партия, время одной партии на базовой скорости. */
export interface YardRecipe {
  id: number;
  code: ShipCode;
  /** Сырьё на одну партию: код общего склада -> сколько. */
  inp: Record<string, number>;
  out: number;
  ms: number;
}
export const YARD_RECIPES: readonly YardRecipe[] = [
  { id: 0, code: 'P', inp: { w: 2 }, out: 1, ms: 3000 },
  { id: 1, code: 'F', inp: { i: 1 }, out: 4, ms: 4000 },
  { id: 2, code: 'R', inp: { l: 2 }, out: 1, ms: 6000 },
  { id: 3, code: 'S', inp: { l: 3 }, out: 1, ms: 8000 },
];

/**
 * Верфь и склад корабельных материалов. Очередь работает в фоне по игровому времени комнаты; корабелы (профессия 9) ускоряют её и сами
 * переносят готовое на склад верфи: `speedPerCrew` - добавка скорости за единицу веса бригады, `haulPerCrew` - предметов в секунду за единицу веса.
 */
export const YARD = {
  /** Больше партий в очереди не принимается. */
  queueMax: 40,
  /** Готовое у верфи (ещё не на складе): сколько влезает. */
  readyMax: 60,
  /** Вместимость склада корабельных материалов (все коды вместе). */
  depotCap: 260,
  maxBatch: 20,
  speedPerCrew: 0.4,
  haulPerCrew: 0.35,
} as const;

/** Профессия «корабел» (JOBS). */
export const SHIPWRIGHT_JOB = 9;
export const SHIPWRIGHTS_NEED = 2;

/** Сколько корабельных материалов нужно на корабль (кооператив; в одиночной игре через `scaled`). Расходуются на этапах 10.5-10.6. */
export const SHIP_NEEDS: Record<ShipCode, number> = { P: 86, F: 66, R: 16, S: 6 };

export const BLOCK2_CHAPTERS: readonly ChapterDef[] = [
  // 10.1 Послание древних
  { id: 31, rubies: rub(31), goals: [{ kind: 'ms', id: MS.temple }, { kind: 'explore', zone: 3 }, { kind: 'ms', id: MS.mapFound }, { kind: 'ms', id: MS.mapGiven }] },
  // 10.2 Неизведанные земли
  { id: 32, rubies: rub(32), goals: [{ kind: 'ms', id: MS.studied }, { kind: 'ms', id: MS.mentions }, { kind: 'ms', id: MS.site }, { kind: 'ms', id: MS.plan }] },
  // 10.3 Большой порт: территория «Бухта» открывается с главой; причал, верфь и склад строятся со склада
  { id: 33, rubies: rub(33), goals: [{ kind: 'build', site: BIGPIER_SITE }, { kind: 'build', site: SHIPYARD_SITE }, { kind: 'build', site: SHIPSTORE_SITE }] },
  // 10.4 Корабельные мастера: два корабела, затем корабельные материалы на складе верфи
  { id: 34, rubies: rub(34), goals: [{ kind: 'job', job: SHIPWRIGHT_JOB, need: SHIPWRIGHTS_NEED }, ...(SHIP_CODES.map((code) => ({ kind: 'depot', code, need: SHIP_NEEDS[code] })) as GoalDef[])] },
];
