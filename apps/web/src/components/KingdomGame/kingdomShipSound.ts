/**
 * Звуки корабля (глава 10): плеск и шипение воды у бортов (громче с ходом), ветер в парусах, скрип дерева и снастей, цепь и храповик лебёдки
 * при подъёме и спуске якоря, шорох и хлопок парусов, стук трапа и швартовов, удар о берег. Только синтез Web Audio, позиционные
 * (на борту - полная громкость, на причале - по расстоянию). Всё считается в общем аудио-обновлении раз в 80 мс, без своего цикла анимации.
 */
import { spatialMix } from "./kingdomAmbience";
import { hiss, tone } from "./kingdomMountainSound";
import { SHIP } from "./kingdomMap";
import { playSynth, synthBus, trackAmbientSource } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

export type ShipSfx = "chain" | "pawl" | "splash" | "anchorSet" | "anchorHome" | "rustle" | "flap" | "plank" | "gwDown" | "gwUp" | "moor" | "cast" | "bump" | "creak";

function draw(name: ShipSfx, c: AudioContext, out: AudioNode) {
  switch (name) {
    case "chain": {
      // звенья цепи: серия коротких металлических «тинь» разной высоты
      const base = 1400 + Math.random() * 900;
      for (let i = 0; i < 3; i++) {
        const f = base * (1 + Math.random() * 0.35);
        tone(c, out, "triangle", f, f * 0.82, 0.07, 0.001, 0.05, i * 0.035 + Math.random() * 0.012);
        tone(c, out, "square", f * 2.7, f * 2.2, 0.012, 0.001, 0.02, i * 0.035);
      }
      hiss(c, out, "highpass", 3800, 0.03, 0.001, 0.07);
      break;
    }
    case "pawl": {
      // храповик лебёдки: сухой щелчок и глухой деревянный отзвук
      tone(c, out, "square", 240, 120, 0.08, 0.001, 0.025);
      tone(c, out, "sine", 95, 70, 0.07, 0.002, 0.07);
      break;
    }
    case "splash": {
      hiss(c, out, "bandpass", 1100, 0.22, 0.004, 0.35);
      hiss(c, out, "lowpass", 500, 0.2, 0.004, 0.5);
      tone(c, out, "sine", 160, 55, 0.14, 0.003, 0.25);
      break;
    }
    case "anchorSet": {
      // якорь лёг на дно: глухой удар и серия звеньев, ложащихся следом
      tone(c, out, "sine", 90, 38, 0.3, 0.003, 0.35);
      hiss(c, out, "lowpass", 380, 0.2, 0.004, 0.3);
      for (let i = 0; i < 4; i++) tone(c, out, "triangle", 1500 - i * 140, 1100, 0.05, 0.001, 0.06, 0.08 + i * 0.07);
      break;
    }
    case "anchorHome": {
      // якорь встал в клюз: стук железа о дерево и стопор
      tone(c, out, "square", 180, 80, 0.18, 0.002, 0.08);
      tone(c, out, "sine", 70, 45, 0.28, 0.003, 0.22);
      tone(c, out, "triangle", 1800, 1500, 0.06, 0.001, 0.1, 0.05);
      break;
    }
    case "rustle": {
      hiss(c, out, "bandpass", 1500, 0.07, 0.04, 0.3);
      hiss(c, out, "highpass", 3000, 0.025, 0.03, 0.25, 0.05);
      break;
    }
    case "flap": {
      // парус наполнился: хлопок полотна и скрип реи
      hiss(c, out, "lowpass", 600, 0.3, 0.002, 0.22);
      tone(c, out, "sine", 110, 60, 0.2, 0.002, 0.2);
      tone(c, out, "sawtooth", 170, 130, 0.035, 0.04, 0.4, 0.05);
      break;
    }
    case "plank": {
      tone(c, out, "square", 200, 110, 0.07, 0.001, 0.04);
      tone(c, out, "sine", 120, 80, 0.06, 0.002, 0.08);
      break;
    }
    case "gwDown": {
      // трап опустился на причал: удар досок и скрип шарнира
      tone(c, out, "sine", 100, 50, 0.3, 0.003, 0.3);
      hiss(c, out, "lowpass", 700, 0.14, 0.003, 0.18);
      tone(c, out, "sawtooth", 230, 150, 0.03, 0.03, 0.35, 0.05);
      break;
    }
    case "gwUp": {
      tone(c, out, "sawtooth", 150, 210, 0.04, 0.05, 0.5);
      tone(c, out, "sine", 90, 70, 0.12, 0.003, 0.18, 0.4);
      break;
    }
    case "moor": {
      // швартовы приняты: бортом о причал, канаты натянулись и скрипят
      tone(c, out, "sine", 80, 40, 0.34, 0.004, 0.3);
      hiss(c, out, "lowpass", 500, 0.2, 0.004, 0.3);
      tone(c, out, "sawtooth", 190, 130, 0.04, 0.05, 0.6, 0.1);
      tone(c, out, "sawtooth", 150, 120, 0.03, 0.05, 0.5, 0.35);
      break;
    }
    case "cast": {
      // швартовы отданы и упали в воду
      hiss(c, out, "bandpass", 900, 0.12, 0.004, 0.25);
      tone(c, out, "sine", 140, 70, 0.1, 0.003, 0.18, 0.05);
      tone(c, out, "sawtooth", 170, 120, 0.03, 0.04, 0.4);
      break;
    }
    case "bump": {
      tone(c, out, "sine", 70, 30, 0.45, 0.003, 0.4);
      tone(c, out, "square", 150, 60, 0.12, 0.002, 0.1);
      hiss(c, out, "lowpass", 420, 0.3, 0.003, 0.35);
      for (const d of [0.12, 0.3]) tone(c, out, "sawtooth", 140, 100, 0.03, 0.04, 0.35, d);
      break;
    }
    case "creak": {
      // скрип шпангоутов и снастей: медленный скользящий тон с шипением
      const f = 120 + Math.random() * 90;
      tone(c, out, "sawtooth", f, f * (0.7 + Math.random() * 0.4), 0.035, 0.08, 0.55 + Math.random() * 0.4);
      tone(c, out, "triangle", f * 2.03, f * 1.7, 0.012, 0.1, 0.5, 0.04);
      hiss(c, out, "bandpass", 700 + Math.random() * 500, 0.012, 0.1, 0.5);
      break;
    }
  }
}

const SPEC: Record<ShipSfx, { range: number; vol: number }> = {
  chain: { range: 700, vol: 0.5 }, pawl: { range: 600, vol: 0.55 }, splash: { range: 900, vol: 0.7 }, anchorSet: { range: 1000, vol: 0.75 }, anchorHome: { range: 900, vol: 0.7 },
  rustle: { range: 700, vol: 0.5 }, flap: { range: 1000, vol: 0.7 }, plank: { range: 500, vol: 0.35 }, gwDown: { range: 900, vol: 0.7 }, gwUp: { range: 800, vol: 0.55 },
  moor: { range: 1100, vol: 0.8 }, cast: { range: 900, vol: 0.6 }, bump: { range: 1200, vol: 0.9 }, creak: { range: 600, vol: 0.5 },
};

/** Громкость звука корабля для слушателя: на борту - полная, иначе спадает с расстоянием до центра. */
function mixFor(w: KingdomWorld, range: number) {
  const me = w.me;
  if (!me) return null;
  const nv = w.navNow;
  const aboard = me.deck || Math.hypot(me.x - nv.x, me.y - nv.y) < 170;
  if (aboard) return { gain: 1, pan: 0 };
  const m = spatialMix(me, { x: nv.x, y: nv.y }, range * 1.6);
  return m.gain < 0.02 ? null : m;
}

export function playShipSfx(name: ShipSfx, w: KingdomWorld) {
  const spec = SPEC[name];
  const mix = mixFor(w, spec.range);
  if (!mix) return;
  playSynth((c, out) => draw(name, c, out), spec.vol * mix.gain, mix.pan, 3);
}

interface Loop {
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

function noiseBuffer(c: AudioContext, sec: number, brown: boolean): AudioBuffer {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate);
  const d = b.getChannelData(0);
  let v = 0;
  for (let i = 0; i < d.length; i++) {
    const r = Math.random() * 2 - 1;
    if (brown) {
      v = (v + r * 0.04) / 1.002;
      d[i] = Math.max(-1, Math.min(1, v * 6));
    } else d[i] = r;
  }
  return b;
}

/** Окружение корабля: вода, ветер в парусах, скрип, и звуки действий по изменениям состояния. Вызывается из общего аудио-обновления. */
export class ShipSound {
  private water: Loop | null = null;
  private wind: Loop | null = null;
  private bufs: { c: AudioContext; water: AudioBuffer; wind: AudioBuffer } | null = null;
  private prev = { aK: -1, sK: -1, gK: -1, moored: true, bump: 0 };
  private nextChain = 0;
  private nextRustle = 0;
  private nextCreak = 0;
  private nextPlank = 0;

  private start(kind: "water" | "wind"): Loop | null {
    const bus = synthBus();
    if (!bus) return null;
    const { c } = bus;
    if (!this.bufs || this.bufs.c !== c) this.bufs = { c, water: noiseBuffer(c, 3, false), wind: noiseBuffer(c, 4, true) };
    const src = c.createBufferSource();
    const gain = c.createGain();
    const pan = c.createStereoPanner();
    const f = c.createBiquadFilter();
    src.buffer = kind === "water" ? this.bufs.water : this.bufs.wind;
    src.loop = true;
    f.type = "bandpass";
    f.frequency.value = kind === "water" ? 1100 : 380;
    f.Q.value = kind === "water" ? 0.45 : 0.6;
    gain.gain.value = 0;
    src.connect(f).connect(gain).connect(pan).connect(bus.out);
    trackAmbientSource(src, f);
    src.start(0, Math.random() * 2);
    return { src, gain, pan };
  }

  private stop(l: Loop | null) {
    if (!l) return;
    const c = l.gain.context;
    l.gain.gain.setTargetAtTime(0, c.currentTime, 0.2);
    l.src.stop(c.currentTime + 1);
    l.src.onended = () => {
      l.src.disconnect();
      l.gain.disconnect();
      l.pan.disconnect();
    };
  }

  update(w: KingdomWorld, now: number) {
    const me = w.me;
    if (!me || w.ship.launch !== 2 || !synthBus()) {
      this.dispose();
      return;
    }
    const nv = w.navNow;
    const mix = mixFor(w, 1100);
    const P = this.prev;
    const moored = w.ship.nav.moored;
    // события действий: по тому, как меняется состояние
    if (P.aK >= 0) {
      if (Math.abs(nv.aK - P.aK) > 0.0005) {
        const raising = nv.aK < P.aK;
        if (now >= this.nextChain) {
          this.nextChain = now + (raising ? 130 : 85);
          playShipSfx("chain", w);
          if (raising && Math.floor(now / 130) % 2 === 0) playShipSfx("pawl", w);
        }
        if (!raising && P.aK < 0.3 && nv.aK >= 0.3) playShipSfx("splash", w);
      }
      if (P.aK < 1 && nv.aK >= 1) playShipSfx("anchorSet", w);
      if (P.aK > 0 && nv.aK <= 0) playShipSfx("anchorHome", w);
      if (Math.abs(nv.sK - P.sK) > 0.0005 && now >= this.nextRustle) {
        this.nextRustle = now + 420;
        playShipSfx("rustle", w);
      }
      if ((P.sK < 1 && nv.sK >= 1) || (P.sK > 0 && nv.sK <= 0)) playShipSfx("flap", w);
      if (Math.abs(nv.gK - P.gK) > 0.0005 && now >= this.nextPlank) {
        this.nextPlank = now + 240;
        playShipSfx("plank", w);
      }
      if (P.gK < 1 && nv.gK >= 1) playShipSfx("gwDown", w);
      if (P.gK > 0 && nv.gK <= 0) playShipSfx("gwUp", w);
      if (!P.moored && moored) playShipSfx("moor", w);
      if (P.moored && !moored) playShipSfx("cast", w);
      if (w.shipBumpAt !== P.bump) playShipSfx("bump", w);
    }
    P.aK = nv.aK;
    P.sK = nv.sK;
    P.gK = nv.gK;
    P.moored = moored;
    P.bump = w.shipBumpAt;
    if (!mix) {
      this.dispose();
      return;
    }
    const v = Math.min(1, nv.v / SHIP.nav.vMax);
    if (!this.water) this.water = this.start("water");
    if (!this.wind) this.wind = this.start("wind");
    const turn = Math.min(1, Math.abs(nv.w) / SHIP.nav.turnMax);
    if (this.water) {
      const c = this.water.gain.context;
      this.water.gain.gain.setTargetAtTime(mix.gain * (0.025 + 0.2 * v + 0.05 * turn), c.currentTime, 0.25);
      this.water.pan.pan.setTargetAtTime(mix.pan, c.currentTime, 0.2);
    }
    if (this.wind) {
      const c = this.wind.gain.context;
      const open = Math.max(0, nv.sK);
      this.wind.gain.gain.setTargetAtTime(mix.gain * (0.025 + 0.2 * open * (0.25 + 0.75 * v) + 0.015 * Math.sin(now / 2600)), c.currentTime, 0.4);
      this.wind.pan.pan.setTargetAtTime(mix.pan, c.currentTime, 0.2);
    }
    // скрип дерева: чаще на ходу и в повороте
    if (now >= this.nextCreak) {
      this.nextCreak = now + (3200 + Math.random() * 5200) / (0.35 + 1.2 * v + 0.6 * turn);
      playShipSfx("creak", w);
    }
  }

  dispose() {
    this.stop(this.water);
    this.stop(this.wind);
    this.water = null;
    this.wind = null;
  }
}
