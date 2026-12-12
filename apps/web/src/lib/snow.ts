import { useSyncExternalStore } from "react";

/** Снег по всему приложению: включён по умолчанию, выбор хранится в этом браузере. */
export const SNOW_STORAGE_KEY = "christapp:snow";
const EVENT = "christapp:snow-change";

function read(): boolean {
  try {
    return window.localStorage.getItem(SNOW_STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setSnowEnabled(on: boolean) {
  try {
    window.localStorage.setItem(SNOW_STORAGE_KEY, on ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

/** На сервере и при гидрации снега нет (false), дальше значение из localStorage. */
export function useSnowEnabled(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}

/** Экраны входа и регистрации: снега там нет. */
const NO_SNOW_PATHS = new Set(["/", "/register", "/choose-nickname", "/offline"]);

/**
 * «Отара» перерисовывает полноэкранный канвас каждый кадр. Снегопад Fluri поверх него - второй полноэкранный слой
 * плюс сканирование DOM (elementsFromPoint, геометрия) в основном потоке: по замеру это удваивало занятость главного потока
 * (20,6% → 10,9% при CPU x6) и отнимало кадры при программной растеризации (16 → 20 FPS). У игры свой снег на снежных картах.
 */
export function snowDisabledOnPath(pathname: string | null | undefined): boolean {
  const p = (pathname ?? "").replace(/\/+$/, "") || "/";
  return NO_SNOW_PATHS.has(p) || p === "/games/flock" || p.startsWith("/games/flock/");
}
