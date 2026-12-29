/**
 * Голос во вступлении. Чтобы озвучить кадр (в том числе реплики Старого Варнавы), положите запись в
 * public/kingdom/audio/voice/intro и впишите её в NARRATION под идентификатором кадра и языком.
 */
import { soundOn } from "../../kingdomSound";
import type { Lang } from "../types";
import type { BeatId } from "./script";

const DIR = "/kingdom/audio/voice/intro/";

export const NARRATION: Partial<Record<BeatId, Partial<Record<Lang, string>>>> = {
  sail: { ru: `${DIR}intro_01_ru.mp3`, ua: `${DIR}intro_01_uk.mp3`, en: `${DIR}intro_01_en.mp3` },
  land: { ru: `${DIR}intro_02_ru.mp3`, ua: `${DIR}intro_02_uk.mp3`, en: `${DIR}intro_02_en.mp3` },
};

/** Сколько ждать звука, который не идёт (сеть, формат, система), прежде чем листать без него, мс. */
export const STALL_MS = 4000;

/**
 * Один <audio> на всё вступление: мобильные браузеры разрешают звук конкретному элементу после касания,
 * поэтому следующую реплику он играет уже без нового жеста.
 */
export function createNarrator() {
  let audio: HTMLAudioElement | undefined;
  const loaded = new Map<string, string>();
  let stopCurrent = () => {};
  /** Идёт ли сейчас реплика: по ней анимация узнаёт свой прогресс. */
  let current: HTMLAudioElement | undefined;

  /** Скачивает записи заранее: iOS игнорирует preload у <audio>, поэтому через fetch. Возвращает отмену. */
  function preload(lang: Lang) {
    const abort = new AbortController();
    for (const files of Object.values(NARRATION)) {
      const src = files?.[lang];
      if (!src || loaded.has(src)) continue;
      fetch(src, { signal: abort.signal })
        .then((r) => (r.ok ? r.blob() : null))
        .then((blob) => {
          if (blob && !abort.signal.aborted) loaded.set(src, URL.createObjectURL(blob));
        })
        .catch(() => {}); // не скачалось - проиграем по обычному адресу
    }
    return () => {
      abort.abort();
      for (const url of loaded.values()) URL.revokeObjectURL(url);
      loaded.clear();
    };
  }

  /**
   * Играет реплику кадра. `speaking(true)` - кадр пока листать нельзя, `speaking(false)` - можно
   * (реплика кончилась или звука не будет). Нет записи или звук выключен - `speaking` не вызывается.
   * Возвращает остановку.
   */
  function play(id: BeatId, lang: Lang, speaking: (on: boolean) => void): () => void {
    stopCurrent();
    const src = NARRATION[id]?.[lang];
    if (!src || !soundOn()) return () => {};
    const el = (audio ??= new Audio());
    current = el;
    let live = true;
    let stall: ReturnType<typeof setTimeout> | undefined;

    const release = () => {
      clearTimeout(stall);
      speaking(false);
    };
    const watch = () => {
      clearTimeout(stall);
      stall = setTimeout(release, STALL_MS);
    };
    const start = () => {
      speaking(true);
      watch();
      el.play().catch((error: unknown) => {
        if (!live) return;
        // автозапуск запрещён - включим по первому касанию или клавише
        if ((error as { name?: string })?.name === "NotAllowedError") listen(true);
        release();
      });
    };
    const retry = () => {
      listen(false);
      start();
    };
    const listen = (on: boolean) => {
      for (const type of ["click", "keydown", "touchend"]) {
        if (on) window.addEventListener(type, retry, true);
        else window.removeEventListener(type, retry, true);
      }
    };
    const progress = () => {
      if (el.paused) return;
      speaking(true);
      watch();
    };
    // в свёрнутой вкладке реплика ждёт, а не договаривает в пустоту
    let held = false;
    const visibility = () => {
      if (document.hidden) {
        if (el.paused) return;
        held = true;
        clearTimeout(stall);
        el.pause();
      } else if (held) {
        held = false;
        start();
      }
    };
    const handlers = { timeupdate: progress, ended: release, error: release };
    for (const [type, fn] of Object.entries(handlers)) el.addEventListener(type, fn);
    document.addEventListener("visibilitychange", visibility);

    el.src = loaded.get(src) ?? src;
    el.volume = 1;
    start();

    const stop = () => {
      if (!live) return;
      live = false;
      clearTimeout(stall);
      listen(false);
      for (const [type, fn] of Object.entries(handlers)) el.removeEventListener(type, fn);
      document.removeEventListener("visibilitychange", visibility);
      el.pause();
      current = undefined;
    };
    stopCurrent = stop;
    return stop;
  }

  /** Доля сыгранной реплики 0..1; null - звук не идёт (выключен, нет записи, ещё грузится). */
  function progress(): number | null {
    if (!current || !(current.currentTime > 0) || !Number.isFinite(current.duration) || !(current.duration > 0)) return null;
    return Math.min(1, current.currentTime / current.duration);
  }

  return { preload, play, progress };
}
