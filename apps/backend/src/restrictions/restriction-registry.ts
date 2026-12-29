export const RESTRICTION_KINDS = ['ban', 'chat_mute', 'games'] as const;
export type RestrictionKind = (typeof RESTRICTION_KINDS)[number];

export const isRestrictionKind = (v: unknown): v is RestrictionKind =>
  typeof v === 'string' && (RESTRICTION_KINDS as readonly string[]).includes(v);

export type ActiveRestriction = { userId: string; kind: string; until: Date | null };

/**
 * Действующие ограничения в памяти процесса: проверяются на каждом запросе, сообщении и подключении.
 * Заполняет RestrictionsService из БД. Срок проверяется при чтении, поэтому окончание ограничения
 * не требует ни таймера, ни перезагрузки.
 */
class RestrictionRegistry {
  private map = new Map<string, number>();

  private static key(userId: string, kind: string) {
    return `${kind}:${userId}`;
  }

  replace(rows: Iterable<ActiveRestriction>) {
    const next = new Map<string, number>();
    for (const r of rows) {
      const key = RestrictionRegistry.key(r.userId, r.kind);
      next.set(key, Math.max(next.get(key) ?? 0, r.until ? r.until.getTime() : Infinity));
    }
    this.map = next;
  }

  has(userId: string | undefined | null, kind: RestrictionKind, now = Date.now()): boolean {
    return !!userId && (this.map.get(RestrictionRegistry.key(userId, kind)) ?? 0) > now;
  }

  kindsOf(userId: string, now = Date.now()): RestrictionKind[] {
    return RESTRICTION_KINDS.filter((k) => this.has(userId, k, now));
  }

  userIds(now = Date.now()): string[] {
    const out = new Set<string>();
    for (const [key, until] of this.map) if (until > now) out.add(key.slice(key.indexOf(':') + 1));
    return [...out];
  }
}

export const restrictions = new RestrictionRegistry();
