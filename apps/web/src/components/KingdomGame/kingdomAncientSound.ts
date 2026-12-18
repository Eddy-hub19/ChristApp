/**
 * Звуки древнего острова (глава 29): ветер среди руин, редкие тональные «пинги» глифов (чаще ночью), гул древнего механизма, расчистка завала,
 * шестерни и диски, нажимные плиты, получение таблички, расшифровка, пробуждение и удары каменных стражей, открытие ворот храма
 * (низкий гул, скрежет камня, пыль, резонансный аккорд). Только синтез на Web Audio, позиционные (громкость и панорама по расстоянию до своей овечки).
 */
import { spatialMix } from "./kingdomAmbience";
import { hiss, tone } from "./kingdomMountainSound";
import { ANCIENT, TEMPLE_ENTRANCE, TERRITORIES } from "./kingdomMap";
import { ANCIENT_GLYPHS } from "./kingdomAncient";
import { playSynth, synthBus, trackAmbientSource } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

export type AncientSfx =
  | "ping" | "chisel" | "rubbleDone" | "gear" | "gearPlace" | "mechanism" | "disc" | "discsSolved" | "plateOk" | "plateBad" | "platesSolved"
  | "tablet" | "decipher" | "read" | "guardWake" | "guardHit" | "guardDown" | "guardBite" | "golemSlam" | "golemWind" | "gate";
const SPEC: Record<AncientSfx, { range: number; gap: number; vol: number }> = {
  ping: { range: 900, gap: 700, vol: 0.45 },
  chisel: { range: 600, gap: 180, vol: 0.8 },
  rubbleDone: { range: 800, gap: 400, vol: 0.9 },
  gear: { range: 700, gap: 300, vol: 0.7 },
  gearPlace: { range: 900, gap: 300, vol: 0.85 },
  mechanism: { range: 1200, gap: 2000, vol: 0.9 },
  disc: { range: 700, gap: 140, vol: 0.8 },
  discsSolved: { range: 1200, gap: 2000, vol: 0.9 },
  plateOk: { range: 900, gap: 150, vol: 0.8 },
  plateBad: { range: 900, gap: 400, vol: 0.7 },
  platesSolved: { range: 1400, gap: 2000, vol: 0.9 },
  tablet: { range: 1400, gap: 600, vol: 0.9 },
  decipher: { range: 1400, gap: 2000, vol: 0.9 },
  read: { range: 500, gap: 400, vol: 0.5 },
  guardWake: { range: 1500, gap: 3000, vol: 0.9 },
  guardHit: { range: 800, gap: 90, vol: 0.7 },
  guardDown: { range: 900, gap: 150, vol: 0.85 },
  guardBite: { range: 700, gap: 120, vol: 0.6 },
  golemSlam: { range: 1000, gap: 200, vol: 0.9 },
  golemWind: { range: 800, gap: 300, vol: 0.5 },
  gate: { range: 2200, gap: 6000, vol: 1 },
};
const last: Partial<Record<AncientSfx, number>> = {};

function draw(name: AncientSfx, c: AudioContext, out: AudioNode) {
  switch (name) {
    case "ping": {
      // тональный «пинг» глифа: чистый звон с лёгким биением и долгим хвостом
      const f = [523.25, 587.33, 659.25, 783.99, 880][Math.floor(Math.random() * 5)];
      tone(c, out, "sine", f, f * 0.998, 0.16, 0.004, 1.6);
      tone(c, out, "sine", f * 2.01, f * 2.01, 0.05, 0.004, 1.1, 0.01);
      tone(c, out, "sine", f * 1.5, f * 1.5, 0.04, 0.02, 1.3, 0.12);
      break;
    }
    case "chisel": {
      tone(c, out, "square", 280, 120, 0.14, 0.002, 0.06);
      hiss(c, out, "bandpass", 2200, 0.1, 0.001, 0.05);
      break;
    }
    case "rubbleDone": {
      hiss(c, out, "lowpass", 700, 0.5, 0.01, 0.5);
      tone(c, out, "sine", 90, 40, 0.5, 0.005, 0.5);
      tone(c, out, "triangle", 160, 70, 0.2, 0.005, 0.3, 0.08);
      hiss(c, out, "highpass", 1800, 0.08, 0.03, 0.4, 0.15);
      break;
    }
    case "gear": {
      tone(c, out, "triangle", 740, 700, 0.14, 0.003, 0.2);
      tone(c, out, "sine", 1480, 1400, 0.06, 0.003, 0.3, 0.05);
      break;
    }
    case "gearPlace": {
      // щёлчок зубцов, тяжёлый стук и тихое вращение
      for (let i = 0; i < 5; i++) tone(c, out, "square", 520 + i * 40, 360, 0.07, 0.001, 0.03, i * 0.05);
      tone(c, out, "sine", 120, 60, 0.4, 0.004, 0.3, 0.25);
      hiss(c, out, "bandpass", 900, 0.08, 0.01, 0.4, 0.3);
      break;
    }
    case "mechanism": {
      // механизм оживает: нарастающий гул и ритм шестерён, затем звон
      tone(c, out, "sawtooth", 50, 90, 0.18, 0.3, 1.3);
      tone(c, out, "sine", 110, 130, 0.16, 0.4, 1.4);
      for (let i = 0; i < 10; i++) tone(c, out, "square", 300 + (i % 3) * 60, 220, 0.05, 0.001, 0.03, 0.1 + i * 0.11);
      for (const [d, f] of [[1.0, 659], [1.2, 784], [1.4, 988]] as const) tone(c, out, "sine", f, f, 0.12, 0.01, 1.2, d);
      break;
    }
    case "disc": {
      // скрип камня и глухой щелчок фиксации
      hiss(c, out, "bandpass", 480, 0.14, 0.01, 0.22);
      tone(c, out, "square", 180, 90, 0.1, 0.002, 0.07, 0.2);
      break;
    }
    case "discsSolved": {
      for (const [d, f] of [[0, 523], [0.15, 659], [0.3, 784], [0.45, 1047]] as const) {
        tone(c, out, "sine", f, f, 0.14, 0.01, 1.4, d);
        tone(c, out, "triangle", f * 2, f * 2, 0.04, 0.01, 1, d);
      }
      break;
    }
    case "plateOk": {
      tone(c, out, "square", 150, 80, 0.14, 0.002, 0.08);
      tone(c, out, "sine", 660, 660, 0.12, 0.006, 0.7, 0.06);
      tone(c, out, "sine", 990, 990, 0.06, 0.006, 0.6, 0.1);
      break;
    }
    case "plateBad": {
      tone(c, out, "square", 140, 70, 0.16, 0.002, 0.1);
      tone(c, out, "sawtooth", 180, 110, 0.1, 0.005, 0.35, 0.05);
      tone(c, out, "sawtooth", 150, 90, 0.1, 0.005, 0.4, 0.2);
      break;
    }
    case "platesSolved": {
      for (let i = 0; i < 5; i++) tone(c, out, "sine", 392 * Math.pow(1.122, i * 2), 392 * Math.pow(1.122, i * 2), 0.11, 0.01, 1.1, i * 0.12);
      tone(c, out, "sine", 98, 98, 0.3, 0.1, 1.6, 0.4);
      break;
    }
    case "tablet": {
      // получение артефакта: возносящийся аккорд со звоном
      for (const [d, f] of [[0, 392], [0.1, 523], [0.2, 659], [0.32, 784], [0.46, 1047]] as const) {
        tone(c, out, "sine", f, f * 1.003, 0.13, 0.01, 1.5, d);
        tone(c, out, "triangle", f * 3, f * 3, 0.025, 0.01, 0.8, d);
      }
      hiss(c, out, "highpass", 4200, 0.05, 0.1, 1.2, 0.3);
      break;
    }
    case "decipher": {
      // каменные таблички смыкаются: щелчок, низкий гул и светлый аккорд
      tone(c, out, "square", 140, 70, 0.2, 0.002, 0.15);
      tone(c, out, "sawtooth", 62, 62, 0.14, 0.2, 1.4, 0.1);
      for (const [d, f] of [[0.4, 392], [0.4, 494], [0.4, 587], [0.8, 784]] as const) tone(c, out, "sine", f, f, 0.12, 0.02, 1.8, d);
      break;
    }
    case "read": {
      hiss(c, out, "bandpass", 3000, 0.04, 0.02, 0.18);
      tone(c, out, "sine", 880, 880, 0.05, 0.01, 0.4);
      break;
    }
    case "guardWake": {
      // трескается камень, низкий гул пробуждения и два гулких удара
      hiss(c, out, "lowpass", 900, 0.4, 0.02, 0.9);
      tone(c, out, "sawtooth", 48, 70, 0.2, 0.3, 1.2);
      for (const d of [0.3, 0.85]) tone(c, out, "sine", 70, 38, 0.5, 0.004, 0.4, d);
      tone(c, out, "sine", 330, 330, 0.06, 0.2, 1.2, 0.5);
      break;
    }
    case "guardHit": {
      tone(c, out, "square", 210, 100, 0.16, 0.002, 0.08);
      hiss(c, out, "bandpass", 1600, 0.12, 0.002, 0.08);
      break;
    }
    case "guardDown": {
      hiss(c, out, "lowpass", 800, 0.4, 0.01, 0.5);
      tone(c, out, "sine", 100, 45, 0.4, 0.004, 0.45);
      tone(c, out, "triangle", 220, 90, 0.15, 0.004, 0.25, 0.06);
      break;
    }
    case "guardBite": {
      tone(c, out, "square", 300, 160, 0.1, 0.002, 0.06);
      hiss(c, out, "bandpass", 2400, 0.06, 0.002, 0.05);
      break;
    }
    case "golemSlam": {
      tone(c, out, "sine", 80, 34, 0.6, 0.003, 0.5);
      hiss(c, out, "lowpass", 600, 0.4, 0.004, 0.3);
      tone(c, out, "square", 180, 80, 0.12, 0.002, 0.1);
      break;
    }
    case "golemWind": {
      hiss(c, out, "bandpass", 360, 0.1, 0.2, 0.5);
      tone(c, out, "sawtooth", 70, 110, 0.08, 0.3, 0.4);
      break;
    }
    case "gate": {
      // ворота храма: низкий гул, длинный скрежет камня по камню, оседающая пыль и в конце резонансный аккорд
      tone(c, out, "sawtooth", 38, 55, 0.22, 0.6, 3.4);
      tone(c, out, "sine", 76, 76, 0.2, 0.5, 3.4, 0.1);
      hiss(c, out, "bandpass", 420, 0.3, 0.3, 3.2);
      hiss(c, out, "bandpass", 900, 0.14, 0.5, 2.8, 0.2);
      for (let i = 0; i < 14; i++) tone(c, out, "square", 150 + (i % 4) * 25, 90, 0.04, 0.001, 0.05, 0.4 + i * 0.22);
      hiss(c, out, "highpass", 3200, 0.07, 0.8, 2.6, 0.8);
      for (const [d, f] of [[3.4, 196], [3.4, 294], [3.4, 392], [3.55, 587], [3.7, 784]] as const) {
        tone(c, out, "sine", f, f * 1.002, 0.15, 0.05, 3.2, d);
        tone(c, out, "triangle", f * 2, f * 2, 0.03, 0.05, 2.4, d);
      }
      break;
    }
  }
}

/** Играет звук в точке мира: громкость и панорама по расстоянию до слушателя. */
export function playAncientAt(name: AncientSfx, w: KingdomWorld, x: number, y: number, now = Date.now()) {
  const me = w.me;
  const spec = SPEC[name];
  if (!me || now - (last[name] ?? -1e9) < spec.gap) return;
  const mix = spatialMix(me, { x, y }, spec.range);
  if (mix.gain < 0.02) return;
  last[name] = now;
  playSynth((c, out) => draw(name, c, out), spec.vol * mix.gain, mix.pan);
}

/** Игрок на древнем острове (в границах территории с запасом). */
export function onAncientIsland(w: KingdomWorld): boolean {
  const me = w.me;
  if (!me || w.chapter < ANCIENT.chapter) return false;
  const r = TERRITORIES[ANCIENT.territory].rect;
  return me.x >= r.x0 - 60 && me.x <= r.x1 + 60 && me.y >= r.y0 - 60 && me.y <= r.y1 + 60;
}

interface Loop {
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

/** Ветер среди руин: бурый шум с узкой полосой. */
function windBuffer(c: AudioContext, sec: number): AudioBuffer {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate);
  const d = b.getChannelData(0);
  let v = 0;
  for (let i = 0; i < d.length; i++) {
    v = (v + (Math.random() * 2 - 1) * 0.03) / 1.002;
    d[i] = Math.max(-1, Math.min(1, v * 7));
  }
  return b;
}

/**
 * Окружение острова: тихий ветер, редкие «пинги» глифов, гул механизма (громче рядом, сильнее после восстановления), низкий резонанс у открытых
 * ворот храма. Вызывается раз в кадр.
 */
export class AncientSound {
  private wind: Loop | null = null;
  private hum: { a: OscillatorNode; b: OscillatorNode; gain: GainNode; pan: StereoPannerNode } | null = null;
  private buf: { c: AudioContext; b: AudioBuffer } | null = null;
  private nextPing = 0;

  private startWind(): Loop | null {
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
    f.frequency.value = 480;
    f.Q.value = 0.5;
    gain.gain.value = 0;
    src.connect(f).connect(gain).connect(pan).connect(bus.out);
    trackAmbientSource(src, f);
    src.start(0, Math.random() * 2);
    return { src, gain, pan };
  }

  private startHum() {
    const bus = synthBus();
    if (!bus) return null;
    const { c } = bus;
    const a = c.createOscillator();
    const b = c.createOscillator();
    const gain = c.createGain();
    const pan = c.createStereoPanner();
    a.type = "sine";
    b.type = "triangle";
    a.frequency.value = 55;
    b.frequency.value = 82.6;
    gain.gain.value = 0;
    a.connect(gain);
    b.connect(gain);
    gain.connect(pan).connect(bus.out);
    trackAmbientSource(a);
    trackAmbientSource(b);
    a.start();
    b.start();
    return { a, b, gain, pan };
  }

  private stopWind(l: Loop | null) {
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

  private stopHum() {
    const h = this.hum;
    if (!h) return;
    const c = h.gain.context;
    h.gain.gain.setTargetAtTime(0, c.currentTime, 0.2);
    h.a.stop(c.currentTime + 1);
    h.b.stop(c.currentTime + 1);
    h.a.onended = () => {
      h.a.disconnect();
      h.b.disconnect();
      h.gain.disconnect();
      h.pan.disconnect();
    };
    this.hum = null;
  }

  update(w: KingdomWorld, now: number) {
    const me = w.me;
    if (!me || !synthBus() || !onAncientIsland(w)) {
      this.dispose();
      return;
    }
    if (!this.wind) this.wind = this.startWind();
    if (this.wind) {
      const c = this.wind.gain.context;
      this.wind.gain.gain.setTargetAtTime(0.2 + 0.06 * Math.sin(now / 3300), c.currentTime, 0.3);
    }
    // гул механизма: слышен вблизи; восстановленный - громче и выше
    const M = ANCIENT.machine;
    const dM = Math.hypot(me.x - M.x, me.y - M.y);
    const done = w.machineSolved();
    const open = w.templeOpen;
    const gates = Math.hypot(me.x - TEMPLE_ENTRANCE.x, me.y - TEMPLE_ENTRANCE.y);
    const wantHum = (done && dM < 520) || (open && gates < 600);
    if (wantHum && !this.hum) this.hum = this.startHum();
    if (!wantHum && this.hum) this.stopHum();
    if (this.hum) {
      const c = this.hum.gain.context;
      const k = done && dM < 520 ? Math.max(0, 1 - dM / 520) ** 1.4 * 0.22 : 0;
      const g = open && gates < 600 ? Math.max(0, 1 - gates / 600) ** 1.4 * 0.16 : 0;
      this.hum.gain.gain.setTargetAtTime(k + g, c.currentTime, 0.25);
      const src = k >= g ? M : TEMPLE_ENTRANCE;
      this.hum.pan.pan.setTargetAtTime(spatialMix(me, src, 700).pan, c.currentTime, 0.2);
      this.hum.a.frequency.setTargetAtTime(done ? 58 : 55, c.currentTime, 0.4);
    }
    // редкие «пинги» глифов: ближайший светящийся камень, чаще ночью
    if (now >= this.nextPing) {
      const hour = w.hour(now);
      const night = hour >= 20 || hour < 6;
      this.nextPing = now + (night ? 2600 : 7000) + Math.random() * (night ? 3500 : 9000);
      let best = -1;
      let bd = 900;
      ANCIENT_GLYPHS.forEach((g, i) => {
        const d = Math.hypot(me.x - g.x, me.y - g.y) + Math.random() * 160;
        if (d < bd) [best, bd] = [i, d];
      });
      if (best >= 0) playAncientAt("ping", w, ANCIENT_GLYPHS[best].x, ANCIENT_GLYPHS[best].y, now);
    }
  }

  dispose() {
    this.stopWind(this.wind);
    this.wind = null;
    this.stopHum();
  }
}
