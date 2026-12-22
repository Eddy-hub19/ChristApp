/** Серверный предел счётчика непрочитанного на комнату (apps/backend UNREAD_COUNT_CAP). */
export const UNREAD_COUNT_CAP = 1000;

/** Подпись счётчика в списке чатов: у комнаты с пределом точное число неизвестно, показываем «999+». */
export function formatUnreadCount(n: number, capped = false): string {
  if (capped || n >= UNREAD_COUNT_CAP) return `${UNREAD_COUNT_CAP - 1}+`;
  return String(n);
}
