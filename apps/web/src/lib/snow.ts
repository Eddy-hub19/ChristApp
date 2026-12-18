import { useSyncExternalStore } from "react";

/** Экраны входа и регистрации: снега там нет (всё остальное в приложении - со снегом, как раньше). */
export const NO_SNOW_PATHS: ReadonlySet<string> = new Set(["/", "/register", "/choose-nickname", "/offline"]);

/** Игровые страницы (/games и вложенные): там снега нет, компонент размонтируется и Fluri останавливает анимацию (`destroy`). */
export function isGamePath(pathname: string | null | undefined): boolean {
  return !!pathname && /^\/games(\/|$)/.test(pathname);
}

/** Рисуется ли снег на этом пути (usePathname из @/i18n/navigation: без префикса локали). При выходе из игры эффект монтируется снова. */
export function snowAllowedOnPath(pathname: string | null | undefined): boolean {
  return !!pathname && !NO_SNOW_PATHS.has(pathname.replace(/\/+$/, "") || "/") && !isGamePath(pathname) && !/^\/admin(\/|$)/.test(pathname);
}

/**
 * Настройки Fluri: вид прежний (gentle-snow, осадка на элементах), но дешевле: меньше частиц на телефонах и слабых
 * устройствах, DPR холста не выше 1.5, потолок числа отслеживаемых поверхностей ниже, не следим за мутациями DOM.
 */
export function fluriOptions(env: { width: number; cores: number; memory: number }) {
  const weak = env.cores <= 4 || env.memory <= 4;
  const particleCount = env.width < 600 ? (weak ? 90 : 110) : weak ? 120 : 150;
  return {
    preset: "gentle-snow",
    snow: { gravity: 85, particleCount, intensity: 0.25 },
    dom: { maxSurfaces: 48, observeMutations: false },
    performance: { adaptive: true, maxFPS: 60, preferredQuality: "auto", maxDPR: 1.5 },
  } as const;
}

/** Снег: включён по умолчанию, выбор хранится в этом браузере. */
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
