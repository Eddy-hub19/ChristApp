import { describe, expect, it, vi } from "vitest";
import { VoiceChat, mapMediaError, type VoiceEnv, type VoicePayload } from "./kingdomVoice";

/** Минимальный PeerConnection: состояние сигналинга, неявный откат при встречном offer, счётчики. */
class FakePC {
  static all: FakePC[] = [];
  signalingState = "stable";
  connectionState = "new";
  localDescription: { type: string; sdp: string } | null = null;
  remoteDescription: { type: string; sdp: string } | null = null;
  rollbacks = 0;
  closed = 0;
  added: unknown[] = [];
  onicecandidate: unknown = null;
  onnegotiationneeded: (() => void) | null = null;
  onconnectionstatechange: unknown = null;
  ontrack: unknown = null;
  sender = { replaceTrack: vi.fn(async () => undefined), getParameters: () => ({ encodings: [{}] }), setParameters: vi.fn(async () => undefined) };
  restartIce = vi.fn();
  constructor() {
    FakePC.all.push(this);
  }
  addTransceiver() {
    queueMicrotask(() => this.onnegotiationneeded?.());
    return { sender: this.sender };
  }
  async setLocalDescription() {
    if (this.signalingState === "have-remote-offer") {
      this.localDescription = { type: "answer", sdp: `answer-${FakePC.all.indexOf(this)}` };
      this.signalingState = "stable";
    } else {
      this.localDescription = { type: "offer", sdp: `offer-${FakePC.all.indexOf(this)}` };
      this.signalingState = "have-local-offer";
    }
  }
  async setRemoteDescription(d: { type: string; sdp: string }) {
    if (d.type === "offer" && this.signalingState === "have-local-offer") {
      this.rollbacks++;
      this.signalingState = "stable";
    }
    this.remoteDescription = d;
    this.signalingState = d.type === "offer" ? "have-remote-offer" : "stable";
  }
  async addIceCandidate(c: unknown) {
    this.added.push(c);
  }
  close() {
    this.closed++;
  }
}

const track = () => ({ stop: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), muted: false });
const mkStream = () => {
  const t = track();
  return { t, stream: { getTracks: () => [t], getAudioTracks: () => [t] } as unknown as MediaStream };
};
const ctxMock = () =>
  ({
    createAnalyser: () => ({ fftSize: 512, getByteTimeDomainData: (b: Uint8Array) => b.fill(128), disconnect: vi.fn() }),
    createMediaStreamSource: () => ({ connect: vi.fn(), disconnect: vi.fn() }),
    createGain: () => ({ gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }),
    resume: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
    destination: {},
  }) as unknown as AudioContext;
const audioMock = () => ({ volume: 1, muted: false, autoplay: false, srcObject: null, style: {}, setAttribute: vi.fn(), play: vi.fn(async () => undefined), pause: vi.fn(), remove: vi.fn() }) as unknown as HTMLAudioElement;

function make(over: Partial<VoiceEnv> = {}) {
  const sent: VoicePayload[] = [];
  const env: VoiceEnv = { RTC: FakePC as unknown as typeof RTCPeerConnection, createContext: ctxMock, createAudio: audioMock, now: () => 0, ...over };
  const v = new VoiceChat({ send: (p) => sent.push(p), env, setTimer: () => 1, clearTimer: () => undefined, setTick: () => 1, clearTick: () => undefined });
  return { v, sent, env };
}
const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

describe("VoiceChat", () => {
  it("не создаёт соединение в одиночной игре и при выключенном голосе", () => {
    FakePC.all.length = 0;
    const solo = make();
    solo.v.configure({ solo: true, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    expect(FakePC.all).toHaveLength(0);
    const off = make();
    off.v.setSettings({ enabled: false });
    off.v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    expect(FakePC.all).toHaveLength(0);
    // без напарника тоже ничего
    const alone = make();
    alone.v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: false });
    expect(FakePC.all).toHaveLength(0);
  });

  it("индикатор связи: нет напарника - idle, подключение - wait, соединено - ok, долго не удаётся - fail, обратно в ok", () => {
    FakePC.all.length = 0;
    let t = 1000;
    const timers: (() => void)[] = [];
    const sent: VoicePayload[] = [];
    const env: VoiceEnv = { RTC: FakePC as unknown as typeof RTCPeerConnection, createContext: ctxMock, createAudio: audioMock, now: () => t };
    const v = new VoiceChat({ send: (p) => sent.push(p), env, setTimer: (fn) => timers.push(fn), clearTimer: () => undefined, setTick: () => 1, clearTick: () => undefined });
    v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: false });
    expect(v.state.link).toBe("idle");
    v.configure({ partnerOnline: true });
    expect(v.state.link).toBe("wait");
    t = 17_000;
    for (const fn of timers.splice(0)) fn();
    expect(v.state.link).toBe("fail");
    const pc = FakePC.all[FakePC.all.length - 1];
    pc.connectionState = "connected";
    (pc.onconnectionstatechange as () => void)();
    expect(v.state.link).toBe("ok");
    v.configure({ partnerOnline: false });
    expect(v.state.link).toBe("idle");
  });

  it("слушает автоматически, но микрофон не трогает без клика", () => {
    FakePC.all.length = 0;
    const gum = vi.fn();
    const { v } = make({ getUserMedia: gum });
    v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    expect(FakePC.all).toHaveLength(1);
    expect(gum).not.toHaveBeenCalled();
    expect(v.state.mic).toBe("off");
    expect(v.state.active).toBe(true);
  });

  it("одновременные offer: побеждает один, вежливый откатывается", async () => {
    FakePC.all.length = 0;
    const a = make();
    const b = make();
    // доставка между участниками
    const inbox: { to: VoiceChat; p: VoicePayload }[] = [];
    a.v = new VoiceChat({ send: (p) => inbox.push({ to: b.v, p }), env: a.env, setTimer: () => 1, clearTimer: () => undefined, setTick: () => 1, clearTick: () => undefined });
    b.v = new VoiceChat({ send: (p) => inbox.push({ to: a.v, p }), env: b.env, setTimer: () => 1, clearTimer: () => undefined, setTick: () => 1, clearTick: () => undefined });
    a.v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    b.v.configure({ solo: false, mySlot: 1, partnerSlot: 0, partnerOnline: true });
    for (let round = 0; round < 6; round++) {
      await flush();
      for (const m of inbox.splice(0)) m.to.onSignal({ f: 0, d: m.p });
    }
    await flush();
    const [pa, pb] = FakePC.all;
    expect(pa.signalingState).toBe("stable");
    expect(pb.signalingState).toBe("stable");
    expect(pa.remoteDescription?.type).toBe("answer");
    expect(pb.remoteDescription?.type).toBe("offer");
    expect(pb.rollbacks).toBe(1);
    expect(pa.rollbacks).toBe(0);
    expect(FakePC.all).toHaveLength(2);
  });

  it("кандидаты раньше remoteDescription ждут и применяются после", async () => {
    FakePC.all.length = 0;
    const { v } = make();
    v.configure({ solo: false, mySlot: 1, partnerSlot: 0, partnerOnline: true });
    await flush();
    v.onSignal({ d: { k: "c", c: "cand1", m: "0", i: 0 } });
    await flush();
    expect(FakePC.all[0].added).toHaveLength(0);
    v.onSignal({ d: { k: "d", t: "offer", s: "remote-offer" } });
    await flush();
    expect(FakePC.all[0].added).toHaveLength(1);
  });

  it("включение микрофона берёт дорожку, выключение освобождает её и снимает с отправителя", async () => {
    FakePC.all.length = 0;
    const { t, stream } = mkStream();
    const gum = vi.fn(async () => stream);
    const { v } = make({ getUserMedia: gum });
    v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    await v.enableMic();
    expect(gum).toHaveBeenCalledTimes(1);
    expect(gum).toHaveBeenCalledWith({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    expect(FakePC.all[0].sender.replaceTrack).toHaveBeenCalledWith(t);
    expect(v.state.mic).toBe("connecting");
    v.disableMic();
    expect(t.stop).toHaveBeenCalledTimes(1);
    expect(FakePC.all[0].sender.replaceTrack).toHaveBeenLastCalledWith(null);
    expect(v.state.mic).toBe("off");
  });

  it("ошибки микрофона превращаются в понятные коды и не оставляют включённым", async () => {
    expect(mapMediaError({ name: "NotAllowedError" })).toBe("denied");
    expect(mapMediaError({ name: "SecurityError" })).toBe("denied");
    expect(mapMediaError({ name: "NotFoundError" })).toBe("nomic");
    expect(mapMediaError({ name: "OverconstrainedError" })).toBe("nomic");
    expect(mapMediaError(new Error("x"))).toBe("failed");
    const denied = make({ getUserMedia: async () => Promise.reject(Object.assign(new Error("no"), { name: "NotAllowedError" })) });
    denied.v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    await denied.v.enableMic();
    expect(denied.v.state.error).toBe("denied");
    expect(denied.v.state.mic).toBe("off");
    const none = make({ getUserMedia: undefined, RTC: FakePC as unknown as typeof RTCPeerConnection });
    none.v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    const saved = navigator.mediaDevices;
    Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
    await none.v.enableMic();
    Object.defineProperty(navigator, "mediaDevices", { value: saved, configurable: true });
    expect(none.v.state.error).toBe("unsupported");
  });

  it("выход напарника закрывает соединение, возвращение собирает ровно одно новое", () => {
    FakePC.all.length = 0;
    const { v, sent } = make();
    v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    v.configure({ partnerOnline: false });
    expect(FakePC.all[0].closed).toBe(1);
    expect(v.state.active).toBe(false);
    v.configure({ partnerOnline: true });
    v.configure({ partnerOnline: true });
    expect(FakePC.all).toHaveLength(2);
    expect(FakePC.all[1].closed).toBe(0);
    expect(sent.filter((p) => p.k === "h")).toHaveLength(2);
  });

  it("close освобождает всё и безопасен при повторном вызове", async () => {
    FakePC.all.length = 0;
    const { t, stream } = mkStream();
    const audio = audioMock();
    const { v, sent } = make({ getUserMedia: async () => stream, createAudio: () => audio });
    v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    await v.enableMic();
    v.close();
    v.close();
    expect(FakePC.all[0].closed).toBe(1);
    expect(t.stop).toHaveBeenCalledTimes(1);
    expect(sent.filter((p) => p.k === "b")).toHaveLength(1);
    // после закрытия сигналы и настройки ничего не воскрешают
    v.configure({ partnerOnline: true });
    v.onSignal({ d: { k: "h" } });
    expect(FakePC.all).toHaveLength(1);
  });

  it("отключение голоса в настройках гасит микрофон и соединение, включение собирает заново", async () => {
    FakePC.all.length = 0;
    const { t, stream } = mkStream();
    const { v, sent } = make({ getUserMedia: async () => stream });
    v.configure({ solo: false, mySlot: 0, partnerSlot: 1, partnerOnline: true });
    await v.enableMic();
    v.setSettings({ enabled: false });
    expect(t.stop).toHaveBeenCalled();
    expect(FakePC.all[0].closed).toBe(1);
    expect(sent.some((p) => p.k === "b")).toBe(true);
    expect(v.state.mic).toBe("off");
    v.setSettings({ enabled: true });
    expect(FakePC.all).toHaveLength(2);
    expect(v.state.mic).toBe("off");
  });

  it("«bye» напарника закрывает соединение, его «hello» собирает новое", () => {
    FakePC.all.length = 0;
    const { v } = make();
    v.configure({ solo: false, mySlot: 1, partnerSlot: 0, partnerOnline: true });
    v.onSignal({ d: { k: "b" } });
    expect(FakePC.all[0].closed).toBe(1);
    v.onSignal({ d: { k: "h" } });
    expect(FakePC.all).toHaveLength(2);
  });
});
