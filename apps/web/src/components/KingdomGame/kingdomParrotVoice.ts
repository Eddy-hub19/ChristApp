/** Голос попугая: синтез речи самого устройства (без сетевых и платных сервисов), высокий и торопливый. */
import { soundSettings } from "./kingdomSound";

const LANG: Record<string, string> = { ru: "ru-RU", ua: "uk-UA", uk: "uk-UA", en: "en-US" };

let unlocked = false;
/** iOS и часть браузеров молчат, пока речь хоть раз не запущена прямо из касания: делаем это беззвучно. */
export function unlockParrotVoice() {
  const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
  if (unlocked || !synth) return;
  unlocked = true;
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  synth.speak(u);
}

/** `queue` - не перебивать то, что уже звучит (реплика попугая напарника). */
export function speakParrot(text: string, locale: string, queue = false) {
  const s = soundSettings();
  const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
  if (!synth || s.muted || !s.master || !s.parrot) return;
  const lang = LANG[locale] ?? "en-US";
  const voices = synth.getVoices();
  const find = (prefix: string) => voices.find((v) => v.lang.replace("_", "-").startsWith(prefix));
  // украинского голоса на устройстве часто нет: читает русский, иначе попугай молчит
  const voice = find(lang.slice(0, 2)) ?? (lang === "uk-UA" ? find("ru") : undefined);
  // подходящего голоса нет - остаются субтитры и крик
  if (voices.length && !voice) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang ?? lang;
  if (voice) u.voice = voice;
  u.pitch = 1.8;
  u.rate = 1.12;
  u.volume = Math.max(0, Math.min(1, s.master * s.effects));
  // cancel() на пустой очереди в части браузеров глотает следующую фразу
  if (!queue && (synth.speaking || synth.pending)) synth.cancel();
  synth.resume();
  synth.speak(u);
}

export function hushParrot() {
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}
