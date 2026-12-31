"use client";

import { useSyncExternalStore } from "react";
import type { InputMode } from "../gamepad/manager";
import { useInputMode } from "../gamepad/useKingdomPad";
import { controlPrefs, subscribeControls, type ControlPrefs } from "./config";

export function useControlPrefs(): ControlPrefs {
  return useSyncExternalStore(subscribeControls, controlPrefs, controlPrefs);
}

/** Для какого устройства показывать подсказки и настройки: то, которым управляют сейчас. */
export const useHintDevice = (): InputMode => useInputMode();
