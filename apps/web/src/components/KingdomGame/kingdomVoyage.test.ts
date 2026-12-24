import { describe, expect, it } from "vitest";
import { KingdomRoom } from "../../../../backend/src/kingdom/kingdom.room";
import { PRODUCTION_CAMPAIGN } from "../../../../backend/src/kingdom/kingdom.campaign";
import { BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE } from "../../../../backend/src/kingdom/kingdom.config";
import { KingdomWorld, type WelcomeMsg } from "./kingdomWorld";
import { FINALE_MS, HOLD_NEEDS } from "./kingdomMap";
import { FINALE_LINES, lineAlpha } from "./KingdomFinale";
import { BLOCK2_CHAPTERS, MS } from "./campaign/block2";

const T0 = Date.parse("2030-01-01T00:00:00Z");

function room(chapter: number) {
  const base = new KingdomRoom(7, () => 0.1, "coop");
  base.addPlayer("a", "A", 0);
  const r = KingdomRoom.restore({ ...base.serialize(), chapter, mode: "coop" }, () => 0.1, { registry: PRODUCTION_CAMPAIGN, now: () => T0, preview: true });
  for (const id of [BIGPIER_SITE, SHIPYARD_SITE, SHIPSTORE_SITE]) (r as unknown as { finishBuild(i: number): void }).finishBuild(id);
  r.addPlayer("a", "A", 0);
  r.setOnline("a", true);
  r.ship.stage = 8;
  r.ship.launch = 2;
  (r.ship as unknown as { host: { touch(): void } }).host.touch();
  return r;
}

describe("глава 10: трюм, вечер и сцена отплытия на клиенте", () => {
  it("прогресс «трюм» берётся из ex.h и масштабируется в одиночной игре", () => {
    const r = room(37);
    const w = new KingdomWorld(r.welcome("a") as unknown as WelcomeMsg, 0);
    const goal = BLOCK2_CHAPTERS.find((c) => c.id === 37)!.goals.find((g) => g.kind === "hold" && g.code === "f")!;
    const need = w.goalProgress(goal).need;
    expect(need).toBeGreaterThan(0);
    expect(need).toBeLessThanOrEqual(HOLD_NEEDS.f);
    w.applyEx({ ...w.ex, h: [10, 0, 0, 0] }, 0);
    expect(w.goalProgress(goal).have).toBe(Math.min(10, need));
    w.applyEx({ ...w.ex, h: [HOLD_NEEDS.f, 0, 0, 0] }, 0);
    expect(w.goalProgress(goal).done).toBe(true);
  });

  it("сцена отплытия считает время от сообщения сервера и не идёт без него", () => {
    const w = new KingdomWorld(room(40).welcome("a") as unknown as WelcomeMsg, 0);
    expect(w.finaleElapsed(1000)).toBeNull();
    w.applyEx({ ms: 1 << MS.gate, m: 0, fn: 5000 }, 10_000);
    expect(w.finaleElapsed(10_000)).toBe(5000);
    expect(w.finaleElapsed(12_500)).toBe(7500);
    w.applyEx({ ms: 1 << MS.voyage, m: 0 }, 13_000);
    expect(w.finaleElapsed(13_500)).toBeNull();
    expect(FINALE_MS).toBe(20000);
  });

  it("кнопки сборов: погрузка у корабля, готовность в 39 главе и счётчик ожидающих", () => {
    const r = room(39);
    const w = new KingdomWorld(r.welcome("a") as unknown as WelcomeMsg, 0);
    const me = w.me!;
    me.x = w.navNow.x;
    me.y = w.navNow.y + 80;
    w.applyEx({ ...w.ex, h: [0, 0, 0, 0], rn: 2, r: [] }, 0);
    let v = w.voyageControls();
    expect(v?.load).toBe(true);
    expect(v?.ready).toBe(true);
    expect(v?.meReady).toBe(false);
    w.applyEx({ ...w.ex, h: [HOLD_NEEDS.f, HOLD_NEEDS.q, HOLD_NEEDS.m, HOLD_NEEDS.k], rn: 2, r: [w.you] }, 0);
    v = w.voyageControls();
    expect(v?.load).toBe(false);
    expect(v?.meReady).toBe(true);
    expect(v?.readyN).toBe(1);
    expect(v?.readyTotal).toBe(2);
    w.applyEx({ ...w.ex, ms: 1 << MS.farewell }, 0);
    expect(w.voyageControls()).toBeNull();
  });

  it("вечер прощания держит сумерки до сбора всех", () => {
    const w = new KingdomWorld(room(39).welcome("a") as unknown as WelcomeMsg, 0);
    expect(w.eveningK()).toBeGreaterThan(0.3);
    w.applyEx({ ...w.ex, ms: 1 << MS.farewell }, 0);
    expect(w.eveningK()).toBe(0);
  });

  it("подписи сцены не пересекаются во времени и гаснут по краям", () => {
    for (let i = 1; i < FINALE_LINES.length; i++) expect(FINALE_LINES[i].from).toBeGreaterThanOrEqual(FINALE_LINES[i - 1].to);
    for (const l of FINALE_LINES) {
      expect(lineAlpha(l.from, l.to, l.from - 0.01)).toBe(0);
      expect(lineAlpha(l.from, l.to, (l.from + l.to) / 2)).toBe(1);
      expect(lineAlpha(l.from, l.to, l.to)).toBe(0);
    }
  });
});
