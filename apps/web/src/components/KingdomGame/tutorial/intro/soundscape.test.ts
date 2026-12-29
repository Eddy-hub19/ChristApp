import { afterEach, describe, expect, it, vi } from "vitest";
import { createSoundscape } from "./soundscape";

const sound = vi.hoisted(() => ({ on: true }));
vi.mock("../../kingdomSound", () => ({ soundOn: () => sound.on, soundSettings: () => ({ master: 1, ambient: 0.6, effects: 1 }) }));

class FakeContext {
  static all: FakeContext[] = [];
  state = "running";
  currentTime = 0;
  destination = {};
  constructor() {
    FakeContext.all.push(this);
  }
  createGain() {
    return { gain: { value: 0, setTargetAtTime: vi.fn() }, connect: vi.fn() };
  }
  close() {
    this.state = "closed";
    return Promise.resolve();
  }
  resume() {
    return Promise.resolve();
  }
  suspend() {
    return Promise.resolve();
  }
}

describe("окружение вступления", () => {
  afterEach(() => {
    sound.on = true;
    FakeContext.all = [];
    vi.unstubAllGlobals();
  });
  const stub = () => {
    vi.stubGlobal("window", Object.assign(new EventTarget(), { AudioContext: FakeContext }));
    vi.stubGlobal("document", Object.assign(new EventTarget(), { hidden: false }));
    vi.stubGlobal("fetch", () => new Promise(() => {}));
  };

  it("закрывает контекст при выходе из вступления", () => {
    stub();
    const scape = createSoundscape();
    scape.scene("build");
    scape.dispose();
    expect(FakeContext.all).toHaveLength(1);
    expect(FakeContext.all[0].state).toBe("closed");
  });

  it("при выключенном звуке не создаёт ничего", () => {
    stub();
    sound.on = false;
    createSoundscape().scene("sail");
    expect(FakeContext.all).toHaveLength(0);
  });
});
