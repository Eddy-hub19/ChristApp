import { describe, expect, it } from "vitest";
import { ParrotTap } from "./kingdomParrotTap";

describe("тап по попугаю", () => {
  it("короткий тап на месте - подсказка один раз", () => {
    const t = new ParrotTap();
    t.down(1, 100, 100, 0);
    expect(t.up(1, 102, 101, 120)).toBe(true);
    expect(t.up(1, 102, 101, 130)).toBe(false);
  });
  it("сдвиг пальца, удержание, отмена и чужое касание подсказку не вызывают", () => {
    const t = new ParrotTap();
    t.down(1, 100, 100, 0);
    t.move(1, 100, 130);
    expect(t.up(1, 100, 100, 100)).toBe(false);
    t.down(2, 100, 100, 0);
    expect(t.up(2, 100, 100, 900)).toBe(false);
    t.down(3, 100, 100, 0);
    t.cancel();
    expect(t.up(3, 100, 100, 50)).toBe(false);
    t.down(4, 100, 100, 0);
    expect(t.up(5, 100, 100, 50)).toBe(false);
  });
});
