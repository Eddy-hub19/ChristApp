import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";
import { BUILD_SHA } from "@/lib/buildInfo";

/** Баг-репорты тестировщика: захват кадра, сжатие картинок, отправка. Ничего не работает в фоне - только по нажатию кнопки. */

export const BUG_MAX_IMAGES = 4;
export const BUG_MAX_TEXT = 4000;
const SHOT_MAX_W = 1280;
const ATTACH_MAX = 1600;
const TESTER_KEY = "kingdom.tester";

export const readTester = () => {
  try {
    // Это локальная видимость кнопки репорта, а не серверное право тестировщика.
    return localStorage.getItem(TESTER_KEY) !== "0";
  } catch {
    return true;
  }
};
export const storeTester = (on: boolean) => {
  try {
    localStorage.setItem(TESTER_KEY, on ? "1" : "0");
  } catch {}
};

/** Размер картинки после вписывания в `max` по длинной стороне (не увеличивает). */
export function fitSize(w: number, h: number, max: number): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

function toBlob(cv: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((res) => cv.toBlob((b) => res(b), "image/jpeg", quality));
}

/** Кадр игрового Canvas в момент вызова (последний нарисованный); без запроса доступа к экрану. null - не получилось. */
export async function captureCanvas(src: HTMLCanvasElement | null): Promise<Blob | null> {
  if (!src || !src.width || !src.height) return null;
  try {
    const { w, h } = fitSize(src.width, src.height, SHOT_MAX_W);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const c = cv.getContext("2d");
    if (!c) return null;
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    c.drawImage(src, 0, 0, w, h);
    return await toBlob(cv, 0.8);
  } catch {
    return null;
  }
}

/** Сжимает выбранный файл (JPEG до 1600 px). Если браузер не умеет его декодировать - null. */
export async function compressImage(file: Blob): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file);
    const { w, h } = fitSize(bmp.width, bmp.height, ATTACH_MAX);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const c = cv.getContext("2d");
    if (!c) return null;
    c.fillStyle = "#fff";
    c.fillRect(0, 0, w, h);
    c.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    return await toBlob(cv, 0.82);
  } catch {
    return null;
  }
}

/** Тип устройства и браузер одной строкой (без отпечатков: только то, что нужно разработчику). */
export function deviceInfo(): string {
  if (typeof navigator === "undefined") return "";
  const ua = navigator.userAgent;
  const kind = /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "other";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iOS/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return `${kind}, ${browser}${os ? `, ${os}` : ""}, ${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio || 1}`;
}

export class BugSendError extends Error {}

export async function sendBug(args: { text: string; images: Blob[]; code: string }): Promise<void> {
  const token = getAuthToken();
  if (!token) throw new BugSendError("auth");
  const fd = new FormData();
  fd.append("text", args.text.slice(0, BUG_MAX_TEXT));
  fd.append("code", args.code);
  fd.append("version", BUILD_SHA);
  fd.append("device", deviceInfo());
  args.images.slice(0, BUG_MAX_IMAGES).forEach((b, i) => fd.append("images", b, `bug-${i + 1}.jpg`));
  let res: Response;
  try {
    res = await apiFetch(`${getHttpApiBase()}/kingdom-bugs`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd, timeoutMs: 60_000 });
  } catch {
    throw new BugSendError("network");
  }
  if (!res.ok) throw new BugSendError(res.status === 429 ? "rate" : "server");
}

export interface MyBug {
  id: string;
  text: string;
  status: "new" | "work" | "fixed";
  images: string[];
  createdAt: string;
  fixedAt: string | null;
  /** Исправлен, а автор ещё не видел уведомление. */
  unseen: boolean;
}
export interface MyBugs {
  unread: number;
  items: MyBug[];
}

/** Мои репорты и число непрочитанных уведомлений: один запрос по открытию, без опроса. Ошибка - null. */
export async function fetchMyBugs(): Promise<MyBugs | null> {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const res = await apiFetch(`${getHttpApiBase()}/kingdom-bugs/mine`, { headers: { Authorization: `Bearer ${token}` }, timeoutMs: 15_000 });
    if (!res.ok) return null;
    const d = (await res.json()) as MyBugs;
    return Array.isArray(d?.items) && Number.isFinite(d.unread) ? d : null;
  } catch {
    return null;
  }
}

/** Уведомления просмотрены (все). Возвращает остаток или null при ошибке. */
export async function markBugsSeen(): Promise<number | null> {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const res = await apiFetch(`${getHttpApiBase()}/kingdom-bugs/seen`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({}), timeoutMs: 15_000 });
    if (!res.ok) return null;
    const d = (await res.json()) as { unread?: number };
    return Number.isFinite(d?.unread) ? Number(d.unread) : null;
  } catch {
    return null;
  }
}
