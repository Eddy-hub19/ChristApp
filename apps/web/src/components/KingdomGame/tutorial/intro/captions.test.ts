import { describe, expect, it } from "vitest";
import { PART_CHARS, partStarts, splitCaption } from "./captions";
import { LIPS } from "./lipsync";
import { BEATS } from "./script";

describe("субтитры вступления", () => {
  it("части не теряют слов и идут по порядку записи", () => {
    for (const [i, beat] of BEATS.entries()) {
      const parts = splitCaption(beat.text.ru);
      expect(parts.join(" ")).toBe(beat.text.ru);
      for (const part of parts) expect(part.length).toBeLessThanOrEqual(PART_CHARS + 40);
      const starts = partStarts(parts, LIPS[`intro_${String(i + 1).padStart(2, "0")}_ru`]);
      expect([...starts].sort((a, b) => a - b)).toEqual(starts);
      expect(new Set(starts).size).toBe(parts.length - 1);
    }
  });
});
