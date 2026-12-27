/**
 * Гитара и флейта: мелодии синтезируются на лету в общем аудиодвижке (канал эффектов), по сети идёт только номер
 * мелодии и время начала. Все партии в одном темпе (100 уд/мин), тональности и длине цикла (8 тактов).
 */
import { ACT, CARPET, MUSIC, SWING_SIT } from "./kingdomFun";
import { interiorAt } from "./kingdomMap";
import { soundSettings, synthBus } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

// аккорды по тактам (MIDI)
const C = [48, 55, 60, 64], G = [43, 50, 59, 62], Am = [45, 52, 57, 60], F = [41, 48, 57, 60], Em = [40, 47, 55, 59], Dm = [50, 57, 62, 65];
const TUNES: { chords: number[][]; lead: number[] }[] = [
  // по две ноты флейты на такт (половинные), 0 - пауза
  { chords: [C, G, Am, F, C, G, F, C], lead: [76, 79, 74, 79, 72, 76, 77, 81, 79, 76, 74, 71, 72, 77, 76, 0] },
  { chords: [Am, F, C, G, Am, F, G, Am], lead: [69, 72, 77, 76, 76, 79, 74, 71, 72, 76, 81, 77, 79, 74, 69, 0] },
  { chords: [C, Em, F, G, Am, Dm, G, C], lead: [72, 76, 71, 76, 77, 72, 74, 79, 81, 76, 77, 74, 79, 74, 72, 0] },
];
const PICK = [0, 2, 3, 2, 1, 2, 3, 2]; // перебор восьмыми
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

interface Voice {
  gain: GainNode;
  pan: StereoPannerNode;
  next: number;
  start: number;
}

export class KingdomMusic {
  private voices = new Map<number, Voice>();
  private creaks = new Map<number, number>();
  private warned = false;

  /** Скрип дерева и верёвки на крайних точках качелей и сигнал перед посадкой ковра. */
  private extras(w: KingdomWorld, now: number) {
    const me = w.me;
    if (!me) return;
    for (const p of w.players) {
      if (!p || p.sit > -SWING_SIT || p.swingStart === undefined) continue;
      const half = Math.floor((now - p.swingStart) / 900);
      if (this.creaks.get(p.slot) === half) continue;
      this.creaks.set(p.slot, half);
      const d = Math.hypot(p.x - me.x, p.y - me.y);
      if (d < 500) this.blip(170 + (half & 1) * 40, 0.22, 0.07 * (1 - d / 500) * (0.5 + (p.amp ?? 1) / 4), "sawtooth", p.x - me.x - (p.y - me.y));
    }
    const c = w.carpet;
    const soon = !!c && c.phase === 3 && (c.owner === w.you || c.guest === w.you) && c.left - (now - c.at) <= CARPET.warnMs;
    if (soon && !this.warned) this.blip(660, 0.7, 0.1, "sine", 0);
    this.warned = soon;
  }

  private blip(freq: number, len: number, peak: number, type: OscillatorType, dx: number) {
    const bus = synthBus("effects");
    if (!bus) return;
    const pan = bus.c.createStereoPanner();
    pan.pan.value = soundSettings().spatial ? Math.max(-1, Math.min(1, dx / 600)) : 0;
    pan.connect(bus.out);
    this.tone(bus.c, pan, freq, bus.c.currentTime, len, peak, type, 0.03);
    window.setTimeout(() => pan.disconnect(), len * 1000 + 200);
  }

  private drop(slot: number) {
    const v = this.voices.get(slot);
    if (!v) return;
    this.voices.delete(slot);
    const t = v.gain.context.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setTargetAtTime(0, t, 0.12); // плавное затихание
    window.setTimeout(() => v.pan.disconnect(), 700);
  }

  update(w: KingdomWorld, now: number) {
    const bus = synthBus("effects");
    this.extras(w, now);
    const me = w.me;
    for (const p of w.players) {
      if (!p) continue;
      const act = p.act;
      const d = me ? Math.hypot(p.x - me.x, p.y - me.y) : Infinity;
      if (!bus || !me || !act || act.k === ACT.dance || d > MUSIC.range || interiorAt(p.x, p.y) !== interiorAt(me.x, me.y)) {
        this.drop(p.slot);
        continue;
      }
      const { c, out } = bus;
      let v = this.voices.get(p.slot);
      if (v && v.start !== act.start) {
        this.drop(p.slot);
        v = undefined;
      }
      if (!v) {
        const gain = c.createGain();
        const pan = c.createStereoPanner();
        gain.gain.value = 0;
        gain.connect(pan).connect(out);
        v = { gain, pan, next: 0, start: act.start };
        this.voices.set(p.slot, v);
      }
      v.gain.gain.setTargetAtTime((1 - d / MUSIC.range) ** 1.4 * 0.5, c.currentTime, 0.15);
      // справа на экране - справа в наушниках
      v.pan.pan.setTargetAtTime(soundSettings().spatial ? Math.max(-1, Math.min(1, (p.x - me.x - (p.y - me.y)) / 600)) : 0, c.currentTime, 0.15);
      const step = MUSIC.beatMs / 2;
      v.next = Math.max(v.next, Math.ceil((now - act.start) / step), 0);
      while (act.start + v.next * step < now + 350) {
        this.note(c, v.gain, act.k, act.tune, v.next, c.currentTime + Math.max(0, act.start + v.next * step - now) / 1000);
        v.next++;
      }
    }
  }

  private note(c: AudioContext, out: AudioNode, kind: number, tune: number, n: number, at: number) {
    const song = TUNES[tune] ?? TUNES[0];
    const bar = Math.floor(n / 8) % 8;
    const i = n % 8;
    if (kind === ACT.guitar) {
      this.tone(c, out, hz(song.chords[bar][PICK[i]]), at, 1.1, 0.34, "triangle", 0.008);
      return;
    }
    if (i % 4) return;
    const m = song.lead[bar * 2 + i / 4];
    if (m) this.tone(c, out, hz(m), at, 1.15, 0.22, "sine", 0.09);
  }

  private tone(c: AudioContext, out: AudioNode, freq: number, at: number, len: number, peak: number, type: OscillatorType, attack: number) {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + attack);
    env.gain.exponentialRampToValueAtTime(0.001, at + len);
    osc.connect(env).connect(out);
    osc.start(at);
    osc.stop(at + len + 0.05);
    osc.onended = () => env.disconnect();
  }

  dispose() {
    for (const slot of [...this.voices.keys()]) this.drop(slot);
  }
}
