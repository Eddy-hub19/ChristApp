import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { STALE } from "@/lib/queryPolicy";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import { getApiErrorMessage } from "@/lib/apiError";
import type { WatchProvider } from "@/lib/watchSync";
import { track } from "@/lib/analytics";

const API_URL = getHttpApiBase();

export type WatchUser = {
  id: string;
  username: string;
  nickname: string | null;
  avatarUrl: string | null;
  /** Стиль пузырей (lib/bubbleStyles.ts); старый сервер не присылает. */
  bubbleStyle?: string | null;
};

export type WatchRoomCard = {
  id: string;
  title: string;
  provider: WatchProvider;
  videoId: string;
  videoTitle: string | null;
  thumbnailUrl: string | null;
  isPlaying: boolean;
  host: WatchUser;
  memberCount: number;
  presentCount: number;
  createdAt: string;
  /** Публичная комната: любой может войти из списка «Публичные». Старый сервер поле не шлёт. */
  isPublic?: boolean;
};

/** Публичная комната в обзоре: `joined` - пользователь уже в ней. */
export type WatchPublicRoomCard = WatchRoomCard & { joined: boolean };

export type WatchInvitationCard = WatchRoomCard & {
  invitedBy: WatchUser | null;
};

export type WatchRoomsList = {
  rooms: WatchRoomCard[];
  invitations: WatchInvitationCard[];
};

export type VideoCheck =
  | { ok: true; title: string | null }
  | { ok: false; code: "NOT_EMBEDDABLE" | "NOT_FOUND" };

export type ResolvedVideo =
  | {
      ok: true;
      provider: WatchProvider;
      /** YOUTUBE/VIMEO/DAILYMOTION — id відео. FILE/IFRAME/MANUAL — повний URL. */
      videoId: string;
      title: string | null;
      thumbnailUrl: string | null;
      /** http:// на захищеній (https) сторінці застосунку — браузер може заблокувати завантаження. */
      mixedContent: boolean;
    }
  | { ok: false; code: "NOT_FOUND" | "NOT_EMBEDDABLE" | "INVALID_VIDEO" | "UNSAFE_URL" };

export type VideoSearchItem = {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string | null;
  durationSec: number | null;
  isShort: boolean;
};

/** Помилка API з машинним кодом (`NOT_EMBEDDABLE`, …), щоб показати перекладений текст. */
export class WatchApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

export function watchRoomsQueryKey(userId: string | undefined) {
  return queryKeys.cinema.rooms(userId);
}

/**
 * Кімнати кінотеатру: рідко змінюються, оновлюються подіями сокета (`watch:invited`, `watch:roomDeleted`, створення).
 * Опитування тут немає: його вмикає лише сторінка «Кіношка» (CINEMA_LIST_POLL_MS), а не TabBar на кожній сторінці.
 */
export function watchRoomsQueryOptions(userId: string | undefined) {
  return {
    queryKey: watchRoomsQueryKey(userId),
    queryFn: fetchWatchRooms,
    enabled: Boolean(userId),
    staleTime: STALE.live,
  };
}

/** Повільне опитування списків лише на відкритій сторінці «Кіношка» (у видимій вкладці). */
export const CINEMA_LIST_POLL_MS = 60_000;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new WatchApiError("Unauthorized", 401);

  const res = await apiFetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
    timeoutMs: 20_000,
  });

  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }

  if (!res.ok) {
    const code =
      body && typeof body === "object" && "code" in body
        ? String((body as { code: unknown }).code)
        : undefined;
    throw new WatchApiError(
      getApiErrorMessage(body, `HTTP ${res.status}`),
      res.status,
      code,
    );
  }
  return body as T;
}

export function fetchWatchRooms() {
  return request<WatchRoomsList>("/watch-rooms");
}

export function fetchPublicWatchRooms() {
  return request<WatchPublicRoomCard[]>("/watch-rooms/public");
}

export function joinPublicWatchRoom(roomId: string) {
  return request<{ roomId: string }>(`/watch-rooms/${roomId}/join-public`, { method: "POST" });
}

export function publicWatchRoomsQueryOptions(userId: string | undefined) {
  return {
    queryKey: [...queryKeys.cinema.root(), "public", userId ?? "anonymous"] as const,
    queryFn: fetchPublicWatchRooms,
    enabled: Boolean(userId),
    staleTime: STALE.live,
  };
}

export function checkWatchVideo(videoId: string) {
  return request<VideoCheck>(
    `/watch-rooms/video-check/${encodeURIComponent(videoId)}`,
  );
}

/** Визначає провайдера з довільного посилання (YouTube/Vimeo/Dailymotion/файл/інше). */
export function resolveWatchVideoLink(url: string) {
  return request<ResolvedVideo>(`/watch-rooms/resolve-video?url=${encodeURIComponent(url)}`);
}

export function searchWatchVideos(query: string) {
  return request<VideoSearchItem[]>(
    `/watch-rooms/video-search?q=${encodeURIComponent(query)}`,
  );
}

export function fetchPopularWatchVideos() {
  return request<VideoSearchItem[]>("/watch-rooms/video-popular");
}

export function createWatchRoom(input: {
  title: string;
  provider?: WatchProvider;
  videoId: string;
  videoTitle?: string;
  thumbnailUrl?: string;
  startSec?: number;
  inviteeIds: string[];
  isPublic?: boolean;
}) {
  return request<{ id: string }>("/watch-rooms", {
    method: "POST",
    body: JSON.stringify(input),
  }).then((room) => {
    track("cinema_room_created");
    track("cinema_provider", {
      provider:
        input.provider === "YOUTUBE"
          ? "youtube"
          : input.provider === "VIMEO"
            ? "vimeo"
            : input.provider === "FILE"
              ? "file"
              : "other",
    });
    return room;
  });
}

export function inviteToWatchRoom(roomId: string, userIds: string[]) {
  return request<{ invited: number }>(`/watch-rooms/${roomId}/invite`, {
    method: "POST",
    body: JSON.stringify({ userIds }),
  });
}

export function fetchWatchInviteToken(roomId: string) {
  return request<{ token: string }>(`/watch-rooms/${roomId}/invite-token`);
}

export function rotateWatchInviteToken(roomId: string) {
  return request<{ token: string }>(
    `/watch-rooms/${roomId}/invite-token/rotate`,
    { method: "POST" },
  );
}

export function acceptWatchInvite(roomId: string) {
  return request<{ roomId: string }>(`/watch-rooms/${roomId}/accept`, {
    method: "POST",
  }).then((res) => {
    track("cinema_room_joined");
    return res;
  });
}

export function declineWatchInvite(roomId: string) {
  return request<{ ok: true }>(`/watch-rooms/${roomId}/decline`, {
    method: "POST",
  });
}

export function leaveWatchRoom(roomId: string) {
  return request<{ ok: true; deleted: boolean }>(
    `/watch-rooms/${roomId}/leave`,
    { method: "POST" },
  );
}

export function deleteWatchRoom(roomId: string) {
  return request<{ ok: true }>(`/watch-rooms/${roomId}`, { method: "DELETE" });
}

/**
 * Сразу убирает комнату из закешированных списков «Киношки» (мои, приглашения, публичные) и помечает их устаревшими:
 * после удаления или выхода список на экране обновляется мгновенно, не дожидаясь ответа сервера.
 */
export function dropWatchRoomFromCache(queryClient: QueryClient, roomId: string) {
  queryClient.setQueriesData({ queryKey: queryKeys.cinema.root() }, (data: unknown) => {
    if (Array.isArray(data)) return data.filter((r) => (r as { id?: string })?.id !== roomId);
    if (data && typeof data === "object" && "rooms" in data) {
      const list = data as WatchRoomsList;
      return {
        ...list,
        rooms: list.rooms.filter((r) => r.id !== roomId),
        invitations: list.invitations.filter((r) => r.id !== roomId),
      };
    }
    return data;
  });
  void queryClient.invalidateQueries({ queryKey: queryKeys.cinema.root() });
}

export function joinWatchRoomByToken(token: string) {
  return request<{ roomId: string }>(
    `/watch-rooms/join/${encodeURIComponent(token)}`,
    { method: "POST" },
  ).then((res) => {
    track("cinema_room_joined");
    return res;
  });
}

export function watchUserName(user: Pick<WatchUser, "nickname" | "username"> | null | undefined) {
  return user?.nickname?.trim() || user?.username || "";
}
