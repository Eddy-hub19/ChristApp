/**
 * Звуки королевства курочек (глава 28): далёкое кудахтанье, петух по утрам, ветер над полями, колокол на рынке, стук молотка при ремонте,
 * фанфары короля и тревога при волках. Только синтез на Web Audio, позиционные: громкость и панорама зависят от расстояния до своей овечки.
 */
import { spatialMix } from "./kingdomAmbience";
import { hiss, tone } from "./kingdomMountainSound";
import { HEN, TERRITORIES } from "./kingdomMap";
import { HEN_PLAZA } from "./kingdomHenLayout";
import { playSynth, synthBus, trackAmbientSource } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

export type HenSfx = "cluck" | "rooster" | "bell" | "knock" | "give" | "fixDone" | "fanfare" | "alarm";
const SPEC: Record<HenSfx, { range: number; gap: number; vol: number }> = {
  cluck: { range: 700, gap: 400, vol: 0.5 },
  rooster: { range: 1500, gap: 8000, vol: 0.6 },
  bell: { range: 900, gap: 3000, vol: 0.6 },
  knock: { range: 520, gap: 150, vol: 0.8 },
  give: { range: 800, gap: 300, vol: 0.7 },
  fixDone: { range: 700, gap: 500, vol: 0.8 },
  fanfare: { range: 1400, gap: 2000, vol: 0.8 },
  alarm: { range: 1600, gap: 4000, vol: 0.7 },
};
const last: Partial<Record<HenSfx, number>> = {};

function draw(name: HenSfx, c: AudioContext, out: AudioNode) {
  switch (name) {
    case "cluck": {
      // «ко-ко-ко»: серия коротких писклявых щелчков с падающим тоном
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const f = 620 + Math.random() * 220;
        tone(c, out, "sawtooth", f, f * 0.62, 0.08, 0.004, 0.07, i * 0.13);
        tone(c, out, "square", f * 1.5, f * 0.9, 0.03, 0.004, 0.05, i * 0.13);
      }
      break;
    }
    case "rooster": {
      // «ку-ка-ре-ку»: четыре слога, последний тянется
      tone(c, out, "sawtooth", 520, 700, 0.1, 0.02, 0.18);
      tone(c, out, "sawtooth", 700, 640, 0.1, 0.02, 0.14, 0.24);
      tone(c, out, "sawtooth", 760, 840, 0.11, 0.02, 0.2, 0.46);
      tone(c, out, "sawtooth", 880, 520, 0.12, 0.04, 0.6, 0.72);
      hiss(c, out, "bandpass", 1800, 0.03, 0.05, 0.8, 0.2);
      break;
    }
    case "bell": {
      // рыночный колокол: два удара с гулом
      for (const [d, f] of [[0, 784], [0.5, 659]] as const) {
        tone(c, out, "sine", f, f * 0.995, 0.2, 0.004, 1.1, d);
        tone(c, out, "sine", f * 2.4, f * 2.4, 0.06, 0.004, 0.6, d);
        tone(c, out, "sine", f * 3.9, f * 3.9, 0.03, 0.004, 0.3, d);
      }
      break;
    }
    case "knock": {
      // стук молотка по дереву
      tone(c, out, "square", 240, 110, 0.18, 0.002, 0.07);
      hiss(c, out, "bandpass", 1400, 0.12, 0.001, 0.05);
      break;
    }
    case "give": {
      // пересыпанное зерно и добрый звон
      hiss(c, out, "highpass", 2400, 0.1, 0.01, 0.3);
      tone(c, out, "sine", 880, 880, 0.12, 0.01, 0.4, 0.05);
      tone(c, out, "sine", 1319, 1319, 0.08, 0.01, 0.5, 0.14);
      break;
    }
    case "fixDone": {
      // удар и светлый перезвон: починено
      tone(c, out, "square", 260, 120, 0.16, 0.003, 0.09);
      tone(c, out, "sine", 988, 988, 0.12, 0.01, 0.5, 0.1);
      tone(c, out, "sine", 1319, 1319, 0.1, 0.01, 0.5, 0.2);
      tone(c, out, "sine", 1568, 1568, 0.08, 0.01, 0.6, 0.3);
      break;
    }
    case "fanfare": {
      // короткая королевская фанфара
      for (const [d, f] of [[0, 523], [0.16, 523], [0.32, 659], [0.52, 784]] as const) {
        tone(c, out, "sawtooth", f, f, 0.1, 0.02, 0.3, d);
        tone(c, out, "square", f * 2, f * 2, 0.03, 0.02, 0.25, d);
      }
      break;
    }
    case "alarm": {
      // тревожный рожок
      for (let i = 0; i < 3; i++) tone(c, out, "sawtooth", 330, 300, 0.12, 0.02, 0.3, i * 0.45);
      break;
    }
  }
}

/** Играет звук в точке мира: громкость и панорама по расстоянию до слушателя. */
export function playHenAt(name: HenSfx, w: KingdomWorld, x: number, y: number, now = Date.now()) {
  const me = w.me;
  const spec = SPEC[name];
  if (!me || now - (last[name] ?? -1e9) < spec.gap) return;
  const mix = spatialMix(me, { x, y }, spec.range);
  if (mix.gain < 0.02) return;
  last[name] = now;
  playSynth((c, out) => draw(name, c, out), spec.vol * mix.gain, mix.pan);
}

export type TradeSfx = "deal" | "sell" | "refuse";

/** Звуки торговли (не позиционные, играют у своей овечки): звон слитков при покупке, звон монет при продаже, глухой отказ. */
export function playTradeSfx(name: TradeSfx) {
  playSynth((c, out) => {
    if (name === "refuse") {
      tone(c, out, "square", 220, 150, 0.1, 0.004, 0.16);
      tone(c, out, "square", 165, 110, 0.1, 0.004, 0.2, 0.12);
      return;
    }
    const base = name === "deal" ? 1175 : 988;
    // два слитка звякнули друг о друга, затем перезвон монет
    tone(c, out, "triangle", base, base * 0.98, 0.16, 0.002, 0.35);
    tone(c, out, "sine", base * 2.7, base * 2.7, 0.07, 0.002, 0.25);
    tone(c, out, "triangle", base * 1.33, base * 1.31, 0.14, 0.002, 0.4, 0.09);
    hiss(c, out, "highpass", 3800, 0.08, 0.002, 0.18, 0.04);
    if (name === "deal") tone(c, out, "sine", base * 1.78, base * 1.78, 0.09, 0.004, 0.5, 0.2);
  }, 0.75, 0);
}

/** Игрок на острове курочек (в границах территории). */
export function onHenIsland(w: KingdomWorld): boolean {
  const me = w.me;
  if (!me || w.chapter < HEN.chapter) return false;
  const r = TERRITORIES[HEN.territory].rect;
  return me.x >= r.x0 - 60 && me.x <= r.x1 + 60 && me.y >= r.y0 - 60 && me.y <= r.y1 + 60;
}

interface Loop {
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

/** Ветер над полями: бурый шум с узкой полосой. */
function windBuffer(c: AudioContext, sec: number): AudioBuffer {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate);
  const d = b.getChannelData(0);
  let v = 0;
  for (let i = 0; i < d.length; i++) {
    v = (v + (Math.random() * 2 - 1) * 0.035) / 1.002;
    d[i] = Math.max(-1, Math.min(1, v * 7));
  }
  return b;
}

/**
 * Окружение острова: мягкий ветер, редкое кудахтанье с разных сторон, утренний петух, колокол на рынке днём и стук молотка, пока рядом идёт ремонт.
 * Вызывается раз в кадр.
 */
export class HenSound {
  private wind: Loop | null = null;
  private buf: { c: AudioContext; b: AudioBuffer } | null = null;
  private nextCluck = 0;
  private nextRooster = 0;
  private nextBell = 0;
  private nextKnock = 0;
  private roosterDay = -1;

  private start(): Loop | null {
    const bus = synthBus();
    if (!bus) return null;
    const { c } = bus;
    if (!this.buf || this.buf.c !== c) this.buf = { c, b: windBuffer(c, 4) };
    const src = c.createBufferSource();
    const gain = c.createGain();
    const pan = c.createStereoPanner();
    const f = c.createBiquadFilter();
    src.buffer = this.buf.b;
    src.loop = true;
    f.type = "bandpass";
    f.frequency.value = 600;
    f.Q.value = 0.4;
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

  update(w: KingdomWorld, now: number) {
    const me = w.me;
    if (!me || !synthBus() || !onHenIsland(w)) {
      this.dispose();
      return;
    }
    if (!this.wind) this.wind = this.start();
    if (this.wind) {
      const c = this.wind.gain.context;
      this.wind.gain.gain.setTargetAtTime(0.28 + 0.07 * Math.sin(now / 2900), c.currentTime, 0.3);
    }
    const hour = w.hour(now);
    // далёкое кудахтанье: реже ночью
    if (now >= this.nextCluck) {
      this.nextCluck = now + (hour >= 6 && hour < 20 ? 2200 : 9000) + Math.random() * 4200;
      const a = Math.random() * Math.PI * 2;
      const r = 120 + Math.random() * 360;
      playHenAt("cluck", w, me.x + Math.cos(a) * r, me.y + Math.sin(a) * r, now);
    }
    // петух: один раз утром каждых игровых суток
    const day = w.day(now);
    if (hour >= 5 && hour < 8 && this.roosterDay !== day && now >= this.nextRooster) {
      this.roosterDay = day;
      this.nextRooster = now + 20000;
      playHenAt("rooster", w, HEN_PLAZA[0] - 200, HEN_PLAZA[1] - 120, now);
    }
    // колокол над рынком днём
    if (hour >= 8 && hour < 19 && now >= this.nextBell) {
      this.nextBell = now + 30000 + Math.random() * 20000;
      playHenAt("bell", w, HEN_PLAZA[0], HEN_PLAZA[1], now);
    }
    // стук молотка, пока кто-то чинит
    if (w.henJobs.size && now >= this.nextKnock) {
      this.nextKnock = now + 450;
      for (const id of w.henJobs.keys()) {
        const o = HEN.repairs[id];
        if (o) playHenAt("knock", w, o.x, o.y, now);
      }
    }
  }

  dispose() {
    this.stop(this.wind);
    this.wind = null;
  }
}
