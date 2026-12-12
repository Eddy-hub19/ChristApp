import { describe, expect, it } from "vitest";
import { isEmojiOnly } from "./emojiOnly";

describe("isEmojiOnly", () => {
  it("1-5 эмодзи - да", () => {
    for (const t of ["😀", "😀😀", "👍🏽", "👨‍👩‍👧", "❤️", "🙏 🙏 🙏", "🇺🇦"]) expect(isEmojiOnly(t)).toBe(true);
  });
  it("текст, цифры и длинные цепочки - нет", () => {
    for (const t of ["", "привет", "ок 😀", "123", "😀😀😀😀😀😀", "😀 a"]) expect(isEmojiOnly(t)).toBe(false);
  });
});
