"use client";

import { useLastSeenMap, useOnlineIds } from "@/lib/presenceStore";

/** Кто сейчас в сети и когда ушедшие были в последний раз - из единого хранилища присутствия (для списков людей). */
export function usePresenceOnline() {
  return { onlineIds: useOnlineIds(), lastSeenById: useLastSeenMap() };
}
