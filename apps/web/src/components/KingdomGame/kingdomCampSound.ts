/** Звуки костра и казана: синтез на Web Audio (без файлов), позиционные. Треск и кипение - петли у двух ближайших костров. */
import { FIRES } from "./winter/resort";
import { spatialMix } from "./kingdomAmbience";
import { playSynth, soundSettings, synthBus, trackAmbientSource } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

export type CampSfx = "campLight" | "campOut" | "campWood" | "campDone";
const SPEC: Record<CampSfx, { range: number; gap: number; vol: number }> = {
  campLight: { range: 700, gap: 300, vol: 0.9 },
  campOut: { range: 600, gap: 300, vol: 0.8 },
  campWood: { range: 600, gap: 120, vol: 0.8 },
  campDone: { range: 700, gap: 300, vol: 0.85 },
};
const last: Partial<Record<CampSfx, number>> = {};

function noiseSource(c: AudioContext, sec: number) {
  const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * sec)), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = b;
  return s;
}
function env(c: AudioContext, out: AudioNode, peak: number, attack: number, decay: number, at = 0) {
  const g = c.createGain(), t = c.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}
function hiss(c: AudioContext, out: AudioNode, kind: BiquadFilterType, freq: number, peak: number, attack: number, decay: number, at = 0, q = 1) {
  const n = noiseSource(c, attack + decay + 0.05), f = c.createBiquadFilter();
  f.type = kind;
  f.frequency.value = freq;
  f.Q.value = q;
  n.connect(f).connect(env(c, out, peak, attack, decay, at));
  n.start(c.currentTime + at);
}
function tone(c: AudioContext, out: AudioNode, type: OscillatorType, f0: number, f1: number, peak: number, attack: number, decay: number, at = 0) {
  const o = c.createOscillator(), t = c.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + attack + decay);
  o.connect(env(c, out, peak, attack, decay, at));
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

function draw(name: CampSfx, c: AudioContext, out: AudioNode) {
  switch (name) {
    case "campLight":
      hiss(c, out, "bandpass", 700, 0.5, 0.05, 0.5, 0, 0.7);
      hiss(c, out, "highpass", 3000, 0.1, 0.02, 0.18, 0.05);
      tone(c, out, "sine", 90, 50, 0.3, 0.01, 0.25);
      break;
    case "campOut":
      hiss(c, out, "highpass", 2500, 0.4, 0.02, 0.7);
      hiss(c, out, "bandpass", 1500, 0.2, 0.03, 0.5, 0, 1.2);
      break;
    case "campWood":
      tone(c, out, "sine", 130, 60, 0.5, 0.003, 0.14);
      hiss(c, out, "lowpass", 600, 0.3, 0.003, 0.1);
      hiss(c, out, "bandpass", 2200, 0.08, 0.002, 0.04, 0.09, 3);
      break;
    case "campDone":
      tone(c, out, "triangle", 1318, 1318, 0.2, 0.004, 0.5);
      tone(c, out, "triangle", 1760, 1760, 0.16, 0.004, 0.6, 0.12);
      break;
  }
}

/** Играет разовый звук костра в точке мира: громкость и панорама зависят от расстояния до слушателя. */
export function playCampAt(name: CampSfx, w: KingdomWorld, x: number, y: number, now = Date.now()) {
  const me = w.me;
  const spec = SPEC[name];
  if (!me || now - (last[name] ?? -1e9) < spec.gap) return;
  const mix = spatialMix(me, { x, y }, spec.range);
  if (mix.gain < 0.02) return;
  last[name] = now;
  playSynth((c, out) => draw(name, c, out), spec.vol * mix.gain, mix.pan);
}

/** Буфер треска: тихий гул пламени и случайные щелчки (3 с, зацикливается). */
function crackleBuffer(c: AudioContext) {
  const sec = 3, n = Math.floor(c.sampleRate * sec);
  const b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp += (Math.random() * 2 - 1 - lp) * 0.06;
    d[i] = lp * 0.5;
  }
  for (let k = 0; k < 46; k++) {
    const at = Math.floor(Math.random() * (n - 900)), len = 60 + Math.floor(Math.random() * 500), amp = 0.25 + Math.random() * 0.7;
    for (let i = 0; i < len; i++) d[at + i] += (Math.random() * 2 - 1) * amp * Math.exp((-i / len) * 5);
  }
  return b;
}
/** Буфер кипения: булькающие всплески разной высоты поверх тихого шума. */
function boilBuffer(c: AudioContext) {
  const sec = 2.5, n = Math.floor(c.sampleRate * sec);
  const b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp += (Math.random() * 2 - 1 - lp) * 0.12;
    d[i] = lp * 0.18;
  }
  for (let k = 0; k < 34; k++) {
    const at = Math.floor(Math.random() * (n - 4000)), len = Math.floor(c.sampleRate * (0.025 + Math.random() * 0.04)), f = 260 + Math.random() * 520, amp = 0.2 + Math.random() * 0.35;
    for (let i = 0; i < len; i++) {
      const t = i / c.sampleRate;
      d[at + i] += Math.sin(2 * Math.PI * (f + 900 * t) * t) * amp * Math.exp((-i / len) * 4);
    }
  }
  return b;
}

interface Loop {
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

/** Петли: треск у горящих костров и кипение над варящимися; слышны только два ближайших. Звук растёт при приближении и затихает с расстоянием. */
export class CampSound {
  private fire = new Map<number, Loop>();
  private torches = new Map<number, Loop>();
  private boil = new Map<number, Loop>();
  private bufs: { c: AudioContext; crackle: AudioBuffer; boil: AudioBuffer } | null = null;

  private start(kind: "fire" | "boil"): Loop | null {
    const bus = synthBus();
    if (!bus) return null;
    const { c } = bus;
    if (!this.bufs || this.bufs.c !== c) this.bufs = { c, crackle: crackleBuffer(c), boil: boilBuffer(c) };
    const src = c.createBufferSource(), gain = c.createGain(), pan = c.createStereoPanner(), f = c.createBiquadFilter();
    src.buffer = kind === "fire" ? this.bufs.crackle : this.bufs.boil;
    src.loop = true;
    src.playbackRate.value = 0.93 + Math.random() * 0.14;
    f.type = kind === "fire" ? "lowpass" : "bandpass";
    f.frequency.value = kind === "fire" ? 5200 : 900;
    gain.gain.value = 0;
    src.connect(f).connect(gain).connect(pan).connect(bus.out);
    trackAmbientSource(src, f);
    src.start(0, Math.random() * 2);
    return { src, gain, pan };
  }

  private stop(l: Loop) {
    const c = l.gain.context;
    l.gain.gain.setTargetAtTime(0, c.currentTime, 0.12);
    l.src.stop(c.currentTime + 0.6);
    l.src.onended = () => {
      l.src.disconnect();
      l.gain.disconnect();
      l.pan.disconnect();
    };
  }

  private sync(map: Map<number, Loop>, kind: "fire" | "boil", want: Map<number, { gain: number; pan: number }>, vol: number) {
    for (const [id, l] of map) {
      if (!want.has(id)) {
        this.stop(l);
        map.delete(id);
      }
    }
    for (const [id, m] of want) {
      let l = map.get(id);
      if (!l) {
        const made = this.start(kind);
        if (!made) continue;
        l = made;
        map.set(id, l);
      }
      const c = l.gain.context;
      l.gain.gain.setTargetAtTime(vol * m.gain, c.currentTime, 0.2);
      l.pan.pan.setTargetAtTime(soundSettings().spatial ? m.pan : 0, c.currentTime, 0.15);
    }
  }

  /** Раз в кадр: выбирает два ближайших костра в радиусе слышимости. */
  update(w: KingdomWorld, now: number) {
    const me = w.me;
    if (!me || !synthBus()) {
      if (this.fire.size || this.boil.size || this.torches.size) this.dispose();
      return;
    }
    // костры Снежной долины горят всегда и трещат так же, как походные
    const winter = w.winter.on("valley") ? FIRES.map((f, i) => ({ id: 10_000 + i, mix: spatialMix(me, f, 560) })).filter((f) => f.mix.gain > 0.01) : [];
    const near = w.camps
      .map((c) => ({ c, mix: spatialMix(me, c, c.lit ? 560 : 1) }))
      .filter((x) => x.c.lit && x.mix.gain > 0.01)
      .sort((a, b) => b.mix.gain - a.mix.gain)
      .slice(0, 2);
    const fire = new Map([...near.map((x) => [x.c.id, x.mix] as const), ...winter.map((f) => [f.id, f.mix] as const)].sort((a, b) => b[1].gain - a[1].gain).slice(0, 2));
    const boil = new Map<number, { gain: number; pan: number }>();
    for (const x of near) if (w.campCooking(x.c, now) && x.c.recipe >= 0 && x.c.pot) boil.set(x.c.id, spatialMix(me, x.c, 380));
    const torches = new Map<number, { gain: number; pan: number }>();
    for (const p of w.players) {
      if (!p?.online || !p.torchVisible) continue;
      const m = spatialMix(me, p, 320);
      if (m.gain > 0.02) torches.set(p.slot, m);
    }
    this.sync(this.torches, "fire", torches, 0.16);
    this.sync(this.fire, "fire", fire, 0.55);
    this.sync(this.boil, "boil", new Map([...boil].filter(([, m]) => m.gain > 0.01)), 0.5);
  }

  dispose() {
    for (const l of this.fire.values()) this.stop(l);
    for (const l of this.boil.values()) this.stop(l);
    for (const l of this.torches.values()) this.stop(l);
    this.torches.clear();
    this.fire.clear();
    this.boil.clear();
  }
}
