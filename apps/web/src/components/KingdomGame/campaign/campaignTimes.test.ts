import { describe, expect, it } from "vitest";
import { arcRun, type ChapterTimes } from "./campaignTimes";

const times: ChapterTimes = { 1: { f: [1000, 10, 20] }, 2: { f: [2000, 20, 30], a: [500, 40, 50] } };

describe("arcRun", () => {
  it("складывает подглавы и берёт даты крайних", () => {
    expect(arcRun(times, [1, 2], "f", 3)).toEqual({ run: [3000, 10, 30], partial: false });
    expect(arcRun(times, [1, 2], "a", 3)).toEqual({ run: [500, 0, 50], partial: false });
  });

  it("не выдумывает отсутствующее", () => {
    expect(arcRun(times, [1, 2, 3], "f", 4)).toEqual({ run: [3000, 10, 0], partial: true });
    expect(arcRun(times, [5, 6], "f", 9)).toBeNull();
  });
});
