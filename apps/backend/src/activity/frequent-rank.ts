/**
 * Рейтинг «Частых». День весит тем меньше, чем он старше; объём за день берётся логарифмически,
 * поэтому недавнее регулярное общение перевешивает пачку старого.
 */
export const FREQUENT = {
  windowDays: 90,
  halfLifeDays: 14,
  /** Для переписки без совместных занятий: меньше моих сообщений - не «частая». */
  minOwn: 3,
  /** Меньше минут вместе (и без принятых приглашений) - случайное пересечение. */
  minMinutes: 5,
  people: 10,
  features: 8,
} as const;

export const recency = (ageDays: number) =>
  0.5 ** (Math.max(0, ageDays) / FREQUENT.halfLifeDays);

export type ChatDay = {
  userId: string;
  ageDays: number;
  mine: number;
  theirs: number;
};

/** `kind` = 'invite' - принятое приглашение, у остальных считаются минуты. */
export type SharedDay = {
  userId: string;
  ageDays: number;
  kind: string;
  minutes: number;
};

export function rankPeople(chats: ChatDay[], shared: SharedDay[]): string[] {
  const people = new Map<
    string,
    { chat: number; together: number; mine: number; theirs: number; minutes: number; invites: number }
  >();
  const of = (id: string) => {
    let p = people.get(id);
    if (!p) {
      p = { chat: 0, together: 0, mine: 0, theirs: 0, minutes: 0, invites: 0 };
      people.set(id, p);
    }
    return p;
  };
  for (const day of chats) {
    const p = of(day.userId);
    p.mine += day.mine;
    p.theirs += day.theirs;
    // ответили в тот же день - это разговор, а не монолог
    if (day.mine > 0) p.chat += recency(day.ageDays) * Math.log2(1 + day.mine) * (day.theirs > 0 ? 1 : 0.5);
  }
  for (const day of shared) {
    const p = of(day.userId);
    if (day.kind === 'invite') {
      p.invites += 1;
      p.together += recency(day.ageDays);
    } else {
      p.minutes += day.minutes;
      p.together += recency(day.ageDays) * Math.log2(1 + day.minutes / 5);
    }
  }
  return [...people]
    .map(([id, p]) => {
      // входящие без ответа (спам) переписку не поднимают
      const talks = p.mine >= FREQUENT.minOwn && p.theirs > 0;
      const balance = talks ? Math.min(p.mine, p.theirs) / Math.max(p.mine, p.theirs) : 0;
      const does = p.minutes >= FREQUENT.minMinutes || p.invites > 0;
      const score = (talks ? p.chat * (0.4 + 0.6 * balance) : 0) + (does ? p.together : 0);
      return { id, score };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, FREQUENT.people)
    .map((p) => p.id);
}

export type VisitDay = { feature: string; ageDays: number; visits: number };

export function rankFeatures(days: VisitDay[]): string[] {
  const scores = new Map<string, number>();
  for (const d of days) {
    scores.set(d.feature, (scores.get(d.feature) ?? 0) + recency(d.ageDays) * Math.log2(1 + d.visits));
  }
  return [...scores]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, FREQUENT.features)
    .map(([feature]) => feature);
}
