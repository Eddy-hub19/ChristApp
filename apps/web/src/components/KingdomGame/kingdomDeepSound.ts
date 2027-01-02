/** Звук глубин (глава 16): далёкие пузыри и пение, разовые звуки событий `xd`. Всё синтезируется. */
import { playSynth } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

function tone(c: AudioContext, out: AudioNode, type: OscillatorType, at: number, seconds: number, from: number, to: number, level: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + seconds * 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
}

/** Колокола 6-8 и раковины 0-2 - каждый своей высоты, чтобы мелодию можно было запомнить на слух. */
const BELL: Record<number, number> = { 6: 523, 7: 392, 8: 659, 21: 587, 22: 440, 23: 740 };
const SHELL = [349, 466, 294];

function effect(name: string, a: number) {
  playSynth((c, out) => {
    const t = c.currentTime;
    if (name === "bell" || name === "light") {
      const hz = BELL[a] ?? 500;
      tone(c, out, "sine", t, 1.4, hz, hz, 0.3);
      tone(c, out, "sine", t, 0.7, hz * 2.76, hz * 2.76, 0.07);
    } else if (name === "song") tone(c, out, "triangle", t, 1.3, SHELL[a] ?? 350, SHELL[a] ?? 350, 0.35);
    else if (name === "pearl" || name === "wheel") tone(c, out, "sine", t, 0.25, 600, 900, 0.2);
    else if (name === "wrong" || name === "gasp") {
      tone(c, out, "triangle", t, 0.3, 360, 240, 0.25);
      tone(c, out, "triangle", t + 0.26, 0.5, 230, 140, 0.25);
    } else if (name === "lunge") tone(c, out, "sawtooth", t, 0.9, 60, 180, 0.16);
    else if (name === "shock") {
      tone(c, out, "sawtooth", t, 1.5, 90, 900, 0.08);
      tone(c, out, "square", t + 1.5, 0.22, 1400, 90, 0.2);
    } else if (name === "whirl") tone(c, out, "triangle", t, 2.4, 300, 60, 0.22);
    else if (name === "open") tone(c, out, "sine", t, 0.9, 220, 110, 0.25);
    else if (name === "bosshit") tone(c, out, "square", t, 0.16, 180, 70, 0.25);
    else if (name === "clank") tone(c, out, "square", t, 0.12, 620, 410, 0.14);
    else if (name === "phase" || name === "defeat") tone(c, out, "sawtooth", t, 1.6, 150, 45, 0.35);
    else if (name === "freed") for (const [i, hz] of [294, 349, 466, 587, 698].entries()) tone(c, out, "sine", t + i * 0.18, 0.9, hz, hz, 0.22);
  }, 0.9, 0, 3, true);
}

const ambient = () => playSynth((c, out) => {
  const t = c.currentTime;
  if (Math.random() < 0.3) {
    const hz = 180 + Math.random() * 160;
    tone(c, out, "sine", t, 2.2, hz, hz * 1.35, 0.07);
    return;
  }
  for (let i = 0; i < 4; i++) tone(c, out, "sine", t + i * 0.09, 0.08, 300 + i * 90 + Math.random() * 80, 700 + i * 120, 0.08);
}, 0.6, Math.random() * 1.6 - 0.8, 2.4);

export class DeepSound {
  private next = 0;

  update(world: KingdomWorld, now: number) {
    const here = world.myZone === 8;
    for (const [name, a] of world.deepFx.splice(0)) if (here) effect(name, a);
    if (!here) this.next = 0;
    else if (now >= this.next) {
      if (this.next) ambient();
      this.next = now + 1800 + Math.random() * 4200;
    }
  }
}
