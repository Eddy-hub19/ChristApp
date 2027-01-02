import { describe, it, expect } from "vitest";
import { INTERIORS } from "./kingdomMap";
import { ZONE_ART } from "./kingdomZoneArt";
import { WinterClient } from "./winter/state";

const ctx = new Proxy({}, { get: (_t, k) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) as unknown as CanvasRenderingContext2D;

/** Оформление каждой сюжетной зоны рисуется без исключений при пустом и полном состоянии. */
describe("оформление сюжетных зон", () => {
  for (const zid of Object.keys(ZONE_ART).map(Number))
    for (const seen of [0, 0x3fffffff])
      it(`зона ${zid}, точки ${seen ? "все" : "никакие"}`, () => {
        const def = INTERIORS[zid];
        const art = ZONE_ART[zid];
        const zones = INTERIORS.map(() => [0x3ff, seen]);
        const world = { chapter: 99, zones, zoneOpen: () => true, storySeen: () => seen, fightPoint: () => null, pointSeen: (_z: number, p: number) => ((seen >> p) & 1) === 1, mySection: () => 3, winter: new WinterClient(), players: [], rabbit: { mask: 0, from: 0, ms: 0 } } as never;
        const P = (x: number, y: number) => ({ X: x, Y: y });
        art.floor(ctx, P, 1, world, def, 1000, 800, 600);
        const pcs = art.pieces(world, def);
        expect(pcs.length).toBeGreaterThan(10);
        for (const pc of pcs) pc.draw({ c: ctx, P, z: 1, world, now: 1000, night: 0, gate: 0, W: 800, H: 600, lights: [] } as never);
        art.lights(world, def);
        expect(art.dark(world, def)).toBeGreaterThan(0);
      });
});
