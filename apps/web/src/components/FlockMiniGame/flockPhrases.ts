/**
 * Швидкі фрази «Отари» (хмаринка над овечкою). По мережі йде лише `id`, текст кожен бачить мовою свого інтерфейсу.
 * Нова фраза = ДОПИСАТИ одну запис у кінець `PHRASES` (id - наступне число) і той самий id у
 * `FLOCK_CONFIG.phrases.ids` на сервері (flock.config.ts): без цього сервер її відкине.
 */
export type PhraseLang = "ua" | "ru" | "en";

export interface PhraseDef {
  id: number;
  text: Record<PhraseLang, string>;
}

export const PHRASES: readonly PhraseDef[] = [
  { id: 1, text: { ua: "Зорепад був?", ru: "Звездопад был?", en: "Was there a starfall?" } },
  { id: 2, text: { ua: "Мир?", ru: "Мир?", en: "Truce?" } },
  { id: 3, text: { ua: "Так", ru: "Да", en: "Yes" } },
  { id: 4, text: { ua: "Ні", ru: "Нет", en: "No" } },
  { id: 5, text: { ua: "Дякую", ru: "Спасибо", en: "Thanks" } },
  { id: 6, text: { ua: "Допоможи!", ru: "Помоги!", en: "Help!" } },
  { id: 7, text: { ua: "Гарна гра", ru: "Хорошая игра", en: "Good game" } },
  { id: 8, text: { ua: "Обережно, Вожак!", ru: "Осторожно, Вожак!", en: "Watch out, Alpha!" } },
  { id: 9, text: { ua: "Привіт", ru: "Привет", en: "Hi" } },
  { id: 10, text: { ua: "Не їж мене", ru: "Не ешь меня", en: "Don't eat me" } },
  { id: 11, text: { ua: "Давай разом", ru: "Давай вместе", en: "Let's team up" } },
  { id: 12, text: { ua: "Вибач", ru: "Прости", en: "Sorry" } },
  /** Друг, увидев её, получает стрелку к тебе (FRIEND_HERE_ID; сервер: flock.config.ts phrases.ids). */
  { id: 13, text: { ua: "Я тут", ru: "Я тут", en: "I'm here" } },
];

/** Свій текст: максимум символів і пауза між повідомленнями (дзеркало flock.config phrases.custom*; ліміт тримає сервер). */
/** Фраза «Я тут»: друзья по ней получают стрелку-указатель. */
export const FRIEND_HERE_ID = 13;
/** Сколько (мс) стрелка к другу висит после «Я тут». */
export const FRIEND_PING_MS = 20_000;

export const CUSTOM_MAX_LEN = 77;

/** Довжина в символах (кодових точках): кирилиця й емодзі/сурогатні пари рахуються так само, як на сервері. */
export const customLen = (s: string): number => Array.from(s).length;

/** Обрізає до CUSTOM_MAX_LEN символів, не ламаючи сурогатні пари (ввід, вставка). */
export const clipCustom = (s: string): string => {
  const chars = Array.from(s);
  return chars.length <= CUSTOM_MAX_LEN ? s : chars.slice(0, CUSTOM_MAX_LEN).join("");
};
export const CUSTOM_COOLDOWN_MS = 5000;

export const phraseById = (id: number): PhraseDef | undefined => PHRASES.find((p) => p.id === id);

export const toPhraseLang = (locale: string): PhraseLang => (locale === "ru" || locale === "en" ? locale : "ua");

/** Скільки (мс) хмаринка наприкінці плавно тане. Тривалість життя задає сервер (flock.config.ts phrases.durationMs, ≤ 30 с). */
export const PHRASE_FADE_MS = 3000;
/** Верхня межа життя хмаринки на клієнті (захист від кривого часу в події): не довше за серверну стелю. */
export const PHRASE_MAX_MS = 30_000;

const HIDE_KEY = "christapp:flock:hidePhrases";

export function loadHidePhrases(): boolean {
  try {
    return localStorage.getItem(HIDE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveHidePhrases(v: boolean) {
  try {
    localStorage.setItem(HIDE_KEY, v ? "1" : "0");
  } catch {
    /* ignore */
  }
}
