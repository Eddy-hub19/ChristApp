import { describe, expect, it } from "vitest";
import { MAGI, magiGiftAlpha, magusAt } from "./bethlehemScene";

/** Время страницы, при котором цикл волхва `i` равен `u`. */
const at = (i: number, u: number) => u - MAGI.walk * 0.4 + i * MAGI.lag;
const end = MAGI.walk + MAGI.adore;

describe("волхвы", () => {
  it.each([0, 1, 2])("волхв %i приносит дар, оставляет у яслей и уходит без него", (i) => {
    expect(magusAt(i, at(i, MAGI.walk - 100)).carrying).toBe(true);
    expect(magiGiftAlpha(i, at(i, MAGI.walk - 100))).toBe(0);
    const leaving = at(i, end + 4000);
    expect(magusAt(i, leaving).carrying).toBe(false);
    expect(magiGiftAlpha(i, leaving)).toBe(1);
    // дар лежит до конца цикла и тает только когда следующее шествие в пути
    expect(magiGiftAlpha(i, at(i, end + MAGI.walk + MAGI.rest - 100))).toBe(1);
  });

  it("движется без скачков весь цикл", () => {
    for (let i = 0; i < 3; i++) {
      for (let u = 0; u < end + MAGI.walk - 100; u += 50) {
        const a = magusAt(i, at(i, u)), b = magusAt(i, at(i, u + 50));
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(8);
      }
    }
  });

  it("сначала все трое кланяются с дарами в руках, и только потом кладут их по очереди", () => {
    const bowing = MAGI.walk + MAGI.bowAt + MAGI.bow / 2; // общий момент, по времени первого волхва
    for (let i = 0; i < 3; i++) {
      const m = magusAt(i, at(0, bowing));
      expect(m.bow).toBe(1);
      expect(m.carrying).toBe(true);
      expect(magiGiftAlpha(i, at(0, bowing))).toBe(0);
    }
    // ни один дар не лежит, пока поклон не закончен
    for (let s = MAGI.walk; s <= MAGI.walk + MAGI.bowAt + MAGI.bow; s += 100) for (let i = 0; i < 3; i++) expect(magiGiftAlpha(i, at(0, s))).toBe(0);
    for (let i = 0; i < 3; i++) expect(magiGiftAlpha(i, at(0, MAGI.walk + MAGI.adore + 1400))).toBe(1);
  });
});
