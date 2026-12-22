// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startVisiblePolling } from "./visiblePolling";

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("startVisiblePolling", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility("visible");
  });
  afterEach(() => vi.useRealTimers());

  it("тикает сразу и по интервалу, пока вкладка видима", () => {
    const tick = vi.fn();
    const stop = startVisiblePolling(tick, 1000);
    expect(tick).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3000);
    expect(tick).toHaveBeenCalledTimes(4);
    stop();
  });

  it("в скрытой вкладке запросов нет, при возврате — один сразу и дальше по интервалу", () => {
    const tick = vi.fn();
    const stop = startVisiblePolling(tick, 1000);
    tick.mockClear();
    setVisibility("hidden");
    vi.advanceTimersByTime(60_000);
    expect(tick).not.toHaveBeenCalled();
    setVisibility("visible");
    expect(tick).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(tick).toHaveBeenCalledTimes(3);
    stop();
  });

  it("после остановки ничего не происходит", () => {
    const tick = vi.fn();
    const stop = startVisiblePolling(tick, 1000);
    stop();
    tick.mockClear();
    vi.advanceTimersByTime(5000);
    setVisibility("hidden");
    setVisibility("visible");
    expect(tick).not.toHaveBeenCalled();
  });
});
