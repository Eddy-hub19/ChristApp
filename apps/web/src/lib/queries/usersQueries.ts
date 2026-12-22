import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { STALE } from "@/lib/queryPolicy";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

const API_URL = getHttpApiBase();

export type DirectoryUser = Record<string, unknown> & { id: string };

export type UsersPage = {
  items: DirectoryUser[];
  nextCursor: string | null;
  /** Есть только у первой страницы без `ids`. */
  total?: number;
};

/** Размер «первой страницы» каталога и страницы поиска. Остальных людей подгружаем по id или поиском. */
export const USERS_PAGE_SIZE = 100;
/** Максимум id за один пакетный запрос (то же ограничение на сервере). */
export const USERS_IDS_BATCH = 100;

export function usersDirectoryQueryKey() {
  return queryKeys.user.directory();
}

export class UsersDirectoryHttpError extends Error {
  constructor(readonly status: number) {
    super(`GET /users failed: ${status}`);
  }
}

async function getUsersPage(params: URLSearchParams): Promise<UsersPage> {
  const token = getAuthToken();
  if (!token) {
    return { items: [], nextCursor: null };
  }
  const res = await apiFetch(`${API_URL}/users?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    timeoutMs: 25_000,
  });
  if (!res.ok) {
    throw new UsersDirectoryHttpError(res.status);
  }
  const data: unknown = await res.json();
  const page = data as Partial<UsersPage> | null;
  return {
    items: Array.isArray(page?.items) ? page.items : [],
    nextCursor: typeof page?.nextCursor === "string" ? page.nextCursor : null,
    ...(typeof page?.total === "number" ? { total: page.total } : {}),
  };
}

/** Страница каталога: `q` — подстрока ника/логина, `cursor` — nextCursor прошлой страницы. */
export function fetchUsersPage(opts: {
  q?: string;
  limit?: number;
  cursor?: string | null;
}): Promise<UsersPage> {
  const params = new URLSearchParams();
  params.set("limit", String(opts.limit ?? USERS_PAGE_SIZE));
  if (opts.q?.trim()) params.set("q", opts.q.trim());
  if (opts.cursor) params.set("cursor", opts.cursor);
  return getUsersPage(params);
}

/** Профили по id (имена и аватары отправителей, собеседников): до 100 за запрос. */
export async function fetchUsersByIds(ids: string[]): Promise<DirectoryUser[]> {
  const out: DirectoryUser[] = [];
  for (let i = 0; i < ids.length; i += USERS_IDS_BATCH) {
    const chunk = ids.slice(i, i + USERS_IDS_BATCH);
    const page = await getUsersPage(new URLSearchParams({ ids: chunk.join(",") }));
    out.push(...page.items);
  }
  return out;
}

function mergeUsers(
  prev: DirectoryUser[] | undefined,
  incoming: DirectoryUser[],
): DirectoryUser[] {
  const byId = new Map<string, DirectoryUser>();
  for (const row of prev ?? []) byId.set(row.id, row);
  for (const row of incoming) byId.set(row.id, { ...byId.get(row.id), ...row });
  return [...byId.values()];
}

/**
 * Каталог «известных» людей: первая страница с сервера + всё, что подгружено по id или поиском (`rememberUsers`).
 * Ключ и форма данных (массив) прежние, поэтому патчи из сокета (`bubbleStyles`, профиль) продолжают работать.
 */
export async function fetchUsersDirectory(
  client?: QueryClient,
): Promise<DirectoryUser[]> {
  const page = await fetchUsersPage({ limit: USERS_PAGE_SIZE });
  if (!client) return page.items;
  if (typeof page.total === "number") {
    client.setQueryData(queryKeys.user.directoryTotal(), page.total);
  }
  // Курсор запоминаем один раз: повторная загрузка первой страницы не откатывает уже пройденную пагинацию.
  if (client.getQueryData(queryKeys.user.directoryCursor()) === undefined) {
    client.setQueryData(queryKeys.user.directoryCursor(), page.nextCursor);
  }
  // Подгруженные раньше (вне первой страницы) не теряем при обновлении каталога.
  return mergeUsers(
    client.getQueryData<DirectoryUser[]>(usersDirectoryQueryKey()),
    page.items,
  );
}

export function usersDirectoryQueryOptions() {
  return {
    queryKey: usersDirectoryQueryKey(),
    queryFn: ({ client }: { client: QueryClient }) => fetchUsersDirectory(client),
    staleTime: STALE.slow,
  };
}

/**
 * Следующая страница каталога (ленивая подгрузка при прокрутке списка участников). Возвращает число добавленных людей.
 * Курсор хранится в кеше; `null` — страниц больше нет. Параллельные вызовы делят один запрос.
 */
let loadMoreInFlight: Promise<number> | null = null;
export function loadMoreDirectoryUsers(client: QueryClient): Promise<number> {
  if (loadMoreInFlight) return loadMoreInFlight;
  const cursor = client.getQueryData<string | null>(queryKeys.user.directoryCursor());
  if (!cursor) return Promise.resolve(0);
  loadMoreInFlight = (async () => {
    try {
      const page = await fetchUsersPage({ cursor, limit: USERS_PAGE_SIZE });
      client.setQueryData(queryKeys.user.directoryCursor(), page.nextCursor);
      rememberUsers(client, page.items);
      return page.items.length;
    } finally {
      loadMoreInFlight = null;
    }
  })();
  return loadMoreInFlight;
}

/** Добавляет людей в общий каталог (после загрузки по id / поиска). Без загруженного каталога ничего не делает. */
export function rememberUsers(client: QueryClient, incoming: DirectoryUser[]) {
  if (!incoming.length) return;
  client.setQueryData<DirectoryUser[] | undefined>(
    usersDirectoryQueryKey(),
    (prev) => (prev ? mergeUsers(prev, incoming) : prev),
  );
}

const pendingIds = new Set<string>();
const attemptedAt = new Map<string, number>();
const RETRY_MISSING_MS = 60_000;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushClient: QueryClient | null = null;

/** Для тестов и выхода из аккаунта. */
export function resetEnsureUsersState() {
  pendingIds.clear();
  attemptedAt.clear();
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  flushClient = null;
}

async function flushEnsure() {
  const client = flushClient;
  const ids = [...pendingIds];
  pendingIds.clear();
  flushTimer = null;
  if (!client || !ids.length) return;
  try {
    // сначала первая страница — иначе подгруженные id затёрлись бы её загрузкой
    await client.ensureQueryData(usersDirectoryQueryOptions());
    rememberUsers(client, await fetchUsersByIds(ids));
  } catch {
    // сеть/сервер: даём повторить после паузы, а не навсегда считаем «запрошенным»
    for (const id of ids) attemptedAt.delete(id);
  }
}

/**
 * Догружает профили людей, которых нет в каталоге (отправители старых сообщений, собеседники, участники зала).
 * Вызовы за ~40 мс склеиваются в один запрос `GET /users?ids=`.
 * Возвращает id, которые поставлены в очередь на загрузку.
 */
export function ensureUsers(
  client: QueryClient,
  ids: Iterable<string | null | undefined>,
): string[] {
  const known = new Set(
    (client.getQueryData<DirectoryUser[]>(usersDirectoryQueryKey()) ?? []).map(
      (row) => row.id,
    ),
  );
  const now = Date.now();
  const queued: string[] = [];
  for (const id of ids) {
    if (!id || known.has(id) || pendingIds.has(id)) continue;
    const last = attemptedAt.get(id);
    if (last !== undefined && now - last < RETRY_MISSING_MS) continue;
    attemptedAt.set(id, now);
    pendingIds.add(id);
    queued.push(id);
  }
  if (queued.length) {
    flushClient = client;
    if (!flushTimer) flushTimer = setTimeout(() => void flushEnsure(), 40);
  }
  return queued;
}
