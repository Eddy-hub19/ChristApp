/**
 * «Частые» переписки: где пользователь сам активно и регулярно общается.
 * День весит тем меньше, чем он старше, а число сообщений за день - логарифмически, поэтому
 * недавнее регулярное общение перевешивает пачку старых сообщений.
 */
export const FREQUENT = {
  windowDays: 90,
  halfLifeDays: 14,
  /** Меньше моих сообщений за окно - переписка не «частая». Входящие сами по себе не считаются. */
  minOwn: 3,
  limit: 10,
} as const;

export type ChatDay = {
  roomId: string;
  /** Сколько полных суток назад (0 - сегодня). */
  ageDays: number;
  mine: number;
  theirs: number;
};

export function rankFrequentChats(days: ChatDay[]): string[] {
  const rooms = new Map<
    string,
    { score: number; mine: number; theirs: number }
  >();
  for (const day of days) {
    const room = rooms.get(day.roomId) ?? { score: 0, mine: 0, theirs: 0 };
    room.mine += day.mine;
    room.theirs += day.theirs;
    if (day.mine > 0) {
      const recency = 0.5 ** (Math.max(0, day.ageDays) / FREQUENT.halfLifeDays);
      // ответили в тот же день - это разговор, а не монолог
      room.score +=
        recency * Math.log2(1 + day.mine) * (day.theirs > 0 ? 1 : 0.5);
    }
    rooms.set(day.roomId, room);
  }
  return [...rooms]
    .filter(([, r]) => r.mine >= FREQUENT.minOwn && r.theirs > 0)
    .map(([id, r]) => {
      const balance = Math.min(r.mine, r.theirs) / Math.max(r.mine, r.theirs);
      return { id, score: r.score * (0.4 + 0.6 * balance) };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, FREQUENT.limit)
    .map((r) => r.id);
}
