/**
 * Серия дней подряд (огонёк в профиле). День - календарная дата клиента (YYYY-MM-DD в его часовом поясе), сервер лишь
 * проверяет, что она правдоподобна (в пределах суток от серверной UTC-даты: часовые пояса от -12 до +14).
 */
export const YMD_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
/** Потолок для одноразового переноса серии из localStorage (защита от выдуманных чисел). */
export const MAX_SEED_STREAK = 3650;

const DAY_MS = 86_400_000;

const toUtcMs = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/** Разница в днях `a - b` между двумя датами. */
export function dayDiff(a: string, b: string): number {
  return Math.round((toUtcMs(a) - toUtcMs(b)) / DAY_MS);
}

/** Дата клиента допустима: настоящий календарный день и не дальше суток от серверной даты. */
export function isPlausibleYmd(ymd: unknown, nowMs: number): ymd is string {
  if (typeof ymd !== 'string' || !YMD_RE.test(ymd)) return false;
  const ms = toUtcMs(ymd);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== ymd)
    return false;
  return Math.abs(ms - Math.floor(nowMs / DAY_MS) * DAY_MS) <= DAY_MS;
}

export type StreakState = { lastYmd: string | null; count: number };

/** Засчитывает визит в день `today`: тот же день - без изменений, вчера - +1, пропуск - заново с 1. */
export function applyVisit(prev: StreakState, today: string): StreakState {
  if (prev.lastYmd === today)
    return { lastYmd: today, count: Math.max(1, prev.count) };
  // дата назад (клиент сменил пояс/часы): серию не трогаем
  if (prev.lastYmd && dayDiff(today, prev.lastYmd) < 0) return prev;
  if (prev.lastYmd && dayDiff(today, prev.lastYmd) === 1) {
    return { lastYmd: today, count: Math.max(1, prev.count) + 1 };
  }
  return { lastYmd: today, count: 1 };
}

/** Серия, которую показываем: сегодня или вчера (цепочка не оборвана), иначе 0. */
export function effectiveStreak(s: StreakState, today: string): number {
  if (!s.lastYmd) return 0;
  const diff = dayDiff(today, s.lastYmd);
  return diff === 0 || diff === 1 ? Math.max(1, s.count) : 0;
}

/** Одноразовый перенос серии из браузера: только если на сервере её ещё не было и данные правдоподобны. */
export function sanitizeSeed(seed: unknown, today: string): StreakState | null {
  if (!seed || typeof seed !== 'object') return null;
  const { lastYmd, count } = seed as { lastYmd?: unknown; count?: unknown };
  if (typeof lastYmd !== 'string' || !YMD_RE.test(lastYmd)) return null;
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1)
    return null;
  const diff = dayDiff(today, lastYmd);
  if (!Number.isFinite(diff) || diff < 0) return null;
  return { lastYmd, count: Math.min(count, MAX_SEED_STREAK) };
}
