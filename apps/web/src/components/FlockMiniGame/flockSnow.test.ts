import { describe, expect, it } from "vitest";
import { FlockModel, type FlockCfg } from "./flockModel";
import { SnowField, snowFactorOf, type SnowWelcome } from "./flockSnow";

const N = 34;
const welcome = (over: Partial<SnowWelcome> = {}): SnowWelcome => ({
  g: 100,
  n: N,
  lv: 7,
  ms: 0.65,
  d: "7".repeat(N * N),
  balls: [[5, 400, 400]],
  carry: 3,
  have: 1,
  range: 900,
  speed: 1100,
  ...over,
});

const cfg: FlockCfg = {
  pid: 1,
  arenaId: 1,
  world: 3400,
  chunk: 320,
  tickHz: 10,
  radiusK: 4.2,
  speed: { base: 330, exp: -0.18, min: 62, boost: 1.5 },
  durations: { speed: 7000 },
  magnetRadius: 340,
  view: { base: 400, perSqrtMass: 6.5, max: 1100 },
  pauseMs: 20000,
  resumeToken: "0123456789abcdef0123456789abcdef",
  resumed: false,
  resumeFailed: false,
};

describe("Снежная деревня: клиентское зеркало", () => {
  it("сетка разбирается из строки цифр; формула скорости та же, что на сервере (1 - maxSlow * уровень / levels)", () => {
    const d = "7".repeat(N * N).split("");
    d[0] = "0";
    d[1] = "3";
    const f = new SnowField(welcome({ d: d.join("") }));
    expect(f.levelAt(50, 50)).toBe(0);
    expect(f.levelAt(150, 50)).toBe(3);
    expect(f.levelAt(1000, 1000)).toBe(7);
    expect(snowFactorOf(f, 50, 50)).toBe(1);
    expect(snowFactorOf(f, 1000, 1000)).toBeCloseTo(0.35, 6);
    expect(snowFactorOf(f, 150, 50)).toBeCloseTo(1 - (0.65 * 3) / 7, 6);
    expect(snowFactorOf(null, 1, 1)).toBe(1);
  });

  it("пачка sn (idx*8+уровень) меняет уровни; индексы вне сетки игнорируются", () => {
    const f = new SnowField(welcome());
    f.apply([5 * 8 + 2, (N + 7) * 8 + 0, 99999 * 8 + 1]);
    expect(f.level[5]).toBe(2);
    expect(f.level[N + 7]).toBe(0);
    expect(f.level.every((l, i) => i === 5 || i === N + 7 || l === 7)).toBe(true);
  });

  it("модель: welcome кладёт снежки и карман, события sba/sbs/sbh работают", () => {
    const m = new FlockModel(cfg);
    m.initSnow(welcome());
    expect(m.snowBalls.size).toBe(1);
    expect(m.snowCarry).toBe(1);
    expect(m.snowCarryMax).toBe(3);
    m.applySnowItems({ a: [[9, 10, 20]], d: [5] });
    expect([...m.snowBalls.keys()]).toEqual([9]);
    m.applySnowShots([{ id: 3, pid: 1, x: 0, y: 0, vx: 100, vy: 0, life: 500 }], 1000);
    expect(m.snowShots.size).toBe(1);
    const mine = m.applySnowHits([{ id: 3, x: 50, y: 0, pid: 1, k: 1, m: 50 }], 1100);
    expect(mine).toBe(true);
    expect(m.snowShots.size).toBe(0);
    expect(m.snowFx).toHaveLength(1);
    m.initSnow(undefined);
    expect(m.snow).toBeNull();
    expect(m.snowBalls.size).toBe(0);
  });

  it("в глубоком снегу своя клетка проходит за шаг меньше, чем на чистом", () => {
    const run = (level: string) => {
      const m = new FlockModel(cfg);
      m.initSnow(welcome({ d: level.repeat(N * N) }));
      m.applyState({
        tick: 1, alive: true, total: 30, selfPid: 1, effects: [], forgetChunks: [], chunks: [], foodEvents: [],
        players: [{ pid: 1, skin: 0, bot: false, name: "me" }], cells: [{ id: 1, pid: 1, x: 1500, y: 1500, mass: 30, fx: 0 }],
        thorns: [], blobs: [], bonuses: [], paused: [],
      });
      const c = m.cells.get(1)!;
      m.step(0.1, { angle: 0, power: 1 }, 1000);
      return c.x - 1500;
    };
    const deep = run("7");
    const clear = run("0");
    expect(clear).toBeGreaterThan(deep * 2);
  });
});
