// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { disposeFpsMeter, dprFromUrl, fpsMeter } from "./flockFps";

afterEach(() => {
  disposeFpsMeter();
  window.history.replaceState(null, "", "/");
});

describe("?dpr", () => {
  it("принимает только 1, 2, 3", () => {
    expect(dprFromUrl("?dpr=1")).toBe(1);
    expect(dprFromUrl("?dpr=3")).toBe(3);
    expect(dprFromUrl("?dpr=4")).toBeNull();
    expect(dprFromUrl("?dpr=abc")).toBeNull();
    expect(dprFromUrl("")).toBeNull();
  });
});

describe("?fps=1", () => {
  it("без параметра замера нет", () => {
    expect(fpsMeter()).toBeNull();
  });

  it("с параметром считает FPS и p95 за окно и раз в секунду обновляет блок", () => {
    window.history.replaceState(null, "", "/?fps=1");
    const m = fpsMeter()!;
    expect(m).not.toBeNull();
    m.canvasW = 780;
    m.canvasH = 1688;
    m.dpr = 2;
    m.stats.players = 7;
    m.packet(2);
    m.packet(4);
    // 100 кадров по 20 мс (50 FPS) и один медленный
    let t = 0;
    for (let i = 0; i < 100; i++) m.frame((t += 20), i === 50 ? 60 : 20);
    const el = document.body.lastElementChild as HTMLElement;
    expect(el.style.pointerEvents).toBe("none");
    expect(el.style.backdropFilter).toBe("");
    expect(el.textContent).toMatch(/FPS 4\d/);
    expect(el.textContent).toContain("780×1688");
    expect(el.textContent).toContain("игроков 7");
  });
});
