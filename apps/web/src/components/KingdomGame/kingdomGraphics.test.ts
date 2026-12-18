import { describe, expect, it } from "vitest";
import { GraphicsClock, KingdomTraffic } from "./kingdomGraphics";

function render(clock: GraphicsClock, hz: number, seconds: number, elapsed: number, start = 0) {
  let frames = 0;
  const results = [];
  for (let i = 1; i <= hz * seconds; i++) {
    const now = start + i * 1000 / hz;
    if (!clock.due(now)) continue;
    frames++;
    const stats = clock.record(now, elapsed);
    if (stats) results.push(stats);
  }
  return { frames, results };
}

describe("Kingdom graphics cadence", () => {
  it.each([
    ["high", 60],
    ["balanced", 45],
    ["saver", 30],
  ] as const)("keeps %s near %d FPS at both 60 and 120 Hz", (mode, fps) => {
    for (const hz of [60, 120]) {
      const { frames } = render(new GraphicsClock(mode), hz, 8, 2);
      expect(Math.abs(frames - fps * 8)).toBeLessThanOrEqual(2);
    }
  });

  it("adapts after sustained pressure and requires a longer stable interval to recover", () => {
    const clock = new GraphicsClock("auto");
    expect(clock.quality).toBe("balanced");
    render(clock, 60, 9, 23);
    expect(clock.quality).toBe("saver");
    render(clock, 60, 5, 2, 9000);
    expect(clock.quality).toBe("saver");
    render(clock, 60, 17, 2, 14000);
    expect(clock.quality).toBe("balanced");
    clock.reset();
    expect(clock.due(90_000)).toBe(true);
  });

  it("reports p95 and traffic rates over bounded windows", () => {
    const clock = new GraphicsClock("high");
    expect(render(clock, 60, 4, 2).results[0]).toMatchObject({ mean: 2, p95: 2, missed: 0 });
    const traffic = new KingdomTraffic();
    traffic.incoming("note", "Крила");
    traffic.outgoing("i", [0, 1]);
    const sample = traffic.take(1);
    expect(sample).toMatchObject({ rx: 1, tx: 1 });
    expect(sample.rxBytes).toBe(new TextEncoder().encode(JSON.stringify(["note", "Крила"])).length);
    expect(traffic.take(1)).toEqual({ rx: 0, tx: 0, rxBytes: 0, txBytes: 0 });
  });
});
