import { beforeEach, describe, expect, it, vi } from "vitest";

/** Любой узел Web Audio: цепочки connect/set/setTargetAtTime принимаются и ничего не делают. */
const node = (): unknown =>
  new Proxy(function () {} as unknown as Record<string, unknown>, {
    get: (_t, k) => (k === "sampleRate" ? 8000 : k === "currentTime" ? 0 : k === "getChannelData" ? () => new Float32Array(16) : node()),
    set: () => true,
    apply: () => node(),
  });

const plays: number[] = [];
const loops = { started: 0 };

vi.mock("./kingdomSound", () => ({
  synthBus: () => ({ c: node(), out: node() }),
  playSynth: (_f: unknown, vol: number) => void plays.push(vol),
  trackAmbientSource: () => {},
}));
vi.mock("./kingdomMountainSound", () => ({ tone: () => {}, hiss: () => {} }));

import { ShipSound } from "./kingdomShipSound";

interface Stub {
  me: { x: number; y: number; deck: boolean };
  ship: { launch: number; nav: { moored: boolean } };
  navNow: { x: number; y: number; v: number; w: number; aK: number; sK: number; gK: number };
  shipBumpAt: number;
}
const world = (): Stub => ({ me: { x: -250, y: 2860, deck: true }, ship: { launch: 2, nav: { moored: false } }, navNow: { x: -250, y: 2860, v: 0, w: 0, aK: 0, sK: 1, gK: 0 }, shipBumpAt: 0 });
const upd = (s: ShipSound, w: Stub, now: number) => s.update(w as never, now);

describe("ShipSound: звуки по изменениям состояния", () => {
  beforeEach(() => {
    plays.length = 0;
    loops.started = 0;
    vi.spyOn(Math, "random").mockReturnValue(0.5);
  });

  it("без изменений состояния действий не слышно (кроме редкого скрипа)", () => {
    const s = new ShipSound();
    const w = world();
    upd(s, w, 0);
    plays.length = 0;
    for (let t = 80; t < 1500; t += 80) upd(s, w, t);
    expect(plays.length).toBeLessThanOrEqual(1);
  });

  it("спуск якоря: цепь (не чаще таймера), плеск, удар при достижении дна; подъём - цепь, храповик, стук в клюзе", () => {
    const s = new ShipSound();
    const w = world();
    upd(s, w, 0);
    plays.length = 0;
    for (let i = 1; i <= 20; i++) {
      w.navNow.aK = i / 20;
      upd(s, w, i * 80);
    }
    const down = plays.length;
    expect(down).toBeGreaterThan(5);
    expect(down).toBeLessThan(40);
    plays.length = 0;
    for (let i = 19; i >= 0; i--) {
      w.navNow.aK = i / 20;
      upd(s, w, 2000 + (20 - i) * 80);
    }
    expect(plays.length).toBeGreaterThan(5);
  });

  it("паруса, трап, швартовка, отдача швартовов и удар о берег дают звуки только в момент перемены", () => {
    const s = new ShipSound();
    const w = world();
    upd(s, w, 0);
    plays.length = 0;
    w.navNow.sK = 0.5;
    upd(s, w, 80);
    expect(plays.length).toBe(1);
    plays.length = 0;
    w.navNow.gK = 0.4;
    upd(s, w, 160);
    expect(plays.length).toBe(1);
    plays.length = 0;
    w.ship.nav.moored = true;
    upd(s, w, 240);
    expect(plays.length).toBe(1);
    plays.length = 0;
    w.ship.nav.moored = false;
    upd(s, w, 320);
    expect(plays.length).toBe(1);
    plays.length = 0;
    w.shipBumpAt = 1;
    upd(s, w, 400);
    expect(plays.length).toBe(1);
    plays.length = 0;
    upd(s, w, 480);
    expect(plays.length).toBe(0);
  });

  it("корабль не на воде или нет игрока - тишина и освобождение источников", () => {
    const s = new ShipSound();
    const w = world();
    upd(s, w, 0);
    w.ship.launch = 1;
    plays.length = 0;
    expect(() => upd(s, w, 80)).not.toThrow();
    w.ship.launch = 2;
    (w as { me: unknown }).me = null;
    expect(() => upd(s, w, 160)).not.toThrow();
    expect(plays.length).toBe(0);
    expect(() => s.dispose()).not.toThrow();
  });

  it("далеко от корабля на берегу звуков действий не слышно", () => {
    const s = new ShipSound();
    const w = world();
    w.me = { x: 1200, y: 400, deck: false };
    upd(s, w, 0);
    plays.length = 0;
    w.navNow.aK = 0.5;
    w.shipBumpAt = 3;
    upd(s, w, 80);
    expect(plays.length).toBe(0);
  });
});
