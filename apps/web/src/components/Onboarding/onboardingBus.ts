import { useSyncExternalStore } from "react";

/** Идёт ли плашка/тур: пока да, остальные всплывающие окна (что нового, уведомления) ждут. */
let busy = false;
const listeners = new Set<() => void>();

export function setOnboardingBusy(next: boolean) {
  if (busy === next) return;
  busy = next;
  for (const l of listeners) l();
}

export function useOnboardingBusy(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => busy,
    () => false,
  );
}

/** Показать подсказку по id (из игры, из настроек). Показывается, только если она ещё не закрыта (или force). */
export const ONBOARDING_HINT_EVENT = "christapp:onboarding:hint";
export const ONBOARDING_REPLAY_EVENT = "christapp:onboarding:replay";

export function requestOnboardingHint(id: string, force = false) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(ONBOARDING_HINT_EVENT, { detail: { id, force } }));
}

export function requestOnboardingReplay() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ONBOARDING_REPLAY_EVENT));
}
