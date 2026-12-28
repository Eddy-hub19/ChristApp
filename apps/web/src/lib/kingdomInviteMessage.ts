/**
 * Приглашение в королевство - обычное TEXT-сообщение `[[kingdom-invite:<код>]]` (как приглашения в «Отару»): миграция БД не нужна.
 * Сырой префикс нигде не показываем: список чатов, пуши и цитаты идут через `parseKingdomInvite`.
 */
export function buildKingdomInviteMessage(code: string): string {
  return `[[kingdom-invite:${code}]]`;
}

export function parseKingdomInvite(rawContent: string | null | undefined): { code: string } | null {
  const m = /^\[\[kingdom-invite:([A-Z2-9]{6})\]\]$/.exec((rawContent ?? "").trim());
  return m ? { code: m[1] } : null;
}
