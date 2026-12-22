import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AFTER_FIRST_PAINT_DELAY_MS,
  isAfterFirstPaint,
  resetAfterFirstPaintForTests,
  subscribeAfterFirstPaint,
} from "./useAfterFirstPaint";

describe("useAfterFirstPaint", () => {
  let loadHandler: (() => void) | null;
  beforeEach(() => {
    vi.useFakeTimers();
    resetAfterFirstPaintForTests();
    loadHandler = null;
    vi.stubGlobal("document", { readyState: "loading" });
    vi.stubGlobal("window", {
      addEventListener: (_: string, cb: () => void) => {
        loadHandler = cb;
      },
      requestIdleCallback: (cb: () => void) => setTimeout(cb, 10),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("false до load, true через простой + задержку, подписчики уведомляются один раз", () => {
    const cb = vi.fn();
    subscribeAfterFirstPaint(cb);
    expect(isAfterFirstPaint()).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(isAfterFirstPaint()).toBe(false); // страница ещё не загружена
    loadHandler?.();
    vi.advanceTimersByTime(AFTER_FIRST_PAINT_DELAY_MS - 1);
    expect(isAfterFirstPaint()).toBe(false);
    vi.advanceTimersByTime(20);
    expect(isAfterFirstPaint()).toBe(true);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("если страница уже загружена, ждёт только простой + задержку", () => {
    vi.stubGlobal("document", { readyState: "complete" });
    subscribeAfterFirstPaint(() => {});
    vi.advanceTimersByTime(AFTER_FIRST_PAINT_DELAY_MS + 20);
    expect(isAfterFirstPaint()).toBe(true);
  });
});
