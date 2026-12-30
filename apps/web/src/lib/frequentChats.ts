import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";

export const frequentQueryKey = (userId: string | undefined) => ["chat", "frequent", userId ?? ""] as const;

/** Свежесть рейтинга: переключение вкладок запросов не делает. */
export const FREQUENT_STALE_MS = 5 * 60_000;
/** После моего сообщения рейтинг пересчитываем, но не чаще раза в минуту. */
export const FREQUENT_REFRESH_MS = 60_000;

export type FrequentPerson = { id: string; username: string; nickname: string | null; avatarUrl: string | null };
export type Frequent = { features: string[]; people: FrequentPerson[] };

export async function fetchFrequent(): Promise<Frequent> {
  const token = getAuthToken();
  if (!token) return { features: [], people: [] };
  const res = await apiFetch(`${getHttpApiBase()}/activity/frequent`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`frequent ${res.status}`);
  const data = (await res.json()) as Partial<Frequent>;
  return { features: data.features ?? [], people: data.people ?? [] };
}
