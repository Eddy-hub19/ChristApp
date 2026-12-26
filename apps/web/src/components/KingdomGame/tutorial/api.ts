/** Прогресс обучения на сервере (личный). Без сети обучение работает, просто не запоминается. */
import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";
import type { Progress } from "./types";

export interface LoadedProgress {
  /** Записи ещё нет: первый заход после появления обучения. */
  fresh: boolean;
  progress: Progress;
}

async function call<T>(method: "GET" | "PUT", body?: unknown): Promise<T | null> {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const res = await apiFetch(`${getHttpApiBase()}/kingdom/tutorial`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export const loadProgress = () => call<LoadedProgress>("GET");
export const saveProgress = (p: Progress) => call<{ ok: boolean }>("PUT", p);
