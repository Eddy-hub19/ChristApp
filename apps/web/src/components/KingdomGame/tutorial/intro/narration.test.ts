import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIP_FPS, LIPS } from "./lipsync";
import { createNarrator, NARRATION, STALL_MS } from "./narration";
import { BEATS } from "./script";

vi.mock("../../kingdomSound", () => ({ soundOn: () => true }));

class FakeAudio extends EventTarget {
  static last: FakeAudio;
  static block = false;
  src = "";
  volume = 0;
  paused = true;
  constructor() {
    super();
    FakeAudio.last = this;
  }
  play() {
    if (FakeAudio.block) return Promise.reject(Object.assign(new Error(), { name: "NotAllowedError" }));
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

describe("озвучка вступления", () => {
  let win: EventTarget;
  beforeEach(() => {
    vi.useFakeTimers();
    win = new EventTarget();
    FakeAudio.block = false;
    vi.stubGlobal("window", win);
    vi.stubGlobal("document", Object.assign(new EventTarget(), { hidden: false }));
    vi.stubGlobal("Audio", FakeAudio);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("держит кадр до конца реплики на полной громкости и глушит при остановке", () => {
    const speaking = vi.fn();
    const stop = createNarrator().play("sail", "ru", speaking);
    expect(speaking).toHaveBeenLastCalledWith(true);
    expect(FakeAudio.last.volume).toBe(1);
    expect(FakeAudio.last.src).toContain("intro_01_ru.mp3");
    FakeAudio.last.dispatchEvent(new Event("ended"));
    expect(speaking).toHaveBeenLastCalledWith(false);
    stop();
    expect(FakeAudio.last.paused).toBe(true);
  });

  it("берёт запись на языке приложения", () => {
    const narrator = createNarrator();
    for (const [lang, file] of [["ru", "intro_02_ru.mp3"], ["ua", "intro_02_uk.mp3"], ["en", "intro_02_en.mp3"]] as const) {
      narrator.play("land", lang, vi.fn());
      expect(FakeAudio.last.src).toContain(file);
    }
  });

  it("отдаёт долю сыгранной реплики, пока звук идёт", () => {
    const narrator = createNarrator();
    expect(narrator.progress()).toBeNull();
    const stop = narrator.play("land", "ua", vi.fn());
    expect(narrator.progress()).toBeNull();
    Object.assign(FakeAudio.last, { currentTime: 5, duration: 10 });
    expect(narrator.progress()).toBe(0.5);
    stop();
    expect(narrator.progress()).toBeNull();
  });

  it("русская запись есть у всех десяти кадров, и у каждой - движения губ по длине реплики", () => {
    expect(Object.keys(NARRATION)).toEqual(BEATS.map((b) => b.id));
    for (const beat of BEATS) {
      const file = NARRATION[beat.id]!.ru!.split("/").pop()!.replace(".mp3", "");
      expect(LIPS[file].length).toBeGreaterThan(LIP_FPS * 5);
      expect(LIPS[file]).toContain("0");
    }
  });

  it("не подставляет русскую запись вместо отсутствующей", () => {
    const speaking = vi.fn();
    const narrator = createNarrator();
    for (const lang of ["ua", "en"] as const) narrator.play("elder", lang, speaking);
    expect(speaking).not.toHaveBeenCalled();
    expect(narrator.mouth()).toBeNull();
  });

  it("одновременно звучит только одна реплика, после остановки - ни одной", () => {
    const narrator = createNarrator();
    narrator.play("elder", "ru", vi.fn());
    const first = FakeAudio.last;
    const stop = narrator.play("move", "ru", vi.fn());
    expect(FakeAudio.last).toBe(first);
    expect(first.src).toContain("intro_04_ru.mp3");
    Object.assign(first, { currentTime: 1, duration: 9.9 });
    expect(narrator.mouth()).not.toBeNull();
    stop();
    expect(first.paused).toBe(true);
    expect(narrator.mouth()).toBeNull();
  });

  it("отпускает кадр, если звук так и не пошёл", () => {
    const speaking = vi.fn();
    createNarrator().play("land", "ru", speaking);
    vi.advanceTimersByTime(STALL_MS);
    expect(speaking).toHaveBeenLastCalledWith(false);
  });

  it("при запрете автозапуска включается по первому касанию", async () => {
    FakeAudio.block = true;
    const speaking = vi.fn();
    createNarrator().play("sail", "ru", speaking);
    await vi.advanceTimersByTimeAsync(0);
    expect(speaking).toHaveBeenLastCalledWith(false);
    FakeAudio.block = false;
    win.dispatchEvent(new Event("click"));
    expect(FakeAudio.last.paused).toBe(false);
    expect(speaking).toHaveBeenLastCalledWith(true);
  });
});
