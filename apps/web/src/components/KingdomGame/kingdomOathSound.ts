/** Звук затопленного храма (глава 15): капли и гул воды, разовые звуки событий `xe`. Всё синтезируется. */
import { playSynth } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

function blip(c: AudioContext, out: AudioNode, type: OscillatorType, at: number, seconds: number, from: number, to: number, level: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + seconds * 0.15);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
}

const drip = () => playSynth((c, out) => {
  const hz = 700 + Math.random() * 800;
  blip(c, out, "sine", c.currentTime, 0.1, hz, hz * 2, 0.18);
  blip(c, out, "sine", c.currentTime + 0.21, 0.09, hz, hz * 1.9, 0.06);
}, 0.6, Math.random() * 1.6 - 0.8, 0.6);

function effect(name: string) {
  playSynth((c, out) => {
    const t = c.currentTime;
    if (name === "roots" || name === "tile") blip(c, out, "sawtooth", t, 0.5, 90, 45, 0.22);
    else if (name === "flood" || name === "flooded") blip(c, out, "triangle", t, 1.4, 70, 240, 0.35);
    else if (name === "clank") blip(c, out, "square", t, 0.12, 620, 410, 0.14);
    else if (name === "bosshit") blip(c, out, "square", t, 0.16, 180, 70, 0.25);
    else if (name === "wrong" || name === "gasp") {
      blip(c, out, "triangle", t, 0.3, 360, 240, 0.25);
      blip(c, out, "triangle", t + 0.26, 0.5, 230, 140, 0.25);
    } else if (name === "phase") blip(c, out, "sawtooth", t, 1.2, 160, 55, 0.4);
    else if (name === "kneel" || name === "freed" || name === "grow") for (const [i, hz] of [392, 523, 659, 784].entries()) blip(c, out, "sine", t + i * 0.13, 0.4, hz, hz, 0.2);
    else blip(c, out, "sine", t, 0.25, 300, 600, 0.2);
  }, 0.9, 0, 1.8, true);
}

export class OathSound {
  private next = 0;

  update(world: KingdomWorld, now: number) {
    const here = world.myZone === 7;
    for (const name of world.oathFx.splice(0)) if (here) effect(name);
    if (!here) this.next = 0;
    else if (now >= this.next) {
      if (this.next) drip();
      this.next = now + 900 + Math.random() * 3000;
    }
  }
}
