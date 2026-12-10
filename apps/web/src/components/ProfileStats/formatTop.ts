/** Время на вершине арены: «45 с», «12 мин», «3 ч 20 мин» (ключи единиц передаёт вызывающий, чтобы не тащить i18n сюда). */
export function splitDuration(ms: number): { h: number; m: number; s: number } {
  const total = Math.max(0, Math.floor(ms / 1000));
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

export function formatDuration(ms: number, units: { h: string; m: string; s: string }): string {
  const { h, m, s } = splitDuration(ms);
  if (h > 0) return m > 0 ? `${h} ${units.h} ${m} ${units.m}` : `${h} ${units.h}`;
  if (m > 0) return `${m} ${units.m}`;
  return `${s} ${units.s}`;
}
