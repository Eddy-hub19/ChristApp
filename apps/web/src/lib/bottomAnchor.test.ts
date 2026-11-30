import { describe, expect, it } from "vitest";
import { anchorToBottom, anchoredScrollTop } from "./bottomAnchor";

/** Минимальная подмена прокручиваемого контейнера: считает scrollTop по формуле браузера и умеет вызывать подписчиков. */
function fakeBox(init: { scrollHeight: number; clientHeight: number; scrollTop: number }) {
  const listeners: Record<string, Array<() => void>> = {};
  const box = {
    ...init,
    addEventListener: (type: string, cb: () => void) => {
      (listeners[type] ??= []).push(cb);
    },
    removeEventListener: (type: string, cb: () => void) => {
      listeners[type] = (listeners[type] ?? []).filter((x) => x !== cb);
    },
    /** Как браузер: scrollTop не выходит за [0, scrollHeight - clientHeight]. */
    scrollBy(to: number) {
      box.scrollTop = Math.min(Math.max(0, to), box.scrollHeight - box.clientHeight);
      listeners.scroll?.forEach((cb) => cb());
    },
    listeners,
  };
  return box;
}

function fakeObserver() {
  let cb: (() => void) | null = null;
  let disconnected = false;
  class RO {
    constructor(callback: () => void) {
      cb = callback;
    }
    observe() {}
    disconnect() {
      disconnected = true;
    }
  }
  return { RO, fire: () => cb?.(), isDisconnected: () => disconnected };
}

describe("anchoredScrollTop", () => {
  it("keeps the distance to the bottom", () => {
    expect(anchoredScrollTop(2000, 500, 0)).toBe(1500);
    expect(anchoredScrollTop(2000, 300, 120)).toBe(1580);
  });
  it("never goes below zero", () => {
    expect(anchoredScrollTop(400, 500, 0)).toBe(0);
    expect(anchoredScrollTop(1000, 500, 900)).toBe(0);
  });
});

describe("anchorToBottom", () => {
  it("scrolls with the keyboard: shrinking the list keeps the last message in view", () => {
    const box = fakeBox({ scrollHeight: 3000, clientHeight: 700, scrollTop: 2300 }); // у самого низа
    const o = fakeObserver();
    anchorToBottom(box as never, o.RO as never);

    box.clientHeight = 400; // клавиатура открылась
    o.fire();
    expect(box.scrollHeight - box.scrollTop - box.clientHeight).toBe(0);
    expect(box.scrollTop).toBe(2600);

    box.clientHeight = 700; // закрылась
    o.fire();
    expect(box.scrollHeight - box.scrollTop - box.clientHeight).toBe(0);
    expect(box.scrollTop).toBe(2300);
  });

  it("keeps the offset when the user had scrolled up", () => {
    const box = fakeBox({ scrollHeight: 3000, clientHeight: 700, scrollTop: 1000 });
    const o = fakeObserver();
    anchorToBottom(box as never, o.RO as never);
    box.scrollBy(1000); // событие scroll запоминает расстояние (1300)

    box.clientHeight = 450;
    o.fire();
    expect(box.scrollHeight - box.scrollTop - box.clientHeight).toBe(1300);
  });

  it("follows every animation frame of a gradual resize", () => {
    const box = fakeBox({ scrollHeight: 3000, clientHeight: 700, scrollTop: 2300 });
    const o = fakeObserver();
    anchorToBottom(box as never, o.RO as never);
    for (const h of [660, 600, 520, 450, 400]) {
      box.clientHeight = h;
      o.fire();
      expect(box.scrollHeight - box.scrollTop - box.clientHeight).toBe(0);
    }
  });

  it("does nothing when the height did not change", () => {
    const box = fakeBox({ scrollHeight: 3000, clientHeight: 700, scrollTop: 1234 });
    const o = fakeObserver();
    anchorToBottom(box as never, o.RO as never);
    o.fire();
    expect(box.scrollTop).toBe(1234);
  });

  it("ignores scroll events fired while the height changed but the anchor has not run yet", () => {
    const box = fakeBox({ scrollHeight: 3000, clientHeight: 700, scrollTop: 1700 }); // расстояние 600
    const o = fakeObserver();
    anchorToBottom(box as never, o.RO as never);

    box.clientHeight = 500; // анимация уже шагнула, якорь ещё не сработал
    box.scrollBy(1700); // scroll-событие с временным расстоянием 800 не должно стать новой целью
    o.fire();
    expect(box.scrollHeight - box.scrollTop - box.clientHeight).toBe(600);
  });

  it("does not treat its own scrollTop correction as a user scroll", () => {
    const box = fakeBox({ scrollHeight: 3000, clientHeight: 700, scrollTop: 2300 });
    const o = fakeObserver();
    anchorToBottom(box as never, o.RO as never);
    box.clientHeight = 400;
    o.fire(); // якорь сам подвинул scrollTop
    box.scrollBy(box.scrollTop); // придёт «собственное» scroll-событие
    box.clientHeight = 300;
    o.fire();
    expect(box.scrollHeight - box.scrollTop - box.clientHeight).toBe(0);
  });

  it("stops listening after cleanup", () => {
    const box = fakeBox({ scrollHeight: 3000, clientHeight: 700, scrollTop: 2300 });
    const o = fakeObserver();
    const stop = anchorToBottom(box as never, o.RO as never);
    stop();
    expect(o.isDisconnected()).toBe(true);
    expect(box.listeners.scroll ?? []).toHaveLength(0);
  });

  it("is a no-op without ResizeObserver", () => {
    const box = fakeBox({ scrollHeight: 3000, clientHeight: 700, scrollTop: 100 });
    expect(() => anchorToBottom(box as never)()).not.toThrow();
  });
});
