/**
 * Звук главы 11: шторм (ветер, дождь, гром, скрип корабля, удар о риф) и остров (прибой, джунгли, водопад, пещеры, ночь).
 * Шумы и удары синтезируются в общем аудиодвижке, птицы, сверчки и сова - из готовых записей игры. Громкость слоёв считает `isleMix`.
 */
import { INTERIORS, ISLE } from "./kingdomMap";
import { playSynth, sample, synthBus, trackAmbientSource, type Voice } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

export interface IsleScene {
  /** Зимнее оформление сезона. */
  winter?: boolean;
  /** Пройденная часть перехода по морю, % (null - не идём). */
  sea: number | null;
  storm: { left: number; crash: number } | null;
  /** Участок острова, где стоит овечка (-1 - не на острове). */
  section: number;
  night: boolean;
  /** Расстояние до водопада, ед. мира. */
  falls: number;
  /** Расстояние до ближайшего живого краба (нет поблизости - бесконечность). */
  crab?: number;
}

export const LAYERS = ["wind", "rain", "surf", "falls", "cave"] as const;
export type Layer = (typeof LAYERS)[number];
export type IsleMix = Record<Layer, number> & { thunder: boolean; creak: boolean; birds: number; crickets: number; drip: boolean; owl: boolean };

const CAVES = [3, 4];
const JUNGLE = [1, 2, 7];
const SHORE: Record<number, number> = { 0: 0.5, 5: 0.45, 9: 0.55, 6: 0.25, 8: 0.3, 1: 0.14 };
export const FALLS_RANGE = 620;
export const CRAB_RANGE = 460;

export function isleMix(s: IsleScene): IsleMix {
  const m = summerMix(s);
  // зимой остров молчит без птиц и сверчков, зато дует ветер
  return s.winter ? { ...m, rain: 0, thunder: false, birds: 0, crickets: 0, wind: s.section < 0 ? m.wind : Math.max(m.wind, 0.14) } : m;
}

function summerMix(s: IsleScene): IsleMix {
  const m: IsleMix = { wind: 0, rain: 0, surf: 0, falls: 0, cave: 0, thunder: false, creak: false, birds: 0, crickets: 0, drip: false, owl: false };
  if (s.storm) {
    const crash = s.storm.crash >= 0;
    return { ...m, wind: 0.5, rain: crash ? 0.2 : 0.4, surf: crash ? 0.6 : 0.3, thunder: !crash, creak: !crash };
  }
  if (s.sea !== null) {
    // погода портится по мере перехода: сначала тихий плеск и скрип, к концу крепкий ветер
    const k = Math.max(0, Math.min(1, s.sea / 100));
    return { ...m, wind: 0.08 + 0.34 * k * k, surf: 0.14 + 0.1 * k, rain: k > 0.75 ? (k - 0.75) * 0.8 : 0, thunder: k >= 0.75, creak: true };
  }
  if (s.section < 0) return m;
  const cave = CAVES.includes(s.section);
  m.falls = 0.5 * Math.max(0, 1 - s.falls / FALLS_RANGE) ** 1.3;
  if (cave) return { ...m, cave: 0.35, drip: true };
  m.surf = SHORE[s.section] ?? 0.08;
  m.wind = s.section === 6 || s.section === 8 ? 0.2 : 0.05;
  if (s.night) return { ...m, crickets: 0.3, owl: true };
  return { ...m, birds: JUNGLE.includes(s.section) ? 0.4 : 0.12 };
}

/** Что звучит сейчас для своей овечки. */
export function isleScene(w: KingdomWorld): IsleScene {
  // ночная вахта подглавы 11.9 - до рассвета (точка 26)
  const night = w.chapter === 49 && !w.pointSeen(ISLE.zone, 26);
  const me = w.me;
  const here = !!me && w.myZone === ISLE.zone;
  const falls = INTERIORS[ISLE.zone].points[6];
  let crab = Infinity;
  if (here && me) for (const m of w.caveMobs.values()) if (m.kind === 0 && m.hp > 0) crab = Math.min(crab, Math.hypot(me.x - m.x, me.y - m.y));
  return {
    crab,
    sea: w.seaProgress(),
    storm: w.storm,
    section: here ? w.mySection() : -1,
    night,
    winter: w.winter.on("look"),
    falls: here && me && falls ? Math.hypot(me.x - falls.x, me.y - falls.y) : 1e9,
  };
}

/** Фильтр и «дыхание» каждого шумового слоя. */
const SHAPES: Record<Layer, { type: BiquadFilterType; hz: number; q: number; lfo: number; depth: number }> = {
  wind: { type: "bandpass", hz: 420, q: 0.7, lfo: 0.13, depth: 190 },
  rain: { type: "highpass", hz: 2600, q: 0.3, lfo: 0.4, depth: 350 },
  surf: { type: "lowpass", hz: 620, q: 0.4, lfo: 0.11, depth: 420 },
  falls: { type: "lowpass", hz: 1900, q: 0.3, lfo: 0.9, depth: 260 },
  cave: { type: "lowpass", hz: 170, q: 1.2, lfo: 0.07, depth: 60 },
};

interface Running {
  source: AudioBufferSourceNode;
  lfo: OscillatorNode;
  gain: GainNode;
}

function noise(c: AudioContext, seconds: number): AudioBuffer {
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Всплеск шума с фильтром: гром, удар о риф, накат волны. */
function burst(c: AudioContext, out: AudioNode, at: number, seconds: number, from: number, to: number, level: number) {
  const source = c.createBufferSource();
  source.buffer = noise(c, seconds);
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  source.connect(filter).connect(gain).connect(out);
  source.start(at);
}

function tone(c: AudioContext, out: AudioNode, type: OscillatorType, at: number, seconds: number, from: number, to: number, level: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + Math.min(0.08, seconds / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
}

export const thunder = () => playSynth((c, out) => {
  const t = c.currentTime;
  burst(c, out, t, 0.25, 4200, 800, 0.35);
  burst(c, out, t + 0.12, 2.8, 420, 50, 0.9);
}, 0.9, Math.random() * 1.4 - 0.7, 3.2, true);

const creak = () => playSynth((c, out) => {
  const t = c.currentTime;
  const low = c.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 700;
  low.connect(out);
  tone(c, low, "sawtooth", t, 0.5, 92, 66, 0.16);
  tone(c, low, "sawtooth", t + 0.35, 0.7, 61, 108, 0.12);
}, 0.8, Math.random() - 0.5, 1.4);

const impact = () => playSynth((c, out) => {
  const t = c.currentTime;
  tone(c, out, "sine", t, 1.1, 96, 28, 0.9);
  burst(c, out, t, 0.7, 2400, 200, 0.8);
  tone(c, out, "sawtooth", t + 0.25, 1.3, 120, 44, 0.25);
  burst(c, out, t + 0.6, 1.8, 900, 120, 0.5);
}, 1, 0, 3, true);

const drip = () => playSynth((c, out) => {
  const t = c.currentTime;
  const hz = 900 + Math.random() * 700;
  tone(c, out, "sine", t, 0.09, hz, hz * 1.9, 0.22);
  tone(c, out, "sine", t + 0.19, 0.08, hz * 0.96, hz * 1.8, 0.07);
}, 0.7, Math.random() * 1.6 - 0.8, 0.6);

/** Щёлканье клешней и частый перебор лап. */
const claws = (volume: number) => playSynth((c, out) => {
  const t = c.currentTime;
  for (const [dt, hz] of [[0, 2300], [0.07, 1700], [0.21, 2500]] as const) tone(c, out, "square", t + dt, 0.035, hz, hz * 0.45, 0.16);
  for (let i = 0; i < 5; i++) burst(c, out, t + 0.3 + i * 0.045, 0.03, 5200, 2600, 0.12);
}, volume, Math.random() * 1.2 - 0.6, 0.7);

/** Высота «голоса» персонажа, Гц. */
const VOICES = { bosun: 118, boy: 330, cook: 185, parrot: 720 } as const;

/** Короткий неразборчивый говорок в начале реплики: слогов тем больше, чем длиннее текст. */
export const crewVoice = (who: keyof typeof VOICES, length: number) => playSynth((c, out) => {
  const t = c.currentTime;
  const hz = VOICES[who];
  const soft = c.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = hz * 7;
  soft.connect(out);
  const n = Math.max(3, Math.min(10, Math.round(length / 7)));
  for (let i = 0; i < n; i++) {
    const from = hz * (0.88 + Math.random() * 0.3);
    tone(c, soft, who === "parrot" ? "square" : "sawtooth", t + i * 0.11, 0.085, from, from * (0.85 + Math.random() * 0.35), 0.11);
  }
}, 0.8, 0, 1.5);

export class IsleSound {
  private layers = new Map<Layer, Running>();
  private next = { thunder: 0, creak: 0, drip: 0, bird: 0, owl: 0, crab: 0 };
  private crickets?: Voice;
  private cricketsPending = false;
  private crashed = false;
  private disposed = false;

  update(scene: IsleScene, now: number) {
    const mix = isleMix(scene);
    for (const layer of LAYERS) this.layer(layer, mix[layer]);
    const crash = !!scene.storm && scene.storm.crash >= 0;
    if (crash && !this.crashed) impact();
    this.crashed = crash;
    this.every("thunder", mix.thunder, now, 5000, 11_000, thunder);
    this.every("creak", mix.creak, now, 2600, 6500, creak);
    this.every("drip", mix.drip, now, 900, 3200, drip);
    const near = Math.max(0, 1 - (scene.crab ?? Infinity) / CRAB_RANGE);
    this.every("crab", near > 0, now, 350, 900, () => claws(0.35 + near * 0.6));
    this.every("bird", mix.birds > 0, now, 2500, 7000, () => {
      void sample(`ambient/birds${1 + Math.floor(Math.random() * 3)}`, "ambient", false, 0.85 + Math.random() * 0.35).then((v) => v?.mix(mix.birds, Math.random() * 1.6 - 0.8));
    });
    this.every("owl", mix.owl, now, 14_000, 30_000, () => {
      void sample("ambient/owl", "ambient", false, 1).then((v) => v?.mix(0.4, Math.random() - 0.5));
    });
    this.night(mix.crickets);
  }

  dispose() {
    this.disposed = true;
    for (const layer of LAYERS) this.layer(layer, 0);
    this.crickets?.stop(0.2);
    this.crickets = undefined;
  }

  private every(key: keyof IsleSound["next"], on: boolean, now: number, min: number, max: number, play: () => void) {
    if (!on) {
      this.next[key] = 0;
      return;
    }
    if (!this.next[key]) this.next[key] = now + min * Math.random();
    if (now < this.next[key]) return;
    this.next[key] = now + min + Math.random() * (max - min);
    play();
  }

  private night(volume: number) {
    if (this.crickets?.ended) this.crickets = undefined;
    if (volume <= 0) {
      this.crickets?.stop(0.6);
      this.crickets = undefined;
      return;
    }
    if (this.crickets) return this.crickets.mix(volume, 0);
    if (this.cricketsPending) return;
    this.cricketsPending = true;
    void sample("ambient/crickets", "ambient", true, 1, false, () => !this.disposed).then((v) => {
      this.cricketsPending = false;
      this.crickets = v ?? undefined;
      v?.mix(volume, 0);
    });
  }

  private layer(layer: Layer, volume: number) {
    const running = this.layers.get(layer);
    const bus = volume > 0.005 ? synthBus("ambient") : null;
    if (!bus) {
      if (!running) return;
      const t = running.gain.context.currentTime;
      running.gain.gain.setTargetAtTime(0, t, 0.25);
      running.source.stop(t + 1.2);
      running.lfo.stop(t + 1.2);
      this.layers.delete(layer);
      return;
    }
    const { c, out } = bus;
    if (running && running.gain.context === c) {
      running.gain.gain.setTargetAtTime(volume, c.currentTime, 0.5);
      return;
    }
    const shape = SHAPES[layer];
    const source = c.createBufferSource();
    source.buffer = noise(c, 3);
    source.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = shape.type;
    filter.frequency.value = shape.hz;
    filter.Q.value = shape.q;
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = shape.lfo;
    depth.gain.value = shape.depth;
    lfo.connect(depth).connect(filter.frequency);
    const gain = c.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(volume, c.currentTime, 0.5);
    source.connect(filter).connect(gain).connect(out);
    trackAmbientSource(source, gain);
    source.start();
    lfo.start();
    this.layers.set(layer, { source, lfo, gain });
  }
}
