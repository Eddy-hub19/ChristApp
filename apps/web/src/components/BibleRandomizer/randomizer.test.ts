import { describe, expect, it } from "vitest";
import { BIBLE_BOOKS, canonicalChapterCount } from "@/lib/bibleBooks";
import { filterBooks, pickChapter, sectorAt, spinProgress, targetRotation } from "./randomizer";

const books = BIBLE_BOOKS.map((b) => ({ id: b.id, name: b.names.ru, chapters: canonicalChapterCount(b.id)! }));

describe("randomizer", () => {
  it("filters by testament", () => {
    expect(filterBooks(books, "all")).toHaveLength(66);
    expect(filterBooks(books, "old")).toHaveLength(39);
    expect(filterBooks(books, "new")).toHaveLength(27);
    expect(filterBooks(books, "new")[0].id).toBe("MAT");
  });

  it("picks only existing chapters, including the first and the last", () => {
    for (const [index, book] of books.entries()) {
      const at = (index + 0.5) / books.length;
      for (const [r, chapter] of [[0, 1], [0.999999, book.chapters]]) {
        const values = [at, r];
        expect(pickChapter(books, () => values.shift()!)).toEqual({ index, book, chapter });
      }
    }
    expect(pickChapter([])).toBeNull();
  });

  it("stops the chosen sector under the pointer from any position", () => {
    for (const count of [27, 39, 66]) {
      for (let index = 0; index < count; index++) {
        for (const offset of [-0.35, 0, 0.35]) {
          const from = index * 97.3;
          const to = targetRotation(from, index, count, offset);
          expect(sectorAt(to, count)).toBe(index);
          expect(to - from).toBeGreaterThanOrEqual(5 * 360);
        }
      }
    }
  });

  it("moves forward only and ends exactly at 1", () => {
    let prev = 0;
    for (let i = 0; i <= 100; i++) {
      const p = spinProgress(i / 100);
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
    expect(spinProgress(0)).toBe(0);
    expect(spinProgress(1)).toBe(1);
  });
});
