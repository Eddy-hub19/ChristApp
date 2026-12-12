// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let path = "/chat";
vi.mock("@/i18n/navigation", () => ({ usePathname: () => path }));

import SnowEffect from "./SnowEffect";
import { SNOW_STORAGE_KEY, setSnowEnabled } from "@/lib/snow";

let host: HTMLDivElement;
let root: Root;
let reduced = false;
let raf: Map<number, FrameRequestCallback>;
let rafId = 0;
const canvases = () => document.querySelectorAll("canvas[data-snow-canvas]").length;
const render = () => act(() => root.render(<SnowEffect />));
const go = (p: string) => {
  path = p;
  render();
};

beforeEach(() => {
  window.localStorage.clear();
  reduced = false;
  path = "/chat";
  raf = new Map();
  rafId = 0;
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce") ? reduced : false, addEventListener() {}, removeEventListener() {} }));
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    raf.set(++rafId, cb);
    return rafId;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => void raf.delete(id));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    setTransform() {}, clearRect() {}, beginPath() {}, moveTo() {}, arc() {}, fill() {}, fillStyle: "",
  } as unknown as CanvasRenderingContext2D);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("SnowEffect", () => {
  it.each(["/chat", "/profile", "/profile/u1", "/bible", "/bible/john/3"])("есть на %s", (p) => {
    path = p;
    render();
    expect(canvases()).toBe(1);
  });

  it.each(["/chat/room-1", "/games", "/games/flock", "/settings", "/admin", "/cinema/r1", "/movie", "/music", "/", "/privacy", "/terms", "/register"])(
    "нет на %s: ни холста, ни rAF",
    (p) => {
      path = p;
      render();
      expect(canvases()).toBe(0);
      expect(raf.size).toBe(0);
    },
  );

  it("уход со страницы убирает холст и отменяет rAF, возврат запускает заново", () => {
    render();
    expect(canvases()).toBe(1);
    expect(raf.size).toBe(1);
    go("/chat/room-1");
    expect(canvases()).toBe(0);
    expect(raf.size).toBe(0);
    go("/bible/john/1");
    expect(canvases()).toBe(1);
    go("/games/flock");
    expect(canvases()).toBe(0);
    expect(raf.size).toBe(0);
  });

  it("переход между разрешёнными страницами не плодит холсты", () => {
    render();
    go("/profile");
    go("/bible");
    expect(canvases()).toBe(1);
  });

  it("настройка «снег выключен» отключает везде и включается обратно", () => {
    window.localStorage.setItem(SNOW_STORAGE_KEY, "0");
    render();
    expect(canvases()).toBe(0);
    act(() => setSnowEnabled(true));
    expect(canvases()).toBe(1);
    act(() => setSnowEnabled(false));
    expect(canvases()).toBe(0);
    expect(raf.size).toBe(0);
  });

  it("prefers-reduced-motion: снега нет", () => {
    reduced = true;
    render();
    expect(canvases()).toBe(0);
  });

  it("холст не перехватывает касания и DPR ограничен", () => {
    vi.stubGlobal("devicePixelRatio", 3);
    render();
    const c = document.querySelector<HTMLCanvasElement>("canvas[data-snow-canvas]")!;
    expect(c.style.pointerEvents).toBe("none");
    expect(c.width / window.innerWidth).toBeLessThanOrEqual(1.5 + 1e-6);
  });

  it("в кадре нет чтения DOM: кадр не вызывает измерений макета", () => {
    render();
    const gbcr = vi.spyOn(Element.prototype, "getBoundingClientRect");
    const efp = vi.fn();
    (document as unknown as { elementsFromPoint: unknown }).elementsFromPoint = efp;
    for (let i = 0; i < 5; i++) {
      const [[id, cb]] = [...raf.entries()];
      raf.delete(id);
      act(() => cb(1000 + i * 16.7));
    }
    expect(gbcr).not.toHaveBeenCalled();
    expect(efp).not.toHaveBeenCalled();
  });

  it("в фоновой вкладке кадры приостановлены, при возврате продолжаются", () => {
    render();
    expect(raf.size).toBe(1);
    let hidden = true;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(raf.size).toBe(0);
    hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(raf.size).toBe(1);
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
  });
});
