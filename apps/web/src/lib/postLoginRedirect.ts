/**
 * Куди повернути користувача після входу. Потрібно для посилань-запрошень («Кіношка», «Отара»):
 * незалогінений відкрив посилання → логін → назад до запрошення, а не в чати.
 *
 * Шлях пишемо і в sessionStorage, і в localStorage (з часом): на iOS посилання з іншого застосунку
 * відкривається в Safari, а вхід/реєстрація іноді відбувається в іншій вкладці.
 */
import { getAuthSessionSnapshot } from "@/lib/authSession";

const KEY = "christapp:post-login-path";
const KEY_LOCAL = "christapp:post-login-path:local";
const LOCAL_TTL_MS = 30 * 60_000;

/** Приймаємо лише наші внутрішні шляхи, щоб сюди не можна було підсунути зовнішній redirect. */
const ALLOWED = [
  /^\/cinema\/join\/[A-Za-z0-9_-]+$/,
  // канал по ссылке, в том числе приглашение в приватный
  /^\/channels\/[a-z0-9_]{4,32}(\?(invite=[A-Za-z0-9_-]+|post=[0-9a-f-]{36}))?$/,
  /^\/games\/flock(\?arena=\d{1,9})?$/,
  /^\/games\/kingdom(\?room=[A-Z2-9]{6})?$/,
  /^\/games\?play=(doodle|puzzle|guess|quiz)$/,
];

function isAllowedPath(path: string) {
  return ALLOWED.some((re) => re.test(path));
}

export function rememberPostLoginPath(path: string) {
  if (!isAllowedPath(path)) return;
  try {
    window.sessionStorage.setItem(KEY, path);
  } catch {
    // приватний режим — просто потрапить у чати
  }
  try {
    window.localStorage.setItem(KEY_LOCAL, JSON.stringify({ path, at: Date.now() }));
  } catch {
    // ігноруємо
  }
}

/**
 * Новый пользователь Google сначала выбирает @username: пока он этого не сделал, вход не закончен,
 * и сохранённый путь нельзя ни выдавать, ни стирать - иначе приглашение теряется.
 */
const nicknamePending = () => getAuthSessionSnapshot().user?.usernameChosen === false;

export function forgetPostLoginPath() {
  if (nicknamePending()) return;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // ігноруємо
  }
  try {
    window.localStorage.removeItem(KEY_LOCAL);
  } catch {
    // ігноруємо
  }
}

export function consumePostLoginPath(): string | null {
  if (nicknamePending()) return null;
  let path: string | null = null;
  try {
    path = window.sessionStorage.getItem(KEY);
  } catch {
    path = null;
  }
  if (!path) {
    try {
      const raw = window.localStorage.getItem(KEY_LOCAL);
      const parsed = raw ? (JSON.parse(raw) as { path?: string; at?: number }) : null;
      if (parsed?.path && typeof parsed.at === "number" && Date.now() - parsed.at < LOCAL_TTL_MS) {
        path = parsed.path;
      }
    } catch {
      path = null;
    }
  }
  forgetPostLoginPath();
  return path && isAllowedPath(path) ? path : null;
}
