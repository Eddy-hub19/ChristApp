import { describe, expect, it } from "vitest";
import { createHoldTracker } from "./flockHold";

describe("кнопка с удержанием", () => {
  it("нажал - зажата, отпустил - нет; при многократных нажатиях всегда включается заново", () => {
    const h = createHoldTracker();
    for (let i = 0; i < 20; i += 1) {
      expect(h.press(i)).toBe(true);
      expect(h.held).toBe(true);
      h.release(i);
      expect(h.held).toBe(false);
    }
  });

  it("потеряно «отпускание» (pointercancel не пришёл): releaseAll чистит, следующее нажатие работает", () => {
    const h = createHoldTracker();
    h.press(1);
    h.releaseAll(); // свернули приложение / blur / visibilitychange
    expect(h.held).toBe(false);
    h.press(2);
    expect(h.held).toBe(true);
    h.release(2);
    expect(h.held).toBe(false);
  });

  it("мультитач: два пальца на кнопке, отпускание одного не гасит второй", () => {
    const h = createHoldTracker();
    h.press(1);
    h.press(2);
    h.release(1);
    expect(h.held).toBe(true);
    h.release(2);
    expect(h.held).toBe(false);
  });

  it("чужой указатель (палец джойстика) не влияет на кнопку", () => {
    const h = createHoldTracker();
    h.press(5);
    h.release(9);
    expect(h.held).toBe(true);
  });

  it("недоступная кнопка нажатие не принимает и не залипает", () => {
    const h = createHoldTracker();
    expect(h.press(1, false)).toBe(false);
    expect(h.held).toBe(false);
  });

  it("повторное отпускание безвредно", () => {
    const h = createHoldTracker();
    h.release(1);
    h.press(1);
    h.release(1);
    h.release(1);
    expect(h.held).toBe(false);
  });
});
