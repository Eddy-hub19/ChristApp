/**
 * Голосовой чат королевства: нативный WebRTC между двумя игроками (аудио идёт напрямую, через сокет - только сигналы).
 * - слушаем автоматически, когда напарник онлайн; микрофон выключен и включается только кликом по кнопке;
 * - «идеальное согласование» (MDN): вежливый - тот, у кого слот больше; одновременные offer не конфликтуют;
 * - один RTCPeerConnection на сессию с напарником: sendrecv-трансивер создаётся сразу, микрофон подключается через replaceTrack;
 * - голос не панорамируется и не трогает мастер-громкость игры: свой AudioContext и скрытый <audio>.
 */

export type VoicePayload =
  | { k: "d"; t: "offer" | "answer"; s: string }
  | { k: "c"; c: string; m?: string | null; i?: number | null }
  | { k: "h" }
  | { k: "b" };

export type MicState = "off" | "connecting" | "on" | "speaking";
export type VoiceError = "denied" | "nomic" | "unsupported" | "failed" | null;

/** Состояние связи с напарником: idle - голос не нужен (напарника нет, выключен), ok - подключено, wait - подключение или восстановление, fail - не удалось. */
export type VoiceLink = "idle" | "ok" | "wait" | "fail";

export interface VoiceStatus {
  mic: MicState;
  link: VoiceLink;
  /** Идёт ли WebRTC-сессия (создан PeerConnection). */
  active: boolean;
  /** Прямое соединение установлено. */
  connected: boolean;
  partnerSpeaking: boolean;
  /** У напарника включён микрофон (в его сторону идёт звук). */
  partnerMic: boolean;
  error: VoiceError;
  /** Браузер не дал воспроизвести звук без жеста: нужен тап. */
  blocked: boolean;
  /** WebRTC и микрофон вообще доступны в этом браузере. */
  supported: boolean;
}

export interface VoiceEnv {
  RTC?: typeof RTCPeerConnection;
  getUserMedia?: (c: MediaStreamConstraints) => Promise<MediaStream>;
  createContext?: () => AudioContext;
  createAudio?: () => HTMLAudioElement;
  now?: () => number;
}

export interface VoiceOpts {
  send: (p: VoicePayload) => void;
  env?: VoiceEnv;
  /** Таймеры (для тестов). */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
  setTick?: (fn: () => void, ms: number) => unknown;
  clearTick?: (id: unknown) => void;
}

const FALLBACK_ICE: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
/** Сколько мс ждём восстановления, прежде чем перезапустить ICE, и пересобрать соединение. */
const GRACE_MS = 3000;
const REBUILD_MS = 6000;
/** Два PeerConnection, собранные одновременно с обеих сторон, не пересобираем друг из-за друга. */
const FRESH_MS = 1500;
/** Сколько мс без соединения, прежде чем показать «не удалось» (попытки продолжаются). */
const LINK_FAIL_MS = 15_000;
const SAMPLE_MS = 100;

export function mapMediaError(e: unknown): Exclude<VoiceError, null | "unsupported"> {
  const name = (e as { name?: string } | null)?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "DevicesNotFoundError" || name === "NotReadableError") return "nomic";
  return "failed";
}

/** Детектор активности голоса: громкость по анализатору с гистерезисом (без событий на сервер). */
class Level {
  private ctxNode: AnalyserNode | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private buf: Uint8Array<ArrayBuffer> | null = null;
  private hi = 0;
  private lo = 0;
  speaking = false;
  attach(ctx: AudioContext, stream: MediaStream) {
    this.detach();
    try {
      this.ctxNode = ctx.createAnalyser();
      this.ctxNode.fftSize = 512;
      this.buf = new Uint8Array(new ArrayBuffer(this.ctxNode.fftSize));
      this.src = ctx.createMediaStreamSource(stream);
      this.src.connect(this.ctxNode);
    } catch {
      this.detach();
    }
  }
  /** Один замер; true, если состояние поменялось. */
  sample(): boolean {
    const a = this.ctxNode;
    const b = this.buf;
    if (!a || !b) return false;
    a.getByteTimeDomainData(b);
    let sum = 0;
    for (let i = 0; i < b.length; i++) {
      const v = (b[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / b.length);
    const before = this.speaking;
    if (rms > 0.03) {
      this.lo = 0;
      if (++this.hi >= 2) this.speaking = true;
    } else if (rms < 0.015) {
      this.hi = 0;
      if (++this.lo >= 6) this.speaking = false;
    }
    return before !== this.speaking;
  }
  detach() {
    try {
      this.src?.disconnect();
      this.ctxNode?.disconnect();
    } catch {
      /* уже отключён */
    }
    this.src = null;
    this.ctxNode = null;
    this.buf = null;
    this.hi = this.lo = 0;
    this.speaking = false;
  }
}

export class VoiceChat {
  private status: VoiceStatus;
  private listeners = new Set<(s: VoiceStatus) => void>();
  private readonly o: VoiceOpts;
  private env: VoiceEnv;

  // настройки и контекст
  private solo = true;
  private mySlot = 0;
  private partnerSlot = 1;
  private partnerOnline = false;
  private ice: RTCIceServer[] = FALLBACK_ICE;
  private enabled = true;
  private volume = 1;
  private mutePartner = false;
  private closed = false;

  // сессия
  private pc: RTCPeerConnection | null = null;
  private builtAt = 0;
  private tryingSince = 0;
  private linkTimer: unknown = null;
  private transceiver: RTCRtpTransceiver | null = null;
  private makingOffer = false;
  private ignoreOffer = false;
  private pendingCands: RTCIceCandidateInit[] = [];
  private chain: Promise<void> = Promise.resolve();
  private graceTimer: unknown = null;
  private rebuildTimer: unknown = null;
  private sampleTimer: unknown = null;
  private remote: MediaStream | null = null;
  private remoteTrack: MediaStreamTrack | null = null;
  private remoteOff: (() => void) | null = null;

  // микрофон
  private micWanted = false;
  private gumPending = false;
  private stream: MediaStream | null = null;
  private track: MediaStreamTrack | null = null;

  // звук
  private ctx: AudioContext | null = null;
  private audio: HTMLAudioElement | null = null;
  private gain: GainNode | null = null;
  private gainSrc: MediaStreamAudioSourceNode | null = null;
  private usingGain = false;
  private localLevel = new Level();
  private remoteLevel = new Level();

  constructor(opts: VoiceOpts) {
    this.o = opts;
    this.env = opts.env ?? {};
    this.status = { mic: "off", link: "idle", active: false, connected: false, partnerSpeaking: false, partnerMic: false, error: null, blocked: false, supported: this.isSupported() };
  }

  // ---------- публичный API ----------

  subscribe(fn: (s: VoiceStatus) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  get state(): VoiceStatus {
    return this.status;
  }

  /** Состояние комнаты: режим, слоты, онлайн напарника, ICE-серверы из welcome. */
  configure(c: { solo?: boolean; mySlot?: number; partnerSlot?: number; partnerOnline?: boolean; ice?: RTCIceServer[] | null }) {
    if (c.solo !== undefined) this.solo = c.solo;
    if (c.mySlot !== undefined) this.mySlot = c.mySlot;
    if (c.partnerSlot !== undefined) this.partnerSlot = c.partnerSlot;
    if (c.partnerOnline !== undefined) this.partnerOnline = c.partnerOnline;
    if (c.ice) this.ice = c.ice.length ? c.ice : FALLBACK_ICE;
    this.sync();
  }

  /** Настройки звука голоса: включён ли чат, громкость, «не слышать напарника». */
  setSettings(s: { enabled?: boolean; volume?: number; mutePartner?: boolean }) {
    if (s.volume !== undefined) this.volume = Math.max(0, Math.min(1, s.volume));
    if (s.mutePartner !== undefined) this.mutePartner = s.mutePartner;
    if (s.enabled !== undefined && s.enabled !== this.enabled) {
      this.enabled = s.enabled;
      if (!s.enabled) {
        this.stopMic();
        this.micWanted = false;
      }
    }
    this.applyVolume();
    this.sync();
    this.emit();
  }

  /** Микрофон включается только отсюда (по клику). */
  async enableMic(): Promise<void> {
    if (this.closed || !this.enabled || this.solo) return;
    if (this.micWanted && (this.track || this.gumPending)) return;
    this.unlock();
    const gum = this.env.getUserMedia ?? (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia ? (c: MediaStreamConstraints) => navigator.mediaDevices.getUserMedia(c) : undefined);
    if (!gum || !(this.env.RTC ?? (typeof RTCPeerConnection !== "undefined" ? RTCPeerConnection : undefined))) {
      this.status.error = "unsupported";
      this.emit();
      return;
    }
    this.micWanted = true;
    this.gumPending = true;
    this.status.error = null;
    this.emit();
    try {
      const stream = await gum({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      this.gumPending = false;
      // пока ждали разрешение, пользователь мог выключить микрофон или выйти из игры
      if (!this.micWanted || this.closed) {
        for (const t of stream.getTracks()) t.stop();
        this.emit();
        return;
      }
      this.stream = stream;
      this.track = stream.getAudioTracks()[0] ?? null;
      if (!this.track) throw Object.assign(new Error("no track"), { name: "NotFoundError" });
      this.track.addEventListener("ended", this.onTrackEnded);
      const ctx = this.audioCtx();
      if (ctx) this.localLevel.attach(ctx, stream);
      await this.attachTrack();
      this.startSampling();
    } catch (e) {
      this.gumPending = false;
      this.micWanted = false;
      this.stopMic();
      this.status.error = mapMediaError(e);
    }
    this.emit();
  }

  /** Выключение микрофона: захват останавливается, дорожка освобождается. */
  disableMic() {
    this.micWanted = false;
    this.stopMic();
    this.emit();
  }

  toggleMic() {
    if (this.micWanted) this.disableMic();
    else void this.enableMic();
  }

  /** Сообщение сигналинга от напарника (событие `vs`). */
  onSignal(m: { f?: number; d?: VoicePayload } | null | undefined) {
    const d = m?.d;
    if (!d || this.closed || this.solo || !this.enabled) return;
    if (d.k === "b") {
      // напарник отключил голос: сессия бесполезна, ждём его «h»
      this.teardown(false);
      this.emit();
      return;
    }
    if (d.k === "h") {
      this.partnerOnline = true;
      if (!this.canRun()) return;
      // заново собранное нами соединение (с обеих сторон одновременно) не трогаем, старое - пересобираем
      if (this.pc && this.now() - this.builtAt < FRESH_MS && this.pc.connectionState !== "connected") return;
      if (this.pc) this.teardown(false);
      this.build(false);
      this.emit();
      return;
    }
    if (!this.pc && this.canRun()) this.build(false);
    const pc = this.pc;
    if (!pc) return;
    this.chain = this.chain.then(() => this.handle(pc, d)).catch(() => undefined);
  }

  /** Сокет переподключился (welcome): если прямое соединение живо - оставляем, иначе пересобираем. */
  onReconnect() {
    if (!this.pc) {
      this.sync();
      return;
    }
    if (this.pc.connectionState !== "connected") this.rebuild();
  }

  /** Вкладка вернулась на передний план. */
  onVisible() {
    if (this.closed) return;
    void this.ctx?.resume?.().catch(() => undefined);
    void this.play();
    const pc = this.pc;
    if (pc && pc.connectionState !== "connected" && pc.connectionState !== "connecting" && pc.connectionState !== "new") this.recover();
  }

  /** Первый жест пользователя: разрешаем воспроизведение (autoplay/iOS/PWA). */
  unlock() {
    if (this.closed) return;
    const ctx = this.audioCtx();
    void ctx?.resume?.().catch(() => undefined);
    void this.play();
  }

  /** Полное закрытие: выход из игры, размонтирование, смена королевства. Повторный вызов безопасен. */
  close() {
    if (this.closed) return;
    const had = !!this.pc;
    this.closed = true;
    this.micWanted = false;
    this.stopMic();
    this.teardown(had);
    this.destroyAudio();
    this.listeners.clear();
  }

  // ---------- внутреннее ----------

  private now(): number {
    return (this.env.now ?? Date.now)();
  }

  private isSupported(): boolean {
    return !!(this.env.RTC ?? (typeof RTCPeerConnection !== "undefined" ? RTCPeerConnection : undefined));
  }

  private canRun(): boolean {
    return !this.closed && !this.solo && this.enabled && this.partnerOnline && this.isSupported();
  }

  private sync() {
    this.status.supported = this.isSupported();
    if (this.closed) return;
    if (this.canRun()) {
      if (!this.pc) this.build(true);
    } else if (this.pc) this.teardown(!this.enabled || this.solo);
    this.emit();
  }

  private timer(fn: () => void, ms: number): unknown {
    return (this.o.setTimer ?? ((f, t) => setTimeout(f, t)))(fn, ms);
  }
  private untimer(id: unknown) {
    if (id !== null) (this.o.clearTimer ?? ((i) => clearTimeout(i as ReturnType<typeof setTimeout>)))(id);
  }

  private build(hello: boolean) {
    const RTC = this.env.RTC ?? (typeof RTCPeerConnection !== "undefined" ? RTCPeerConnection : undefined);
    if (!RTC || this.pc) return;
    const pc = new RTC({ iceServers: this.ice });
    this.pc = pc;
    this.builtAt = this.now();
    if (!this.tryingSince) this.tryingSince = this.now();
    this.makingOffer = false;
    this.ignoreOffer = false;
    this.pendingCands = [];
    this.chain = Promise.resolve();
    pc.onicecandidate = (ev) => {
      if (this.pc !== pc || !ev.candidate) return;
      this.o.send({ k: "c", c: ev.candidate.candidate, m: ev.candidate.sdpMid ?? null, i: ev.candidate.sdpMLineIndex ?? null });
    };
    pc.onnegotiationneeded = async () => {
      if (this.pc !== pc) return;
      try {
        this.makingOffer = true;
        await pc.setLocalDescription();
        if (this.pc === pc && pc.localDescription) this.o.send({ k: "d", t: "offer", s: pc.localDescription.sdp });
      } catch {
        /* повторится при следующем событии согласования */
      } finally {
        this.makingOffer = false;
      }
    };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      const st = pc.connectionState;
      this.status.connected = st === "connected";
      if (st === "connected") {
        this.tryingSince = 0;
        this.clearWatch();
        void this.tuneSender();
        void this.play();
      } else if (st === "disconnected" || st === "failed") this.watch();
      this.emit();
    };
    pc.ontrack = (ev) => {
      if (this.pc !== pc) return;
      this.attachRemote(ev.streams?.[0] ?? new MediaStream([ev.track]), ev.track);
    };
    try {
      this.transceiver = pc.addTransceiver("audio", { direction: "sendrecv" });
      this.preferOpus();
    } catch {
      this.status.error = "failed";
    }
    this.status.active = true;
    if (this.track) void this.attachTrack();
    this.startSampling();
    if (hello) this.o.send({ k: "h" });
  }

  private preferOpus() {
    try {
      const caps = typeof RTCRtpReceiver !== "undefined" ? RTCRtpReceiver.getCapabilities?.("audio") : null;
      const t = this.transceiver;
      if (!caps || !t?.setCodecPreferences) return;
      const opus = caps.codecs.filter((c) => c.mimeType.toLowerCase() === "audio/opus");
      if (opus.length) t.setCodecPreferences([...opus, ...caps.codecs.filter((c) => c.mimeType.toLowerCase() !== "audio/opus")]);
    } catch {
      /* кодек по умолчанию */
    }
  }

  private async tuneSender() {
    try {
      const s = this.transceiver?.sender;
      if (!s?.getParameters) return;
      const p = s.getParameters();
      if (!p.encodings?.length) p.encodings = [{}];
      p.encodings[0].maxBitrate = 32000;
      await s.setParameters(p);
    } catch {
      /* необязательная настройка */
    }
  }

  private async attachTrack() {
    const s = this.transceiver?.sender;
    if (!s || !this.track) return;
    try {
      await s.replaceTrack(this.track);
      void this.tuneSender();
    } catch {
      this.status.error = "failed";
    }
  }

  private async handle(pc: RTCPeerConnection, d: VoicePayload) {
    if (this.pc !== pc) return;
    const polite = this.mySlot > this.partnerSlot;
    try {
      if (d.k === "d") {
        if (typeof d.s !== "string" || (d.t !== "offer" && d.t !== "answer")) return;
        const collision = d.t === "offer" && (this.makingOffer || pc.signalingState !== "stable");
        this.ignoreOffer = !polite && collision;
        if (this.ignoreOffer) return;
        await pc.setRemoteDescription({ type: d.t, sdp: d.s });
        for (const c of this.pendingCands.splice(0)) await pc.addIceCandidate(c).catch(() => undefined);
        if (d.t === "offer") {
          await pc.setLocalDescription();
          if (this.pc === pc && pc.localDescription) this.o.send({ k: "d", t: "answer", s: pc.localDescription.sdp });
        }
      } else if (d.k === "c") {
        if (!d.c) return;
        const init: RTCIceCandidateInit = { candidate: d.c, sdpMid: d.m ?? null, sdpMLineIndex: d.i ?? null };
        if (!pc.remoteDescription) {
          if (this.pendingCands.length < 64) this.pendingCands.push(init);
          return;
        }
        try {
          await pc.addIceCandidate(init);
        } catch (e) {
          // кандидаты проигнорированного offer приходят «в пустоту» - это нормально
          if (!this.ignoreOffer) throw e;
        }
      }
    } catch {
      if (this.pc === pc) this.watch();
    }
  }

  // ---------- восстановление ----------

  private watch() {
    if (this.graceTimer !== null) return;
    this.graceTimer = this.timer(() => {
      this.graceTimer = null;
      const pc = this.pc;
      if (!pc || pc.connectionState === "connected") return;
      this.recover();
    }, GRACE_MS);
  }

  private clearWatch() {
    this.untimer(this.graceTimer);
    this.untimer(this.rebuildTimer);
    this.graceTimer = null;
    this.rebuildTimer = null;
  }

  /** Сначала перезапуск ICE, если не помогло - пересборка соединения. */
  private recover() {
    const pc = this.pc;
    if (!pc) return;
    try {
      pc.restartIce?.();
    } catch {
      /* пересоберём ниже */
    }
    if (this.rebuildTimer === null) {
      this.rebuildTimer = this.timer(() => {
        this.rebuildTimer = null;
        if (this.pc === pc && pc.connectionState !== "connected") this.rebuild();
      }, REBUILD_MS);
    }
  }

  private rebuild() {
    this.teardown(false);
    if (this.canRun()) this.build(true);
    this.emit();
  }

  /** Полностью закрывает сессию: PeerConnection, слушатели, анализаторы, таймеры. `bye` - сообщить напарнику. */
  private teardown(bye: boolean) {
    const pc = this.pc;
    this.clearWatch();
    this.remoteOff?.();
    this.remoteOff = null;
    this.remote = null;
    this.remoteTrack = null;
    this.remoteLevel.detach();
    this.detachGain();
    if (this.audio) {
      this.audio.srcObject = null;
    }
    if (pc) {
      this.pc = null;
      pc.onicecandidate = null;
      pc.onnegotiationneeded = null;
      pc.onconnectionstatechange = null;
      pc.ontrack = null;
      try {
        pc.close();
      } catch {
        /* уже закрыт */
      }
      if (bye) this.o.send({ k: "b" });
    }
    this.transceiver = null;
    this.pendingCands = [];
    this.makingOffer = false;
    this.ignoreOffer = false;
    this.status.active = false;
    this.status.connected = false;
    this.tryingSince = 0;
    this.untimer(this.linkTimer);
    this.linkTimer = null;
    this.status.partnerSpeaking = false;
    this.status.partnerMic = false;
    this.status.blocked = false;
    if (!this.track && this.sampleTimer !== null) this.stopSampling();
  }

  // ---------- звук ----------

  private audioCtx(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const make = this.env.createContext ?? (typeof AudioContext !== "undefined" ? () => new AudioContext() : undefined);
      this.ctx = make ? make() : null;
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private audioEl(): HTMLAudioElement | null {
    if (this.audio) return this.audio;
    try {
      const el = this.env.createAudio ? this.env.createAudio() : typeof document !== "undefined" ? document.createElement("audio") : null;
      if (!el) return null;
      el.autoplay = true;
      el.setAttribute?.("playsinline", "");
      (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      if (el.style) el.style.display = "none";
      if (!this.env.createAudio && typeof document !== "undefined") document.body.appendChild(el);
      this.audio = el;
    } catch {
      this.audio = null;
    }
    return this.audio;
  }

  private attachRemote(stream: MediaStream, track: MediaStreamTrack) {
    this.remoteOff?.();
    this.remote = stream;
    this.remoteTrack = track;
    const onMute = () => {
      this.status.partnerMic = !track.muted;
      if (track.muted) this.status.partnerSpeaking = false;
      this.emit();
    };
    track.addEventListener?.("mute", onMute);
    track.addEventListener?.("unmute", onMute);
    this.remoteOff = () => {
      track.removeEventListener?.("mute", onMute);
      track.removeEventListener?.("unmute", onMute);
    };
    this.status.partnerMic = !track.muted;
    const el = this.audioEl();
    if (el) el.srcObject = stream;
    const ctx = this.audioCtx();
    if (ctx) this.remoteLevel.attach(ctx, stream);
    this.applyVolume();
    void this.play();
    this.startSampling();
    this.emit();
  }

  /** Громкость: у элемента, а там, где громкость элемента не работает (iOS Safari), - через GainNode. */
  private applyVolume() {
    const v = this.mutePartner ? 0 : this.volume;
    const el = this.audio;
    if (!el) return;
    try {
      el.volume = v;
      const stuck = Math.abs(el.volume - v) > 0.01;
      if (stuck && !this.usingGain) this.useGain();
    } catch {
      if (!this.usingGain) this.useGain();
    }
    if (this.usingGain && this.gain) this.gain.gain.value = v;
  }

  private useGain() {
    const ctx = this.audioCtx();
    const stream = this.remote;
    if (!ctx || !stream || !this.audio) return;
    try {
      this.detachGain();
      this.gain = ctx.createGain();
      this.gainSrc = ctx.createMediaStreamSource(stream);
      this.gainSrc.connect(this.gain);
      this.gain.connect(ctx.destination);
      // элемент остаётся «воспроизводящим», но беззвучным: звук идёт через GainNode
      this.audio.muted = true;
      this.usingGain = true;
    } catch {
      this.usingGain = false;
    }
  }

  private detachGain() {
    try {
      this.gainSrc?.disconnect();
      this.gain?.disconnect();
    } catch {
      /* уже отключены */
    }
    this.gain = null;
    this.gainSrc = null;
    if (this.audio) this.audio.muted = false;
    this.usingGain = false;
  }

  private async play() {
    const el = this.audio;
    if (!el || !this.remote) return;
    try {
      await el.play();
      if (this.status.blocked) {
        this.status.blocked = false;
        this.emit();
      }
    } catch (e) {
      if ((e as { name?: string })?.name === "NotAllowedError" && !this.status.blocked) {
        this.status.blocked = true;
        this.emit();
      }
    }
  }

  private destroyAudio() {
    this.localLevel.detach();
    this.remoteLevel.detach();
    this.detachGain();
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.srcObject = null;
        this.audio.remove?.();
      } catch {
        /* элемент уже убран */
      }
      this.audio = null;
    }
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) void ctx.close?.().catch(() => undefined);
    this.stopSampling();
  }

  // ---------- микрофон ----------

  private onTrackEnded = () => {
    // устройство отключили (или вкладке отозвали разрешение): считаем микрофон выключенным
    this.micWanted = false;
    this.stopMic();
    this.emit();
  };

  private stopMic() {
    const t = this.track;
    if (t) t.removeEventListener?.("ended", this.onTrackEnded);
    const s = this.stream;
    this.track = null;
    this.stream = null;
    this.localLevel.detach();
    if (s) for (const x of s.getTracks()) x.stop();
    else t?.stop();
    const sender = this.transceiver?.sender;
    if (sender) void sender.replaceTrack(null).catch(() => undefined);
    if (!this.pc && this.sampleTimer !== null) this.stopSampling();
  }

  // ---------- индикаторы ----------

  private startSampling() {
    if (this.sampleTimer !== null) return;
    this.sampleTimer = (this.o.setTick ?? ((f, t) => setInterval(f, t)))(() => {
      let changed = false;
      if (this.track && this.localLevel.sample()) changed = true;
      if (this.remote && this.remoteLevel.sample()) {
        this.status.partnerSpeaking = this.remoteLevel.speaking && !this.mutePartner;
        changed = true;
      }
      if (changed) this.emit();
    }, SAMPLE_MS);
  }

  private stopSampling() {
    if (this.sampleTimer === null) return;
    (this.o.clearTick ?? ((i) => clearInterval(i as ReturnType<typeof setInterval>)))(this.sampleTimer);
    this.sampleTimer = null;
  }

  private micState(): MicState {
    if (!this.micWanted) return "off";
    if (this.gumPending || !this.track || !this.status.connected) return "connecting";
    return this.localLevel.speaking ? "speaking" : "on";
  }

  /** Связь для индикатора: зелёный/жёлтый/красный. Красный - после ошибки или если соединиться не удаётся дольше LINK_FAIL_MS. */
  private linkState(): VoiceLink {
    if (!this.canRun()) return "idle";
    if (this.status.connected) return "ok";
    const failed = this.status.error === "failed" || this.pc?.connectionState === "failed" || (this.tryingSince > 0 && this.now() - this.tryingSince >= LINK_FAIL_MS);
    if (!failed && this.tryingSince > 0 && this.linkTimer === null) {
      const left = LINK_FAIL_MS - (this.now() - this.tryingSince);
      this.linkTimer = this.timer(() => {
        this.linkTimer = null;
        this.emit();
      }, Math.max(100, left + 50));
    }
    return failed ? "fail" : "wait";
  }

  private emit() {
    const mic = this.micState();
    const next: VoiceStatus = { ...this.status, mic, link: this.linkState(), supported: this.isSupported() };
    const prev = this.status;
    const same = prev.mic === mic && prev.supported === next.supported && this.lastEmitted !== null && (Object.keys(next) as (keyof VoiceStatus)[]).every((k) => this.lastEmitted![k] === next[k]);
    this.status = next;
    if (same) return;
    this.lastEmitted = next;
    for (const fn of this.listeners) fn(next);
  }
  private lastEmitted: VoiceStatus | null = null;
}
