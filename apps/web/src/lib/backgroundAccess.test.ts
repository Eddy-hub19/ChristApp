import { describe, expect, it } from "vitest";
import { backgroundOrDefault, canUseBackground, isPaidBackground } from "./backgroundAccess";

describe("backgroundAccess", () => {
  it("бесплатные фоны доступны всем", () => {
    for (const id of ["scene-cabin", "plum", "night", "forest", "desert", "aurora"]) {
      expect(isPaidBackground(id)).toBe(false);
      expect(canUseBackground(id, [], false)).toBe(true);
    }
  });

  it("платные: нужна покупка или админ", () => {
    expect(isPaidBackground("scene-sky")).toBe(true);
    expect(canUseBackground("scene-sky", [], false)).toBe(false);
    expect(canUseBackground("scene-sky", ["scene-sea"], false)).toBe(false);
    expect(canUseBackground("scene-sky", ["scene-sky"], false)).toBe(true);
    expect(canUseBackground("scene-sky", [], true)).toBe(true);
  });

  it("откат на фон по умолчанию только для недоступного платного", () => {
    expect(backgroundOrDefault("scene-winter", [], false)).toBe("scene-cabin");
    expect(backgroundOrDefault("scene-winter", ["scene-winter"], false)).toBeNull();
    expect(backgroundOrDefault("scene-winter", [], true)).toBeNull();
    expect(backgroundOrDefault("plum", [], false)).toBeNull();
  });
});
