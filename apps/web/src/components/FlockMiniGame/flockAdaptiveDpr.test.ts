import { describe, expect, it } from "vitest";
import { AdaptiveDpr, DPR_STEPS, budgetForDevice } from "./flockAdaptiveDpr";

/** Прогоняет кадры постоянной длины; возвращает время и сколько раз менялась ступень. */
function run(a: AdaptiveDpr, from: number, ms: number, interval: number, work: number) {
  let t = from;
  let changes = 0;
  while (t - from < ms) {
    t += interval;
    if (a.frame(t, interval, work)) changes++;
  }
  return { t, changes };
}

describe("AdaptiveDpr", () => {
  it("тяжёлые кадры (45 мс) плавно снижают разрешение ступенями", () => {
    const a = new AdaptiveDpr({ budgetMs: 24 });
    expect(a.scale).toBe(1);
    const r = run(a, 1000, 6000, 45, 40);
    expect(r.changes).toBeGreaterThanOrEqual(2);
    expect(a.scale).toBeLessThan(1);
    expect(DPR_STEPS).toContain(a.scale);
  });

  it("кадры в бюджете ничего не меняют", () => {
    const a = new AdaptiveDpr({ budgetMs: 18 });
    const r = run(a, 1000, 20000, 16.7, 6);
    expect(r.changes).toBe(0);
    expect(a.scale).toBe(1);
  });

  it("после нагрузки с запасом возвращается, но не раньше upAfterMs", () => {
    const a = new AdaptiveDpr({ budgetMs: 18 });
    let r = run(a, 1000, 3000, 40, 35);
    r = run(a, r.t, 2500, 16.7, 3); // окно оценки со смешанными кадрами ещё может сдвинуть ступень
    const low = a.scale;
    expect(low).toBeLessThan(1);
    r = run(a, r.t, 3000, 16.7, 3);
    expect(a.scale).toBe(low); // рано
    run(a, r.t, 20000, 16.7, 3);
    expect(a.scale).toBeGreaterThan(low);
  });

  it("не дребезжит: подъём провалился -> выше этой ступени не пробуем", () => {
    const a = new AdaptiveDpr({ budgetMs: 18, upAfterMs: 4000, settleMs: 500 });
    let t = 1000;
    let changes = 0;
    // «железо» тянет только ступень >= 2 (при более высоком разрешении кадр 30 мс)
    for (let i = 0; i < 6000 && t < 120_000; i++) {
      const heavy = a.scale > DPR_STEPS[2];
      const interval = heavy ? 30 : 16.7;
      const work = heavy ? 26 : 4;
      t += interval;
      if (a.frame(t, interval, work)) changes++;
    }
    expect(a.scale).toBe(DPR_STEPS[2]);
    expect(changes).toBeLessThanOrEqual(6); // 2 снижения + пара неудачных подъёмов, дальше тишина
  });

  it("длинный залип (вкладка в фоне) в среднее не попадает", () => {
    const a = new AdaptiveDpr({ budgetMs: 18 });
    let t = 1000;
    for (let i = 0; i < 100; i++) {
      t += 16.7;
      a.frame(t, 16.7, 5);
    }
    t += 5000;
    expect(a.frame(t, 5000, 5)).toBe(false);
    expect(a.scale).toBe(1);
  });

  it("ступени кончились, а кадры тяжёлые: включается облегчение эффектов, потом выключается", () => {
    const a = new AdaptiveDpr({ budgetMs: 24, upAfterMs: 3000 });
    const r = run(a, 1000, 20000, 60, 55);
    expect(a.scale).toBe(DPR_STEPS[DPR_STEPS.length - 1]);
    expect(a.lowFx).toBe(true);
    run(a, r.t, 20000, 16.7, 2);
    expect(a.lowFx).toBe(false);
  });

  it("бюджет: телефон мягче ПК", () => {
    expect(budgetForDevice(true)).toBeGreaterThan(budgetForDevice(false));
  });
});
