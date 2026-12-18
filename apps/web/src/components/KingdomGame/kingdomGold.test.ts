import { describe, expect, it } from "vitest";
import * as srv from "../../../../backend/src/kingdom/kingdom.config";
import * as srvMap from "../../../../backend/src/kingdom/kingdom.map";
import { GOLD, GOLD_MAX_SPOTS, GOLD_SPOTS, LANDINGS, MINE_ENTRANCE, MOUNTAIN, SITES, SMELTER, SMELTER_SITE, STORE_BUILT, STORE_CATEGORY, STORE_RES, TERRITORIES, goldSpots, maxLevelOf, siteCostCodes, SOLID_RADIUS } from "./kingdomMap";
import * as map from "./kingdomMap";
import { KingdomWorld, type WelcomeMsg } from "./kingdomWorld";

const welcome = (over: Partial<WelcomeMsg> = {}): WelcomeMsg => ({
  v: 1, seed: 12345, world: 1600, tickHz: 10, you: 0, chapter: 27, cap: 12, speed: 120, code: "ABC234",
  players: [{ i: 0, name: "A", skin: 0, online: true }],
  nodes: [], sites: [], snap: [[0, 860, 1285, 0, 0, 1, "", 0]], wolves: [], ...over,
});

describe("Mountain island, gold and smelter: mirrors of the server", () => {
  it("constants match", () => {
    expect(MOUNTAIN).toEqual(srv.MOUNTAIN);
    expect(MINE_ENTRANCE).toEqual(srv.MINE_ENTRANCE);
    expect(GOLD).toEqual(srv.GOLD);
    expect(GOLD_SPOTS).toEqual(srv.GOLD_SPOTS);
    expect(goldSpots()).toEqual(srv.goldSpots());
    expect(GOLD_MAX_SPOTS).toBe(srv.GOLD_MAX_SPOTS);
    expect(SMELTER).toEqual(srv.SMELTER);
    expect(GOLD_SPOTS.length).toBeLessThanOrEqual(GOLD_MAX_SPOTS);
  });

  it("smelter site 20, resources and territory 10 are mirrored", () => {
    expect(SMELTER_SITE).toBe(srv.SMELTER_SITE);
    expect(SITES.length).toBe(srv.SITES.length);
    const a = SITES[SMELTER_SITE];
    const b = srv.SITES[srv.SMELTER_SITE];
    expect([a.type, a.x, a.y, a.chapter, a.territory]).toEqual([b.type, b.x, b.y, b.chapter, b.territory]);
    expect(siteCostCodes(a, false)).toEqual(srv.siteCostCodes(b));
    expect(siteCostCodes(a, true)).toEqual([["w", 108], ["s", 150], ["i", 48]]);
    expect(maxLevelOf("smelter")).toBe(srv.maxLevelOf("smelter"));
    expect(SOLID_RADIUS.smelter).toBe(srv.SOLID_RADIUS.smelter);
    expect(STORE_BUILT).toEqual(srv.STORE_BUILT);
    for (const c of ["G", "B"] as const) {
      expect(STORE_RES.find((r) => r.code === c)?.chapter).toBe(srv.STORE_RES[c].unlockChapter);
      expect(STORE_CATEGORY[c]).toBe("metal");
      expect(srv.STORE_CATEGORY[c]).toBe("metal");
    }
    expect(TERRITORIES.map((t) => [t.id, t.chapter, t.rect])).toEqual(srv.TERRITORIES.map((t) => [t.id, t.chapter, t.rect]));
    expect(TERRITORIES[MOUNTAIN.territory].bridge).toBeUndefined();
    expect(LANDINGS).toEqual(srv.LANDINGS);
  });

  it("geometry at chapter 27 equals the server's", () => {
    for (const ch of [26, 27]) {
      expect(map.riverRects(ch)).toEqual(srvMap.riverRects(ch));
      expect(map.walkRects(ch)).toEqual(srvMap.walkRects(ch));
      expect(map.openLandings(ch).map((l) => l.id)).toEqual(srvMap.openLandings(ch).map((l) => l.id));
    }
    expect(map.openLandings(27).some((l) => l.id === MOUNTAIN.territory)).toBe(true);
    const l = LANDINGS.find((x) => x.territory === MOUNTAIN.territory)!;
    expect(map.landingGeom(l)).toEqual(srvMap.landingGeom(l));
    for (const [x, y] of [[2820, 2000], [2820, 2500], [3500, 2000], [100, 100]])
      expect(map.airOk(27, map.walkRects(27), x, y)).toBe(srvMap.airOk(27, srvMap.walkRects(27), x, y));
  });
});

describe("KingdomWorld: gold and smelter state", () => {
  it("welcome restores stock, flag and queue; garbage is clamped", () => {
    const w = new KingdomWorld(welcome({ gold: [[2, 90_000], [4, 0]], mo: 1, smelt: [3, 4000, 2] }), 0);
    expect(w.goldLeft(0)).toBe(2);
    expect(w.goldLeft(1)).toBe(4);
    expect(w.mineOpen).toBe(true);
    expect(w.smelt).toMatchObject({ q: 3, p: 4000, d: 2 });
    const bad = new KingdomWorld(welcome({ gold: [[99, -5], [-3, "x"] as unknown as number[]], smelt: [-1, "x", NaN] as unknown as number[] }), 0);
    expect(bad.goldLeft(0)).toBe(GOLD_SPOTS[0].cap);
    expect(bad.goldLeft(1)).toBe(0);
    expect(bad.smelt).toMatchObject({ q: 0, p: 0, d: 0 });
    const old = new KingdomWorld(welcome(), 0);
    expect(old.mineOpen).toBe(false);
    expect(old.goldRes).toEqual(GOLD_SPOTS.map((s) => s.cap));
  });

  it("Au updates stock and plays the ping; Mo toggles the mine; Sm updates the queue and plays on a new ingot", () => {
    const w = new KingdomWorld(welcome({ sites: [{ id: SMELTER_SITE, have: {}, built: true }] }), 0);
    const sfx: string[] = [];
    w.onMountainSfx = (n) => sfx.push(n);
    w.applySnapshot({ t: 1, p: [[0, 860, 1285, 0, 0, 1, "", 0]], w: [], e: [["Au", 0, 0, 3, 240000], ["Mo", 1], ["Sm", 2, 500, 1]] }, 100);
    expect(w.goldLeft(0)).toBe(3);
    expect(w.mineOpen).toBe(true);
    expect(w.smelt).toMatchObject({ q: 2, d: 1 });
    expect(sfx).toEqual(["goldPing", "smeltDone"]);
    w.applySnapshot({ t: 2, p: [[0, 860, 1285, 0, 0, 1, "", 0]], w: [], e: [["Au", -1, 0, 4, 0], ["Mo", 0], ["Au", 0, 999, 1, 1], ["Sm", 1, 100, 1]] }, 200);
    expect(w.goldLeft(0)).toBe(4);
    expect(w.mineOpen).toBe(false);
    expect(sfx).toEqual(["goldPing", "smeltDone"]);
  });

  it("smelter progress extrapolates and stops when idle, full or unbuilt", () => {
    const built = [{ id: SMELTER_SITE, have: {}, built: true }];
    const w = new KingdomWorld(welcome({ sites: built, smelt: [2, 1000, 0] }), 0);
    expect(w.smeltProgress(0)).toBe(1000);
    expect(w.smeltProgress(5000)).toBe(6000);
    expect(w.smeltProgress(99_000)).toBe(SMELTER.ms);
    expect(w.smelting()).toBe(true);
    expect(new KingdomWorld(welcome({ sites: built, smelt: [0, 0, 0] }), 0).smeltProgress(10)).toBeNull();
    const full = new KingdomWorld(welcome({ sites: built, smelt: [2, 100, SMELTER.readyMax] }), 0);
    expect(full.smelting()).toBe(false);
    expect(full.smeltProgress(9000)).toBe(100);
    expect(new KingdomWorld(welcome({ smelt: [2, 0, 0] }), 0).smelting()).toBe(false);
  });

  it("gold deposits are active from chapter 27; mine deposits only when the mine is open", () => {
    expect(new KingdomWorld(welcome({ chapter: 26 }), 0).goldActive(0)).toBe(false);
    const w = new KingdomWorld(welcome(), 0);
    expect(w.goldActive(0)).toBe(true);
    expect(w.goldActive(999)).toBe(false);
  });

  it("stats carry gold and ingot counters", () => {
    const a = new Array(30).fill(0);
    const w = new KingdomWorld(welcome({ stats: [...a, 7, 3] }), 0);
    expect([w.stats.gold, w.stats.ingot]).toEqual([7, 3]);
  });
});
