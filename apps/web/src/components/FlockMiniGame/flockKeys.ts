/**
 * Клавиши ПК, о которых говорят подсказки «Об игре». Коды (`code`) те же, что слушает FlockMiniGame (keydown);
 * тест сверяет их с исходником игры, чтобы подсказки не разошлись с управлением.
 */
export const FLOCK_KEYS = {
  split: { code: "Space", label: { ua: "Пробіл", ru: "Пробел", en: "Space" } },
  throw: { code: "KeyW", label: { ua: "W", ru: "W", en: "W" } },
  snow: { code: "KeyF", label: { ua: "F", ru: "F", en: "F" } },
  sprint: { code: "ShiftLeft", label: { ua: "Shift", ru: "Shift", en: "Shift" } },
  chat: { code: "KeyT", label: { ua: "T", ru: "T", en: "T" } },
} as const;

/** Подписи клавиш для `config.client.keys.*` (экран «Об игре» берёт их отсюда, а не из текста). */
export const FLOCK_KEY_LABELS = Object.fromEntries(Object.entries(FLOCK_KEYS).map(([k, v]) => [k, v.label])) as Record<keyof typeof FLOCK_KEYS, { ua: string; ru: string; en: string }>;
