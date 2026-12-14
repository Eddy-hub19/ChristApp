import { describe, expect, it } from "vitest";
import { WOOL_COLORS, moodOf, residentColor, residentName } from "./kingdomPeople";

describe("kingdomPeople", () => {
  it("имя и цвет постоянны для id и укладываются в 8 цветов", () => {
    for (let id = 1; id < 200; id++) {
      expect(residentColor(id)).toBe(residentColor(id));
      expect(residentColor(id)).toBeGreaterThanOrEqual(0);
      expect(residentColor(id)).toBeLessThan(WOOL_COLORS.length);
      expect(residentName(id, "ru")).toBeTruthy();
    }
    const used = new Set(Array.from({ length: 40 }, (_, i) => residentColor(i + 1)));
    expect(used.size).toBe(8);
  });
  it("настроение: ранена > жажда > голод > норма", () => {
    expect(moodOf({ st: 0, hp: 4, food: 90, water: 90 }, 4)).toBe("happy");
    expect(moodOf({ st: 0, hp: 4, food: 10, water: 90 }, 4)).toBe("hungry");
    expect(moodOf({ st: 0, hp: 4, food: 10, water: 10 }, 4)).toBe("thirsty");
    expect(moodOf({ st: 0, hp: 1, food: 10, water: 10 }, 4)).toBe("hurt");
    expect(moodOf({ st: 0, hp: 4, food: 40, water: 90 }, 4)).toBe("ok");
  });
});
