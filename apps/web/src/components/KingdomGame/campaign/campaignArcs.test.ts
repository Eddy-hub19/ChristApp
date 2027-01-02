import { describe, expect, it } from "vitest";
import { CAMPAIGN_DONE, CHAPTERS } from "../kingdomMap";
import { visibleArcs, arcChapters, arcDoneCount, arcOf, arcState, arcsDone, arcsTotal, currentArc, subLabel, subsDone, subsTotal } from "./campaignArcs";

/** Тесты блока 1: арки второго блока проверяются отдельно (block2.test.ts). */
const ARCS = visibleArcs(30);
import { arcRouteSegments, routeSegments } from "./campaignRoute";
import { MAP_NODES } from "./campaignConfig";
import ru from "../../../../messages/ru.json";
import en from "../../../../messages/en.json";
import ua from "../../../../messages/ua.json";

describe("большие главы", () => {
  it("покрывают главы 1..N подряд, без пропусков и пересечений", () => {
    let next = 1;
    for (const a of ARCS) {
      expect(a.from).toBe(next);
      expect(a.to).toBeGreaterThanOrEqual(a.from);
      expect(a.anchor).toBeGreaterThanOrEqual(a.from);
      expect(a.anchor).toBeLessThanOrEqual(a.to);
      next = a.to + 1;
    }
    expect(next - 1).toBe(CHAPTERS.length);
    for (let c = 1; c <= CHAPTERS.length; c++) expect(arcOf(c)).toBeDefined();
  });

  it("состояние и счётчик считаются от текущей главы, сами главы не меняются", () => {
    const a = ARCS[4]; // 16..18
    expect(arcState(a, 15)).toBe("locked");
    expect(arcState(a, 16)).toBe("current");
    expect(arcState(a, 18)).toBe("current");
    expect(arcState(a, 19)).toBe("done");
    expect(arcDoneCount(a, 15)).toBe(0);
    expect(arcDoneCount(a, 17)).toBe(1);
    expect(arcDoneCount(a, 19)).toBe(3);
    expect(arcChapters(a)).toEqual([16, 17, 18]);
  });

  it("30/30: все большие главы пройдены", () => {
    for (const a of ARCS) {
      expect(arcState(a, CAMPAIGN_DONE)).toBe("done");
      expect(arcDoneCount(a, CAMPAIGN_DONE)).toBe(a.to - a.from + 1);
    }
    expect(currentArc(CAMPAIGN_DONE).n).toBe(ARCS.length);
  });

  it("тексты есть на русском, украинском и английском", () => {
    for (const m of [ru, en, ua]) {
      const arcs = (m as unknown as { kingdom: { chapters: { arcs: Record<string, { title: string; desc: string }> } } }).kingdom.chapters.arcs;
      for (const a of ARCS) {
        expect(arcs[a.n]?.title).toBeTruthy();
        expect(arcs[a.n]?.desc).toBeTruthy();
      }
    }
  });

  it("сохранения на любом этапе (1..30/30): счётчики согласованы, внутренние номера глав не меняются", () => {
    for (let cur = 1; cur <= CAMPAIGN_DONE; cur++) {
      const states = ARCS.map((a) => arcState(a, cur));
      expect(states.filter((x) => x === "current").length).toBe(cur >= CAMPAIGN_DONE ? 0 : 1);
      // порядок: сначала пройденные, затем одна текущая, затем закрытые
      expect(`${states.join(",")},`).toMatch(/^(done,)*(current,)?(locked,)*$/);
      expect(ARCS.reduce((n, a) => n + arcDoneCount(a, cur), 0)).toBe(subsDone(cur));
      expect(arcsDone(cur)).toBe(states.filter((x) => x === "done").length);
    }
    expect(subsDone(CAMPAIGN_DONE)).toBe(subsTotal());
    expect(subsTotal()).toBe(CHAPTERS.length);
    expect(arcsDone(CAMPAIGN_DONE)).toBe(arcsTotal());
  });

  it("нумерация подглав: 1.1, 1.2, ... и уникальна", () => {
    expect(subLabel(1)).toBe("1.1");
    expect(subLabel(4)).toBe("1.4");
    expect(subLabel(5)).toBe("2.1");
    expect(subLabel(28)).toBe("9.1");
    expect(subLabel(30)).toBe("10.2");
    const all = CHAPTERS.map((c) => subLabel(c.id));
    expect(new Set(all).size).toBe(all.length);
  });

  it("маршрут на карте: по дороге между соседними большими главами, игровой маршрут не тронут", () => {
    const segs = arcRouteSegments(visibleArcs());
    expect(segs.length).toBe(visibleArcs().length - 1);
    segs.forEach((seg, i) => {
      expect(seg.parts.length).toBeGreaterThan(0);
      expect(seg.from).toBe(ARCS[i].to);
      const first = seg.parts[0].pts[0];
      const n = MAP_NODES[ARCS[i].anchor - 1];
      expect(Math.hypot(first.x - n.x, first.y - n.y)).toBeLessThan(260);
    });
    expect(routeSegments().length).toBe(CHAPTERS.length - 1);
  });
});
