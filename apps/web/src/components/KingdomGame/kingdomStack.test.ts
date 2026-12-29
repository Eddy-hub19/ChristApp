import { describe, expect, it } from "vitest";
import { STACK_LAYER_H, STACK_MAX, STACK_MAX_LAYERS, stackHeight, stackItems, stepStack } from "./kingdomStack";

describe("стопка ресурсов над овечкой", () => {
  it("растёт вместе с рюкзаком, разные ресурсы лежат друг на друге", () => {
    expect(stackItems("")).toEqual([]);
    expect(stackItems("wswfw")).toEqual(["w", "w", "w", "s", "f"]);
    expect(stackHeight(stackItems("ww").length)).toBeLessThan(stackHeight(stackItems("wwwwwww").length));
  });

  it("переполненный рюкзак ограничен по высоте, но виден каждый вид", () => {
    const items = stackItems("w".repeat(60) + "s".repeat(3) + "i");
    expect(items).toHaveLength(STACK_MAX);
    expect(new Set(items)).toEqual(new Set(["w", "s", "i"]));
    expect(items.filter((c) => c === "w").length).toBeGreaterThan(items.filter((c) => c === "s").length);
    expect(stackHeight(999)).toBe(STACK_MAX_LAYERS * STACK_LAYER_H);
  });

  it("набирается и сбрасывается плавно, без скачка", () => {
    let a = stepStack(undefined, "", 16);
    a = stepStack(a, "wwwwww", 100);
    expect(a.shown).toBeGreaterThan(0);
    expect(a.shown).toBeLessThan(6);
    for (let i = 0; i < 20; i++) a = stepStack(a, "wwwwww", 100);
    expect(a.shown).toBe(6);
    a = stepStack(a, "", 100);
    expect(a.shown).toBeGreaterThan(0);
    expect(a.items.length).toBeGreaterThanOrEqual(Math.ceil(a.shown));
    for (let i = 0; i < 20; i++) a = stepStack(a, "", 100);
    expect(a).toEqual({ items: [], shown: 0 });
  });
});
