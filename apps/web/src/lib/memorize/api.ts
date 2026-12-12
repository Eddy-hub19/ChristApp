import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

/** Заучивание стихов: backend /memorize. Расписание считает сервер, клиент только показывает. */
export type MemorizeTask = "read" | "cloze" | "firstLetters" | "order" | "write" | "guessRef";
export type MemorizeStatus = "new" | "learning" | "learned";

export type MemorizeItem = {
  id: string;
  translation: string;
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  level: number;
  status: MemorizeStatus;
  dueAt: string | null;
  successes: number;
  failures: number;
  lastAnswerAt: string | null;
  createdAt: string;
};

export type MemorizeConfig = {
  maxActive: number;
  maxRangeVerses: number;
  intervalsDays: number[];
  accuracyThreshold: number;
  nearThreshold: number;
  tasksByLevel: Record<string, MemorizeTask[]>;
};

export type MemorizeOverview = {
  config: MemorizeConfig;
  items: MemorizeItem[];
  dueCount: number;
  stats: { streak: number; bestStreak: number; lastDay: string | null; learnedVerses: number; active: number };
};

export type MemorizeRef = { translation: string; bookId: string; chapter: number; verseStart: number; verseEnd: number };

export class MemorizeApiError extends Error {
  constructor(readonly code: string | null, readonly status: number) {
    super(code ?? "memorize request failed");
  }
}

export const memorizeQueryKey = () => ["memorize"] as const;

const headers = () => ({ Authorization: `Bearer ${getAuthToken() ?? ""}`, "Content-Type": "application/json" });

async function fail(res: Response): Promise<never> {
  const body = (await res.json().catch(() => ({}))) as { code?: unknown; message?: { code?: unknown } | string };
  const code =
    typeof body.code === "string" ? body.code : typeof body.message === "object" && typeof body.message?.code === "string" ? body.message.code : null;
  throw new MemorizeApiError(code, res.status);
}

export function userTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export async function fetchMemorizeOverview(): Promise<MemorizeOverview> {
  const res = await apiFetch(`${getHttpApiBase()}/memorize`, { headers: headers() });
  if (!res.ok) return fail(res);
  return (await res.json()) as MemorizeOverview;
}

export async function fetchMemorizeQueue(): Promise<MemorizeItem[]> {
  const res = await apiFetch(`${getHttpApiBase()}/memorize/queue`, { headers: headers() });
  if (!res.ok) return fail(res);
  const data = (await res.json()) as { items?: MemorizeItem[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function addMemorizeVerse(ref: MemorizeRef): Promise<MemorizeItem> {
  const res = await apiFetch(`${getHttpApiBase()}/memorize`, { method: "POST", headers: headers(), body: JSON.stringify(ref) });
  if (!res.ok) return fail(res);
  return (await res.json()) as MemorizeItem;
}

export async function removeMemorizeVerse(id: string): Promise<void> {
  const res = await apiFetch(`${getHttpApiBase()}/memorize/${encodeURIComponent(id)}`, { method: "DELETE", headers: headers() });
  if (!res.ok) return fail(res);
}

export async function sendMemorizeAnswer(id: string, answerId: string, correct: boolean, task: MemorizeTask): Promise<MemorizeItem> {
  const res = await apiFetch(`${getHttpApiBase()}/memorize/${encodeURIComponent(id)}/answer`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ answerId, correct, task, tz: userTimeZone() }),
  });
  if (!res.ok) return fail(res);
  const data = (await res.json()) as { item: MemorizeItem };
  return data.item;
}

/** Случайный id ответа: повторная отправка того же ответа (сеть, двойной тап) сервер не посчитает дважды. */
export function newAnswerId(): string {
  const c = typeof crypto !== "undefined" ? crypto : undefined;
  if (c?.randomUUID) return c.randomUUID();
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}
