/** Навбар страницы игр просит страницу запустить одиночную игру (без смены URL). */
export const GAMES_PLAY_EVENT = "christapp:games:play";

export function requestSoloGame(game: string): void {
  window.dispatchEvent(new CustomEvent(GAMES_PLAY_EVENT, { detail: game }));
}
