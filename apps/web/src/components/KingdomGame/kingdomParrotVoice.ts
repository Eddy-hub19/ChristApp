/** Голос попугая: синтез речи самого устройства (без сетевых и платных сервисов), высокий и торопливый. */
import { soundSettings } from "./kingdomSound";

const LANG: Record<string, string> = { ru: "ru-RU", ua: "uk-UA", uk: "uk-UA", en: "en-US" };

export function speakParrot(text: string, locale: string) {
  const s = soundSettings();
  const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
  if (!synth || s.muted || !s.parrot) return;
  const lang = LANG[locale] ?? "en-US";
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang.replace("_", "-").startsWith(lang.slice(0, 2)));
  // голоса нужного языка нет - остаются субтитры, чужим акцентом не читаем
  if (voices.length && !voice) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  if (voice) u.voice = voice;
  u.pitch = 1.8;
  u.rate = 1.12;
  u.volume = Math.max(0, Math.min(1, s.master * s.effects));
  synth.cancel();
  synth.speak(u);
}

export function hushParrot() {
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}
