// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ getAuthToken: () => "tok" }));
vi.mock("@/lib/apiBase", () => ({ getHttpApiBase: () => "http://api" }));

describe("clearServerViewState", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
  });

  it("несколько вызовов подряд для одного сокета дают один запрос", async () => {
    const { clearServerViewState } = await import("./viewStateBeacon");
    clearServerViewState("s1");
    clearServerViewState("s1");
    clearServerViewState("s1");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("другой сокет и повтор после паузы отправляются", async () => {
    const { clearServerViewState } = await import("./viewStateBeacon");
    clearServerViewState("s1");
    clearServerViewState("s2");
    vi.advanceTimersByTime(2500);
    clearServerViewState("s1");
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
