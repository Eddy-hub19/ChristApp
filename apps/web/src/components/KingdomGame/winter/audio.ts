/** Зимние звуки синтезируются на лету (своё, без сторонних записей). Мелодия «Тихая ночь» (1818) - общественное достояние. */
import { audioBus } from "../kingdomSound";

let noiseBuf: AudioBuffer | null = null;
function noiseBuffer(c: AudioContext) {
  if (noiseBuf?.sampleRate === c.sampleRate) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function burst(c: AudioContext, out: AudioNode, at: number, freq: number, q: number, peak: number, attack: number, length: number) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.001, at + length);
  src.connect(f).connect(g).connect(out);
  src.start(at, Math.random());
  src.stop(at + length + 0.05);
}

function bell(c: AudioContext, out: AudioNode, at: number, freq: number, peak: number, length: number) {
  for (const [mul, k] of [[1, 1], [2, 0.28], [3.01, 0.1]]) {
    const o = c.createOscillator();
    o.frequency.value = freq * mul;
    const g = c.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak * k, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, at + length);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + length + 0.05);
  }
}

/** Хруст снега под копытцами. */
export function snowStep() {
  const bus = audioBus("effects");
  if (!bus) return;
  const t = bus.c.currentTime;
  burst(bus.c, bus.out, t, 1700 + Math.random() * 500, 0.8, 0.09, 0.012, 0.13);
  burst(bus.c, bus.out, t + 0.035, 3200, 1.4, 0.035, 0.008, 0.08);
}

/** Резкое торможение лыж: короткое шипение снега. */
export function snowBrake() {
  const bus = audioBus("effects");
  if (bus) burst(bus.c, bus.out, bus.c.currentTime, 2900, 0.6, 0.14, 0.03, 0.42);
}

/** Тихие бубенцы пассажирских саней. */
export function sleighBells() {
  const bus = audioBus("effects");
  if (!bus) return;
  const t = bus.c.currentTime;
  for (const [f, d] of [[2350, 0], [2800, 0.07], [2100, 0.13]]) bell(bus.c, bus.out, t + d, f, 0.025, 0.25);
}

export function winterSound(kind: "throw" | "stage" | "lit" | "finish" | "build") {
  const bus = audioBus("effects");
  if (!bus) return;
  const { c, out } = bus;
  const t = c.currentTime;
  if (kind === "throw") return burst(c, out, t, 900, 0.7, 0.16, 0.05, 0.3);
  if (kind === "build") {
    // два мягких деревянных стука и тихий звон
    for (const d of [0, 0.13]) burst(c, out, t + d, 520 + Math.random() * 140, 5, 0.22, 0.004, 0.09);
    return bell(c, out, t + 0.24, 1568, 0.03, 0.5);
  }
  const notes = kind === "lit" ? [523, 659, 784, 1047, 1319, 1568] : kind === "finish" ? [659, 784, 1047] : [523, 784];
  notes.forEach((f, i) => bell(c, out, t + i * (kind === "lit" ? 0.16 : 0.1), f, 0.11, 1.4));
}

// «Тихая ночь», 3/4: [полутон от до первой октавы, длительность в восьмых]; null - пауза
const CAROL: [number | null, number][] = [
  [7, 3], [9, 1], [7, 2], [4, 6], [7, 3], [9, 1], [7, 2], [4, 6],
  [14, 4], [14, 2], [11, 6], [12, 4], [12, 2], [7, 6],
  [9, 4], [9, 2], [12, 3], [11, 1], [9, 2], [7, 3], [9, 1], [7, 2], [4, 6],
  [9, 4], [9, 2], [12, 3], [11, 1], [9, 2], [7, 3], [9, 1], [7, 2], [4, 6],
  [14, 4], [14, 2], [17, 3], [14, 1], [11, 2], [12, 6], [16, 6],
  [12, 3], [7, 1], [4, 2], [7, 3], [5, 1], [2, 2], [0, 10], [null, 8],
];

/** Фон сезона: ветер, скольжение полозьев и колядка у ели. Вызывать несколько раз в секунду. */
export class WinterAmbience {
  private wind: { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private slide: { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private note = 0;
  private nextAt = 0;

  update(s: { wind: boolean; slide: number; music: number }) {
    const bus = audioBus("ambient");
    if (!bus) return this.stop();
    const { c, out } = bus;
    const t = c.currentTime;
    const loop = (freq: number, type: BiquadFilterType) => {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer(c);
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      const gain = c.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(out);
      src.start();
      return { src, gain, filter };
    };
    if (s.wind) {
      this.wind ??= loop(420, "lowpass");
      // порывы
      this.wind.gain.gain.setTargetAtTime(0.05 + 0.035 * Math.sin(t / 3.1) * Math.sin(t / 7.3), t, 0.8);
      this.wind.filter.frequency.setTargetAtTime(380 + 160 * Math.sin(t / 4.7), t, 0.8);
    } else this.wind?.gain.gain.setTargetAtTime(0, t, 0.3);
    if (s.slide > 0) this.slide ??= loop(2600, "bandpass");
    this.slide?.gain.gain.setTargetAtTime(0.08 * s.slide, t, 0.12);
    // чем быстрее, тем звонче скольжение
    this.slide?.filter.frequency.setTargetAtTime(1500 + 1800 * s.slide, t, 0.15);
    if (s.music <= 0) {
      this.note = 0;
      this.nextAt = 0;
      return;
    }
    if (this.nextAt < t) this.nextAt = t + 0.1;
    // планируем на секунду вперёд
    while (this.nextAt < t + 1) {
      const [pitch, len] = CAROL[this.note % CAROL.length];
      if (pitch !== null) bell(c, out, this.nextAt, 261.63 * 2 ** (pitch / 12) * 2, 0.07 * s.music, len * 0.3 + 0.5);
      this.nextAt += len * 0.27;
      this.note++;
    }
  }

  stop() {
    for (const layer of [this.wind, this.slide]) {
      try {
        layer?.src.stop();
      } catch { /* already stopped */ }
      layer?.gain.disconnect();
    }
    this.wind = this.slide = null;
  }
}
