import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import { AdminHttpError } from "@/lib/queries/adminQueries";
import type { AdminRole } from "@/lib/queries/adminAccess";

/** Запрос к /admin/*: токен из сессии, ошибка с HTTP-статусом (серверная проверка роли остаётся главной). */
export async function hubFetch<T>(path: string, init?: { method?: string; body?: unknown; reason?: string }): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new AdminHttpError(401, "no token");
  const res = await apiFetch(`${getHttpApiBase()}${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, ...(init?.reason ? { "X-Admin-Reason": encodeURIComponent(init.reason) } : {}), ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}) },
    ...(init?.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let message = text;
    try {
      const j = JSON.parse(text) as { message?: string | string[] };
      message = Array.isArray(j.message) ? j.message.join(", ") : (j.message ?? text);
    } catch {}
    throw new AdminHttpError(res.status, message);
  }
  return (await res.json().catch(() => ({}))) as T;
}

export const qs = (p: Record<string, string | number | undefined | null>): string => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
};

export type Paged<T> = { total: number; page: number; pageSize: number; items: T[] };
export type AuditItem = {
  id: string; actorName: string; method: string; path: string; status: number; createdAt: string;
  action?: string | null; targetType?: string | null; targetId?: string | null; before?: unknown; after?: unknown; reason?: string | null;
};

export type DashboardData = {
  generatedAt: string;
  online: number;
  users: number; new24h: number; new7d: number; vip: number; active: number; dau: number; wau: number; mau: number;
  messages: number; kingdoms: number; kingdomsActive: number; watchRooms: number; promoUses: number; announcements: number; pushSubscriptions: number;
  recentAudit: AuditItem[];
  new30d: number;
  latestUsers: { id: string; username: string; nickname: string | null; avatarUrl: string | null; createdAt: string }[] | null;
  latestErrors: { id: string; source: string; level: string; message: string; count: number; lastSeenAt: string }[] | null;
  games: { flock: { arenas: number; humans: number; bots: number }; kingdom: { rooms: number; active: number; players: number } };
};

export type HubUser = {
  id: string; email: string; username: string; nickname: string | null; avatarUrl: string | null;
  createdAt: string; lastSeenAt: string | null; isVip: boolean; isActive: boolean; online: boolean; role: AdminRole | "user";
  restrictions: HubRestrictionKind[];
};
export type HubRestrictionKind = "ban" | "chat_mute" | "games";
export type HubRestriction = {
  id: string; kind: HubRestrictionKind; reason: string; createdAt: string; until: string | null; revokedAt: string | null;
  createdBy: string | null; revokedBy: string | null; active: boolean;
};
export type HubUserDetail = HubUser & {
  bio: string | null; bibleChaptersRead: number; streakCount: number;
  counts: { messages: number; kingdoms: number; pushDevices: number; promos: number };
  wallet: { rubies: number; emeralds: number };
  quizGames: number; quizWins: number;
  flock: { games: number; bestMass: number; eaten: number; topSeconds: number; coliseumWins: number } | null;
  achievements: { key: string; amount: number; createdAt: string; game: "flock" | "kingdom" }[];
  restrictionHistory: HubRestriction[];
  adminHistory: { id: string; actorName: string; action: string | null; reason: string | null; status: number; createdAt: string }[] | null;
};

export type PromoTotals = { codes: number; activations: number; rubies: number; emeralds: number };
export type PromoRedemptions = {
  promo: { code: string; rewardType: "rubies" | "emeralds"; amount: number; uses: number };
  total: number; page: number; pageSize: number;
  items: { userId: string; name: string | null; handle: string | null; avatarUrl: string | null; at: string }[];
};
export type PromoRow = {
  id: string; code: string; rewardType: "rubies" | "emeralds"; amount: number; maxUses: number | null; uses: number;
  expiresAt: string | null; active: boolean; note: string | null; createdAt: string; status: "active" | "inactive" | "expired" | "exhausted";
};

export type KingdomPerson = { id: string; username: string; nickname: string | null; avatarUrl: string | null };
export type KingdomRow = {
  id: string; name: string; mode: string; chapter: number; createdAt: string; updatedAt: string;
  owner: KingdomPerson; guest: KingdomPerson | null; residents: number; buildings: number; players: number; campaignDone: boolean; live: boolean;
};
export type KingdomStats = { total: number; solo: number; coop: number; live: number; activeWeek: number; campaignDone: number; byChapter: Array<{ chapter: number; count: number }> };

export type AnalyticsData = {
  from: string; to: string; days: number; tz: string;
  current: { dau: number; wau: number; mau: number };
  series: Array<{ day: string; registrations: number; messages: number; senders: number; kingdoms: number; watchRooms: number; active: number | null }>;
  sections: { section: string; users: number }[];
  activeSince: string | null;
  retention: { cohort: number; d1: number | null; d7: number | null; d30: number | null };
  unavailable: string[];
};

export type ErrorGroupRow = { id: string; source: string; level: string; message: string; context: string | null; firstSeenAt: string; lastSeenAt: string; count: number };
export type ErrorGroupList = { total: number; page: number; pageSize: number; items: ErrorGroupRow[]; last24h: Record<string, number> };
export type ErrorGroupDetail = ErrorGroupRow & { stack: string | null; occurrences: { at: string; requestId: string | null; userId: string | null }[] };

export type InfraContainer = { name: string; state: string; health: string | null; restarts: number };
export type InfraHost = {
  collectedAt: string; cpuPct: number | null; memory: { usedMb: number; totalMb: number } | null; disk: { usedGb: number; totalGb: number } | null;
  uptimeSec: number | null; containers: InfraContainer[];
  docker: { imagesMb: number | null; containersMb: number | null; volumesMb: number | null; buildCacheMb: number | null; logsMb: number | null };
  deploy: { sha: string | null; at: string | null };
};
export type InfraCurrent = {
  generatedAt: string;
  http: { requests: number; c4xx: number; c5xx: number; avgMs: number | null; p95Ms: number | null; p99Ms: number | null };
  sockets: number; online: number;
  games: { flock: { arenas: number; humans: number; bots: number }; kingdom: { rooms: number; active: number; players: number } };
  host: { state: "ok" | "stale"; data: InfraHost } | { state: "not_configured" | "unavailable" };
  alerts: { code: string; key: string; level: "warn" | "bad"; value: number | null; detail: string | null }[];
  version: { app: string | null; commit: string | null };
};
export type InfraPoint = { at: string; cpu: number | null; mem: number | null; disk: number | null; req: number; p95: number | null; c5xx: number; sockets: number; online: number };
export type InfraHistory = { hours: number; points: InfraPoint[] };
export type InfraAlert = { id: string; code: string; level: "warn" | "bad"; value: number | null; detail: string | null; openedAt: string; closedAt: string | null };
