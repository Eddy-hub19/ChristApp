import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import * as client from "./kingdomTrade";
import * as server from "../../../../backend/src/kingdom/kingdom.trade";
import { CLOCK, HEN, MARKET, marketGet } from "./kingdomMap";
import { KingdomWorld, type Note, type WelcomeMsg } from "./kingdomWorld";
import { TownhallTrade, henHistory, tradeBuyMax, tradeSellMax } from "./KingdomTownhall";
import { RES_EMOJI } from "./KingdomPanel";

const PACT = [200, 150, 150, 30, 7, 3, 3, 1, 0, 3];
const welcome = (over: Partial<WelcomeMsg> = {}): WelcomeMsg => ({
  v: 1, seed: 4242, world: 1600, tickHz: 10, you: 0, chapter: 28, cap: 12, speed: 120, code: "ABC234",
  players: [{ i: 0, name: "A", skin: 0, online: true }],
  nodes: [], sites: [], snap: [[0, 860, 1210, 0, 0, 1, "", 0]], wolves: [], hn: PACT, store: { B: 30, w: 200, s: 60 }, storeCap: 2000, ...over,
});

describe("trade mirror: client constants equal the server", () => {
  it("catalog and constants are identical", () => {
    expect(client.TRADE_GOODS).toEqual(server.TRADE_GOODS);
    for (const k of ["TRADE_MAX_QTY", "TRADE_PERIOD_MS", "TRADE_RARE_SLOTS", "TRADE_MIN_SPREAD_PCT", "TRADE_CURRENCY", "TRADE_N", "TRADE_STATUS_AT"] as const) expect(client[k], k).toEqual(server[k]);
    expect(client.TRADE_RARE).toEqual(server.TRADE_RARE);
    expect(client.TRADE_SELLABLE).toEqual(server.TRADE_SELLABLE);
    expect(client.TRADE_PERIOD_MS).toBe(CLOCK.dayMs);
  });

  it("rotation, hash, period and status are identical for many seeds and periods", () => {
    for (const seed of [0, 1, 7, 4242, 123456789, 2 ** 31 - 1, 4294967295]) {
      for (let p = 0; p < 60; p++) {
        expect(client.tradeRotation(seed, p)).toEqual(server.tradeRotation(seed, p));
        expect(client.tradeHash(seed, p)).toBe(server.tradeHash(seed, p));
        for (const id of [0, 3, 6, 8, 11, 12, -1]) expect(client.tradeInStock(seed, p, id)).toBe(server.tradeInStock(seed, p, id));
      }
    }
    for (const t of [0, 1, 719_999, 720_000, 5e6, 123456789]) {
      expect(client.tradePeriodOf(t)).toBe(server.tradePeriodOf(t));
      expect(client.tradeLeftMs(t)).toBe(server.tradeLeftMs(t));
    }
    for (const v of [0, 1, 49, 50, 200, 1e6]) expect(client.tradeStatus(v)).toBe(server.tradeStatus(v));
  });

  it("client economy invariants: spread, integer prices, no gold in the catalog, market ignores gold", () => {
    for (const i of client.TRADE_SELLABLE) {
      const g = client.TRADE_GOODS[i];
      expect(g.sell * 100).toBeLessThanOrEqual(g.buy * (100 - client.TRADE_MIN_SPREAD_PCT));
    }
    expect(client.TRADE_GOODS.some((g) => g.code === "B" || g.code === "G")).toBe(false);
    expect(MARKET.value.B).toBeUndefined();
    expect(MARKET.value.G).toBeUndefined();
    expect(marketGet("B", "w", 1)).toBe(0);
  });
});

describe("trade in the world", () => {
  it("welcome without tr gives an empty shop; row restores counters; corrupt rows are clamped", () => {
    const old = new KingdomWorld(welcome(), 0);
    expect(old.shop.v).toBe(0);
    expect(old.shop.b.every((n) => n === 0)).toBe(true);
    expect(old.tradeOpen).toBe(true);
    const row = [3, 17, 12, ...Array(client.TRADE_N - 1).fill(1), 4, 0, 0, 0, 0, 0];
    const w = new KingdomWorld(welcome({ tr: row }), 0);
    expect(w.shop.p).toBe(3);
    expect(w.shop.v).toBe(17);
    expect(w.shop.b[0]).toBe(12);
    expect(w.shop.s[0]).toBe(4);
    expect(w.shop.s[client.TRADE_N - 1]).toBe(0);
    const bad = new KingdomWorld(welcome({ tr: [-4, NaN, 1e9, "x" as unknown as number, null as unknown as number] }), 0);
    expect(bad.shop.p).toBe(0);
    expect(bad.shop.v).toBe(0);
    expect(bad.shop.b[0]).toBe(client.TRADE_GOODS[0].stock);
    expect(bad.shop.b.every((n) => n >= 0)).toBe(true);
    expect(new KingdomWorld(welcome({ hn: undefined }), 0).tradeOpen).toBe(false);
  });

  it("events Ts/Td update the shop and notify the deal", () => {
    const w = new KingdomWorld(welcome(), 0);
    const notes: Note[] = [];
    w.onNote = (n) => notes.push(n);
    w.applySnapshot({ t: 1, p: [[0, 860, 1210, 0, 0, 1, "", 0]], w: [], e: [["Td", 0, 0, 0, 2], ["Ts", 1, 10, 2, ...Array(client.TRADE_N - 1).fill(0), 0, 0, 0, 0, 0, 0]] }, 100);
    expect(notes).toContainEqual({ kind: "tradeDeal", slot: 0, dir: 0, id: 0, qty: 2 });
    expect(w.shop.p).toBe(1);
    expect(w.shop.b[0]).toBe(2);
    expect(w.tradeStockLeft(0)).toBe(client.TRADE_GOODS[0].stock - 2);
    expect(henHistory(w)).toContain("trade");
  });

  it("stock and intake left respect rotation and limits", () => {
    const w = new KingdomWorld(welcome(), 0);
    const rot = client.tradeRotation(4242, 0);
    const out = client.TRADE_RARE.find((i) => !rot.includes(i))!;
    expect(w.tradeStockLeft(out)).toBe(0);
    expect(w.tradeStockLeft(rot[0])).toBe(client.TRADE_GOODS[rot[0]].stock);
    expect(w.tradeIntakeLeft(rot[0])).toBe(0);
    expect(w.tradeIntakeLeft(0)).toBe(client.TRADE_GOODS[0].intake);
  });

  it("max helpers: limited by gold, stock, warehouse room and goods", () => {
    const w = new KingdomWorld(welcome({ store: { B: 12, w: 130 }, storeCap: 1000 }), 0);
    expect(tradeBuyMax(w, 0)).toBe(2); // 12 ingots / 5
    expect(tradeSellMax(w, 0)).toBe(2); // 130 wood / 50 per lot
    const tight = new KingdomWorld(welcome({ store: { B: 100, w: 880 }, storeCap: 1000 }), 0);
    expect(tradeBuyMax(tight, 0)).toBe(Math.floor((1000 - 980) / 45));
    const poor = new KingdomWorld(welcome({ store: {} }), 0);
    expect(tradeBuyMax(poor, 0)).toBe(0);
    expect(tradeSellMax(poor, 0)).toBe(0);
    expect(tradeSellMax(w, client.TRADE_RARE[0])).toBe(0);
  });
});

const render = (w: KingdomWorld, props: Parameters<typeof TownhallTrade>[0]["initial"] = undefined, locale: "en" | "ru" = "en") =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ru}>
      <TownhallTrade world={w} site={19} onUse={() => {}} onTrade={() => {}} emoji={RES_EMOJI} initial={props} />
    </NextIntlClientProvider>,
  );

describe("trade panel", () => {
  it("shows balance, timer, tabs and priced goods in English and Russian", () => {
    const w = new KingdomWorld(welcome(), 0);
    const html = render(w);
    expect(html).toContain("Gold ingots: 30");
    expect(html).toContain("assortment updates in");
    expect(html).toContain("Buy");
    expect(html).toContain("Rare goods");
    expect(html).toContain("In stock: 12/12");
    expect(html).not.toMatch(/kingdom\.trade|trade\.(buy|tab)/);
    const htmlRu = render(w, undefined, "ru");
    expect(htmlRu).toContain("Золотых слитков: 30");
    expect(htmlRu).toContain("Купить");
  });

  it("rare tab lists only the current rotation; sell tab lists intake limits", () => {
    const w = new KingdomWorld(welcome(), 0);
    const rare = render(w, { tab: "rare" });
    const rot = client.tradeRotation(4242, 0);
    expect((rare.match(/<li/g) ?? []).length).toBe(rot.length);
    const sell = render(w, { tab: "sell" });
    expect((sell.match(/<li/g) ?? []).length).toBe(client.TRADE_SELLABLE.length);
    expect(sell).toContain("They take: 4/4");
  });

  it("confirmation window asks with the exact amount and price", () => {
    const w = new KingdomWorld(welcome(), 0);
    expect(render(w, { tab: "buy", ask: { op: "buy", id: 0, n: 2 } })).toContain("Buy 100 × Wood for 10 ingots?");
    expect(render(w, { tab: "sell", ask: { op: "sell", id: 0, n: 2 } })).toContain("Sell 100 × Wood for 2 ingots?");
    expect(render(w, { tab: "buy", ask: { op: "buy", id: 0, n: 2 } })).toContain("Confirm");
  });

  it("sold out and no-gold states are explained", () => {
    const sold = new KingdomWorld(welcome({ tr: [0, 0, 12, ...Array(client.TRADE_N - 1).fill(0), ...Array(6).fill(0)] }), 0);
    expect(render(sold)).toContain("Sold out until the next update");
    const poor = new KingdomWorld(welcome({ store: { B: 1 } }), 0);
    expect(render(poor)).toContain("Not enough gold ingots");
    expect(render(new KingdomWorld(welcome({ store: { B: 100 } }), 0), { tab: "sell" })).toContain("Not enough goods in storage");
  });

  it("HEN.chapter gates trade", () => {
    expect(HEN.chapter).toBe(28);
  });
});
