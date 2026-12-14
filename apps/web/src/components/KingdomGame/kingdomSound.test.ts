import { beforeEach, describe, expect, it, vi } from "vitest";

describe("kingdomSound", () => {
  beforeEach(() => {
    vi.resetModules();
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  });

  it("по умолчанию звук включён, выбор сохраняется и читается заново", async () => {
    const a = await import("./kingdomSound");
    expect(a.soundOn()).toBe(true);
    a.setSoundOn(false);
    vi.resetModules();
    const b = await import("./kingdomSound");
    expect(b.soundOn()).toBe(false);
  });

  it("без AudioContext (SSR/тесты) воспроизведение молча пропускается", async () => {
    const a = await import("./kingdomSound");
    expect(() => a.playSfx("chop")).not.toThrow();
    expect(() => a.unlockSound()).not.toThrow();
  });
});
