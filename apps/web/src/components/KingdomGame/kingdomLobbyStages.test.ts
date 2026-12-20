import { describe, expect, it } from "vitest";
import { KINGDOM_STAGES, kingdomStageFor } from "./kingdomLobbyStages";
import { existsSync } from "node:fs";
import { join } from "node:path";

describe("kingdomStageFor", () => {
  it("главы 1-5 early, 6-15 middle, 16-30 advanced", () => {
    for (const c of [1, 3, 5]) expect(kingdomStageFor(c).id).toBe("early");
    for (const c of [6, 10, 15]) expect(kingdomStageFor(c).id).toBe("middle");
    for (const c of [16, 26, 30]) expect(kingdomStageFor(c).id).toBe("advanced");
  });
  it("после кампании и при мусоре остаётся ближайшая допустимая стадия", () => {
    expect(kingdomStageFor(31).id).toBe("advanced");
    expect(kingdomStageFor(100).id).toBe("advanced");
    expect(kingdomStageFor(0).id).toBe("early");
    expect(kingdomStageFor(NaN).id).toBe("early");
  });
  it("расширяется конфигом", () => {
    const more = [...KINGDOM_STAGES, { id: "x", from: 31, image: "/x.webp" }];
    expect(kingdomStageFor(31, more).id).toBe("x");
    expect(kingdomStageFor(30, more).id).toBe("advanced");
  });
  it("стадии отсортированы и файлы существуют", () => {
    for (let i = 1; i < KINGDOM_STAGES.length; i++) expect(KINGDOM_STAGES[i].from).toBeGreaterThan(KINGDOM_STAGES[i - 1].from);
    for (const s of KINGDOM_STAGES) expect(existsSync(join(process.cwd(), "public", s.image))).toBe(true);
  });
});
