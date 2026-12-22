/**
 * Опрос, который не работает в скрытой вкладке: `tick` вызывается сразу, затем по таймеру только пока
 * вкладка видима, и ещё раз сразу при возврате на вкладку (данные не «застывают»).
 * Возвращает функцию остановки.
 */
export function startVisiblePolling(tick: () => void, intervalMs: number): () => void {
  if (typeof document === "undefined") return () => undefined;
  let timer: ReturnType<typeof setInterval> | null = null;

  const start = () => {
    if (timer === null) timer = setInterval(tick, intervalMs);
  };
  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
  const onVisibility = () => {
    if (document.visibilityState === "visible") {
      tick();
      start();
    } else {
      stop();
    }
  };

  if (document.visibilityState === "visible") {
    tick();
    start();
  }
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    stop();
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
