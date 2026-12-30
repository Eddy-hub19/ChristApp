import { useSyncExternalStore } from "react";

const KEY = "christapp:sheep-player:collapsed";
const EVENT = "christapp:sheep-player:collapsed";
let fallback = false;

function read() {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return fallback; // приватный режим: помним до перезагрузки
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** «Только овечка»: плеер свёрнут в круглый значок. Выбор общий для чата и полоски над навбаром. */
export function useSheepOnly(): [boolean, (value: boolean) => void] {
  const value = useSyncExternalStore(subscribe, read, () => false);
  const set = (next: boolean) => {
    fallback = next;
    try {
      window.localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      /* не критично */
    }
    window.dispatchEvent(new Event(EVENT));
  };
  return [value, set];
}
