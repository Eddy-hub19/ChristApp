import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";

/** Что сейчас закрыто флагами: ответ `/app-status`. Сервер проверяет каждый запрос сам, это только понятный экран вместо ошибок. */
export type AppSection = "radio" | "cinema" | "flock" | "kingdom" | "bethlehem";
export type AppStatus = { maintenance: { on: boolean; message: Partial<Record<"ru" | "ua" | "en", string>> }; closed: AppSection[]; decor?: { snow: boolean; garland: boolean } };

const ROUTES: Array<[prefix: string, section: AppSection]> = [
  ["/music", "radio"],
  ["/cinema", "cinema"],
  ["/games/flock", "flock"],
  ["/games/kingdom", "kingdom"],
  ["/bethlehem", "bethlehem"],
];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/** Что показать вместо страницы. Админку не закрываем никогда; без входа не мешаем войти (сотрудникам это нужно). */
export function blockFor(path: string, status: AppStatus | undefined, signedIn: boolean): "maintenance" | "section" | null {
  if (!status || under(path, "/admin")) return null;
  if (status.maintenance.on && signedIn) return "maintenance";
  const section = ROUTES.find(([p]) => under(path, p))?.[1];
  return section && status.closed.includes(section) ? "section" : null;
}

export async function fetchAppStatus(): Promise<AppStatus> {
  const token = getAuthToken();
  const res = await apiFetch(`${getHttpApiBase()}/app-status`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, timeoutMs: 5000 });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as AppStatus;
}
