/**
 * Единое клиентское хранилище присутствия: кто в сети и когда ушедшие были в последний раз.
 * Наполняется одним общим сокетом (PresenceSocket): снимок `globalOnlineIds` при подключении, дальше дельты.
 * Компоненты подписываются хуками; `useIsOnline` / `useLiveLastSeen` перерисовывают только того, чей статус изменился.
 */
import { useSyncExternalStore } from "react";
import { applyDelta, applySnapshot, type OnlineState } from "@/lib/onlineDelta";
import { laterIso } from "@/lib/memberActivity";

type StoreSocket = {
  on: (event: string, listener: (payload?: never) => void) => unknown;
  off: (event: string, listener: (payload?: never) => void) => unknown;
  emit: (event: string) => unknown;
};

const EMPTY_IDS: ReadonlySet<string> = new Set();
const EMPTY_SEEN: ReadonlyMap<string, string> = new Map();

let state: OnlineState = { ids: new Set(), seq: null };
let ids: ReadonlySet<string> = EMPTY_IDS;
let lastSeen: ReadonlyMap<string, string> = EMPTY_SEEN;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

function sameIds(a: ReadonlySet<string>, b: ReadonlySet<string>) {
  if (a.size !== b.size) return false;
  for (const id of a) if (!b.has(id)) return false;
  return true;
}

function setIds(next: ReadonlySet<string>) {
  if (sameIds(ids, next)) return false;
  ids = next;
  return true;
}

function addSeen(seen: unknown) {
  if (!seen || typeof seen !== "object") return false;
  const entries = Object.entries(seen as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string");
  if (!entries.length) return false;
  const next = new Map(lastSeen);
  for (const [id, iso] of entries) next.set(id, iso);
  lastSeen = next;
  return true;
}

export function attachPresenceStore(socket: StoreSocket): () => void {
  const onSnapshot = (payload?: { ids?: unknown; seq?: unknown }) => {
    state = applySnapshot(payload);
    if (setIds(state.ids)) notify();
  };
  const onDelta = (payload?: { seq?: unknown; added?: unknown; removed?: unknown; seen?: unknown }) => {
    const result = applyDelta(state, payload);
    const applied = result.state !== state && !result.resync;
    state = result.state;
    if (result.resync) {
      socket.emit("getOnlineUsers"); // пропущена дельта - просим полный снимок
      return;
    }
    if (!applied) return;
    const seenChanged = addSeen(payload?.seen);
    if (setIds(state.ids) || seenChanged) notify();
  };
  // связи нет - кто в сети неизвестно; новый снимок придёт при переподключении
  const onDisconnect = () => {
    state = { ids: new Set(), seq: null };
    if (setIds(EMPTY_IDS)) notify();
  };
  socket.on("globalOnlineIds", onSnapshot);
  socket.on("globalOnlineDelta", onDelta);
  socket.on("disconnect", onDisconnect);
  return () => {
    socket.off("globalOnlineIds", onSnapshot);
    socket.off("globalOnlineDelta", onDelta);
    socket.off("disconnect", onDisconnect);
    onDisconnect();
  };
}

/** Выход из аккаунта: чужие данные не должны достаться следующему пользователю вкладки. */
export function resetPresenceStore() {
  state = { ids: new Set(), seq: null };
  ids = EMPTY_IDS;
  lastSeen = EMPTY_SEEN;
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOnlineIds(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, () => ids, () => EMPTY_IDS);
}

export function useLastSeenMap(): ReadonlyMap<string, string> {
  return useSyncExternalStore(subscribe, () => lastSeen, () => EMPTY_SEEN);
}

export function useIsOnline(userId: string | null | undefined): boolean {
  return useSyncExternalStore(subscribe, () => Boolean(userId) && ids.has(userId as string), () => false);
}

/** Самое свежее «был(а) в сети»: из живых событий или из загруженного профиля. */
export function useLiveLastSeen(userId: string, fallback?: string | null): string | null {
  const live = useSyncExternalStore(subscribe, () => lastSeen.get(userId) ?? null, () => null);
  return laterIso(fallback, live) ?? null;
}
