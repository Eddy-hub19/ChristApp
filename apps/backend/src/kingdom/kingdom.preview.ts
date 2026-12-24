/**
 * Закрытое тестирование сюжетных блоков в production: список разрешённых аккаунтов задаёт сервер (`KINGDOM_PREVIEW_USERS`, id
 * пользователей через запятую). Пустой или отсутствующий список = закрытого доступа нет ни у кого.
 * Комната видит неопубликованный блок только если в списке ВСЕ её участники (владелец и гость).
 */
export function previewUsersFromEnv(env: Record<string, string | undefined> = process.env): ReadonlySet<string> {
  return new Set(
    (env.KINGDOM_PREVIEW_USERS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

/** Доступ комнаты: каждый участник (null - свободное место - не считается) разрешён. */
export function previewAllowed(members: readonly (string | null | undefined)[], allowed: (uid: string) => boolean): boolean {
  const real = members.filter((m): m is string => typeof m === 'string' && m.length > 0);
  return real.length > 0 && real.every(allowed);
}
