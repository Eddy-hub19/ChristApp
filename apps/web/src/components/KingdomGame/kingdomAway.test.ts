import { describe, expect, it } from "vitest";
import { showNote } from "./kingdomAway";
import { SITES, SPAWN } from "./kingdomMap";

describe("уведомления дома", () => {
  const foxIsle = { x: 1529, y: 3082 };
  const temple = { x: 8242, y: 879 };

  it("дома показываются, на острове и в храме - нет", () => {
    expect(showNote("newResident", SPAWN)).toBe(true);
    expect(showNote("newResident", foxIsle)).toBe(false);
    expect(showNote("siege", temple)).toBe(false);
    // баг-репорт: горный остров
    expect(showNote("wounded", { x: 15533, y: 768 })).toBe(false);
  });

  it("сюжетные идут везде", () => {
    for (const kind of ["foxEnd", "freedCells", "homeAgain", "chapter", "surrender"]) expect(showNote(kind, foxIsle)).toBe(true);
  });

  it("стройка дома не слышна вдали", () => {
    expect(showNote("built", SPAWN, SITES[0])).toBe(true);
    expect(showNote("built", foxIsle, SITES[0])).toBe(false);
  });
});
