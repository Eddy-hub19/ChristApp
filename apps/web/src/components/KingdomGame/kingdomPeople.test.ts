import { describe, expect, it } from "vitest";
import { EMOTE, EMOTE_HUNGER, EMOTE_NAMES, emoteGlyph, npcEmote } from "./kingdomEmotes";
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

  it("эмоции: 16 штук, у каждой есть имя и глиф; автоэмоция жителя детерминирована и показывается окном", () => {
    expect(EMOTE_NAMES.length).toBe(EMOTE.count);
    for (let i = 0; i < EMOTE.count; i++) expect(emoteGlyph(i)).not.toBe("❔");
    expect(EMOTE_NAMES.slice(0, 8)).toEqual(["joy", "sad", "anger", "fear", "hunger", "thirst", "sleep", "wound"]);
    const r = { id: 3, st: 0, hp: 4, food: 5, water: 90 };
    let shown = 0;
    for (let t = 8 * 60 * 60_000; t < 8 * 60 * 60_000 + 14_000; t += 100) {
      const e = npcEmote(r, 4, false, t);
      expect(e).toBe(npcEmote(r, 4, false, t));
      if (e >= 0) {
        shown++;
        expect(e).toBe(EMOTE_HUNGER);
      }
    }
    expect(shown).toBeGreaterThan(10);
    expect(shown).toBeLessThan(60);
    expect(npcEmote(r, 4, true, 1000)).toBe(3);
  });
});
