import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

/** Публичная сводка профиля (backend: users/profile-stats.ts). */
export type UserStats = {
  streak: number;
  bibleChapters: number;
  bibleTotal: number;
  bibleLast: { book: string; chapter: number; at: string } | null;
  savedVerses: number;
  /** Выучено стихов (старый сервер поле не присылает). */
  memorizedVerses?: number;
  friends: number;
  /** Баланс рубинов. */
  rubies: number;
  /** «Библейская викторина»: доигранных партий и побед. */
  quiz: { games: number; wins: number };
  flock: { games: number; bestMass: number; eaten: number; coliseumWins: number; topMs: number };
  /** «Королевство отары» (старый сервер поле не присылает). */
  kingdom?: { kingdoms: number; chapter: number; playMs: number };
};

export async function fetchUserStats(userId: string): Promise<UserStats> {
  const res = await apiFetch(`${getHttpApiBase()}/users/${encodeURIComponent(userId)}/stats`, {
    headers: { Authorization: `Bearer ${getAuthToken() ?? ""}` },
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json() as Promise<UserStats>;
}
