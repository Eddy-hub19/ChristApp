import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";
import type { AudioTrack } from "@/providers/playerContext";

/** Причина, по которой трек не попал в очередь (тексты - в messages, namespace `player`, ключ `importFail.<код>`). */
export type ImportFailureCode = "unavailable" | "too_long_or_big" | "bot_check" | "download_failed" | "upload_failed";

/** Причина остановки всего импорта (`importError.<код>`); `connection` - клиентский код: сокет не подключился. */
export type ImportErrorCode = "playlist_unavailable" | "empty" | "bot_check" | "internal" | "connection";

export interface ImportFailure {
  videoId: string;
  title: string;
  code: ImportFailureCode;
}

export interface ImportStartedEvent {
  jobId: string;
  queueId: string;
  total: number;
  skipped: number;
}

export interface ImportProgressEvent {
  jobId: string;
  queueId: string;
  index: number;
  total: number;
  status: "ready" | "failed";
  cached?: boolean;
  track?: AudioTrack;
  failure?: ImportFailure;
}

export interface ImportDoneEvent {
  jobId: string;
  queueId: string;
  total: number;
  ready: number;
  failed: number;
}

export interface ImportErrorEvent {
  jobId: string;
  code: Exclude<ImportErrorCode, "connection">;
}

export interface ImportJobSnapshot {
  jobId: string;
  queueId: string;
  status: "running" | "done" | "error";
  total: number;
  tracks: AudioTrack[];
  failures: ImportFailure[];
  errorCode?: ImportErrorEvent["code"];
}

export class MusicImportApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: { method?: string; body?: string } = {}): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new MusicImportApiError(401, "unauthorized");
  const res = await apiFetch(`${getHttpApiBase()}/api/music${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
    throw new MusicImportApiError(res.status, message || `music import failed: ${res.status}`);
  }
  return (await res.json()) as T;
}

/** Запускает фоновый импорт: ответ приходит сразу, ход работы - по сокету `/music-import`. */
export const startPlaylistImport = (url: string, roomId?: string) =>
  call<{ jobId: string; queueId: string }>("/import-playlist", { method: "POST", body: JSON.stringify({ url, roomId }) });

export const fetchPlaylistImport = (jobId: string) => call<ImportJobSnapshot>(`/import-playlist/${encodeURIComponent(jobId)}`);
