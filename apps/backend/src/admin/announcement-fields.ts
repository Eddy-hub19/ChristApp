/** Необязательные поля плашки-объявления: проверка и очистка того, что прислал админ. */
export const ANNOUNCEMENT_TITLE_MAX = 60;
export const ANNOUNCEMENT_HREF_MAX = 100;

/** Заголовок: пустой → null; слишком длинный → null (контроллер вернёт ошибку отдельно). */
export function normalizeAnnouncementTitle(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };
  const v = value.trim();
  if (!v) return { ok: true, value: null };
  return v.length <= ANNOUNCEMENT_TITLE_MAX ? { ok: true, value: v } : { ok: false };
}

/** Ссылка кнопки: только внутренний путь приложения (/games/flock). Внешние адреса, `//host`, схемы и пробелы не допускаются. */
export function normalizeAnnouncementHref(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };
  const v = value.trim();
  if (!v) return { ok: true, value: null };
  if (v.length > ANNOUNCEMENT_HREF_MAX) return { ok: false };
  return /^\/(?!\/)[A-Za-z0-9/_-]*$/.test(v) ? { ok: true, value: v } : { ok: false };
}
