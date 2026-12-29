/**
 * Озвучка реплик наставника. Записей пока нет: чтобы озвучить реплику, достаточно положить файл в public
 * и вписать его сюда под идентификатором «урок.номер_шага.язык», например "intro.0.ru".
 */
import { soundOn, soundSettings } from "../kingdomSound";
import type { Lang } from "./types";

export const VOICE: Partial<Record<string, string>> = {};

export const voiceId = (tutorial: string, step: number, lang: Lang) => `${tutorial}.${step}.${lang}`;

/** Проигрывает реплику, если она есть; возвращает функцию остановки. */
export function playLine(id: string): () => void {
  const src = VOICE[id];
  if (!src || !soundOn()) return () => {};
  const audio = new Audio(src);
  audio.volume = soundSettings().master * soundSettings().effects;
  void audio.play().catch(() => {});
  return () => audio.pause();
}
