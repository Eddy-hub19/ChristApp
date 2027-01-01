/** Звуки медведя, короля лисиц и крепости: короткий синтез на Web Audio (без файлов), позиционные. */
import { spatialMix } from "./kingdomAmbience";
import { cave, zoneReverb } from "./kingdomMountainSound";
import { playSynth, sample, audioReady, soundSettings, type Sfx } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";

export type BeastSfx = "guardianWake" | "guardianWindup" | "guardianImpact" | "guardianWard" | "bearRoar" | "bearStep" | "bearSwipe" | "bearSlam" | "kingLaugh" | "kingRoar" | "kingStep" | "kingSlash" | "kingDash" | "kingTrap" | "kingThrow" | "foxShield" | "archerShot" | "gateOpen" | "cageOpen" | "torch" | "caveRoar" | "caveStep" | "caveSwipe" | "caveCharge" | "rockWarn" | "rockfall" | "zoneEnter" | "inspect" | "ratBite" | "ratHurt" | "batBite" | "batHurt" | "batScreech" | "keyFound" | "gateSocket" | "gateRumble" | "crystalHit" | "crystalBreak" | "cubGrowl" | "cubBite" | "cubHurt" | "cubDown";
/** Дальность слышимости и минимальная пауза между одинаковыми звуками (мс). */
const SPEC: Record<BeastSfx, { range: number; gap: number; vol: number }> = {
  guardianWake: { range: 1200, gap: 420, vol: 0.84 },
  guardianWindup: { range: 780, gap: 230, vol: 0.68 },
  guardianImpact: { range: 850, gap: 150, vol: 0.83 },
  guardianWard: { range: 650, gap: 230, vol: 0.64 },
  bearRoar: { range: 1500, gap: 600, vol: 1 },
  bearStep: { range: 600, gap: 200, vol: 0.8 },
  bearSwipe: { range: 800, gap: 200, vol: 0.9 },
  bearSlam: { range: 1300, gap: 300, vol: 1 },
  kingLaugh: { range: 1400, gap: 800, vol: 0.9 },
  kingRoar: { range: 1500, gap: 600, vol: 1 },
  kingStep: { range: 500, gap: 220, vol: 0.55 },
  kingSlash: { range: 800, gap: 150, vol: 0.9 },
  kingDash: { range: 900, gap: 200, vol: 0.9 },
  kingTrap: { range: 1000, gap: 120, vol: 0.9 },
  kingThrow: { range: 900, gap: 150, vol: 0.8 },
  foxShield: { range: 700, gap: 90, vol: 0.9 },
  archerShot: { range: 800, gap: 90, vol: 0.7 },
  gateOpen: { range: 1400, gap: 500, vol: 1 },
  cageOpen: { range: 1000, gap: 300, vol: 0.9 },
  torch: { range: 420, gap: 150, vol: 0.5 },
  caveRoar: { range: 1500, gap: 600, vol: 1 },
  caveStep: { range: 650, gap: 220, vol: 0.9 },
  caveSwipe: { range: 800, gap: 200, vol: 0.95 },
  caveCharge: { range: 1000, gap: 200, vol: 0.9 },
  rockWarn: { range: 1000, gap: 250, vol: 0.5 },
  rockfall: { range: 1400, gap: 150, vol: 1 },
  zoneEnter: { range: 2000, gap: 800, vol: 0.7 },
  inspect: { range: 600, gap: 200, vol: 0.6 },
  ratBite: { range: 500, gap: 120, vol: 0.5 },
  ratHurt: { range: 500, gap: 80, vol: 0.5 },
  batBite: { range: 500, gap: 120, vol: 0.5 },
  batHurt: { range: 500, gap: 80, vol: 0.5 },
  batScreech: { range: 600, gap: 200, vol: 0.45 },
  keyFound: { range: 2200, gap: 400, vol: 0.9 },
  gateSocket: { range: 1200, gap: 200, vol: 0.8 },
  gateRumble: { range: 2600, gap: 1200, vol: 1 },
  crystalHit: { range: 900, gap: 90, vol: 0.55 },
  crystalBreak: { range: 1300, gap: 150, vol: 0.9 },
  cubGrowl: { range: 600, gap: 180, vol: 0.5 },
  cubBite: { range: 500, gap: 120, vol: 0.5 },
  cubHurt: { range: 500, gap: 90, vol: 0.5 },
  cubDown: { range: 700, gap: 120, vol: 0.6 },
};
const last: Partial<Record<BeastSfx, number>> = {};

function noise(c: AudioContext, sec: number) {
  const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * sec)), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = b;
  return s;
}
function env(c: AudioContext, out: AudioNode, peak: number, attack: number, decay: number, at = 0) {
  const g = c.createGain(), t = c.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}
function tone(c: AudioContext, out: AudioNode, type: OscillatorType, f0: number, f1: number, peak: number, attack: number, decay: number, at = 0, vib = 0) {
  const o = c.createOscillator(), t = c.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + attack + decay);
  if (vib) {
    const l = c.createOscillator(), lg = c.createGain();
    l.frequency.value = vib;
    lg.gain.value = f0 * 0.06;
    l.connect(lg).connect(o.frequency);
    l.start(t);
    l.stop(t + attack + decay + 0.05);
  }
  o.connect(env(c, out, peak, attack, decay, at));
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}
function hiss(c: AudioContext, out: AudioNode, kind: BiquadFilterType, freq: number, peak: number, attack: number, decay: number, at = 0, q = 1) {
  const n = noise(c, attack + decay + 0.05), f = c.createBiquadFilter();
  f.type = kind;
  f.frequency.value = freq;
  f.Q.value = q;
  n.connect(f).connect(env(c, out, peak, attack, decay, at));
  n.start(c.currentTime + at);
}

function draw(name: BeastSfx, c: AudioContext, out: AudioNode) {
  switch (name) {
    case "keyFound":
      // чистый хрустальный аккорд, поднимающийся вверх
      for (const [i, f] of [660, 880, 1320, 1760].entries()) tone(c, out, "sine", f, f * 1.01, 0.28, 0.01, 0.9, i * 0.09);
      tone(c, out, "triangle", 330, 330, 0.12, 0.05, 1.2);
      hiss(c, out, "highpass", 5200, 0.05, 0.02, 0.7, 0.05);
      break;
    case "gateSocket":
      tone(c, out, "sine", 120, 60, 0.6, 0.004, 0.3);
      hiss(c, out, "bandpass", 1800, 0.2, 0.004, 0.14, 0, 3);
      tone(c, out, "sine", 990, 990, 0.2, 0.01, 0.8, 0.12);
      break;
    case "gateRumble":
      tone(c, out, "sawtooth", 48, 30, 0.5, 0.4, 2.4, 0, 5);
      hiss(c, out, "lowpass", 220, 0.55, 0.3, 2.2);
      tone(c, out, "sine", 72, 36, 0.6, 1.2, 1.2, 0.8);
      break;
    case "crystalHit":
      tone(c, out, "sine", 1400, 1000, 0.22, 0.002, 0.25);
      tone(c, out, "triangle", 2100, 1500, 0.1, 0.002, 0.3, 0.02);
      break;
    case "crystalBreak":
      hiss(c, out, "highpass", 3400, 0.4, 0.002, 0.4);
      tone(c, out, "sine", 1800, 400, 0.25, 0.002, 0.5);
      tone(c, out, "sine", 90, 40, 0.5, 0.004, 0.3);
      break;
    case "guardianWake":
      tone(c, out, "triangle", 82, 43, 0.72, 0.05, 0.64);
      tone(c, out, "sine", 311, 155, 0.3, 0.09, 0.72, 0.08);
      hiss(c, out, "lowpass", 620, 0.33, 0.03, 0.58);
      break;
    case "guardianWindup":
      tone(c, out, "triangle", 115, 218, 0.35, 0.06, 0.46);
      hiss(c, out, "bandpass", 1200, 0.18, 0.1, 0.41);
      break;
    case "guardianImpact":
      tone(c, out, "sine", 98, 33, 0.6, 0.002, 0.30);
      hiss(c, out, "lowpass", 800, 0.46, 0.006, 0.24);
      break;
    case "guardianWard":
      tone(c, out, "sine", 650, 330, 0.37, 0.005, 0.32);
      tone(c, out, "triangle", 950, 470, 0.11, 0.025, 0.3, 0.08);
      break;
    case "cubGrowl":
      // тонкий детский рык: выше и короче медвежьего
      tone(c, out, "sawtooth", 260, 190, 0.22, 0.03, 0.3, 0, 24);
      hiss(c, out, "bandpass", 900, 0.1, 0.03, 0.25, 0, 1.6);
      break;
    case "cubBite":
      hiss(c, out, "bandpass", 1900, 0.2, 0.01, 0.1, 0, 1.4);
      tone(c, out, "triangle", 340, 170, 0.18, 0.005, 0.1);
      break;
    case "cubHurt":
      tone(c, out, "triangle", 620, 380, 0.25, 0.008, 0.16, 0, 18);
      break;
    case "cubDown":
      // обиженный писк убегающего медвежонка
      tone(c, out, "triangle", 700, 300, 0.25, 0.01, 0.4, 0, 14);
      hiss(c, out, "lowpass", 500, 0.12, 0.005, 0.2, 0.1);
      break;
    case "bearRoar":
      // низкий хриплый рёв с дрожанием
      tone(c, out, "sawtooth", 95, 55, 0.5, 0.08, 0.9, 0, 11);
      tone(c, out, "square", 150, 70, 0.14, 0.1, 0.8, 0, 17);
      hiss(c, out, "lowpass", 420, 0.35, 0.1, 0.85);
      break;
    case "bearStep":
      tone(c, out, "sine", 70, 38, 0.55, 0.004, 0.16);
      hiss(c, out, "lowpass", 260, 0.25, 0.003, 0.12);
      break;
    case "bearSwipe":
      hiss(c, out, "bandpass", 1500, 0.3, 0.03, 0.2, 0, 1.4);
      tone(c, out, "triangle", 260, 90, 0.2, 0.02, 0.16);
      break;
    case "bearSlam":
      tone(c, out, "sine", 90, 28, 0.8, 0.004, 0.55);
      hiss(c, out, "lowpass", 380, 0.55, 0.003, 0.5);
      tone(c, out, "square", 55, 30, 0.2, 0.005, 0.3);
      break;
    case "kingLaugh":
      // зловещий смех: три коротких «ха» вниз по тону
      for (let i = 0; i < 4; i++) tone(c, out, "sawtooth", 260 - i * 22, 170 - i * 18, 0.2, 0.02, 0.1, i * 0.16, 28);
      hiss(c, out, "bandpass", 900, 0.06, 0.05, 0.6, 0, 2);
      break;
    case "kingRoar":
      tone(c, out, "sawtooth", 210, 90, 0.4, 0.05, 0.7, 0, 9);
      tone(c, out, "square", 105, 60, 0.2, 0.06, 0.7);
      hiss(c, out, "bandpass", 700, 0.18, 0.05, 0.6, 0, 1.2);
      break;
    case "kingStep":
      tone(c, out, "sine", 120, 60, 0.3, 0.003, 0.09);
      hiss(c, out, "highpass", 3200, 0.05, 0.002, 0.05);
      break;
    case "kingSlash":
      hiss(c, out, "highpass", 2600, 0.3, 0.015, 0.2);
      tone(c, out, "sawtooth", 1900, 700, 0.07, 0.01, 0.2);
      tone(c, out, "square", 1200, 1000, 0.03, 0.004, 0.25, 0.05);
      break;
    case "kingDash":
      hiss(c, out, "bandpass", 600, 0.4, 0.05, 0.32, 0, 0.8);
      tone(c, out, "sawtooth", 140, 520, 0.12, 0.04, 0.3);
      break;
    case "kingTrap":
      tone(c, out, "sine", 110, 40, 0.5, 0.004, 0.3);
      hiss(c, out, "bandpass", 2000, 0.25, 0.004, 0.15, 0, 2);
      tone(c, out, "square", 800, 300, 0.07, 0.004, 0.18, 0.04);
      break;
    case "kingThrow":
      hiss(c, out, "highpass", 3000, 0.22, 0.01, 0.2);
      tone(c, out, "triangle", 1400, 500, 0.1, 0.01, 0.18);
      break;
    case "foxShield":
      tone(c, out, "sine", 140, 60, 0.4, 0.003, 0.14);
      tone(c, out, "square", 1000, 760, 0.07, 0.002, 0.22);
      break;
    case "archerShot":
      tone(c, out, "triangle", 480, 130, 0.25, 0.004, 0.11);
      hiss(c, out, "highpass", 3000, 0.1, 0.01, 0.2);
      break;
    case "gateOpen":
      // скрип дерева и тяжёлый удар створки
      tone(c, out, "sawtooth", 90, 150, 0.12, 0.2, 0.9, 0, 6);
      hiss(c, out, "bandpass", 500, 0.12, 0.2, 0.9, 0, 3);
      tone(c, out, "sine", 70, 32, 0.7, 0.004, 0.45, 1.05);
      hiss(c, out, "lowpass", 300, 0.4, 0.004, 0.35, 1.05);
      break;
    case "cageOpen":
      tone(c, out, "square", 1300, 900, 0.08, 0.002, 0.12);
      tone(c, out, "square", 1700, 1100, 0.06, 0.002, 0.1, 0.1);
      tone(c, out, "triangle", 200, 90, 0.2, 0.003, 0.2, 0.22);
      hiss(c, out, "bandpass", 2400, 0.1, 0.01, 0.3, 0.2, 3);
      break;
    case "caveRoar":
      // глухой раскатистый рёв из глубины пещеры, ниже и грубее лесного
      tone(c, out, "sawtooth", 72, 38, 0.55, 0.1, 1.1, 0, 7);
      tone(c, out, "square", 110, 50, 0.16, 0.12, 1, 0, 13);
      hiss(c, out, "lowpass", 300, 0.4, 0.12, 1);
      hiss(c, out, "bandpass", 1100, 0.07, 0.3, 0.8, 0.15, 2);
      break;
    case "caveStep":
      tone(c, out, "sine", 58, 30, 0.65, 0.004, 0.2);
      hiss(c, out, "lowpass", 200, 0.3, 0.003, 0.16);
      hiss(c, out, "bandpass", 1800, 0.04, 0.002, 0.05, 0.03, 3);
      break;
    case "caveSwipe":
      hiss(c, out, "bandpass", 1100, 0.34, 0.04, 0.24, 0, 1.2);
      tone(c, out, "triangle", 190, 70, 0.24, 0.02, 0.2);
      tone(c, out, "sine", 80, 40, 0.3, 0.12, 0.2, 0.1);
      break;
    case "caveCharge":
      hiss(c, out, "lowpass", 500, 0.5, 0.06, 0.4, 0, 0.8);
      tone(c, out, "sawtooth", 80, 260, 0.2, 0.05, 0.35);
      tone(c, out, "sine", 50, 28, 0.6, 0.2, 0.3, 0.3);
      break;
    case "rockWarn":
      // потолок трещит и сыплется крошка перед обвалом
      hiss(c, out, "bandpass", 2600, 0.12, 0.05, 0.5, 0, 3);
      for (let i = 0; i < 5; i++) tone(c, out, "triangle", 900 + Math.random() * 800, 300, 0.05, 0.002, 0.05, i * 0.13 + Math.random() * 0.05);
      break;
    case "rockfall":
      // обвал: удар камней и грохот
      tone(c, out, "sine", 100, 26, 0.9, 0.004, 0.6);
      hiss(c, out, "lowpass", 600, 0.6, 0.004, 0.7);
      for (let i = 0; i < 6; i++) tone(c, out, "square", 200 + Math.random() * 300, 60, 0.12, 0.002, 0.12, i * 0.08 + Math.random() * 0.05);
      break;
    case "zoneEnter":
      // шаги затихают, гулкий вздох пещеры
      hiss(c, out, "lowpass", 380, 0.18, 0.4, 1.4);
      tone(c, out, "sine", 62, 48, 0.22, 0.4, 1.3);
      break;
    case "inspect":
      tone(c, out, "triangle", 660, 990, 0.12, 0.01, 0.16);
      tone(c, out, "sine", 1320, 1320, 0.07, 0.02, 0.3, 0.08);
      break;
    case "ratBite":
      tone(c, out, "square", 1800, 1100, 0.12, 0.002, 0.08);
      hiss(c, out, "highpass", 3600, 0.08, 0.002, 0.06);
      break;
    case "ratHurt":
      tone(c, out, "sawtooth", 1500, 700, 0.14, 0.003, 0.11, 0, 40);
      break;
    case "batBite":
      tone(c, out, "square", 2600, 1500, 0.1, 0.002, 0.07);
      hiss(c, out, "highpass", 4200, 0.07, 0.002, 0.05);
      break;
    case "batHurt":
      tone(c, out, "sawtooth", 3200, 1600, 0.1, 0.003, 0.1, 0, 55);
      break;
    case "batScreech":
      tone(c, out, "sawtooth", 3400, 4600, 0.07, 0.01, 0.16, 0, 60);
      tone(c, out, "sine", 4000, 3000, 0.05, 0.02, 0.18, 0.06);
      break;
    case "torch":
      for (let i = 0; i < 3; i++) hiss(c, out, "bandpass", 2200 + i * 700, 0.1, 0.002, 0.04, i * 0.07 + Math.random() * 0.05, 4);
      break;
  }
}

/** Играет звук в точке мира: громкость и панорама зависят от расстояния до слушателя (своей овечки). */
export function playBeastAt(name: BeastSfx, w: KingdomWorld, x: number, y: number, now = Date.now()) {
  const me = w.me;
  const spec = SPEC[name];
  if (!me || now - (last[name] ?? -1e9) < spec.gap) return;
  const mix = spatialMix(me, { x, y }, spec.range);
  if (mix.gain < 0.02) return;
  last[name] = now;
  const rev = zoneReverb(w);
  playSynth(
    (c, out) => draw(name, c, rev > 0 ? cave(c, out, 1.4 + rev * 2.4, rev) : out),
    spec.vol * mix.gain,
    mix.pan,
  );
}

/** Звук из файла (рубка, кирка) в точке мира: слышно по расстоянию и с панорамой, партнёр звучит тише своего. */
const lastAt: Partial<Record<Sfx, number>> = {};
export function playSfxAt(name: Sfx, w: KingdomWorld, x: number, y: number, now = Date.now()) {
  const me = w.me;
  if (!me || !audioReady() || !soundSettings().effects || now - (lastAt[name] ?? -1e9) < 110) return;
  const mix = spatialMix(me, { x, y }, 900);
  if (mix.gain < 0.03) return;
  lastAt[name] = now;
  void sample("effects/" + name, "effects", false, 0.94 + Math.random() * 0.12, false).then((v) => v?.mix(0.8 * mix.gain, mix.pan));
}

/** Тихий фон крепости и леса: изредка потрескивают факелы у стен (лес - только ветер, он уже играет в основной системе). */
let nextTorch = 0;
export function fortAmbience(w: KingdomWorld, now: number) {
  const me = w.me;
  if (!me || w.chapter < 24 || me.y < 4220 || now < nextTorch) return;
  nextTorch = now + 700 + Math.random() * 1400;
  const side = Math.random() < 0.5 ? 1340 : 1760;
  playBeastAt("torch", w, side, me.y + (Math.random() - 0.5) * 200, now);
}
