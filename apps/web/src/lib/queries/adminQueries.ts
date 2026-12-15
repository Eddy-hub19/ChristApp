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

export type AdminMetricSample = {
  t: number;
  cpuPercent: number;
  rssMb: number;
  heapUsedMb: number;
  loopLagP50Ms: number;
  loopLagP99Ms: number;
  loopLagMaxMs: number;
  /** Найбільша черга на з'єднання з пулом БД за інтервал (відсутня у старих версіях бекенду). */
  dbPoolWaitingMax?: number;
  /** Запитів до БД за секунду (середнє за інтервал). */
  dbQueriesPerSec?: number;
};

/** Чистий RTT до БД: 50 x `SELECT 1` на одному з'єднанні, мс. */
export type AdminDbLatency = {
  measuredAt: string;
  samples: number;
  medianMs: number;
  p95Ms: number;
  minMs: number;
  maxMs: number;
};

export async function runAdminDbLatency(): Promise<AdminDbLatency> {
  const token = getAuthToken();
  if (!token) throw new AdminHttpError(401, "no token");
  const res = await apiFetch(`${getHttpApiBase()}/admin/db-latency`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new AdminHttpError(res.status, await res.text().catch(() => ""));
  }
  return ((await res.json()) as { result: AdminDbLatency }).result;
}

export type AdminDbQueries = {
  windowSec: number;
  total: number;
  perSec: number;
  /** Запитів/с по 5-секундних стовпчиках, від старого до нового. */
  series: number[];
  top: { label: string; count: number; perSec: number; avgMs: number }[];
};

/** Арена «Отари» для вкладки «Процеси»: люди, боты, нагрузка и последние решения регулятора ботов. */
export type AdminFlockDecision = {
  /** Unix ms. */
  at: number;
  level: "low" | "normal" | "high";
  action: "remove" | "add" | "hold";
  loadCap: number | null;
  reasons: ("late" | "loop" | "cpu")[];
  sample: { lateMs: number; loopP99Ms: number; cpuPct: number };
};
/** Свій текст гравця в «Отарі» (пам'ять сервера, не БД). */
export type AdminFlockSay = { at: number; userId: string; name: string; text: string; mutedUntil: number | null };

export type AdminFlockArena = {
  id: number;
  humans: number;
  bots: number;
  botsActive: number;
  botsRetiring: number;
  /** Штатное число ботов (по людям и жёстким лимитам). */
  botsTarget: number;
  /** Лимит по нагрузке (null - без ограничения). */
  botsLoadCap: number | null;
  hz: number;
  load: { lateMs: number; loopP99Ms: number; cpuPct: number } | null;
  decisions: AdminFlockDecision[];
  /** Номер карты арены (0 луг, 1 гай, 2 мороз, 3 вулкан), режим арены и когда она перестанет принимать новых игроков (мс; 0 - уже закрыта; null - режим без смены). */
  mapId?: number;
  mode?: "normal" | "circle";
  startedAt?: number;
  mapChangesAt?: number | null;
};

/** Карта «Отари» для админки: что назначено следующей арене (null - случайная) и как часто меняется. */
export type AdminFlockMaps = { nextMap: number | null; lastMap: number; rotateMs: number; /** Карта «Ніч» сейчас в окне 20:00-06:00 по Киеву (случайно выпадает только в нём; админ может назначить в любое время). */ nightOpen?: boolean; /** Нічну карту вимкнено в конфігу: кнопки призначення нема. */ nightEnabled?: boolean };

/** Ответ `GET /admin/server` — состояние процесса, хоста, БД и realtime. */
export type AdminServerStatus = {
  generatedAt: string;
  /** Бюджет CPU інстанса, мс CPU/с (відсутній у старих версіях бекенду). */
  cpuBudgetMs?: number;
  process: {
    pid: number;
    nodeVersion: string;
    uptimeSec: number;
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    externalMb: number;
  };
  host: {
    cpuCount: number;
    loadAvg: number[];
    totalMemMb: number;
    freeMemMb: number;
  };
  latest: AdminMetricSample | null;
  history: AdminMetricSample[];
  db: {
    ok: boolean;
    pingMs: number;
    pool: { total: number; idle: number; waiting: number; max: number };
    /** Відсутнє у старих версіях бекенду. */
    queries?: AdminDbQueries;
    location?: {
      /** `local` - база на цьому ж сервері (localhost або сервіс docker). Відсутнє у старих версіях бекенду. */
      database: { host: string; vendor: string; region: string | null; pooled: boolean | null; local?: boolean } | null;
      /** Хостинг (SERVER_PROVIDER, за замовчуванням hetzner) і площадка (SERVER_REGION). */
      server: { provider: string; region: string | null };
    };
    latency?: AdminDbLatency | null;
  };
  realtime: { connectedSockets: number; onlineUsers: number; activeRooms: number };
  /** Нет в старых версиях бекенда. */
  flock?: { arenas: AdminFlockArena[]; says?: AdminFlockSay[]; maps?: AdminFlockMaps };
  users: { total: number; active: number };
};

export const ADMIN_SERVER_REFRESH_MS = 5000;

export async function fetchAdminServerStatus(): Promise<AdminServerStatus> {
  const token = getAuthToken();
  if (!token) throw new AdminHttpError(401, "no token");
  const res = await apiFetch(`${getHttpApiBase()}/admin/server`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new AdminHttpError(res.status, await res.text().catch(() => ""));
  }
  return (await res.json()) as AdminServerStatus;
}

/** Источник недоступен: причина показывается вместо значения. */
export type AdminUnavailable = { available: false; reason: string };
export type AdminMaybe<T> = (T & { available: true }) | AdminUnavailable;
export type AdminLevel = "ok" | "warn" | "bad";
export type AdminQueryRow = { label: string; count: number; perSec: number; avgMs: number; totalMs?: number };

/** Ответ `GET /admin/overview`: вердикт и показатели сервера, БД, пушей, ошибок и копий (только чтение, кэш на сервере). */
export type AdminOverview = {
  generatedAt: string;
  verdict: { level: AdminLevel; headline: string; reasons: { level: AdminLevel; text: string }[] };
  server: {
    cpu: { loadPct: number; load1: number; cores: number; processPct: number | null };
    memory: { usedMb: number; totalMb: number; usedPct: number | null; processRssMb: number; heapUsedMb: number; scope: "container" | "host" };
    disk: AdminMaybe<{ totalGb: number; usedGb: number; usedPct: number }>;
    net: AdminMaybe<{ rxKbps: number; txKbps: number; rxTotalMb: number; txTotalMb: number }>;
    uptimeSec: number;
    nodeVersion: string;
    loopLagP99Ms: number | null;
    app: { version: string | null; commit: string | null; builtAt: string | null; startedAt: string };
  };
  db: {
    ok: boolean;
    pool: { total: number; idle: number; waiting: number; max: number };
    connections: AdminMaybe<{ used: number; max: number; usedPct: number }>;
    size: AdminMaybe<{ mb: number }>;
    tables: AdminMaybe<{ items: { name: string; mb: number }[] }>;
    cacheHitPct: number | AdminUnavailable;
    activity: AdminMaybe<{ longQueries: number; blockedQueries: number }>;
    pgStatStatements: boolean | AdminUnavailable;
    qps: number;
    queries: { windowSec: number; byCount: AdminQueryRow[]; byTime: AdminQueryRow[] };
    rtt: { medianMs: number; p95Ms: number; samples: number } | null;
  };
  push: { stats: Record<string, { sent: number; failed: number; removed: number; retried: number; errors: Record<string, number> }>; subscriptions: AdminMaybe<{ total: number }> };
  tasks: AdminUnavailable;
  errors: { lastHour: number; last24h: number; recent: { at: number; status: number; route: string; kind: string }[] };
  backups: { checked: false; reason: string } | { checked: true; found: false } | { checked: true; found: true; ageHours: number; sizeMb: number; at: string };
  thresholds: Record<string, { warn: number; bad: number }>;
};

export const fetchAdminOverview = () => adminJson<AdminOverview>("/overview");

/** Обзор: пока открыта вкладка, раз в 20 с (сервер всё равно кэширует 15/60 с). */
/** Фоновый запрос для красной точки на вкладке «Обзор»: тот же ключ, что у вкладки, но не чаще раза в минуту. */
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

/** Живые метрики: без кеша, опрос раз в 5 с только пока вкладка «Процессы» открыта и видна. */
export function adminServerQueryOptions(enabled: boolean) {
  return {
    queryKey: queryKeys.admin.server(),
    queryFn: fetchAdminServerStatus,
    enabled,
    staleTime: 0,
    gcTime: 30_000,
    refetchInterval: ADMIN_SERVER_REFRESH_MS,
    refetchIntervalInBackground: false,
    placeholderData: (prev: AdminServerStatus | undefined) => prev,
  };
}

/** Замір швидкості CPU сервера відносно еталонного M2 (`POST /admin/cpu-benchmark`). */
export type AdminCpuBenchmark = {
  measuredAt: string;
  medianMs: number;
  runsMs: number[];
  refMs: number;
  /** У скільки разів ядро сервера повільніше за M2 (1 = як M2). */
  slowdown: number;
  /** Бюджет CPU сервера, мс CPU/с (CPU_BUDGET_MS; по умолчанию 1000 = одно ядро Node). */
  budgetMs: number;
  /** Скільки % бюджету CPU з'їсть арена "Отара" з N гравців. */
  arena: { players: number; cpuMsPerSec: number; budgetPercent: number }[];
};

async function adminCpuBenchmarkRequest<T>(method: "GET" | "POST"): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new AdminHttpError(401, "no token");
  const res = await apiFetch(`${getHttpApiBase()}/admin/cpu-benchmark`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new AdminHttpError(res.status, await res.text().catch(() => ""));
  }
  return (await res.json()) as T;
}

export async function fetchAdminCpuBenchmark(): Promise<AdminCpuBenchmark | null> {
  return (await adminCpuBenchmarkRequest<{ result: AdminCpuBenchmark | null }>("GET")).result;
}

export async function runAdminCpuBenchmark(): Promise<AdminCpuBenchmark> {
  return (await adminCpuBenchmarkRequest<{ result: AdminCpuBenchmark }>("POST")).result;
}

/** Останній результат живе на сервері до його перезапуску: тут його лише читаємо, без опитування. */
export function adminCpuBenchmarkQueryOptions(enabled: boolean) {
  return {
    queryKey: queryKeys.admin.cpuBenchmark(),
    queryFn: fetchAdminCpuBenchmark,
    enabled,
    staleTime: 30_000,
    gcTime: 60_000,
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
export const fetchAdminFlockSays = () => adminJson<{ says: AdminFlockSay[] }>("/flock-says");

/** Усі чинні муті «Отари» одним запитом (userId -> until): фільтр «Заглушені» й значок у картці. */
export const adminFlockMutesQueryKey = () => ["admin", "flock-mutes"] as const;
export const fetchAdminFlockMutes = () => adminJson<{ mutes: Record<string, number> }>("/flock-mutes");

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
export type TabBarConfig = { labels: boolean; activeBubble: boolean };
export const fetchAdminTabBar = () => adminJson<TabBarConfig>("/tab-bar");
export const setAdminTabBar = (cfg: TabBarConfig) =>
  adminJson<TabBarConfig>("/tab-bar", { method: "POST", body: JSON.stringify(cfg) });

/** Промо-плашки над чатами: что крутится слева и справа. */
export type PromoCardsConfig = { left: string[]; right: string[] };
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
