"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import createSocket from "socket.io-client";
import { getDirectApiOrigin, getSocketPath } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { ensureAccessToken } from "@/lib/authSession";
import {
  MusicImportApiError,
  fetchPlaylistImport,
  startPlaylistImport,
  type ImportDoneEvent,
  type ImportErrorCode,
  type ImportErrorEvent,
  type ImportFailure,
  type ImportJobSnapshot,
  type ImportProgressEvent,
  type ImportStartedEvent,
} from "@/lib/musicImportApi";
import { usePlayer, type AudioTrack } from "@/providers/playerContext";

export type ImportPhase = "idle" | "starting" | "running" | "done" | "error";

export interface MusicImportState {
  phase: ImportPhase;
  jobId: string | null;
  total: number;
  /** Сколько треков уже в очереди плеера. */
  ready: number;
  /** Записи, пропущенные сразу: приватные, удалённые, дубликаты. */
  skipped: number;
  failures: ImportFailure[];
  /** Причина остановки всего импорта (`phase === "error"`) или код ответа на запуск: `http:<status>`. */
  errorCode: ImportErrorCode | `http:${number}` | null;
}

const IDLE: MusicImportState = { phase: "idle", jobId: null, total: 0, ready: 0, skipped: 0, failures: [], errorCode: null };
const CONNECT_TIMEOUT_MS = 10_000;
/** Сокет живёт, пока идёт импорт; после завершения держим чуть дольше на случай запоздалых событий. */
const SOCKET_LINGER_MS = 3000;

interface MusicImportContextValue {
  state: MusicImportState;
  /** Запускает импорт и сам наполняет очередь плеера; резолвится, когда задача принята сервером. */
  start: (url: string) => Promise<void>;
  /** Сбрасывает показанный результат (не трогает уже добавленную очередь и воспроизведение). */
  dismiss: () => void;
}

const MusicImportContext = createContext<MusicImportContextValue | null>(null);

export function useMusicImport() {
  const ctx = useContext(MusicImportContext);
  if (!ctx) throw new Error("useMusicImport must be used inside MusicImportProvider");
  return ctx;
}

type Socket = ReturnType<typeof createSocket>;

/**
 * Импорт плейлиста по ссылке: ход работы приходит по сокету, готовые треки по одному дописываются в очередь плеера
 * (`setRoomQueue`), первый запускается через `toggleTrack`. Движок `<audio>` не трогаем. Провайдер живёт выше экранов,
 * поэтому импорт продолжается, пока пользователь ходит по приложению.
 */
export function MusicImportProvider({ children }: { children: ReactNode }) {
  const player = usePlayer();
  const playerRef = useRef(player);
  useEffect(() => {
    playerRef.current = player;
  }, [player]);

  const [state, setState] = useState<MusicImportState>(IDLE);
  const socketRef = useRef<Socket | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jobRef = useRef<{ jobId: string; queueId: string } | null>(null);
  const tracksRef = useRef<AudioTrack[]>([]);
  const startedPlaybackRef = useRef(false);

  const closeSocket = useCallback(() => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
    socketRef.current?.disconnect();
    socketRef.current = null;
  }, []);

  const closeSocketSoon = useCallback(() => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(closeSocket, SOCKET_LINGER_MS);
  }, [closeSocket]);

  /** Дописывает новые треки в очередь. Играющий трек не прерывается: `setRoomQueue` меняет только список, а `sameIds` отсекает повторы. */
  const addTracks = useCallback((incoming: AudioTrack[]) => {
    const job = jobRef.current;
    if (!job) return;
    const known = new Set(tracksRef.current.map((t) => t.id));
    const fresh = incoming.filter((t) => !known.has(t.id)).map((t) => ({ ...t, roomId: job.queueId }));
    if (fresh.length === 0) return;
    tracksRef.current = [...tracksRef.current, ...fresh];
    const p = playerRef.current;
    p.setRoomQueue(job.queueId, tracksRef.current);
    if (!startedPlaybackRef.current) {
      startedPlaybackRef.current = true;
      const first = tracksRef.current[0];
      // toggleTrack на уже играющем треке поставил бы его на паузу: в этом случае только подхватываем очередь
      const alreadyPlaying = p.currentTrack?.id === first.id && p.currentTrack.audioUrl === first.audioUrl && p.isPlaying;
      if (!alreadyPlaying) p.toggleTrack(first);
    }
  }, []);

  const applySnapshot = useCallback(
    (snap: ImportJobSnapshot) => {
      if (snap.jobId !== jobRef.current?.jobId) return;
      addTracks(snap.tracks);
      setState((prev) => {
        const failures = [...prev.failures];
        for (const f of snap.failures) if (!failures.some((x) => x.videoId === f.videoId)) failures.push(f);
        return {
          ...prev,
          phase: snap.status === "done" ? "done" : snap.status === "error" ? "error" : "running",
          total: snap.total || prev.total,
          ready: Math.max(prev.ready, tracksRef.current.length),
          failures,
          errorCode: snap.status === "error" ? (snap.errorCode ?? "internal") : prev.errorCode,
        };
      });
      if (snap.status !== "running") closeSocketSoon();
    },
    [addTracks, closeSocketSoon],
  );

  const connect = useCallback(async (): Promise<Socket> => {
    closeSocket();
    let token = getAuthToken();
    if (!token) token = await ensureAccessToken();
    if (!token) throw new MusicImportApiError(401, "unauthorized");
    const socket = createSocket(`${getDirectApiOrigin()}/music-import`, {
      path: getSocketPath(),
      auth: (cb: (data: object) => void) => cb({ token: getAuthToken() ?? token }),
      transports: ["websocket"],
      reconnection: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    socket.on("playlist:import:started", (e: ImportStartedEvent) => {
      if (e.jobId !== jobRef.current?.jobId) return;
      setState((s) => ({ ...s, phase: "running", total: e.total, skipped: e.skipped }));
    });
    socket.on("playlist:import:progress", (e: ImportProgressEvent) => {
      if (e.jobId !== jobRef.current?.jobId) return;
      if (e.status === "ready" && e.track) {
        addTracks([e.track]);
        setState((s) => ({ ...s, phase: "running", total: e.total, ready: tracksRef.current.length }));
      } else if (e.failure) {
        const failure = e.failure;
        setState((s) => ({
          ...s,
          phase: "running",
          total: e.total,
          failures: s.failures.some((f) => f.videoId === failure.videoId) ? s.failures : [...s.failures, failure],
        }));
      }
    });
    socket.on("playlist:import:done", (e: ImportDoneEvent) => {
      if (e.jobId !== jobRef.current?.jobId) return;
      setState((s) => ({ ...s, phase: "done", total: e.total }));
      closeSocketSoon();
    });
    socket.on("playlist:import:error", (e: ImportErrorEvent) => {
      if (e.jobId !== jobRef.current?.jobId) return;
      setState((s) => ({ ...s, phase: "error", errorCode: e.code }));
      closeSocketSoon();
    });
    // после обрыва сокета пропущенные события восстанавливаем снимком задачи
    socket.on("connect", () => {
      const job = jobRef.current;
      if (job) void fetchPlaylistImport(job.jobId).then(applySnapshot).catch(() => undefined);
    });

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("connect timeout")), CONNECT_TIMEOUT_MS);
      socket.once("connect", () => {
        clearTimeout(timer);
        resolve();
      });
      socket.once("connect_error", () => {
        clearTimeout(timer);
        reject(new Error("connect error"));
      });
    });
    return socket;
  }, [addTracks, applySnapshot, closeSocket, closeSocketSoon]);

  const start = useCallback(
    async (url: string) => {
      if (state.phase === "starting" || state.phase === "running") return;
      jobRef.current = null;
      tracksRef.current = [];
      startedPlaybackRef.current = false;
      setState({ ...IDLE, phase: "starting" });
      try {
        // сокет подключаем до запроса: события задачи идут в личную комнату и не должны уйти в пустоту
        await connect().catch((err: unknown) => {
          if (err instanceof MusicImportApiError) throw err;
          throw new MusicImportApiError(0, "connection");
        });
        const { jobId, queueId } = await startPlaylistImport(url);
        jobRef.current = { jobId, queueId };
        setState((s) => ({ ...s, phase: "running", jobId }));
        // события, пришедшие раньше ответа на запрос, отброшены выше: догоняем снимком
        await fetchPlaylistImport(jobId).then(applySnapshot).catch(() => undefined);
      } catch (err) {
        closeSocket();
        const status = err instanceof MusicImportApiError ? err.status : 0;
        setState({ ...IDLE, phase: "error", errorCode: status === 0 ? "connection" : `http:${status}` });
      }
    },
    [applySnapshot, closeSocket, connect, state.phase],
  );

  const dismiss = useCallback(() => {
    setState((s) => (s.phase === "starting" || s.phase === "running" ? s : IDLE));
  }, []);

  useEffect(() => {
    const onLogout = () => {
      jobRef.current = null;
      tracksRef.current = [];
      closeSocket();
      setState(IDLE);
    };
    window.addEventListener("app:logout", onLogout);
    return () => {
      window.removeEventListener("app:logout", onLogout);
      closeSocket();
    };
  }, [closeSocket]);

  const value = useMemo(() => ({ state, start, dismiss }), [state, start, dismiss]);
  return <MusicImportContext.Provider value={value}>{children}</MusicImportContext.Provider>;
}
