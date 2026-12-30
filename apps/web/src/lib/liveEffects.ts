import { useSyncExternalStore } from "react";
import { getAuthSessionSnapshot, subscribeAuthSession } from "@/lib/authSession";

/** Живые эффекты поверх фона (VIP). Настройки живут только на устройстве: сервер в анимациях не участвует. */
export const LIVE_EFFECTS = ["snow", "stars", "fireflies", "fog", "rain", "aurora", "leaves", "petals", "sparks", "dust"] as const;
export type LiveEffectId = (typeof LIVE_EFFECTS)[number];

export interface EffectSettings {
  on: boolean;
  /** 20..100 - сколько частиц. */
  intensity: number;
  /** 50..200 %. */
  speed: number;
  /** 20..100 %. */
  opacity: number;
}
export type LiveEffectsState = Record<LiveEffectId, EffectSettings>;
export interface ActiveEffect extends Omit<EffectSettings, "on"> {
  id: LiveEffectId;
}

export const DEFAULT_EFFECT: EffectSettings = { on: false, intensity: 60, speed: 100, opacity: 80 };
const KEY = "christapp:liveFx";

const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

function parse(raw: string | null): LiveEffectsState {
  let saved: Partial<Record<string, Partial<EffectSettings>>> = {};
  try {
    saved = JSON.parse(raw || "{}") ?? {};
  } catch {
    /* битая запись - берём значения по умолчанию */
  }
  return Object.fromEntries(
    LIVE_EFFECTS.map((id) => {
      const s = saved[id];
      return [
        id,
        {
          on: s?.on === true,
          intensity: clamp(s?.intensity, 20, 100, DEFAULT_EFFECT.intensity),
          speed: clamp(s?.speed, 50, 200, DEFAULT_EFFECT.speed),
          opacity: clamp(s?.opacity, 20, 100, DEFAULT_EFFECT.opacity),
        },
      ];
    }),
  ) as LiveEffectsState;
}

const SERVER_STATE = parse(null);
let state: LiveEffectsState | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read(): LiveEffectsState {
  if (!state) {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(KEY);
    } catch {
      /* хранилище недоступно */
    }
    state = parse(raw);
  }
  return state;
}

function write(next: LiveEffectsState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* хранилище недоступно: настройки действуют до перезагрузки */
  }
  emit();
}

export const updateEffect = (id: LiveEffectId, patch: Partial<EffectSettings>) => write({ ...read(), [id]: { ...read()[id], ...patch } });
export const disableAllEffects = () =>
  write(Object.fromEntries(LIVE_EFFECTS.map((id) => [id, { ...read()[id], on: false }])) as LiveEffectsState);

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    state = null;
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
};

export const useLiveEffects = () => useSyncExternalStore(subscribe, read, () => SERVER_STATE);

export const useIsVip = () =>
  useSyncExternalStore(
    subscribeAuthSession,
    () => Boolean(getAuthSessionSnapshot().user?.isVip),
    () => false,
  );

export const activeEffects = (s: LiveEffectsState): ActiveEffect[] =>
  LIVE_EFFECTS.filter((id) => s[id].on).map((id) => ({ id, intensity: s[id].intensity, speed: s[id].speed, opacity: s[id].opacity }));

/** Пока открыт экран настроек, у него своя сцена: общую останавливаем, чтобы не считать эффекты дважды. */
let holds = 0;
export function holdGlobalStage(): () => void {
  holds += 1;
  emit();
  return () => {
    holds -= 1;
    emit();
  };
}
export const useGlobalStageHeld = () =>
  useSyncExternalStore(
    subscribe,
    () => holds > 0,
    () => false,
  );
