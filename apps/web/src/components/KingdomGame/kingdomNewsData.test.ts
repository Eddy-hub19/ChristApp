import { describe, expect, it } from "vitest";
import { ADVANCED_NEWS, KINGDOM_NEWS, latestNews, pendingNews } from "./kingdomNewsData";

describe("kingdom news", () => {
  it("показывает только версии новее просмотренной", () => {
    expect(pendingNews(0).length).toBe(KINGDOM_NEWS.length);
    expect(pendingNews(latestNews())).toEqual([]);
  });
  it("версии уникальны, тексты на всех языках короткие", () => {
    const v = KINGDOM_NEWS.map((e) => e.version);
    expect(new Set(v).size).toBe(v.length);
    for (const e of [...KINGDOM_NEWS, ...ADVANCED_NEWS]) for (const i of e.items) for (const l of ["ua", "ru", "en"] as const) {
      expect(i.text[l].length).toBeGreaterThan(0);
      expect(i.text[l].length).toBeLessThanOrEqual(45);
    }
  });
});
