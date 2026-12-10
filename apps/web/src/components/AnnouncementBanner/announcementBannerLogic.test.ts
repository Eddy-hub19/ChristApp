import { describe, expect, it } from "vitest";
import { DISMISSED_KEY, actionKind, cleanTitle, internalHref, readDismissed, shouldShow, writeDismissed } from "./announcementBannerLogic";

const a = { id: "a1", text: "t", expiresAt: "2030-01-01" };

describe("announcementBannerLogic", () => {
  it("закрытое объявление не показывается, новое показывается", () => {
    expect(shouldShow(a, null)).toBe(true);
    expect(shouldShow(a, "a1")).toBe(false);
    expect(shouldShow({ ...a, id: "a2" }, "a1")).toBe(true);
    expect(shouldShow(null, null)).toBe(false);
  });

  it("закрытие запоминается в хранилище по id", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(readDismissed(storage)).toBeNull();
    writeDismissed(storage, "a1");
    expect(store.get(DISMISSED_KEY)).toBe("a1");
    expect(readDismissed(storage)).toBe("a1");
    expect(readDismissed(null)).toBeNull();
  });

  it("недоступное хранилище не роняет плашку", () => {
    const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
    expect(readDismissed(broken)).toBeNull();
    expect(() => writeDismissed(broken, "a1")).not.toThrow();
  });

  it("ссылка кнопки только внутренняя", () => {
    expect(internalHref("/games/flock")).toBe("/games/flock");
    expect(internalHref(null)).toBeNull();
    expect(internalHref("")).toBeNull();
    for (const bad of ["https://x.com", "//x.com", "javascript:alert(1)", "bible"]) expect(internalHref(bad)).toBeNull();
  });

  it("подпись кнопки: игры - «Играть», остальное - «Открыть»", () => {
    expect(actionKind("/games/flock")).toBe("play");
    expect(actionKind("/bible")).toBe("open");
  });

  it("пустой заголовок считается отсутствующим", () => {
    expect(cleanTitle(undefined)).toBeNull();
    expect(cleanTitle("  ")).toBeNull();
    expect(cleanTitle(" Привет ")).toBe("Привет");
  });
});

describe("вёрстка", () => {
  it("плашка стоит в потоке страницы, а не поверх шапки", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const css = readFileSync(join(__dirname, "AnnouncementBanner.module.scss"), "utf8");
    expect(css).not.toMatch(/position:\s*(fixed|sticky)/);
    expect(css).not.toContain("backdrop-filter");
  });
});
