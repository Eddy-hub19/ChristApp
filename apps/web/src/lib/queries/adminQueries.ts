import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import { queryKeys } from "@/lib/queryKeys";
import { STALE } from "@/lib/queryPolicy";

export type AdminMember = {
  id: string;
  email: string;
  username: string;
  nickname: string | null;
  createdAt: string;
  isActive: boolean;
  lastSeenAt: string | null;
  avatarUrl: string | null;
};

/** Помилка адмін-запиту з HTTP-статусом (для політики повторів і тексту в UI). */
export class AdminHttpError extends Error {
  constructor(
    readonly status: number,
    message?: string,
  ) {
    super(message || `admin request failed: ${status}`);
  }
}

export const adminMembersQueryKey = () => queryKeys.admin.members();

export async function fetchAdminMembers(): Promise<AdminMember[]> {
  const token = getAuthToken();
  if (!token) throw new AdminHttpError(401, "no token");
  const res = await apiFetch(`${getHttpApiBase()}/admin/members`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new AdminHttpError(res.status, await res.text().catch(() => ""));
  }
  const data = (await res.json()) as AdminMember[];
  return Array.isArray(data) ? data : [];
}

export async function deleteAdminMember(memberId: string): Promise<void> {
  const token = getAuthToken();
  if (!token) throw new AdminHttpError(401, "no token");
  const res = await apiFetch(`${getHttpApiBase()}/admin/members/${memberId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new AdminHttpError(res.status);
}

/** Одноразовий токен скидання пароля (діє годину): з нього адмін складає ссилку для людини. */
export async function issueAdminPasswordReset(
  memberId: string,
): Promise<{ token: string; expiresAt: string }> {
  const token = getAuthToken();
  if (!token) throw new AdminHttpError(401, "no token");
  const res = await apiFetch(
    `${getHttpApiBase()}/admin/members/${memberId}/password-reset`,
    { method: "POST", headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new AdminHttpError(res.status);
  return (await res.json()) as { token: string; expiresAt: string };
}

export function adminMembersQueryOptions(enabled: boolean) {
  return {
    queryKey: adminMembersQueryKey(),
    queryFn: fetchAdminMembers,
    enabled,
    staleTime: STALE.counter * 3,
  };
}

/** Карта «Отари» для админки: что назначено следующей арене (null - случайная) и как часто меняется. */
export type AdminFlockMaps = { nextMap: number | null; lastMap: number; rotateMs: number; /** Карта «Ніч» сейчас в окне 20:00-06:00 по Киеву (случайно выпадает только в нём; админ может назначить в любое время). */ nightOpen?: boolean; /** Нічну карту вимкнено в конфігу: кнопки призначення нема. */ nightEnabled?: boolean };

export type AdminLevel = "ok" | "warn" | "bad";
export type AdminUnavailable = { available: false; reason: string };
export type AdminMaybe<T> = (T & { available: true }) | AdminUnavailable;

export type AdminIssueCode = "db_down" | "cpu" | "memory" | "disk" | "db_connections" | "db_slow" | "errors" | "backup_missing" | "backup_stale" | "backup_no_access" | "backup_not_configured";

/** Ответ `GET /admin/overview`: состояние сервисов. Недоступный показатель приходит как `available: false` или `null` - значения не подставляются. */
export type AdminOverview = {
  generatedAt: string;
  verdict: { level: AdminLevel; issues: { level: AdminLevel; code: AdminIssueCode; value?: number }[] };
  server: {
    cpu: { loadPct: number; cores: number };
    memory: { usedMb: number; totalMb: number; usedPct: number | null };
    disk: AdminMaybe<{ totalGb: number; usedGb: number; usedPct: number }>;
    net: AdminMaybe<{ rxKbps: number; txKbps: number }>;
    uptimeSec: number;
    app: { version: string | null; commit: string | null };
  };
  db: {
    ok: boolean;
    rttMs: number | null;
    connections: AdminMaybe<{ used: number; max: number; usedPct: number }>;
    size: AdminMaybe<{ mb: number }>;
  };
  realtime: { onlineUsers: number; sockets: number };
  errors: { lastHour: number; last24h: number };
  backups:
    | { state: "not_configured" }
    | { state: "no_access"; code: string }
    | { state: "empty" }
    | { state: "ok"; count: number; latest: { at: string; ageHours: number; sizeMb: number } };
  thresholds: Record<string, { warn: number; bad: number }>;
};

export const fetchAdminOverview = () => adminJson<AdminOverview>("/overview");

/** Фоновый запрос для цветной точки на вкладке: тот же ключ, что у раздела, не чаще раза в минуту. */
export function adminOverviewBadgeQueryOptions() {
  return {
    queryKey: ["admin", "overview"] as const,
    queryFn: fetchAdminOverview,
    staleTime: 30_000,
    gcTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    select: (o: AdminOverview) => o.verdict.level,
  };
}

export function adminOverviewQueryOptions(enabled: boolean) {
  return {
    queryKey: ["admin", "overview"] as const,
    queryFn: fetchAdminOverview,
    enabled,
    staleTime: 0,
    gcTime: 30_000,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    placeholderData: (prev: AdminOverview | undefined) => prev,
  };
}

export type AdminTaskStatus = "ok" | "error" | "overdue" | "pending" | "running" | "stopped" | "unavailable";
export type AdminTaskRun = { at: string; durationMs: number; ok: boolean; error: string | null; trigger: "schedule" | "startup" | "manual" };
export type AdminTask = {
  id: string;
  intervalMs: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastDurationMs: number | null;
  lastError: string | null;
  lastErrorAt: string | null;
  failures: number;
  lastSuccessAt: string | null;
  runs: number;
  successes: number;
  manual: boolean;
  unavailable: string | null;
  history: AdminTaskRun[];
  status: AdminTaskStatus;
};

/** Ответ `GET /admin/processes`: фоновые задачи и игровые серверы. */
export type AdminProcesses = {
  generatedAt: string;
  tasks: AdminTask[];
  games: {
    flock: { arenas: { id: number; mode?: "normal" | "circle"; mapId?: number; humans: number; bots: number; hz: number; lateMs: number | null; mapChangesAt: number | null }[]; maps?: AdminFlockMaps };
    kingdoms: { rooms: number; active: number; players: number };
  };
};

export const fetchAdminProcesses = () => adminJson<AdminProcesses>("/processes");

export function adminProcessesQueryOptions(enabled: boolean) {
  return {
    queryKey: queryKeys.admin.processes(),
    queryFn: fetchAdminProcesses,
    enabled,
    staleTime: 0,
    gcTime: 30_000,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    placeholderData: (prev: AdminProcesses | undefined) => prev,
  };
}

export type AdminRubyTransaction = {
  id: string;
  delta: number;
  balanceAfter: number;
  /** Значение enum RubyReason (см. lib/rubyTransactions.ts); новые причины без перевода показываются запасным названием. */
  reason: string;
  note: string | null;
  skinId: number | null;
  artifactId?: number | null;
  actorId: string | null;
  createdAt: string;
};

export type AdminMemberFlock = {
  rubies: number;
  /** Смарагди: баланс і журнал (EmeraldTransaction). */
  emeralds?: number;
  emeraldTransactions?: AdminRubyTransaction[];
  coliseum?: { wins: number; perSkin: number; toSkin: number };
  ownedSkins: number[];
  ownedArtifacts?: number[];
  selectedArtifact?: number;
  stats: { bestMass: number; eaten: number; topMs: number; games: number };
  transactions: AdminRubyTransaction[];
};

export const adminMemberFlockQueryKey = (memberId: string) => ["admin", "flock", memberId] as const;

async function adminJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new AdminHttpError(401, "no token");
  const res = await apiFetch(`${getHttpApiBase()}/admin${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: string };
    throw new AdminHttpError(res.status, body.code ?? "");
  }
  return (await res.json()) as T;
}

export const fetchAdminMemberFlock = (memberId: string) => adminJson<AdminMemberFlock>(`/members/${memberId}/flock`);

/** Выдать артефакт «Отары» бесплатно (рубины не списываются). */
export const grantAdminMemberArtifact = (memberId: string, artifact: number) =>
  adminJson<{ artifactId: number }>(`/members/${memberId}/artifacts`, {
    method: "POST",
    body: JSON.stringify({ artifact }),
  });

/** Выдать скин «Отары» бесплатно (в т.ч. «Легендарный», пока продажа закрыта). */
export const grantAdminMemberSkin = (memberId: string, skin: number) =>
  adminJson<{ skinId: number }>(`/members/${memberId}/skins`, {
    method: "POST",
    body: JSON.stringify({ skin }),
  });

/** amount > 0 нараховує, amount < 0 списує; причина обов'язкова (сервер перевіряє теж). */
export const adjustAdminMemberRubies = (memberId: string, amount: number, reason: string) =>
  adminJson<{ rubies: number }>(`/members/${memberId}/rubies`, {
    method: "POST",
    body: JSON.stringify({ amount, reason }),
  });

/** Смарагди: amount > 0 нараховує, amount < 0 списує; причина обов'язкова, запис у журналі смарагдів. */
export const adjustAdminMemberEmeralds = (memberId: string, amount: number, reason: string) =>
  adminJson<{ emeralds: number }>(`/members/${memberId}/emeralds`, {
    method: "POST",
    body: JSON.stringify({ amount, reason }),
  });

/** Лічильник перемог над тигром («Арена»): amount ± змінює, причина обов'язкова, запис у журналі. */
export const adjustAdminMemberColiseum = (memberId: string, amount: number, reason: string) =>
  adminJson<{ wins: number; perSkin: number; toSkin: number }>(`/members/${memberId}/coliseum`, {
    method: "POST",
    body: JSON.stringify({ amount, reason }),
  });

/** Мут свого тексту «Отари» (пам'ять сервера): mutedUntil - мс (epoch менеджера) або null. */
export const adminFlockMuteQueryKey = (memberId: string) => ["admin", "flock-mute", memberId] as const;
export const fetchAdminFlockMute = (memberId: string) => adminJson<{ mutedUntil: number | null }>(`/members/${memberId}/flock-mute`);
/** minutes = 0 знімає мут. */
export const setAdminFlockMute = (memberId: string, minutes: number) =>
  adminJson<{ mutedUntil: number | null }>(`/members/${memberId}/flock-mute`, {
    method: "POST",
    body: JSON.stringify({ minutes }),
  });

/** Лента своїх текстів «Отари» (нові першими, пам'ять сервера). */
export const adminFlockSaysQueryKey = () => ["admin", "flock-says"] as const;

/** Усі чинні муті «Отари» одним запитом (userId -> until): фільтр «Заглушені» й значок у картці. */
export const adminFlockMutesQueryKey = () => ["admin", "flock-mutes"] as const;

/** Назначить карту следующей созданной арене (mapId = null - случайная) и/или закрыть текущие арены для новых игроков. */
export const setAdminFlockNextMap = (body: { mapId?: number | null; retire?: boolean; recreateEmpty?: boolean }) =>
  adminJson<AdminFlockMaps>("/flock/next-map", { method: "POST", body: JSON.stringify(body) });

/** «Пазли»: картинки пользователей в админке (превью, автор, дата) и блокировка загрузки. */
export type AdminPuzzleImage = {
  id: string;
  url: string;
  width: number;
  height: number;
  showAuthor: boolean;
  createdAt: string;
  owner: { id: string; username: string; nickname: string | null };
};
export type AdminPuzzleBlock = { userId: string; username: string; nickname: string | null; createdAt: string };
export const adminPuzzleImagesQueryKey = () => ["admin", "puzzle-images"] as const;
export const adminPuzzleBlocksQueryKey = () => ["admin", "puzzle-blocks"] as const;
export const fetchAdminPuzzleImages = () => adminJson<AdminPuzzleImage[]>("/puzzle-images");
export const fetchAdminPuzzleBlocks = () => adminJson<AdminPuzzleBlock[]>("/puzzle-image-blocks");
export const deleteAdminPuzzleImage = (id: string) => adminJson<{ deleted: boolean }>(`/puzzle-images/${id}`, { method: "DELETE" });
export const setAdminPuzzleBlock = (userId: string, blocked: boolean) =>
  adminJson<{ userId: string; blocked: boolean }>(`/puzzle-image-blocks/${userId}`, { method: "POST", body: JSON.stringify({ blocked }) });

/** «Киношка»: все созданные комнаты (агрегаты) для чистки и входа. */
export type AdminWatchRoom = {
  id: string;
  title: string;
  provider: string;
  videoTitle: string | null;
  thumbnailUrl: string | null;
  isPlaying: boolean;
  stateUpdatedAt: string;
  createdAt: string;
  host: { id: string; username: string; nickname: string | null };
  members: number;
  messages: number;
  online: number;
};
export const adminWatchRoomsQueryKey = () => ["admin", "watch-rooms"] as const;
export const fetchAdminWatchRooms = () => adminJson<AdminWatchRoom[]>("/watch-rooms");
export const deleteAdminWatchRoom = (id: string) => adminJson<{ ok: boolean }>(`/watch-rooms/${id}`, { method: "DELETE" });
export const joinAdminWatchRoom = (id: string) => adminJson<{ roomId: string }>(`/watch-rooms/${id}/join`, { method: "POST" });

/** Статистика для админки: регистрации по дням, активность по часам, самые читаемые книги. */
export type AdminStats = {
  days: number;
  totals: { users: number; new7d: number; new30d: number };
  registrations: Array<{ day: string; count: number }>;
  hourly: Array<{ hour: number; messages: number; senders: number }>;
  books: Array<{ bookId: string; reads: number }>;
  tz: string;
};

export const fetchAdminStats = (days: number) => adminJson<AdminStats>(`/stats?days=${days}`);

/** Переключатель: показывать ли пользователям окно «Что нового» при запуске. */
export const fetchAdminWhatsNewPopup = () => adminJson<{ enabled: boolean }>("/whats-new-popup");
export const setAdminWhatsNewPopup = (enabled: boolean) =>
  adminJson<{ enabled: boolean }>("/whats-new-popup", { method: "POST", body: JSON.stringify({ enabled }) });

/** Вид таб-бара для всех пользователей. */
export type TabBarConfig = { labels: boolean; activeBubble: boolean; bethlehem?: boolean };
export const fetchAdminTabBar = () => adminJson<TabBarConfig>("/tab-bar");
export const setAdminTabBar = (cfg: TabBarConfig) =>
  adminJson<TabBarConfig>("/tab-bar", { method: "POST", body: JSON.stringify(cfg) });

/** Промо-плашки над чатами: что крутится слева и справа. */
export type PromoCardsConfig = { left: string[]; right: string[]; top: string };
export const fetchAdminPromoCards = () => adminJson<PromoCardsConfig>("/promo-cards");
export const setAdminPromoCards = (cfg: PromoCardsConfig) =>
  adminJson<PromoCardsConfig>("/promo-cards", { method: "POST", body: JSON.stringify(cfg) });

export type AdminAnnouncement = {
  id: string;
  text: string;
  title: string | null;
  createdAt: string;
  expiresAt: string;
  active: boolean;
};

export const fetchAdminAnnouncements = () => adminJson<AdminAnnouncement[]>("/announcements");

/** Баннер в приложении (на `hours` часов) и/или сообщение в общий чат от имени админа. */
export const sendAdminAnnouncement = (body: { text: string; title?: string; actionHref?: string; banner: boolean; chat: boolean; hours: number }) =>
  adminJson<{ bannerId: string | null; messageId: string | null }>("/announcements", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const stopAdminAnnouncement = (id: string) =>
  adminJson<{ ok: boolean }>(`/announcements/${encodeURIComponent(id)}`, { method: "DELETE" });

/** VIP участника («Королевство отары»: эксклюзивные скины). */
export const adminVipQueryKey = (memberId: string) => ["admin", "vip", memberId] as const;
export const fetchAdminVip = (memberId: string) => adminJson<{ vip: boolean }>(`/members/${memberId}/vip`);
export const setAdminVip = (memberId: string, vip: boolean) =>
  adminJson<{ vip: boolean }>(`/members/${memberId}/vip`, { method: "POST", body: JSON.stringify({ vip }) });

export type BethlehemAdminConfig = { enabled: boolean; startsAt: string | null; endsAt: string | null };
export const fetchAdminBethlehem = () => adminJson<BethlehemAdminConfig>("/bethlehem");
export const setAdminBethlehem = (cfg: BethlehemAdminConfig) =>
  adminJson<BethlehemAdminConfig>("/bethlehem", { method: "POST", body: JSON.stringify(cfg) });

export type BethlehemGiftAdmin = { id: number; userId: string; name: string; kind: string; x: number; y: number; note: string | null; hidden: boolean; createdAt: string };
export const fetchAdminBethlehemGifts = () => adminJson<{ gifts: BethlehemGiftAdmin[]; stats: { gifts: number; users: number } }>("/bethlehem/gifts");
export const adminBethlehemGiftAction = (id: number, action: "hide" | "show" | "clear-note" | "delete") =>
  action === "delete" ? adminJson<{ ok: true }>(`/bethlehem/gifts/${id}`, { method: "DELETE" }) : adminJson<{ ok: true }>(`/bethlehem/gifts/${id}/${action}`, { method: "POST" });
