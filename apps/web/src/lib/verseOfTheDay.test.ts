import { describe, expect, it } from "vitest";
import { canonicalChapterCount } from "@/lib/bibleBooks";
import {
  VERSES_OF_THE_DAY,
  getVerseOfTheDay,
  localDayNumber,
} from "@/lib/verseOfTheDay";

describe("verse of the day", () => {
  it("every entry points to an existing book and chapter", () => {
    for (const v of VERSES_OF_THE_DAY) {
      const chapters = canonicalChapterCount(v.bookId);
      expect(chapters, v.bookId).toBeDefined();
      expect(v.chapter).toBeGreaterThanOrEqual(1);
      expect(v.chapter).toBeLessThanOrEqual(chapters!);
    }
  });

  it("has no duplicate verses", () => {
    const keys = VERSES_OF_THE_DAY.map((v) => `${v.bookId}|${v.chapter}|${v.verse}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("is stable within a day and changes on the next one", () => {
    const morning = new Date(2026, 11, 4, 6, 0);
    const night = new Date(2026, 11, 4, 23, 59);
    const next = new Date(2026, 11, 5, 0, 1);
    expect(getVerseOfTheDay(morning)).toEqual(getVerseOfTheDay(night));
    expect(localDayNumber(next)).toBe(localDayNumber(morning) + 1);
    expect(getVerseOfTheDay(next)).not.toEqual(getVerseOfTheDay(morning));
  });
});
