import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import { BLOCK3_CHAPTERS } from "./campaign/block3";
import type { GoalDef } from "./kingdomMap";
import { goalVeiled, isRevealGoal, safeGoalLabel } from "./kingdomSpoilers";

const t = (key: string) => key;
const label = (g: GoalDef) => `real:${g.kind}`;

describe("story spoilers", () => {
  const goals = BLOCK3_CHAPTERS.find((c) => c.id === 41)!.goals;

  it("11.1 names only the current step: the wreck stays hidden before the voyage", () => {
    const done = goals.map(() => false);
    expect(safeGoalLabel(goals, done, 0, label, t)).toBe("real:ms");
    for (let i = 1; i < goals.length; i++) expect(safeGoalLabel(goals, done, i, label, t)).toBe("goal.veiled");
  });

  it("opens the next step once the previous one is done", () => {
    const done = goals.map((_, i) => i === 0);
    expect(goalVeiled(goals, done, 1)).toBe(false);
    expect(goalVeiled(goals, done, 2)).toBe(true);
  });

  it("keeps the opponent unnamed until it is beaten", () => {
    const boss = BLOCK3_CHAPTERS.find((c) => c.id === 46)!.goals.find((g) => g.kind !== "ms")!;
    const beast: GoalDef = { kind: "beast", id: 1 };
    expect(isRevealGoal(boss)).toBe(false);
    expect(safeGoalLabel([beast], [false], 0, label, t)).toBe("goal.finale");
    expect(safeGoalLabel([beast], [true], 0, label, t)).toBe(label(beast));
  });

  it("uses the agreed names for chapter 11 in every language", () => {
    expect([ru, ua, en].map((m) => m.kingdom.chapters.arcs["11"].title)).toEqual(["Неизведанные воды", "Незвідані води", "Uncharted Waters"]);
    expect([ru, ua, en].map((m) => m.kingdom.chapters.list["41"].title)).toEqual(["В открытом море", "У відкритому морі", "On the Open Sea"]);
  });
});
