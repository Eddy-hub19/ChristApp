/**
 * Зимнее оформление лобби включается тем же сезоном, что и мир (маска из GET /kingdom/list).
 * Последнее значение помним на устройстве, чтобы до ответа сервера не качать картинки чужого сезона.
 */
const KEY = "kingdom.winter.look";

/** null - этот браузер ещё не знает сезон. */
export function readLobbyWinter(): boolean | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? null : v === "1";
  } catch {
    return null;
  }
}

export function storeLobbyWinter(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch { /* storage unavailable */ }
}
