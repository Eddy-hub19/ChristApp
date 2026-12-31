import { describe, expect, it } from "vitest";
import { ANIM_MIN_PX, animFrame, SKINS, skinOf } from "./flockSkins";
import { FESTIVE_DECOS, festiveDecoHasArt, festiveExtent, isFestiveDeco } from "./flockFestiveDeco";
import { FESTIVE_SKIN_IDS, FESTIVE_SKIN_ROWS, TOTAL_SKINS, TIGER_SKIN_ID, isFestiveSkin, isPaidSkin, isPremiumSkin, isSelectableSkin, isSpecialSkin } from "@/lib/rubies";
import { skinCategory } from "./flockAnalytics";
import { animLayers, LAYER_BEHIND, LAYER_FRONT } from "./flockCreature";

describe("анімація преміум-скінів", () => {
  const premium = [...SKINS.slice(18, 24), ...SKINS.slice(41, 47)];

  it("дванадцять преміум-скінів: розмаїття (вівці, баран, вовк) і 2-8 кадрів на скін (веселкова - 8)", () => {
    expect(premium).toHaveLength(12);
    const kinds = new Set(premium.map((s) => s.kind));
    expect(kinds.has("sheep") && kinds.has("ram") && kinds.has("wolf") && kinds.has("lamb")).toBe(true);
    for (const s of premium) {
      expect(s.anim).toBeDefined();
      expect(s.anim!.frames).toBeGreaterThanOrEqual(2);
      expect(s.anim!.frames).toBeLessThanOrEqual(8);
      expect(s.anim!.fps).toBeGreaterThan(0);
      // кожен анімований скін має хоча б один шар
      expect(animLayers(s) & (LAYER_BEHIND | LAYER_FRONT)).not.toBe(0);
    }
  });

  it("безкоштовні, звичайні платні й особливі скіни не анімовані", () => {
    for (const s of [...SKINS.slice(0, 18), ...SKINS.slice(24, 41)]) {
      expect(s.anim).toBeUndefined();
      expect(animLayers(s)).toBe(0);
    }
  });

  it("кадр циклічний, у межах кількості кадрів, безшовний за період", () => {
    for (const s of premium) {
      const { frames, fps } = s.anim!;
      const seen = new Set<number>();
      for (let t = 0; t < (frames * 2) / fps; t += 1 / (fps * 4)) {
        const f = animFrame(s, t);
        expect(f).toBeGreaterThanOrEqual(0);
        expect(f).toBeLessThan(frames);
        seen.add(f);
      }
      expect(seen.size).toBe(frames);
      expect(animFrame(s, 0)).toBe(animFrame(s, frames / fps));
    }
  });

  it("без анімації: «зменшити рух», дрібний розмір, скін без анімації", () => {
    const s = skinOf(18);
    const t = 5.3;
    expect(animFrame(s, t)).toBe(Math.floor(t * s.anim!.fps) % s.anim!.frames);
    expect(animFrame(s, t, { reduceMotion: true })).toBe(0);
    expect(animFrame(s, t, { rPx: ANIM_MIN_PX - 1 })).toBe(0);
    expect(animFrame(s, t, { rPx: ANIM_MIN_PX })).toBe(Math.floor(t * s.anim!.fps) % s.anim!.frames);
    expect(animFrame(skinOf(0), t)).toBe(0);
  });
});

describe("«Святкові» скіни", () => {
  it("12 штук: 69 і 71-81 (70 - тигр «Арени»), по два ряди лобі", () => {
    expect(FESTIVE_SKIN_IDS).toEqual([69, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92]);
    expect(FESTIVE_SKIN_ROWS.map((r) => r.length)).toEqual([6, 6, 5, 5]);
    expect(SKINS.length).toBe(TOTAL_SKINS);
    expect(TIGER_SKIN_ID).toBe(70);
    expect(isFestiveSkin(70)).toBe(false);
    expect(isSelectableSkin(70)).toBe(false);
  });

  it("платні, не преміум й не особливі, обираються; категорія аналітики - festive", () => {
    for (const id of FESTIVE_SKIN_IDS) {
      expect(isSelectableSkin(id)).toBe(true);
      expect(isPaidSkin(id)).toBe(true);
      expect(isPremiumSkin(id)).toBe(false);
      expect(isSpecialSkin(id)).toBe(false);
      expect(skinCategory(id)).toBe("festive");
    }
  });

  it("кожен має свою прикрасу з малюнком, статичний (без анімації), вівця з чорною мордочкою", () => {
    // «Зимняя сказка» (83-92) рисуется отдельным модулем
    const classic = FESTIVE_SKIN_IDS.filter((id) => id < 83);
    const decos = classic.map((id) => skinOf(id).deco);
    expect(new Set(decos).size).toBe(12);
    expect([...decos].sort()).toEqual([...FESTIVE_DECOS].sort());
    for (const id of classic) {
      const s = skinOf(id);
      expect(s.kind).toBe("sheep");
      expect(s.anim).toBeUndefined();
      expect(animLayers(s)).toBe(0);
      expect(isFestiveDeco(s.deco)).toBe(true);
      expect(festiveDecoHasArt(s.deco!)).toBe(true);
      expect(festiveExtent(s)).toBeGreaterThan(1.3);
      expect(s.face).toBe("#17110f");
    }
  });
});
