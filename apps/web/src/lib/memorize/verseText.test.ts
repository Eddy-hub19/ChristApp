import { describe, expect, it } from "vitest";
import { joinVerses } from "./verseText";

describe("joinVerses", () => {
  const rows = [
    { verse: 1, text: "Первый <i>стих</i>" },
    { verse: 2, text: "Второй" },
    { verse: 3, text: "" },
  ];
  it("склеивает диапазон и чистит разметку", () => {
    expect(joinVerses(rows, 1, 2)).toBe("Первый стих Второй");
  });
  it("нет стиха или пустой текст - null (источник недоступен)", () => {
    expect(joinVerses(rows, 2, 3)).toBeNull();
    expect(joinVerses(rows, 4, 4)).toBeNull();
  });
});
