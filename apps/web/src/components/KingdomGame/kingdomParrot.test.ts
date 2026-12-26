import { describe, expect, it } from "vitest";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import en from "../../../messages/en.json";
import { PARROT_GAP, PARROT_REPEAT, PARROT_STUCK, ParrotScheduler, ParrotShipEvents, askHint, decodeHint, encodeHint, type ParrotSay, type ParrotState } from "./kingdomParrotHints";

const base: ParrotState = { wolvesNear: false, hp: 10, helming: false, anchorDown: false, sailUp: false, bagFull: false, inBoat: false, ship: null, goal: { label: "Построй дом", have: 0, need: 1, missing: "", dir: null } };

describe("подсказки попугая", () => {
  it("по нажатию: сначала опасность, потом задание; без целей - «всё выполнено»", () => {
    expect(askHint({ ...base, wolvesNear: true, bagFull: true }).key).toBe("wolves");
    expect(askHint({ ...base, helming: true, anchorDown: true }).key).toBe("anchor");
    expect(askHint(base).key).toBe("goal");
    expect(askHint({ ...base, goal: null }).key).toBe("allDone");
  });

  it("сам по заданию говорит только после долгого застоя", () => {
    const s = new ParrotScheduler();
    expect(s.tick(base, 0)).toBeNull();
    expect(s.tick(base, PARROT_STUCK - 1)).toBeNull();
    expect(s.tick(base, PARROT_STUCK)?.key).toBe("goal");
    // прогресс есть - счётчик застоя начинается заново
    const moved = { ...base, goal: { ...base.goal!, have: 1, need: 5 } };
    expect(s.tick(moved, PARROT_STUCK * 2)).toBeNull();
  });

  it("не надоедает: пауза между репликами и долгий повтор одной и той же", () => {
    const s = new ParrotScheduler();
    const full = { ...base, bagFull: true };
    expect(s.tick(full, 0)?.key).toBe("bagFull");
    expect(s.tick({ ...full, wolvesNear: true }, PARROT_GAP - 1)).toBeNull();
    expect(s.tick(full, PARROT_GAP)).toBeNull();
    expect(s.tick(full, PARROT_REPEAT)?.key).toBe("bagFull");
  });

  it("все реплики есть на трёх языках", () => {
    const keys: ParrotSay[] = ["wolves", "hurt", "anchor", "sails", "bagFull", "toPier", "goal", "goalProgress", "goalMissing", "allDone", "dockNear", "dockSails", "dockLines", "dockArrived"];
    for (const m of [ru, ua, en]) {
      const p = m.kingdom.parrot as { say: Record<string, string>; dir: Record<string, string> };
      for (const k of keys) expect(p.say[k]).toBeTruthy();
      for (const d of ["n", "e", "s", "w"]) expect(p.dir[d]).toBeTruthy();
    }
  });
});

describe("реплика для напарника", () => {
  it("передаётся числами и читается на языке слушающего", () => {
    const h = askHint({ ...base, goal: { label: "Построй дом", have: 0, need: 1, missing: "Дерево - 3", dir: "w", index: 2, lack: [["wood", 3]] } });
    const data = encodeHint(h);
    expect(data).toEqual([8, 4, 2, 0, 1, "wood", 3]);
    expect(decodeHint(data, () => "Build a house", () => "Wood")).toMatchObject({ key: "goalMissing", dir: "w", vars: { goal: "Build a house", list: "Wood - 3" } });
    expect(decodeHint(encodeHint(askHint({ ...base, wolvesNear: true })), () => null, String)?.key).toBe("wolves");
    expect(decodeHint(data, () => null, String)).toBeNull();
  });
});

describe("подсказки попугая при швартовке", () => {
  const sh = (o: Partial<NonNullable<ParrotState["ship"]>>) => ({ dist: 900, moored: false, docking: false, phase: 0, sailUp: true, rowing: false, ...o });
  it("говорит ровно в моменты события: почти у причала, пора убрать паруса, бросаем канаты, прибыли; каждое один раз за подход", () => {
    const e = new ParrotShipEvents();
    expect(e.tick(sh({ dist: 900 }))).toBeNull();
    expect(e.tick(sh({ dist: 600 }))).toBe("dockNear");
    expect(e.tick(sh({ dist: 590 }))).toBeNull();
    expect(e.tick(sh({ dist: 400 }))).toBe("dockSails");
    expect(e.tick(sh({ dist: 390 }))).toBeNull();
    expect(e.tick(sh({ dist: 300, sailUp: false, docking: true, phase: 1 }))).toBeNull();
    expect(e.tick(sh({ dist: 120, sailUp: false, docking: true, phase: 2 }))).toBe("dockLines");
    expect(e.tick(sh({ dist: 60, sailUp: false, docking: true, phase: 2 }))).toBeNull();
    expect(e.tick(sh({ dist: 0, moored: true, sailUp: false }))).toBe("dockArrived");
    expect(e.tick(sh({ dist: 0, moored: true, sailUp: false }))).toBeNull();
    // после отхода всё работает заново
    expect(e.tick(sh({ dist: 900 }))).toBeNull();
    expect(e.tick(sh({ dist: 600 }))).toBe("dockNear");
  });
  it("с убранными парусами про паруса не напоминает; отход от причала не считается прибытием; «расправь паруса» не мешает у причала", () => {
    const e = new ParrotShipEvents();
    expect(e.tick(sh({ dist: 900, sailUp: false }))).toBeNull();
    expect(e.tick(sh({ dist: 600, sailUp: false }))).toBe("dockNear");
    expect(e.tick(sh({ dist: 300, sailUp: false }))).toBeNull();
    const d = new ParrotShipEvents();
    expect(d.tick(sh({ dist: 0, moored: true }))).toBeNull();
    expect(d.tick(sh({ dist: 0, moored: false, docking: true, phase: 3 }))).toBeNull();
    expect(d.tick(sh({ dist: 130, moored: false, docking: false }))).toBeNull();
    expect(askHint({ ...base, helming: true, sailUp: false, ship: sh({ dist: 300, sailUp: false }) }).key).not.toBe("sails");
    expect(askHint({ ...base, helming: true, sailUp: false, ship: sh({ dist: 2000, sailUp: false }) }).key).toBe("sails");
  });
});
