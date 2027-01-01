import { describe, expect, it } from "vitest";
import * as srv2 from "../../../../../backend/src/kingdom/kingdom.block2";
import { CLIENT_BLOCKS, createBlockLoader, parseCampaignView } from "./campaignBlocks";
import { BLOCK2_CHAPTERS, BLOCK2_PLACES, MS } from "./block2";
import { arcRouteSegments } from "./campaignRoute";
import { arcsOfView } from "./campaignBlocks";
import { nodeOf, placeOf } from "./campaignConfig";
import { visibleArcs } from "./campaignArcs";
import { expeditionStep } from "../KingdomExpedition";
import { KingdomWorld } from "../kingdomWorld";
import { FAREWELL_REACH, FINALE_MS, HOLD_KEYS, HOLD_NEEDS, HOLD_REACH, KIT_COST, TRIAL } from "../kingdomMap";

describe("блок 2 (глава 10): зеркало сервера", () => {
  it("главы и вехи совпадают с сервером", () => {
    expect(BLOCK2_CHAPTERS).toEqual(srv2.BLOCK2_CHAPTERS);
    expect(MS).toEqual(srv2.MS);
    expect(HOLD_NEEDS).toEqual(srv2.HOLD_NEEDS);
    expect(HOLD_KEYS).toEqual(srv2.HOLD_KEYS);
    expect(TRIAL).toEqual(srv2.TRIAL);
    expect(FINALE_MS).toBe(srv2.FINALE_MS);
    expect(KIT_COST).toEqual(srv2.KIT_COST);
    expect([FAREWELL_REACH, HOLD_REACH]).toEqual([srv2.FAREWELL_REACH, srv2.HOLD_REACH]);
  });

  it("реестр: блок 2 покрывает ровно свои главы, у каждой есть место", () => {
    const b = CLIENT_BLOCKS.find((x) => x.id === 2)!;
    expect(b.first).toBe(31);
    expect(b.last).toBe(31 + BLOCK2_CHAPTERS.length - 1);
    expect(BLOCK2_PLACES.map((p) => p.chapter)).toEqual(BLOCK2_CHAPTERS.map((c) => c.id));
  });
});

describe("карта: расширение блоком 2", () => {
  it("без блока 2 карта и дороги прежние (30 глав, 9 дорог)", () => {
    expect(visibleArcs(30)).toHaveLength(10);
    expect(arcRouteSegments(visibleArcs(30))).toHaveLength(9);
    expect(placeOf(31)).toBeUndefined();
  });

  it("после загрузки блока места появляются, дорога 10 -> 11 строится, кэш не смешивает наборы", async () => {
    const view = { end: 40, blocks: [{ id: 1, first: 1, last: 30 }, { id: 2, first: 31, last: 40 }], notice: null };
    const loader = createBlockLoader();
    await loader.load(2);
    expect(placeOf(31)).toBeDefined();
    expect(nodeOf(32)?.territory).toBeGreaterThanOrEqual(0);
    const arcs = arcsOfView(view);
    expect(arcs.map((a) => a.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 11.1]);
    const segs = arcRouteSegments(arcs);
    expect(segs).toHaveLength(11);
    expect(segs[10].id).toBe("arc-11"); // 11 (древний остров) -> 11.1 (бухта корабелов)
    expect(segs[9].id).toBe("arc-10");
    expect(segs[9].from).toBe(30);
    expect(arcRouteSegments(visibleArcs(30))).toHaveLength(9);
  });

  it("клиент не знает блок с другими границами: отбрасывает", () => {
    const v = parseCampaignView({ end: 40, blocks: [{ id: 1, first: 1, last: 30 }, { id: 2, first: 31, last: 99 }], notice: null });
    expect(v.end).toBe(30);
  });
});

describe("панель экспедиции: шаг по вехам", () => {
  const w = (chapter: number, ms: number[]) => ({ chapter, hasMs: (id: number) => ms.includes(id) }) as Pick<KingdomWorld, "chapter" | "hasMs">;
  it("идёт по цепочке 10.1-10.2", () => {
    expect(expeditionStep(w(30, []))).toBe("none");
    expect(expeditionStep(w(31, [MS.temple]))).toBe("none");
    expect(expeditionStep(w(31, [MS.mapFound]))).toBe("give");
    expect(expeditionStep(w(31, [MS.mapFound, MS.mapGiven]))).toBe("done");
    expect(expeditionStep(w(32, [MS.mapFound, MS.mapGiven]))).toBe("study");
    // карта изучена, корабль ещё строится: выбирать нечего
    expect(expeditionStep(w(32, [MS.mapGiven, MS.studied]))).toBe("wait");
    expect(expeditionStep(w(37, [MS.mapGiven, MS.studied]))).toBe("wait");
    // морская карта открывается перед отплытием
    expect(expeditionStep(w(39, [MS.mapGiven, MS.studied]))).toBe("mark");
    expect(expeditionStep(w(39, [MS.mapGiven, MS.studied, MS.mentions]))).toBe("site");
    expect(expeditionStep(w(39, [MS.mapGiven, MS.studied, MS.mentions, MS.site]))).toBe("plan");
    expect(expeditionStep(w(39, [MS.mapGiven, MS.studied, MS.mentions, MS.site, MS.plan]))).toBe("done");
    // сохранение, где курс уже был выбран раньше, не просит выбирать снова
    expect(expeditionStep(w(35, [MS.mapGiven, MS.studied, MS.mentions, MS.site, MS.plan]))).toBe("done");
  });
});
