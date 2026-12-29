import { describe, expect, it } from "vitest";
import { CATEGORIES, INTRO, INTRO_ID, MENTOR_NAME, TUTORIALS } from "./catalog";
import * as E from "./engine";
import { EMPTY_PROGRESS, type Facts } from "./types";
import { UI } from "./ui";
import { mentorSpot } from "./draw";

const facts = (o: Partial<Facts> = {}): Facts => ({
  chapter: 1, coop: false, partner: false, touch: false, x: 0, y: 0, hp: 10, bag: {}, carried: 0, cap: 12, stored: 0,
  built: new Set(), lacks: {}, levels: {}, panel: null, bagOpen: false, shopOpen: false, mapOpen: false, chatOpen: false, helpOpen: false, expeditionOpen: false,
  armed: false, swingAt: -1e9, weapon: 0, guard: false, hasGear: false, wings: false, flying: false, parrot: false, hasBell: false,
  bellCd: 0, emoteAt: 0, chatMine: 0, chestNear: false, chestCarried: 0, inBoat: false, boatBuilt: false, rod: false, stats: {}, tools: 0,
  camps: 0, campCanBuild: false, residents: 0, taken: 0, guards: 0, wolves: 0, wolfKinds: new Set(), boss: false, siege: false, zone: -1,
  gateNear: false, ancient: false, clues: 0, helmNear: false, helming: false, sail: false, anchor: false, moored: false, docking: false,
  gangway: false, canDock: false, voyageFix: false, shipLaunched: false, storm: false, ...o,
});

const TRAIN = { training: true };
const PLAY = { training: false };

describe("каталог", () => {
  it("все тексты есть на трёх языках, id уникальны, категории известны", () => {
    expect(new Set(TUTORIALS.map((t) => t.id)).size).toBe(TUTORIALS.length);
    const texts = [...TUTORIALS.flatMap((t) => [t.title, ...t.steps.flatMap((s) => [s.text, s.touchText ?? s.text])]), ...CATEGORIES.map((c) => c.title), ...Object.values(MENTOR_NAME), ...Object.values(UI)];
    for (const x of texts) for (const l of ["ru", "ua", "en"] as const) expect(x[l].trim().length).toBeGreaterThan(0);
    for (const t of TUTORIALS) {
      expect(CATEGORIES.some((c) => c.id === t.category)).toBe(true);
      expect(t.steps.length).toBeGreaterThan(0);
    }
  });

  it("на старте первой главы одиночной игры ничего не всплывает заранее", () => {
    expect(TUTORIALS.filter((t) => t.id !== INTRO_ID && t.unlock(facts()))).toEqual([]);
  });
});

describe("глава 0", () => {
  it("шаг с действием не проходится кнопкой «Далее»", () => {
    let s = E.tick(E.createEngine(EMPTY_PROGRESS), facts(), TRAIN);
    s = E.next(s, facts()); // приветствие
    expect(s.progress.step).toBe(1);
    s = E.next(s, facts());
    expect(s.progress.step).toBe(1);
    s = E.tick(s, facts({ x: 40 }), TRAIN);
    expect(s.progress.step).toBe(1);
    s = E.tick(s, facts({ x: 200 }), TRAIN);
    expect(s.progress.step).toBe(2);
  });

  it("повтор из справочника тоже идёт за действиями, а уже построенное не требует строить", () => {
    let s = E.replay(E.createEngine({ ...EMPTY_PROGRESS, done: [INTRO_ID] }), INTRO_ID);
    const old = facts({ built: new Set([0, 1]), bag: { w: 9 } });
    s = E.next(E.tick(s, old, PLAY), old); // приветствие
    s = E.tick(s, old, PLAY);
    expect(E.viewOf(s)!.waiting).toBe(true);
    s = E.tick(s, { ...old, x: 200 }, PLAY);
    expect(E.viewOf(s)!.index).toBe(2);
    // дерево уже в рюкзаке: считается только добытое заново
    s = E.tick(E.tick(s, old, PLAY), old, PLAY);
    expect(E.viewOf(s)!.index).toBe(2);
    s = E.tick(s, { ...old, stats: { w: 5 } }, PLAY);
    expect(E.viewOf(s)!.index).toBe(3);
    // дом уже стоит: объяснение с «Далее»
    const house = INTRO.steps.findIndex((q) => q.target?.kind === "site");
    for (let i = 3; i < house; i++) s = E.next(s, old);
    s = E.tick(s, old, PLAY);
    expect(E.viewOf(s)).toMatchObject({ index: house, waiting: false });
    expect(s.progress.done).toEqual([INTRO_ID]);
  });

  it("подсказывает, что нажать и куда идти прямо сейчас", () => {
    const aim = (i: number, o: Partial<Facts>) => INTRO.steps[i].point!(facts({ cap: 12, ...o }));
    const house = INTRO.steps.findIndex((q) => q.target?.kind === "site");
    expect(aim(house, { lacks: { 0: ["w"] } })).toEqual({ kind: "node", node: "tree" });
    expect(aim(house, { lacks: { 0: [] } })).toEqual({ kind: "site", site: 0 });
    const sword = INTRO.steps.findIndex((q) => q.target?.kind === "ui" && q.target.key === "attack");
    expect(aim(sword, {})).toMatchObject({ key: "draw" });
    expect(aim(sword, { armed: true })).toMatchObject({ key: "attack" });
    expect(aim(sword - 1, { carried: 3, panel: 1 })).toMatchObject({ key: "deposit" });
    expect(aim(sword - 1, { carried: 3 })).toMatchObject({ key: "panel", site: 1 });
  });

  it("проходится целиком только по фактам действий", () => {
    const after: Partial<Facts>[] = [
      { x: 200 },
      { x: 200, bag: { w: 5 } },
      { x: 200, bag: { w: 5, s: 3 } },
      { x: 200, bagOpen: true },
      { x: 200, built: new Set([0]) },
      { x: 200, built: new Set([0]), panel: 0 },
      { x: 200, built: new Set([0, 1]) },
      { x: 200, built: new Set([0, 1]), stored: 4 },
      { x: 200, built: new Set([0, 1]), stored: 4, armed: true, swingAt: 500 },
    ];
    let s = E.tick(E.createEngine(EMPTY_PROGRESS), facts(), TRAIN);
    s = E.next(s, facts());
    for (const f of after) s = E.tick(s, facts(f), TRAIN);
    const last = after.at(-1)!;
    s = E.next(s, facts(last)); // чат кнопкой не проходится
    s = E.tick(s, facts({ ...last, chatOpen: true }), TRAIN);
    s = E.tick(s, facts({ ...last, helpOpen: true }), TRAIN);
    expect(s.progress.step).toBe(INTRO.steps.length - 1);
    expect(s.progress.done).toEqual([]);
    s = E.next(s, facts());
    expect(s.progress.done).toEqual([INTRO_ID]);
    expect(E.introPending(s.progress)).toBe(false);
  });

  it("добыча засчитывается, даже если ресурс сразу ушёл в стройку рядом", () => {
    let s = E.createEngine({ ...EMPTY_PROGRESS, active: INTRO_ID, step: 3, seen: [INTRO_ID] });
    s = E.tick(s, facts({ stats: { s: 2 } }), TRAIN);
    s = E.tick(s, facts({ stats: { s: 4 } }), TRAIN);
    expect(s.progress.step).toBe(3);
    s = E.tick(s, facts({ stats: { s: 5 } }), TRAIN);
    expect(s.progress.step).toBe(4);
  });

  it("«Назад» показывает прошлый шаг и не меняет прогресс", () => {
    let s = E.tick(E.createEngine(EMPTY_PROGRESS), facts(), TRAIN);
    s = E.next(s, facts());
    s = E.back(s);
    expect(E.viewOf(s)).toMatchObject({ index: 0, waiting: false });
    s = E.next(s, facts());
    expect(E.viewOf(s)).toMatchObject({ index: 1, waiting: true });
    expect(s.progress.step).toBe(1);
  });
});

describe("контекстные уроки", () => {
  it("появляются при открытии механики, по одному, и не повторяются", () => {
    let s = E.createEngine(EMPTY_PROGRESS);
    s = E.tick(s, facts({ built: new Set([6, 12]), chapter: 1 }), PLAY);
    expect(s.progress.active).toBe("forge");
    s = E.next(s, facts());
    expect(s.progress.step).toBe(1);
    s = E.tick(s, facts({ built: new Set([6, 12]), panel: 6 }), PLAY);
    expect(s.progress.done).toContain("forge");
    s = E.tick(s, facts({ built: new Set([6, 12]) }), PLAY);
    expect(s.progress.active).toBe("market");
  });

  it("пропуск: только урок, всё вводное, отключение подсказок", () => {
    const start = () => E.tick(E.createEngine(EMPTY_PROGRESS), facts({ built: new Set([1]) }), PLAY);
    expect(E.skip(start(), "this").progress).toMatchObject({ skipped: ["storage"], hints: true, done: [] });
    expect(E.skip(start(), "intro").progress.skipped).toEqual(["storage", INTRO_ID]);
    const off = E.skip(start(), "all");
    expect(off.progress.hints).toBe(false);
    expect(E.tick(off, facts({ built: new Set([6]) }), PLAY).progress.active).toBeNull();
    expect(E.setHints(off, true).progress.hints).toBe(true);
  });

  it("переподключение сохраняет шаг, действие отсчитывается заново", () => {
    const p = { ...EMPTY_PROGRESS, active: "forge", step: 1, seen: ["forge"] };
    let s = E.tick(E.createEngine(p), facts({ built: new Set([6]) }), PLAY);
    expect(s.progress.step).toBe(1);
    s = E.tick(s, facts({ built: new Set([6]), panel: 6 }), PLAY);
    expect(s.progress.done).toEqual(["forge"]);
  });

  it("повтор из справочника не меняет прогресс, в справочнике нет неоткрытого", () => {
    let s = E.createEngine({ ...EMPTY_PROGRESS, done: ["forge"] });
    const before = s.progress;
    s = E.replay(s, "forge");
    s = E.next(E.next(s, facts()), facts());
    expect(s.progress).toBe(before);
    expect(s.replay).toBeNull();
    expect(E.available(before, facts()).map((t) => t.id)).toEqual([INTRO_ID, "forge"]);
  });

  it("старому сохранению не сыплются подсказки по уже открытому", () => {
    const f = facts({ chapter: 12, built: new Set([0, 1, 2, 6, 12]) });
    const p = E.seedKnown(EMPTY_PROGRESS, f);
    expect(p.seen).toEqual(expect.arrayContaining(["storage", "forge", "market"]));
    expect(E.tick(E.createEngine(p), f, PLAY).progress.active).toBeNull();
    expect(E.introPending(p)).toBe(false);
  });
});

describe("mentorSpot", () => {
  const me = { x: 500, y: 500 };
  it("не залезает на постройку и держит прежнее место", () => {
    const free = mentorSpot(me, null);
    expect(free.slot).toBe(0);
    const blocked = mentorSpot(me, null, [{ ...free.at, tall: true }]);
    expect(blocked.slot).not.toBe(0);
    expect(mentorSpot(me, null, [], blocked.slot).slot).toBe(blocked.slot);
  });
});

describe("tester intro", () => {
  it("в режиме тестировщика «Глава 0» не сбрасывается вне поляны", () => {
    const s = E.createEngine({ ...EMPTY_PROGRESS, active: INTRO_ID });
    const f = { chapter: 1 } as Facts;
    expect(E.tick(s, f, { training: false }).progress.active).toBeNull();
    expect(E.tick(s, f, { training: false, tester: true }).progress.active).toBe(INTRO_ID);
  });
});
