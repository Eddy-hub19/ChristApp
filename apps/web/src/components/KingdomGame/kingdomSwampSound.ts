/**
 * Звук топей (глава 14): кваканье, пузыри и капли над отравленной водой, после очищения - птицы и весёлый хор жаб.
 * Всё синтезируется в общем движке (птицы - готовые записи игры), постоянных источников нет.
 */
import { playSynth, sample } from "./kingdomSound";
import { swampCleansed, SWAMP_ZONE } from "./kingdomSwamp";
import type { KingdomWorld } from "./kingdomWorld";

function blip(c: AudioContext, out: AudioNode, type: OscillatorType, at: number, seconds: number, from: number, to: number, level: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + seconds * 0.2);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
}

const croak = (happy: boolean) => playSynth((c, out) => {
  const t = c.currentTime;
  const low = c.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = happy ? 1600 : 800;
  low.connect(out);
  const hz = (happy ? 180 : 105) + Math.random() * 60;
  for (let i = 0; i < (happy ? 4 : 2); i++) blip(c, low, "sawtooth", t + i * (happy ? 0.13 : 0.24), happy ? 0.1 : 0.2, hz * 1.5, hz, 0.15);
}, 0.7, Math.random() * 1.6 - 0.8, 1);

const bubbles = () => playSynth((c, out) => {
  const t = c.currentTime;
  for (let i = 0; i < 4; i++) {
    const hz = 190 + Math.random() * 220;
    blip(c, out, "sine", t + i * (0.09 + Math.random() * 0.08), 0.09, hz, hz * 2.4, 0.14);
  }
}, 0.6, Math.random() * 1.6 - 0.8, 0.8);

const whine = () => playSynth((c, out) => {
  const t = c.currentTime;
  blip(c, out, "triangle", t, 1.8, 410, 330, 0.035);
  blip(c, out, "triangle", t + 0.2, 1.6, 620, 560, 0.02);
}, 0.8, Math.random() - 0.5, 2.2);

/** Разовые звуки событий болота (`bx`). */
function effect(name: string) {
  playSynth((c, out) => {
    const t = c.currentTime;
    if (name === "stuck" || name === "sunk") blip(c, out, "sine", t, 0.6, 220, 45, 0.5);
    else if (name === "free") blip(c, out, "sine", t, 0.3, 90, 420, 0.3);
    else if (name === "leech" || name === "unleech") for (let i = 0; i < 2; i++) blip(c, out, "square", t + i * 0.08, 0.06, 700, 240, 0.08);
    else if (name === "falseWisp" || name === "wrong") {
      blip(c, out, "triangle", t, 0.35, 420, 300, 0.25);
      blip(c, out, "triangle", t + 0.3, 0.6, 290, 160, 0.25);
    } else if (name === "brewed") for (const [i, hz] of [523, 659, 784, 1047].entries()) blip(c, out, "sine", t + i * 0.11, 0.3, hz, hz, 0.2);
    else for (let i = 0; i < 3; i++) blip(c, out, "sine", t + i * 0.12, 0.1, 300, 520, 0.18);
  }, 0.9, 0, 1.4, true);
}

export class SwampSound {
  private next = { croak: 0, bubble: 0, whine: 0, bird: 0 };

  update(world: KingdomWorld, now: number) {
    const here = world.myZone === SWAMP_ZONE;
    for (const name of world.bogFx.splice(0)) if (here) effect(name);
    const clean = here && swampCleansed(world);
    this.every("croak", here, now, clean ? 900 : 3500, clean ? 3000 : 9000, () => croak(clean));
    this.every("bubble", here && !clean, now, 2200, 6000, bubbles);
    this.every("whine", here && !clean, now, 9000, 20_000, whine);
    this.every("bird", clean, now, 2500, 6500, () => {
      void sample(`ambient/birds${1 + Math.floor(Math.random() * 3)}`, "ambient", false, 0.9 + Math.random() * 0.3).then((v) => v?.mix(0.4, Math.random() * 1.6 - 0.8));
    });
  }

  private every(key: keyof SwampSound["next"], on: boolean, now: number, min: number, max: number, play: () => void) {
    if (!on) {
      this.next[key] = 0;
      return;
    }
    if (!this.next[key]) this.next[key] = now + min * Math.random();
    if (now < this.next[key]) return;
    this.next[key] = now + min + Math.random() * (max - min);
    play();
  }
}
