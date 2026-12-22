/**
 * Клиентская часть протокола дельт «кто в сети» (бэкенд: apps/backend/src/chat/online-delta.ts).
 * Полный снимок `globalOnlineIds { ids, seq }` задаёт базу; дельта `{ seq, added, removed }` применяется только
 * если `seq === база + 1`. Пропуск (seq больше ожидаемого) -> база сбрасывается, нужен новый полный снимок.
 */
export type OnlineState = { ids: Set<string>; seq: number | null };
export type OnlineDeltaPayload = { seq?: unknown; added?: unknown; removed?: unknown };

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

export function applySnapshot(payload: { ids?: unknown; seq?: unknown } | undefined): OnlineState {
  return {
    ids: new Set(strings(payload?.ids)),
    // старый сервер seq не присылает: тогда дельты не ожидаются
    seq: typeof payload?.seq === "number" ? payload.seq : null,
  };
}

export function applyDelta(
  state: OnlineState,
  payload: OnlineDeltaPayload | undefined,
): { state: OnlineState; resync: boolean } {
  const seq = typeof payload?.seq === "number" ? payload.seq : null;
  if (seq === null || state.seq === null) return { state, resync: false }; // нет базы — ждём снимок
  if (seq <= state.seq) return { state, resync: false }; // дубль/устаревшая
  if (seq !== state.seq + 1) return { state: { ids: state.ids, seq: null }, resync: true };
  const ids = new Set(state.ids);
  for (const id of strings(payload?.added)) ids.add(id);
  for (const id of strings(payload?.removed)) ids.delete(id);
  return { state: { ids, seq }, resync: false };
}
