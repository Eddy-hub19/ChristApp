import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";

export const frequentChatsQueryKey = (userId: string | undefined) => ["chat", "frequent", userId ?? ""] as const;

/** Свежесть рейтинга: переключение вкладок запросов не делает. */
export const FREQUENT_STALE_MS = 5 * 60_000;
/** После моего сообщения рейтинг пересчитываем, но не чаще раза в минуту. */
export const FREQUENT_REFRESH_MS = 60_000;

export async function fetchFrequentRoomIds(): Promise<string[]> {
  const token = getAuthToken();
  if (!token) return [];
  const res = await apiFetch(`${getHttpApiBase()}/messages/frequent-chats`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`frequent-chats ${res.status}`);
  const data = (await res.json()) as { roomIds?: unknown };
  return Array.isArray(data.roomIds) ? data.roomIds.filter((id): id is string => typeof id === "string") : [];
}
