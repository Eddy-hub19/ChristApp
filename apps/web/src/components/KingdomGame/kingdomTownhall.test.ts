import { describe, expect, it } from "vitest";
import * as srv from "../../../../backend/src/kingdom/kingdom.config";
import * as srvMap from "../../../../backend/src/kingdom/kingdom.map";
import * as srvIsle from "../../../../backend/src/kingdom/kingdom.island";
import { CAMPAIGN_DONE, CAMPAIGN_TOTAL, CHAPTERS, DIALOGS, DIALOG_MAX, SITES, SOLID_RADIUS, STORE_BUILT, TOWNHALL_CLEAR, TOWNHALL_SITE, generateMap, herbSpots, isFinale, isFoodCode, maxLevelOf, siteCostCodes } from "./kingdomMap";
import { KingdomWorld, type Note, type WelcomeMsg } from "./kingdomWorld";
import { TOWNHALL_TABS } from "./KingdomTownhall";

const welcome = (over: Partial<WelcomeMsg> = {}): WelcomeMsg => ({
  v: 1, seed: 12345, world: 1600, tickHz: 10, you: 0, chapter: 26, cap: 12, speed: 120, code: "ABC234",
  players: [{ i: 0, name: "A", skin: 0, online: true }],
  nodes: [], sites: [], snap: [[0, 860, 1285, 0, 0, 1, "", 0]], wolves: [], ...over,
});

describe("Great Town Hall: mirrors of the server", () => {
  it("site 19 matches the server definition", () => {
    const a = SITES[TOWNHALL_SITE];
    const b = srv.SITES[srv.TOWNHALL_SITE];
    expect(TOWNHALL_SITE).toBe(srv.TOWNHALL_SITE);
    expect(SITES.length).toBe(srv.SITES.length);
    expect([a.type, a.x, a.y, a.chapter, a.territory]).toEqual([b.type, b.x, b.y, b.chapter, b.territory]);
    expect(a.extra).toEqual(b.extra);
    expect(a.extra).toEqual({ l: 50 });
    expect(siteCostCodes(a, false)).toEqual(srv.siteCostCodes(b));
    expect(siteCostCodes(a, false)).toEqual([["w", 500], ["s", 350], ["i", 150], ["l", 50]]);
    expect(TOWNHALL_CLEAR).toBe(srv.TOWNHALL_CLEAR);
    expect(SOLID_RADIUS.townhall).toBe(srv.SOLID_RADIUS.townhall);
    expect(maxLevelOf("townhall")).toBe(srv.maxLevelOf("townhall"));
    expect(STORE_BUILT).toEqual(srv.STORE_BUILT);
  });

  it("solo prices are scaled like the server's", () => {
    const solo = siteCostCodes(SITES[TOWNHALL_SITE], true);
    expect(solo).toEqual([["w", 300], ["s", 210], ["i", 90], ["l", 30]]);
  });

  it("dialogs and food codes mirror the server", () => {
    expect(DIALOGS).toEqual(srv.DIALOGS);
    expect(DIALOG_MAX).toBe(srv.DIALOG_MAX);
    expect(DIALOGS.length).toBeLessThanOrEqual(DIALOG_MAX);
    for (const c of "wsifqHkpavltdgcrbomxyz".split("")) expect(isFoodCode(c)).toBe(srv.isFoodCode(c));
  });

  it("chapter 26 goals and rubies match", () => {
    expect(CHAPTERS[25]).toEqual(srv.CHAPTERS[25]);
    expect(CHAPTERS.length).toBe(srv.CHAPTERS.length);
    expect(CHAPTERS[25].rubies).toBeGreaterThan(CHAPTERS[24].rubies);
  });

  it("map clearing and herb spots equal the server's for several seeds", () => {
    for (const seed of [1, 99, 12345, 4242]) {
      const c = generateMap(seed);
      const s = srvMap.generateMap(seed);
      expect(c.nodes.map((n) => !!n.cleared)).toEqual(s.nodes.map((n) => !!n.cleared));
      expect(herbSpots(c.nodes)).toEqual(srvIsle.herbSpots(s.nodes));
    }
  });
});

describe("campaign end depends on the chapter list", () => {
  it("CAMPAIGN_DONE follows CHAPTERS.length; finale needs the full campaign", () => {
    expect(CAMPAIGN_DONE).toBe(CHAPTERS.length + 1);
    expect(CAMPAIGN_DONE).toBe(srv.CHAPTERS.length + 1);
    expect(isFinale()).toBe(CHAPTERS.length >= CAMPAIGN_TOTAL);
    expect(isFinale()).toBe(false);
  });
});

describe("town hall tabs", () => {
  it("diplomacy and trade are locked until chapter 28; overview and treasury open at 26", () => {
    const by = Object.fromEntries(TOWNHALL_TABS.map((t) => [t.id, t.unlockChapter]));
    expect(by).toEqual({ overview: 26, treasury: 26, diplomacy: 28, trade: 28 });
  });
});

describe("KingdomWorld: story and new goals", () => {
  it("welcome restores flags and unseen dialogs; garbage ids are dropped", () => {
    const w = new KingdomWorld(welcome({ sf: 1, dlg: [0, 99, -1, 1.5] }), 0);
    expect(w.lore).toBe(1);
    expect(w.pendingDialogs).toEqual([0]);
    expect(new KingdomWorld(welcome(), 0).pendingDialogs).toEqual([]);
  });

  it("the Dg event sets the flag and notifies once per event; unknown ids are ignored", () => {
    const w = new KingdomWorld(welcome(), 0);
    const notes: Note[] = [];
    w.onNote = (n) => notes.push(n);
    w.applySnapshot({ t: 1, p: [[0, 860, 1285, 0, 0, 1, "", 0]], w: [], e: [["Dg", 0], ["Dg", 99]] }, 100);
    expect(w.lore).toBe(1);
    expect(notes.filter((n) => n.kind === "dialog")).toEqual([{ kind: "dialog", id: 0 }]);
  });

  it("the traveler appears only when the town hall is built and the story flag is set", () => {
    const th = { id: TOWNHALL_SITE, have: {}, built: true };
    expect(new KingdomWorld(welcome({ sites: [th], sf: 1 }), 0).travelerHere).toBe(true);
    expect(new KingdomWorld(welcome({ sites: [th], sf: 0 }), 0).travelerHere).toBe(false);
    expect(new KingdomWorld(welcome({ sites: [{ ...th, built: false }], sf: 1 }), 0).travelerHere).toBe(false);
  });

  it("have goals count store and backpacks; latched bit keeps them done; food sums edible codes", () => {
    const w = new KingdomWorld(welcome({ store: { w: 300, f: 100, q: 40 } }), 0);
    const g = CHAPTERS[25].goals;
    expect(w.goalProgress(g[0])).toMatchObject({ have: 300, need: 500, done: false });
    expect(w.goalProgress(g[2])).toMatchObject({ have: 100, done: false });
    w.stats.hv = 1;
    expect(w.goalProgress(g[0])).toMatchObject({ have: 500, need: 500, done: true });
    expect(w.goalProgress(g[1]).done).toBe(false);
  });

  it("the statistics row reads the appended counters", () => {
    const w = new KingdomWorld(welcome({ stats: Array.from({ length: 30 }, (_, i) => (i >= 27 ? i - 26 : 0)) }), 0);
    expect(w.stats).toMatchObject({ crops: 1, upg: 2, hv: 3 });
    expect(w.goalProgress(CHAPTERS[25].goals[6])).toMatchObject({ have: 1, need: 60 });
    expect(w.goalProgress(CHAPTERS[25].goals[7])).toMatchObject({ have: 2, need: 3 });
  });

  it("the unbuilt town hall is usable from chapter 26 only", () => {
    expect(new KingdomWorld(welcome(), 0).siteUsable(TOWNHALL_SITE)).toBe(true);
    expect(new KingdomWorld(welcome({ chapter: 25 }), 0).siteUsable(TOWNHALL_SITE)).toBe(false);
  });
});
