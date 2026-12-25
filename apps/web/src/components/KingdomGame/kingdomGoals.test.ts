import { describe, expect, it } from "vitest";
import { KingdomWorld, type WelcomeMsg } from "./kingdomWorld";
import { SHIP_CODES, SHIPWRIGHT_JOB } from "./kingdomMap";
import { BLOCK2_CHAPTERS } from "./campaign/block2";

const room = (over: Partial<WelcomeMsg> = {}) =>
  new KingdomWorld(
    { v: 1, seed: 1, world: 1600, tickHz: 10, you: 0, chapter: 34, cap: 12, speed: 120, code: "ABC234", players: [{ i: 0, name: "A", skin: 0, online: true }], nodes: [], sites: [], snap: [], wolves: [], ...over },
    0,
  );
const goals = () => BLOCK2_CHAPTERS.find((c) => c.id === 34)!.goals;

describe("подглава 10.4: галочки совпадают с серверными условиями", () => {
  it("без корабелов и материалов ничего не отмечено, даже если боссы когда-то побеждены", () => {
    const w = room();
    w.stats.boss = 3;
    expect(goals()).toHaveLength(5);
    expect(goals().map((g) => w.goalProgress(g).done)).toEqual([false, false, false, false, false]);
  });

  it("считает взрослых корабелов и склад верфи", () => {
    const w = room();
    w.residents = [1, 2].map((id) => ({ ...({} as (typeof w.residents)[number]), id, kid: false, job: SHIPWRIGHT_JOB }));
    w.yard = { ...w.yard, depot: [86, 66, 16, 5] };
    expect(SHIP_CODES).toHaveLength(4);
    expect(goals().map((g) => w.goalProgress(g))).toEqual([
      { have: 2, need: 2, done: true },
      { have: 86, need: 86, done: true },
      { have: 66, need: 66, done: true },
      { have: 16, need: 16, done: true },
      { have: 5, need: 6, done: false },
    ]);
  });
});
