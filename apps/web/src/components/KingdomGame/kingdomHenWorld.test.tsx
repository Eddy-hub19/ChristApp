import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import { CHAPTERS, HEN, HEN_RES, SPAWN, DIALOG_HEN_LEGEND, DIALOG_HEN_MEET } from "./kingdomMap";
import { KingdomWorld, type WelcomeMsg, type Note } from "./kingdomWorld";
import KingdomHenPanel, { henGiveMax, henStock } from "./KingdomHenPanel";
import KingdomTownhall, { TOWNHALL_TABS, TOWNHALL_TRADE_ENABLED, henHistory, henTrust, townhallTabOpen } from "./KingdomTownhall";
import { HenCrowd, henPieces } from "./kingdomHens";
import { HEN_COUNT, henPose } from "./kingdomHenLayout";

const welcome = (over: Partial<WelcomeMsg> = {}): WelcomeMsg => ({
  v: 1, seed: 12345, world: 1600, tickHz: 10, you: 0, chapter: 28, cap: 12, speed: 120, code: "ABC234",
  players: [{ i: 0, name: "A", skin: 0, online: true }],
  nodes: [], sites: [], snap: [[0, HEN.king.x - 60, HEN.king.y + 20, 0, 0, 1, "", 0]], wolves: [], ...over,
});

describe("Hen Kingdom: world events and derived state", () => {
  it("welcome row restores progress and old saves have none", () => {
    const old = new KingdomWorld(welcome(), 0);
    expect(old.hen).toMatchObject({ d: [0, 0, 0, 0], fix: 0, waves: 0, def: 0, pact: 0 });
    const w = new KingdomWorld(welcome({ hn: [200, 150, 150, 30, 7, 3, 3, 1, 0, 3] }), 0);
    expect(w.hen.d).toEqual([200, 150, 150, 30]);
    expect(w.henDelivered()).toBe(true);
    expect(w.henFixedCount()).toBe(3);
    expect(w.hen.pact).toBe(1);
  });

  it("corrupt welcome row never yields negative or NaN values", () => {
    const w = new KingdomWorld(welcome({ hn: [-5, Number.NaN, 3.9, 1e9] as unknown as number[] }), 0);
    for (const n of w.hen.d) expect(Number.isFinite(n) && n >= 0).toBe(true);
    expect(w.hen.total).toBe(HEN.defense.waves.length);
  });

  it("Hn / Hg / Hr events update state and notify once", () => {
    const w = new KingdomWorld(welcome(), 0);
    const notes: Note[] = [];
    w.onNote = (n) => notes.push(n);
    const sfx: string[] = [];
    w.onHenSfx = (n) => sfx.push(n);
    w.applySnapshot({ t: 1, p: [[0, HEN.king.x - 60, HEN.king.y + 20, 0, 0, 1, "", 0]], w: [], e: [["Hg", 0, 0, 40], ["Hn", 40, 0, 0, 0, 0, 0, 0, 0, 3], ["Hr", 0, 0, 0]] }, 100);
    expect(w.hen.d[0]).toBe(40);
    expect(notes.some((n) => n.kind === "henGave" && n.n === 40)).toBe(true);
    expect(notes.some((n) => n.kind === "henFixStart")).toBe(true);
    expect(w.henJobs.has(0)).toBe(true);
    expect(sfx).toContain("give");
    w.applySnapshot({ t: 2, p: [[0, HEN.king.x - 60, HEN.king.y + 20, 0, 0, 1, "", 0]], w: [], e: [["Hr", 0, 1, 0], ["Hn", 40, 0, 0, 0, 1, 0, 0, 0, 3]] }, 200);
    expect(w.henJobs.has(0)).toBe(false);
    expect(w.henFixedCount()).toBe(1);
    expect(notes.some((n) => n.kind === "henFixed")).toBe(true);
    expect(sfx).toContain("fixDone");
  });

  it("defense and pact raise notes only on change; panic follows the wave", () => {
    const w = new KingdomWorld(welcome({ hn: [200, 150, 150, 30, 7, 0, 0, 0, 0, 3] }), 0);
    const notes: string[] = [];
    w.onNote = (n) => notes.push(n.kind);
    expect(w.henCanStart()).toBe(true);
    expect(w.henPanic()).toBe(false);
    w.applySnapshot({ t: 1, p: [[0, HEN.king.x, HEN.king.y + 30, 0, 0, 1, "", 0]], w: [], e: [["Hn", 200, 150, 150, 30, 7, 0, 2, 0, 3, 4]] }, 100);
    expect(w.hen.def).toBe(2);
    expect(w.henPanic()).toBe(true);
    expect(w.henCanStart()).toBe(false);
    w.applySnapshot({ t: 2, p: [[0, HEN.king.x, HEN.king.y + 30, 0, 0, 1, "", 0]], w: [], e: [["Hn", 200, 150, 150, 30, 7, 0, 2, 0, 3, 4]] }, 200);
    expect(notes.filter((k) => k === "henDefense").length).toBe(1);
    w.applySnapshot({ t: 3, p: [[0, HEN.king.x, HEN.king.y + 30, 0, 0, 1, "", 0]], w: [], e: [["Hn", 200, 150, 150, 30, 7, 3, 3, 1, 0, 3]] }, 300);
    expect(notes).toContain("henPact");
  });

  it("goal progress for the new goal kinds", () => {
    const ch = CHAPTERS[HEN.chapter - 1];
    const w = new KingdomWorld(welcome({ hn: [100, 150, 0, 30, 3, 3, 3, 1, 0, 3] }), 0);
    const by = (kind: string) => ch.goals.filter((g) => g.kind === kind);
    const dl = by("deliver").map((g) => w.goalProgress(g));
    expect(dl.map((p) => p.done)).toEqual([false, true, false, true]);
    expect(dl[0]).toMatchObject({ have: 100, need: 200 });
    expect(w.goalProgress(by("repair")[0])).toMatchObject({ have: 2, need: 3, done: false });
    expect(w.goalProgress(by("defend")[0]).done).toBe(true);
    expect(w.goalProgress(by("pact")[0]).done).toBe(false);
    w.lore |= 1 << DIALOG_HEN_LEGEND;
    expect(w.goalProgress(by("pact")[0]).done).toBe(true);
  });

  it("nearKing and nearFix depend on position and repair mask", () => {
    const w = new KingdomWorld(welcome(), 0);
    expect(w.nearKing()).toBe(true);
    expect(w.nearFix()).toBe(-1);
    const o = HEN.repairs[1];
    w.applySnapshot({ t: 1, p: [[0, o.x, o.y + 10, 0, 0, 1, "", 0]], w: [] }, 50);
    w.update(60);
    expect(w.nearKing()).toBe(false);
    expect(w.nearFix()).toBe(1);
    const far = new KingdomWorld(welcome({ snap: [[0, SPAWN.x, SPAWN.y, 0, 0, 1, "", 0]] }), 0);
    expect(far.nearKing()).toBe(false);
    expect(far.nearFix()).toBe(-1);
    const old = new KingdomWorld(welcome({ chapter: 27 }), 0);
    expect(old.nearKing()).toBe(false);
    expect(DIALOG_HEN_MEET).toBe(4);
  });
});

describe("Hen Kingdom: help panel display", () => {
  const render = (w: KingdomWorld, messages: Record<string, unknown> = en, locale = "en") =>
    renderToStaticMarkup(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <KingdomHenPanel world={w} onGive={() => {}} onFix={() => {}} onStart={() => {}} onClose={() => {}} />
      </NextIntlClientProvider>,
    );

  it("shows per-resource progress, warehouse stock, repairs and no raw keys", () => {
    const w = new KingdomWorld(welcome({ hn: [50, 0, 0, 0, 1, 0, 0, 0, 0, 3], store: { w: 120, s: 10, h: 7 } }), 0);
    const html = render(w);
    expect(html).toContain("Hen King");
    expect(html).toContain("50/200");
    expect(html).toContain("0/150");
    expect(html).toContain("In warehouse: 120");
    expect(html).toContain("Repairs: 1 of 3");
    expect(html).toContain("Coop");
    expect(html).toContain("Market gate");
    expect(html).not.toMatch(/kingdom\.hen|hen\.(title|res)/);
    const ruHtml = render(w, ru, "ru");
    expect(ruHtml).toContain("Король курочек");
    expect(ruHtml).toContain("50/200");
  });

  it("give maximum is capped by warehouse and remaining need", () => {
    const w = new KingdomWorld(welcome({ hn: [190, 0, 0, 0, 0, 0, 0, 0, 0, 3], store: { w: 500, s: 20 } }), 0);
    expect(henStock(w, "w")).toBe(500);
    expect(henGiveMax(w, "w")).toBe(10);
    expect(henGiveMax(w, "s")).toBe(20);
    expect(henGiveMax(w, "i")).toBe(0);
    const solo = new KingdomWorld(welcome({ store: { s: 500 } }), 0);
    expect(henGiveMax(solo, "s")).toBe(solo.henNeed("s"));
    for (const r of HEN_RES) expect(henGiveMax(w, r)).toBeGreaterThanOrEqual(0);
  });
});

describe("Town hall: diplomacy and trade open with the pact", () => {
  it("tab gating", () => {
    const before = new KingdomWorld(welcome(), 0);
    expect(townhallTabOpen("overview", before)).toBe(true);
    expect(townhallTabOpen("diplomacy", before)).toBe(false);
    expect(townhallTabOpen("trade", before)).toBe(false);
    const after = new KingdomWorld(welcome({ hn: [200, 150, 150, 30, 7, 3, 3, 1, 0, 3] }), 0);
    expect(townhallTabOpen("diplomacy", after)).toBe(true);
    expect(TOWNHALL_TRADE_ENABLED).toBe(true);
    expect(townhallTabOpen("trade", after)).toBe(true);
    expect(townhallTabOpen("trade", before)).toBe(false);
    expect(townhallTabOpen("trade", new KingdomWorld(welcome({ chapter: 27, hn: [0, 0, 0, 0, 0, 0, 0, 1, 0, 3] }), 0))).toBe(false);
    expect(TOWNHALL_TABS.map((t) => t.id)).toEqual(["overview", "treasury", "diplomacy", "trade"]);
    const early = new KingdomWorld(welcome({ chapter: 27, hn: [0, 0, 0, 0, 0, 0, 0, 1, 0, 3] }), 0);
    expect(townhallTabOpen("diplomacy", early)).toBe(false);
  });

  it("trust and history derive from saved state", () => {
    const none = new KingdomWorld(welcome(), 0);
    expect(henTrust(none)).toBe(0);
    expect(henHistory(none)).toEqual([]);
    const full = new KingdomWorld(welcome({ hn: [200, 150, 150, 30, 7, 3, 3, 1, 0, 3] }), 0);
    expect(henTrust(full)).toBe(100);
    const h = henHistory(full);
    expect(h).toContain("pact");
    expect(h).toContain("defended");
    expect(h).toContain("fixed_2");
    expect(henTrust(new KingdomWorld(welcome({ hn: [100, 75, 75, 15, 0, 0, 0, 0, 0, 3] }), 0))).toBe(25);
  });

  it("diplomacy screen renders after the pact (working screen, no placeholders)", () => {
    const sites = Array.from({ length: 21 }, (_, id) => ({ id, have: {}, built: id === 19 }));
    const w = new KingdomWorld(welcome({ sites, hn: [200, 150, 150, 30, 7, 3, 3, 1, 0, 3] }), 0);
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={en}>
        <KingdomTownhall world={w} site={19} onUse={() => {}} emoji={{}} onClose={() => {}} />
      </NextIntlClientProvider>,
    );
    expect(html).toContain("Overview");
    expect(html).toContain("Diplomatic");
  });
});

describe("Hen Kingdom: crowd and pieces", () => {
  it("builds pieces inside the island, sorted by depth", () => {
    const pcs = henPieces();
    expect(pcs.length).toBeGreaterThan(80);
    for (let i = 1; i < pcs.length; i++) expect(pcs[i].d).toBeGreaterThanOrEqual(pcs[i - 1].d);
    for (const p of pcs) {
      expect(p.ch).toBe(HEN.chapter);
      expect(p.terr).toBe(HEN.territory);
    }
  });

  it("hens flee to shelter during a wolf wave and stay deterministic", () => {
    const w = new KingdomWorld(welcome(), 0);
    const crowd = new HenCrowd();
    crowd.update(w, 1000);
    const calm = Array.from({ length: HEN_COUNT }, (_, i) => ({ ...crowd.view(i) }));
    for (let i = 0; i < HEN_COUNT; i++) {
      const p = henPose(i, w.clockMs(1000));
      expect(calm[i].x).toBeCloseTo(p.x, 3);
    }
    w.applySnapshot({ t: 1, p: [[0, HEN.king.x, HEN.king.y + 30, 0, 0, 1, "", 0]], w: [], e: [["Hn", 0, 0, 0, 0, 0, 0, 2, 0, 3, 3]] }, 1100);
    let now = 1100;
    for (let k = 0; k < 40; k++) crowd.update(w, (now += 100));
    for (let i = 0; i < HEN_COUNT; i++) expect(crowd.view(i).look.fear).toBeGreaterThan(0.8);
  });
});
