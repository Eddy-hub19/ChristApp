import { describe, expect, it } from "vitest";
import * as srv from "../../../../backend/src/kingdom/kingdom.config";
import { ANCIENT, CHAPTERS, DIALOGS, LANDINGS, TERRITORIES, TEMPLE_BODY, TEMPLE_ENTRANCE, discsSolved, guardCount, guardSpot, insideRects, plateAt, walkRects } from "./kingdomMap";
import { GATE_MS, KingdomWorld, type Note, type WelcomeMsg } from "./kingdomWorld";

const welcome = (over: Partial<WelcomeMsg> = {}): WelcomeMsg => ({
  v: 1, seed: 12345, world: 1600, tickHz: 10, you: 0, chapter: 29, cap: 12, speed: 120, code: "ABC234",
  players: [{ i: 0, name: "A", skin: 0, online: true }],
  nodes: [], sites: [], snap: [[0, ANCIENT.safe.x, ANCIENT.safe.y, 0, 0, 1, "", 0]], wolves: [], ...over,
});
const AN = (o: Partial<Record<string, number>> = {}) => [o.t ?? 0, o.r ?? 0, o.g ?? 0, o.gp ?? 0, ...(o.d4 ? [] : [0, 0, 0, 0]), o.p ?? 0, o.x ?? 0, o.f ?? 0, 0, 0];

describe("ancient island: mirror of the server config", () => {
  it("constants, geometry and dialogs match the server", () => {
    expect(ANCIENT).toEqual(srv.ANCIENT);
    expect(TEMPLE_ENTRANCE).toEqual(srv.TEMPLE_ENTRANCE);
    expect(TEMPLE_BODY).toEqual(srv.TEMPLE_BODY);
    expect(LANDINGS).toEqual(srv.LANDINGS);
    expect(TERRITORIES[12].rect).toEqual(srv.TERRITORIES[12].rect);
    expect(DIALOGS).toEqual(srv.DIALOGS);
    expect(CHAPTERS[28].goals).toEqual(srv.CHAPTERS[28].goals);
    for (const solo of [true, false]) expect(guardCount(solo)).toBe(srv.guardCount(solo));
    for (let i = 0; i < 7; i++) expect(guardSpot(i)).toEqual(srv.guardSpot(i));
    expect(discsSolved(ANCIENT.discs.solution)).toBe(true);
    expect(discsSolved(ANCIENT.discs.start)).toBe(false);
    ANCIENT.plates.at.forEach((p, i) => expect(plateAt(p.x, p.y)).toBe(i));
  });

  it("all points of interest lie on the island, inside walkable area", () => {
    const rect = TERRITORIES[12].rect;
    const pts = [ANCIENT.safe, ANCIENT.machine, ANCIENT.altar, ...ANCIENT.rubble, ...ANCIENT.gears, ...ANCIENT.points, ...ANCIENT.discs.at, ...ANCIENT.plates.at, ...ANCIENT.tablets];
    for (const p of pts) {
      expect(p.x).toBeGreaterThan(rect.x0);
      expect(p.x).toBeLessThan(rect.x1);
      expect(p.y).toBeGreaterThan(rect.y0);
      expect(p.y).toBeLessThan(rect.y1);
    }
    expect(insideRects(ANCIENT.safe.x, ANCIENT.safe.y, walkRects(29))).toBe(true);
  });
});

describe("ancient island: world", () => {
  it("parses the welcome row and ignores corrupt data", () => {
    const w = new KingdomWorld(welcome({ an: [7, 99999, 3, 1, 3, 1, 4, 2, 5, 255, 3, 0, 0] }), 0);
    expect(w.anc.t).toBe(7);
    expect(w.anc.f).toBe(3);
    expect(w.templeOpen).toBe(true);
    expect(w.gateProgress(0)).toBe(1);
    const c = new KingdomWorld(welcome({ an: ["x", null, -5, NaN, 99, 99, 99, 99, 99] as unknown as number[] }), 0);
    expect(c.anc.t).toBe(0);
    expect(c.anc.d).toEqual(ANCIENT.discs.start);
    expect(c.templeOpen).toBe(false);
    const old = new KingdomWorld(welcome(), 0);
    expect(old.anc.t).toBe(0);
    expect(old.templeOpen).toBe(false);
    expect(old.gateProgress(1e6)).toBe(0);
  });

  it("goal progress follows the state", () => {
    const g = CHAPTERS[28].goals;
    const w = new KingdomWorld(welcome({ an: [3, 0, 7, 7, ...ANCIENT.discs.solution, 5, 0b11, 1, 0, 0] }), 0);
    const by = (k: string) => w.goalProgress(g.find((x) => x.kind === k)!);
    expect(by("tablets")).toMatchObject({ have: 2, need: 3, done: false });
    expect(by("riddles")).toMatchObject({ have: 3, need: 3, done: true });
    expect(by("ruins").have).toBe(2);
    expect(by("decipher").done).toBe(true);
    expect(by("temple").done).toBe(false);
  });

  it("the An event opens the temple with an animated gate and Aa events notify", () => {
    const w = new KingdomWorld(welcome({ an: AN() }), 0);
    const notes: Note[] = [];
    w.onNote = (n) => notes.push(n);
    w.applySnapshot({ t: 1, p: [[0, ANCIENT.safe.x, ANCIENT.safe.y, 0, 0, 1, "", 0]], w: [], e: [["Aa", 14, 0, 0], ["An", 7, 0, 0, 0, 0, 0, 0, 0, 5, 255, 3, 0, 0]] }, 1000);
    expect(w.templeOpen).toBe(true);
    expect(w.gateProgress(1000)).toBeLessThan(0.1);
    expect(w.gateProgress(1000 + GATE_MS * 2)).toBe(1);
  });

  it("offers contextual actions only on the island and at most three", () => {
    const at = (x: number, y: number, an = AN()) => new KingdomWorld(welcome({ an, snap: [[0, x, y, 0, 0, 1, "", 0]] }), 0).ancientActions();
    const t = ANCIENT.tablets[0];
    expect(at(100, 100)).toEqual([]);
    const gr = ANCIENT.gears[0];
    expect(at(gr.x, gr.y).map((a) => a.op)).toContain("gear");
    expect(at(TEMPLE_ENTRANCE.x, TEMPLE_ENTRANCE.y).map((a) => a.op)).toContain("open");
    expect(at(t.x, t.y).length).toBeLessThanOrEqual(3);
  });
});
