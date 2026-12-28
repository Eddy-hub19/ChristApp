"use client";

import { useSyncExternalStore } from "react";
import type { InputMode } from "../gamepad/manager";
import { useInputMode } from "../gamepad/useKingdomPad";
import { controlPrefs, subscribeControls, type ControlPrefs } from "./config";

export function useControlPrefs(): ControlPrefs {
  return useSyncExternalStore(subscribeControls, controlPrefs, controlPrefs);
}

/** Для какого устройства показывать подсказки: выбранного вручную или последнего использованного. */
export function useHintDevice(): InputMode {
  const mode = useInputMode();
  const { device } = useControlPrefs();
  return device === "auto" ? mode : device;
}
