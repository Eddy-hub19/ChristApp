/**
 * Блок 2 кампании: глава 10 «За горизонтом» (внутренние главы 31-40). Данные и настройки; логика - в kingdom.expedition.ts.
 * Блок помечен `staged`: пока не опубликован, его видят только аккаунты из закрытого списка (kingdom.preview.ts).
 */
import type { ChapterDef } from './kingdom.config';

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

export const BLOCK2_CHAPTERS: readonly ChapterDef[] = [
  // 10.1 Послание древних
  { id: 31, rubies: rub(31), goals: [{ kind: 'ms', id: MS.temple }, { kind: 'explore', zone: 3 }, { kind: 'ms', id: MS.mapFound }, { kind: 'ms', id: MS.mapGiven }] },
  // 10.2 Неизведанные земли
  { id: 32, rubies: rub(32), goals: [{ kind: 'ms', id: MS.studied }, { kind: 'ms', id: MS.mentions }, { kind: 'ms', id: MS.site }, { kind: 'ms', id: MS.plan }] },
];
