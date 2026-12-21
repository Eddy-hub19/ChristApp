/**
 * Звуки горного острова (глава 27): удар кирки по золоту, плавильня, капли и эхо у входа в шахту, горный ветер.
 * Только синтез на Web Audio (без файлов), позиционные: громкость и панорама зависят от расстояния до своей овечки.
 */
import { spatialMix } from "./kingdomAmbience";
import { INTERIORS, MINE_ENTRANCE, MOUNTAIN, SITES, SMELTER_SITE, TERRITORIES } from "./kingdomMap";
import { playSynth, synthBus, trackAmbientSource } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

export type MountainSfx = "goldPing" | "smeltDone" | "drip" | "echoDrip" | "creak";
const SPEC: Record<MountainSfx, { range: number; gap: number; vol: number }> = {
  goldPing: { range: 800, gap: 120, vol: 0.9 },
  smeltDone: { range: 700, gap: 400, vol: 0.8 },
  drip: { range: 520, gap: 500, vol: 0.55 },
  echoDrip: { range: 520, gap: 900, vol: 0.5 },
  creak: { range: 700, gap: 3000, vol: 0.4 },
};
const last: Partial<Record<MountainSfx, number>> = {};

export function noise(c: AudioContext, sec: number) {
  const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * sec)), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = b;
  return s;
}

export function env(c: AudioContext, out: AudioNode, peak: number, attack: number, decay: number, delay = 0) {
  const g = c.createGain();
  const t = c.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

export function tone(c: AudioContext, out: AudioNode, type: OscillatorType, f0: number, f1: number, peak: number, attack: number, decay: number, delay = 0) {
  const o = c.createOscillator();
  o.type = type;
  const t = c.currentTime + delay;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + attack + decay);
  o.connect(env(c, out, peak, attack, decay, delay));
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

export function hiss(c: AudioContext, out: AudioNode, kind: BiquadFilterType, freq: number, peak: number, attack: number, decay: number, delay = 0) {
  const n = noise(c, attack + decay + 0.05);
  const f = c.createBiquadFilter();
  f.type = kind;
  f.frequency.value = freq;
  n.connect(f).connect(env(c, out, peak, attack, decay, delay));
  n.start(c.currentTime + delay);
}

/** Эхо пещеры: отражения через линию задержки с затухающей обратной связью и срезом верхов (линия отключается сама). */
export function cave(c: AudioContext, out: AudioNode, seconds = 2.4, reverb = 0.55): AudioNode {
  const input = c.createGain();
  const delay = c.createDelay(1);
  const fb = c.createGain();
  const lp = c.createBiquadFilter();
  const wet = c.createGain();
  delay.delayTime.value = 0.12 + 0.14 * reverb;
  fb.gain.value = 0.2 + 0.34 * reverb;
  lp.type = "lowpass";
  lp.frequency.value = 1700;
  wet.gain.value = 0.25 + 0.55 * reverb;
  input.connect(out);
  input.connect(delay);
  delay.connect(lp).connect(fb).connect(delay);
  lp.connect(wet).connect(out);
  window.setTimeout(() => {
    input.disconnect();
    delay.disconnect();
    lp.disconnect();
    fb.disconnect();
    wet.disconnect();
  }, seconds * 1000);
  return input;
}

function draw(name: MountainSfx, c: AudioContext, out0: AudioNode, reverb = 0) {
  // внутри шахты каждый звук идёт через эхо участка (чем глубже и просторнее, тем гулче)
  const out = reverb > 0 ? cave(c, out0, 1.4 + reverb * 2.4, reverb) : out0;
  switch (name) {
    case "goldPing": {
      // звонкий удар кирки по металлу: короткий стук камня и звенящие обертона
      tone(c, out, "square", 420, 160, 0.16, 0.002, 0.06);
      hiss(c, out, "highpass", 3000, 0.1, 0.001, 0.05);
      tone(c, out, "sine", 1760, 1740, 0.12, 0.002, 0.5);
      tone(c, out, "sine", 2637, 2610, 0.07, 0.002, 0.35);
      tone(c, out, "triangle", 3520, 3500, 0.035, 0.002, 0.22);
      break;
    }
    case "smeltDone": {
      // слиток готов: глухой стук формы и тёплый звон
      tone(c, out, "sine", 130, 70, 0.3, 0.004, 0.2);
      hiss(c, out, "lowpass", 800, 0.18, 0.004, 0.18);
      tone(c, out, "sine", 988, 984, 0.1, 0.01, 0.6, 0.08);
      tone(c, out, "sine", 1480, 1476, 0.05, 0.01, 0.45, 0.08);
      break;
    }
    case "drip": {
      // капля падает в лужу
      const f = 900 + Math.random() * 500;
      tone(c, out, "sine", f * 1.6, f * 0.7, 0.16, 0.002, 0.09);
      hiss(c, out, "bandpass", f * 2, 0.04, 0.002, 0.04);
      break;
    }
    case "creak": {
      // скрип деревянной крепи где-то в глубине
      tone(c, out, "sawtooth", 70 + Math.random() * 30, 110, 0.07, 0.25, 0.7);
      hiss(c, out, "bandpass", 420, 0.05, 0.2, 0.6);
      break;
    }
    case "echoDrip": {
      // капля из глубины: эхо повторяется несколько раз
      const f = 620 + Math.random() * 300;
      const wet = cave(c, out, 2.4, Math.max(0.55, reverb));
      tone(c, wet, "sine", f * 1.5, f * 0.8, 0.2, 0.002, 0.12);
      hiss(c, wet, "bandpass", f * 2.2, 0.05, 0.002, 0.05);
      break;
    }
  }
}

/** Играет звук в точке мира: громкость и панорама по расстоянию до слушателя. */
export function playMountainAt(name: MountainSfx, w: KingdomWorld, x: number, y: number, now = Date.now(), reverb = 0) {
  const me = w.me;
  const spec = SPEC[name];
  if (!me || now - (last[name] ?? -1e9) < spec.gap) return;
  const mix = spatialMix(me, { x, y }, spec.range);
  if (mix.gain < 0.02) return;
  last[name] = now;
  playSynth((c, out) => draw(name, c, out, reverb), spec.vol * mix.gain, mix.pan);
}

/** Гулкость эха там, где стоит своя овечка: 0 снаружи, внутри - по участку интерьерной зоны. */
export function zoneReverb(w: KingdomWorld): number {
  const z = w.myZone;
  if (z < 0) return 0;
  const sec = w.mySection();
  return INTERIORS[z].sections[Math.max(0, sec)]?.reverb ?? 0.5;
}

/** Игрок на горном острове (в границах территории). */
export function onMountain(w: KingdomWorld): boolean {
  const me = w.me;
  if (!me || w.chapter < MOUNTAIN.chapter) return false;
  const r = TERRITORIES[MOUNTAIN.territory].rect;
  return me.x >= r.x0 - 60 && me.x <= r.x1 + 60 && me.y >= r.y0 - 60 && me.y <= r.y1 + 60;
}

interface Loop {
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

/** Бурый шум (гул огня и ветра): интеграция белого шума. */
function brownBuffer(c: AudioContext, sec: number, crackle: boolean): AudioBuffer {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate);
  const d = b.getChannelData(0);
  let v = 0;
  for (let i = 0; i < d.length; i++) {
    v = (v + (Math.random() * 2 - 1) * 0.035) / 1.002;
    d[i] = Math.max(-1, Math.min(1, v * 7));
    if (crackle && Math.random() < 0.0009) d[i] += (Math.random() * 2 - 1) * 0.9;
  }
  return b;
}

/** Лёгкий огонь: тихое шипение и частые мелкие потрескивания (без низкого гула). */
function fireBuffer(c: AudioContext, sec: number): AudioBuffer {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate);
  const d = b.getChannelData(0);
  let hiss = 0;
  let pop = 0;
  const decay = Math.exp(-1 / (c.sampleRate * 0.004));
  for (let i = 0; i < d.length; i++) {
    hiss += ((Math.random() * 2 - 1) * 0.05 - hiss) * 0.6;
    if (Math.random() < 0.0016) pop = 0.25 + Math.random() * 0.55;
    pop *= decay;
    d[i] = hiss * 0.6 + pop * (Math.random() * 2 - 1);
  }
  // стык петли без щелчка
  const fade = Math.floor(c.sampleRate * 0.02);
  for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
  return b;
}

/**
 * Петли и редкие звуки горного острова. Гул печи слышен рядом с работающей плавильней (громче при приближении), на самом острове
 * дует горный ветер, у входа в шахту падают капли и слышно эхо. Вызывается раз в кадр.
 */
export class MountainSound {
  private furnace: Loop | null = null;
  private wind: Loop | null = null;
  private bufs: { c: AudioContext; furnace: AudioBuffer; wind: AudioBuffer } | null = null;
  private nextDrip = 0;
  private nextEcho = 0;
  private nextCreak = 0;

  private start(kind: "furnace" | "wind"): Loop | null {
    const bus = synthBus();
    if (!bus) return null;
    const { c } = bus;
    if (!this.bufs || this.bufs.c !== c) this.bufs = { c, furnace: fireBuffer(c, 4), wind: brownBuffer(c, 4, false) };
    const src = c.createBufferSource();
    const gain = c.createGain();
    const pan = c.createStereoPanner();
    const f = c.createBiquadFilter();
    src.buffer = kind === "furnace" ? this.bufs.furnace : this.bufs.wind;
    src.loop = true;
    f.type = kind === "furnace" ? "highpass" : "bandpass";
    f.frequency.value = kind === "furnace" ? 700 : 520;
    f.Q.value = kind === "furnace" ? 0.7 : 0.4;
    gain.gain.value = 0;
    src.connect(f).connect(gain).connect(pan).connect(bus.out);
    trackAmbientSource(src, f);
    src.start(0, Math.random() * 2);
    return { src, gain, pan };
  }

  private stop(l: Loop | null) {
    if (!l) return;
    const c = l.gain.context;
    l.gain.gain.setTargetAtTime(0, c.currentTime, 0.15);
    l.src.stop(c.currentTime + 0.8);
    l.src.onended = () => {
      l.src.disconnect();
      l.gain.disconnect();
      l.pan.disconnect();
    };
  }

  private drive(l: Loop, vol: number, pan: number) {
    const c = l.gain.context;
    l.gain.gain.setTargetAtTime(vol, c.currentTime, 0.25);
    l.pan.pan.setTargetAtTime(pan, c.currentTime, 0.15);
  }

  update(w: KingdomWorld, now: number) {
    const me = w.me;
    if (!me || !synthBus() || w.chapter < MOUNTAIN.chapter) {
      this.dispose();
      return;
    }
    // печь: гул и потрескивание, пока идёт плавка
    const s = SITES[SMELTER_SITE];
    const mix = spatialMix(me, s, 600);
    // лёгкий огонь слышен только пока что-то плавится
    if (w.sites[SMELTER_SITE]?.built && w.smelting() && mix.gain > 0.01) {
      this.furnace ??= this.start("furnace");
      if (this.furnace) this.drive(this.furnace, 0.5 * mix.gain, mix.pan);
    } else if (this.furnace) {
      this.stop(this.furnace);
      this.furnace = null;
    }
    // горный ветер на острове
    if (onMountain(w) || w.myZone === 1) {
      this.wind ??= this.start("wind");
      if (this.wind) this.drive(this.wind, (w.myZone === 1 ? 0.17 : 0.34) + 0.045 * Math.sin(now / 3200), 0);
    } else if (this.wind) {
      this.stop(this.wind);
      this.wind = null;
    }
    // внутри шахты: капли и эхо со всех сторон, гулкость зависит от участка; изредка скрип крепи
    const zr = w.myZone;
    if (zr >= 0) {
      const rev = zoneReverb(w);
      if (now >= this.nextDrip) {
        this.nextDrip = now + 900 + Math.random() * 1800;
        const a = Math.random() * Math.PI * 2;
        playMountainAt("drip", w, me.x + Math.cos(a) * (60 + Math.random() * 260), me.y + Math.sin(a) * (60 + Math.random() * 260), now, Math.max(0.2, rev));
      }
      if (now >= this.nextEcho) {
        this.nextEcho = now + 4200 + Math.random() * 5200;
        const a = Math.random() * Math.PI * 2;
        playMountainAt("echoDrip", w, me.x + Math.cos(a) * 320, me.y + Math.sin(a) * 320, now, Math.max(0.35, rev));
      }
      if (now >= this.nextCreak) {
        this.nextCreak = now + 9000 + Math.random() * 12000;
        playMountainAt("creak", w, me.x + (Math.random() - 0.5) * 400, me.y + (Math.random() - 0.5) * 400, now, rev);
      }
      return;
    }
    // капли и эхо у входа в шахту
    const near = spatialMix(me, MINE_ENTRANCE, 520).gain;
    if (near > 0.02) {
      if (now >= this.nextDrip) {
        this.nextDrip = now + 1500 + Math.random() * 2400;
        playMountainAt("drip", w, MINE_ENTRANCE.x + (Math.random() - 0.5) * 50, MINE_ENTRANCE.y + 10, now);
      }
      if (now >= this.nextEcho) {
        this.nextEcho = now + 6500 + Math.random() * 7000;
        playMountainAt("echoDrip", w, MINE_ENTRANCE.x, MINE_ENTRANCE.y - 10, now);
      }
    }
  }

  dispose() {
    this.stop(this.furnace);
    this.stop(this.wind);
    this.furnace = null;
    this.wind = null;
  }
}
