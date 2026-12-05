/** Чем занят человек в приложении (сервер: chat/activity.registry.ts): играет, смотрит кино, слушает радио. */
export type UserActivity = { kind: "cinema" | "game" | "radio"; game?: string };

export function parseUserActivity(raw: unknown): UserActivity | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.kind !== "cinema" && r.kind !== "game" && r.kind !== "radio") return null;
  return { kind: r.kind, ...(typeof r.game === "string" ? { game: r.game } : {}) };
}

export function parseUserActivities(raw: unknown): Map<string, UserActivity> {
  const out = new Map<string, UserActivity>();
  if (!raw || typeof raw !== "object") return out;
  for (const [userId, value] of Object.entries(raw as Record<string, unknown>)) {
    const activity = parseUserActivity(value);
    if (activity) out.set(userId, activity);
  }
  return out;
}

/** Ключ перевода (chat.userActivity.*) для статуса. */
export function userActivityKey(activity: UserActivity): string {
  if (activity.kind === "game") return activity.game === "flock" ? "flock" : "game";
  return activity.kind;
}
