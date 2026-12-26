import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import ua from "../../../messages/ua.json";
import { crewCues, SCRIPTS } from "./kingdomCrew";
import { isleMix, type IsleScene } from "./kingdomIsleSound";

const calm = { sea: null, storm: null, point: null };

describe("chapter 11 crew talk", () => {
  it("talks through the passage in order and never repeats itself", () => {
    const seen = new Set<string>();
    expect(crewCues({ ...calm, sea: 0 }, seen)).toEqual(["cast"]);
    expect(crewCues({ ...calm, sea: 0 }, seen)).toEqual([]);
    expect(crewCues({ ...calm, sea: 42 }, seen)).toEqual(["bay", "clouds"]);
    expect(crewCues({ ...calm, sea: 80 }, seen)).toEqual(["wind"]);
    expect(crewCues({ ...calm, storm: { left: 60_000, flood: 0, crash: -1, tasks: [{ kind: 0 }] } }, seen)).toEqual(["storm", "leak"]);
  });

  it("starts over after a restart from the pier", () => {
    const seen = new Set(["cast", "bay", "storm"]);
    expect(crewCues({ ...calm, sea: 0 }, seen)).toEqual(["cast"]);
  });

  it("has a text for every line in every language", () => {
    for (const m of [ru, ua, en]) {
      const crew = m.kingdom.crew as unknown as { who: Record<string, string>; lines: Record<string, Record<string, string>> };
      for (const [id, speakers] of Object.entries(SCRIPTS)) {
        speakers.forEach((who, i) => {
          expect(crew.who[who]).toBeTruthy();
          expect(crew.lines[id]?.[i], `${id}.${i}`).toBeTruthy();
        });
      }
    }
  });
});

describe("chapter 11 sound mix", () => {
  const scene: IsleScene = { sea: null, storm: null, section: 1, night: false, falls: 1e9 };

  it("builds the weather up during the passage", () => {
    const early = isleMix({ ...scene, section: -1, sea: 5 });
    const late = isleMix({ ...scene, section: -1, sea: 95 });
    expect(late.wind).toBeGreaterThan(early.wind);
    expect(early.thunder).toBe(false);
    expect(late.thunder).toBe(true);
  });

  it("gives jungle, cave, waterfall and night their own sound", () => {
    expect(isleMix(scene).birds).toBeGreaterThan(0);
    expect(isleMix({ ...scene, section: 3 })).toMatchObject({ drip: true, birds: 0, rain: 0 });
    expect(isleMix({ ...scene, section: 2, falls: 0 }).falls).toBeGreaterThan(isleMix({ ...scene, section: 2, falls: 500 }).falls);
    expect(isleMix({ ...scene, night: true })).toMatchObject({ owl: true, birds: 0 });
    expect(isleMix({ ...scene, section: -1 })).toMatchObject({ wind: 0, surf: 0 });
  });
});
