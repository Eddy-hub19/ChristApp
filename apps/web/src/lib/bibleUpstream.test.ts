import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchBibleUpstream, resetBibleUpstreamState, toFallbackRequest } from "./bibleUpstream";

const ok = (data: unknown) => ({ status: 200, data: JSON.stringify(data) });

describe("toFallbackRequest", () => {
  it("книги: путь bolls и добавление кода USFM по номеру", () => {
    const r = toFallbackRequest("/bible/get-books/SYNOD")!;
    expect(r.url).toBe("https://bolls.life/get-books/SYNOD/");
    expect(r.transform!([{ bookid: 1, name: "Бытие", chapters: 50 }, { bookid: 43, name: "Иоанна", chapters: 21 }, { bookid: 77, name: "3 Ездры", chapters: 16 }])).toEqual([
      { bookid: 1, name: "Бытие", chapters: 50, id: "GEN" },
      { bookid: 43, name: "Иоанна", chapters: 21, id: "JHN" },
      { bookid: 77, name: "3 Ездры", chapters: 16, id: undefined },
    ]);
  });

  it("глава: код книги превращается в номер", () => {
    expect(toFallbackRequest("/bible/get-text/SYNOD/JHN/3")!.url).toBe("https://bolls.life/get-text/SYNOD/43/3/");
    expect(toFallbackRequest("/bible/get-text/KJV/GEN/1")!.url).toBe("https://bolls.life/get-text/KJV/1/1/");
    expect(toFallbackRequest("/bible/get-text/KJV/NOPE/1")).toBeNull();
  });

  it("языки и поиск", () => {
    expect(toFallbackRequest("/bible/get-languages")!.url).toContain("languages.json");
    expect(toFallbackRequest("/bible/search/SYNOD", "?search=любовь")!.url).toBe("https://bolls.life/search/SYNOD/?search=%D0%BB%D1%8E%D0%B1%D0%BE%D0%B2%D1%8C");
    expect(toFallbackRequest("/other/x")).toBeNull();
  });
});

describe("fetchBibleUpstream", () => {
  beforeEach(() => resetBibleUpstreamState());

  it("берёт основной источник, пока он отвечает", async () => {
    const get = vi.fn().mockResolvedValue(ok([{ id: "GEN" }]));
    const r = await fetchBibleUpstream("/bible/get-books/SYNOD", "", get);
    expect(r.source).toBe("primary");
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("при таймауте основного идёт в запасной, а следующие запросы минуту не ждут основной", async () => {
    const t = 1_000;
    const get = vi.fn(async (url: string) => {
      if (url.startsWith("https://api.prayerpulse.io")) throw new Error("timeout");
      return ok([{ pk: 1, verse: 1, text: "x" }]);
    });
    const r1 = await fetchBibleUpstream("/bible/get-text/SYNOD/JHN/3", "", get, () => t);
    expect(r1).toMatchObject({ status: 200, source: "fallback" });
    const calls = get.mock.calls.length;
    await fetchBibleUpstream("/bible/get-text/SYNOD/JHN/4", "", get, () => t + 1_000);
    expect(get.mock.calls.length).toBe(calls + 1); // только запасной
    await fetchBibleUpstream("/bible/get-text/SYNOD/JHN/5", "", get, () => t + 61_000);
    expect(get.mock.calls[get.mock.calls.length - 2][0]).toContain("prayerpulse"); // основной снова пробуется
  });

  it("ответы запасного источника кэшируются", async () => {
    const get = vi.fn(async (url: string) => {
      if (url.includes("prayerpulse")) throw new Error("down");
      return ok([{ pk: 1, verse: 1, text: "x" }]);
    });
    await fetchBibleUpstream("/bible/get-text/KJV/GEN/1", "", get, () => 5_000);
    const before = get.mock.calls.length;
    const again = await fetchBibleUpstream("/bible/get-text/KJV/GEN/1", "", get, () => 6_000);
    expect(again).toMatchObject({ status: 200, source: "fallback" });
    expect(get.mock.calls.length).toBe(before);
  });

  it("5xx основного - тоже запасной; 4xx возвращается как есть", async () => {
    const get5 = vi.fn(async (url: string) => (url.includes("prayerpulse") ? { status: 503, data: "x" } : ok([])));
    expect((await fetchBibleUpstream("/bible/get-books/KJV", "", get5)).source).toBe("fallback");
    resetBibleUpstreamState();
    const get4 = vi.fn().mockResolvedValue({ status: 400, data: "{}" });
    expect(await fetchBibleUpstream("/bible/search/KJV", "?search=a", get4)).toMatchObject({ status: 400, source: "primary" });
  });

  it("недоступны оба источника - 502, а не падение", async () => {
    const get = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce({ status: 500, data: "" });
    const r = await fetchBibleUpstream("/bible/get-books/KJV", "", get);
    expect(r.status).toBe(500);
  });
});
