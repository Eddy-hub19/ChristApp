import { useSyncExternalStore } from "react";
import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";

export const CATEGORIES = ["like", "dislike", "idea", "bug", "other"] as const;
export const SECTIONS = ["bible", "messenger", "channels", "music", "cinema", "flock", "kingdom", "games", "interface", "other"] as const;
export const STATUSES = ["new", "reviewed", "accepted", "in_progress", "done", "rejected"] as const;
export const PRIORITIES = ["none", "low", "medium", "high"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Section = (typeof SECTIONS)[number];
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];

export const LIMITS = { itemsPerCategory: 10, textLength: 1000, attachments: 6, maxBytes: 8 * 1024 * 1024 } as const;
/** Смайлики общей оценки, от 1 до 5. */
export const FACES = ["😞", "😕", "😐", "🙂", "😍"] as const;

export type FeedbackFile = { id: string; category: Category | ""; url: string };
export type MyFeedback = {
  id: string;
  createdAt: string;
  rating: number | null;
  section: Section | "";
  items: { id: string; category: Category; text: string; status: Status; reply: string; repliedAt: string | null }[];
  attachments: FeedbackFile[];
};

export class FeedbackError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export async function feedbackFetch<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const res = await apiFetch(`${getHttpApiBase()}/feedback${path}`, {
    method,
    headers: { Authorization: `Bearer ${getAuthToken()}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = (await res.json().catch(() => null)) as { message?: unknown } | null;
  if (!res.ok) throw new FeedbackError(typeof data?.message === "string" ? data.message : "failed");
  return data as T;
}

export const fileUrl = (url: string) => `${getHttpApiBase()}${url}`;

/** Прямая загрузка скриншота в Cloudinary по подписи сервера. */
export async function uploadScreenshot(file: File) {
  if (!file.type.startsWith("image/")) throw new FeedbackError("format_invalid");
  const ticket = await feedbackFetch<{ id: string; uploadUrl: string; fields: Record<string, string | number>; maxBytes: number }>("/uploads", {});
  if (file.size > ticket.maxBytes) throw new FeedbackError("file_too_large");
  const form = new FormData();
  for (const [key, value] of Object.entries(ticket.fields)) form.append(key, String(value));
  form.append("file", file);
  const uploaded = await fetch(ticket.uploadUrl, { method: "POST", body: form }).catch(() => null);
  if (!uploaded?.ok) throw new FeedbackError("upload_failed");
  return feedbackFetch<{ id: string; url: string }>(`/uploads/${ticket.id}/complete`, {});
}

/* --- какое окно открыто: кнопка в шапке, приглашение после обновления и ссылка из уведомления --- */

export type FeedbackUi = { open: null | "new" | "mine"; version: number | null; promptFor: number | null; updateWindow: boolean };
const CLOSED: FeedbackUi = { open: null, version: null, promptFor: null, updateWindow: false };
let ui = CLOSED;
const listeners = new Set<() => void>();

function set(patch: Partial<FeedbackUi>) {
  ui = { ...ui, ...patch };
  listeners.forEach((l) => l());
}

export const openFeedback = (tab: "new" | "mine" = "new", version: number | null = null) => set({ open: tab, version, promptFor: null });
export const closeFeedback = () => set({ open: null, version: null });
export const requestFeedbackPrompt = (version: number) => set({ promptFor: version });
/** Пока открыто «Что нового», другие приглашения ждут. */
export const setUpdateWindowOpen = (updateWindow: boolean) => set({ updateWindow });
export const dropFeedbackPrompt = () => set({ promptFor: null });

export const useFeedbackUi = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => ui,
    () => CLOSED,
  );
