/** Звуки лука и щита: короткий синтез на Web Audio (без файлов), чтобы не трогать ресурсы звуковой системы. */
export type GearSfx = "bowDraw" | "bowShot" | "arrowHit" | "arrowStick" | "shieldHit" | "shieldRaise" | "wingsUp" | "wingsDown" | "wingFlap" | "heal" | "townhall" | "chestOpen" | "chestClose" | "chestLift" | "chestPlace" | "cartUpgrade" | "hoe" | "seedDrop" | "water" | "harvest" | "neckBell" | "squawk";
export const GEAR_SFX: readonly string[] = ["bowDraw", "bowShot", "arrowHit", "arrowStick", "shieldHit", "shieldRaise", "wingsUp", "wingsDown", "wingFlap", "heal", "townhall", "chestOpen", "chestClose", "chestLift", "chestPlace", "cartUpgrade", "hoe", "seedDrop", "water", "harvest", "neckBell", "squawk"];
export const GEAR_GAP: Record<GearSfx, number> = { bowDraw: 300, bowShot: 150, arrowHit: 80, arrowStick: 120, shieldHit: 90, shieldRaise: 250, wingsUp: 600, wingsDown: 600, wingFlap: 300, heal: 400, townhall: 2500, chestOpen: 180, chestClose: 180, chestLift: 250, chestPlace: 250, cartUpgrade: 900, hoe: 120, seedDrop: 90, water: 140, harvest: 110, neckBell: 900, squawk: 900 };

function noise(c: AudioContext, sec: number) {
  const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * sec)), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = b;
  return s;
}

function env(c: AudioContext, out: AudioNode, peak: number, attack: number, decay: number) {
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

function tone(c: AudioContext, out: AudioNode, type: OscillatorType, f0: number, f1: number, peak: number, attack: number, decay: number) {
  const o = c.createOscillator();
  o.type = type;
  const t = c.currentTime;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + attack + decay);
  o.connect(env(c, out, peak, attack, decay));
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

function hiss(c: AudioContext, out: AudioNode, kind: BiquadFilterType, freq: number, peak: number, attack: number, decay: number) {
  const n = noise(c, attack + decay + 0.05);
  const f = c.createBiquadFilter();
  f.type = kind;
  f.frequency.value = freq;
  n.connect(f).connect(env(c, out, peak, attack, decay));
  n.start();
}

/** Играет звук лука/щита в выходной канал эффектов. */
export function playGear(name: GearSfx, c: AudioContext, out: AudioNode) {
  switch (name) {
    case "bowDraw":
      // скрип натягиваемой тетивы
      tone(c, out, "sawtooth", 180, 340, 0.05, 0.05, 0.38);
      hiss(c, out, "bandpass", 1400, 0.05, 0.08, 0.3);
      break;
    case "bowShot":
      // щелчок тетивы и свист стрелы
      tone(c, out, "triangle", 520, 120, 0.3, 0.004, 0.12);
      hiss(c, out, "highpass", 2800, 0.12, 0.01, 0.22);
      break;
    case "arrowHit":
      tone(c, out, "square", 160, 60, 0.22, 0.003, 0.09);
      hiss(c, out, "lowpass", 900, 0.2, 0.003, 0.1);
      break;
    case "arrowStick":
      tone(c, out, "triangle", 300, 140, 0.18, 0.002, 0.07);
      hiss(c, out, "bandpass", 2200, 0.08, 0.002, 0.05);
      break;
    case "shieldHit":
      // глухой удар по дереву и звон металлической окантовки
      tone(c, out, "sine", 130, 55, 0.4, 0.003, 0.16);
      tone(c, out, "square", 1180, 900, 0.05, 0.002, 0.2);
      hiss(c, out, "lowpass", 1400, 0.15, 0.002, 0.08);
      break;
    case "shieldRaise":
      tone(c, out, "triangle", 220, 320, 0.08, 0.01, 0.1);
      hiss(c, out, "bandpass", 900, 0.06, 0.01, 0.1);
      break;
    case "wingsUp":
      // раскрытие крыльев: мягкий взмах и порыв ветра
      hiss(c, out, "bandpass", 700, 0.1, 0.12, 0.45);
      hiss(c, out, "lowpass", 500, 0.08, 0.05, 0.25);
      break;
    case "wingsDown":
      hiss(c, out, "bandpass", 600, 0.08, 0.1, 0.35);
      break;
    case "wingFlap":
      // лёгкий взмах: низкий «пуф» без резких верхов
      hiss(c, out, "lowpass", 650, 0.07, 0.04, 0.16);
      break;
    case "heal":
      // мягкий лечебный звон: две тихие ноты вверх
      tone(c, out, "sine", 523, 523, 0.1, 0.01, 0.28);
      tone(c, out, "sine", 784, 784, 0.08, 0.09, 0.34);
      break;
    case "hoe":
      // мотыга входит в землю: глухой удар и шорох грунта
      tone(c, out, "sine", 130, 70, 0.12, 0.005, 0.12);
      hiss(c, out, "lowpass", 900, 0.07, 0.01, 0.14);
      break;
    case "seedDrop":
      // семена сыплются: несколько тихих сухих щелчков
      for (let i = 0; i < 3; i++) setTimeout(() => hiss(c, out, "highpass", 3200 + i * 500, 0.03, 0.004, 0.05), i * 55);
      break;
    case "water":
      // струя из лейки: мягкий шум с плеском в конце
      hiss(c, out, "bandpass", 2200, 0.05, 0.03, 0.26);
      tone(c, out, "sine", 520, 330, 0.03, 0.12, 0.14);
      break;
    case "harvest":
      // срез и мягкий хруст
      hiss(c, out, "highpass", 2600, 0.05, 0.004, 0.07);
      tone(c, out, "triangle", 420, 620, 0.05, 0.01, 0.12);
      break;
    case "chestOpen":
      // скрип петель и глухой стук крышки о ограничитель
      tone(c, out, "sawtooth", 210, 330, 0.05, 0.02, 0.2);
      hiss(c, out, "bandpass", 1100, 0.05, 0.03, 0.18);
      tone(c, out, "sine", 120, 80, 0.16, 0.19, 0.08);
      break;
    case "chestClose":
      // крышка опускается: хлопок дерева и щелчок замка
      tone(c, out, "sine", 150, 60, 0.3, 0.003, 0.14);
      hiss(c, out, "lowpass", 800, 0.14, 0.003, 0.09);
      tone(c, out, "square", 1500, 1100, 0.04, 0.1, 0.05);
      break;
    case "chestLift":
      // сундук взваливают на спину: шорох ремней и мягкий стук
      hiss(c, out, "bandpass", 700, 0.08, 0.04, 0.2);
      tone(c, out, "triangle", 180, 120, 0.12, 0.12, 0.12);
      break;
    case "chestPlace":
      // сундук ставят на землю: глухой удар о землю
      tone(c, out, "sine", 110, 45, 0.4, 0.004, 0.18);
      hiss(c, out, "lowpass", 500, 0.2, 0.004, 0.12);
      break;
    case "squawk":
      // хрипловатый вскрик попугая перед репликой
      tone(c, out, "sawtooth", 900, 1500, 0.05, 0.005, 0.09);
      tone(c, out, "sawtooth", 1400, 700, 0.04, 0.1, 0.12);
      hiss(c, out, "bandpass", 2200, 0.05, 0.005, 0.2);
      break;
    case "neckBell":
      // колокольчик на шее: два светлых коротких удара
      [0, 170].forEach((at) => window.setTimeout(() => {
        tone(c, out, "sine", 1568, 1560, 0.11, 0.003, 0.45);
        tone(c, out, "sine", 2349, 2340, 0.045, 0.003, 0.3);
      }, at));
      break;
    case "cartUpgrade":
      // наковальня: два удара молотка и звон металла
      for (let i = 0; i < 2; i++) {
        window.setTimeout(() => {
          tone(c, out, "square", 1900, 1500, 0.08, 0.002, 0.16);
          tone(c, out, "triangle", 2850, 2700, 0.04, 0.002, 0.3);
          tone(c, out, "sine", 130, 70, 0.25, 0.003, 0.1);
          hiss(c, out, "highpass", 3000, 0.07, 0.002, 0.05);
        }, i * 210);
      }
      window.setTimeout(() => tone(c, out, "sine", 988, 984, 0.07, 0.005, 0.7), 440);
      break;
    case "townhall":
      // Великая ратуша достроена: глухой удар камня, три ноты рога (до-ми-соль) и звон часового колокола
      tone(c, out, "sine", 90, 38, 0.5, 0.005, 0.5);
      hiss(c, out, "lowpass", 600, 0.28, 0.01, 0.45);
      [262, 330, 392].forEach((f, i) => {
        window.setTimeout(() => {
          tone(c, out, "sawtooth", f, f * 0.99, 0.1, 0.05, 0.55);
          tone(c, out, "triangle", f * 2, f * 2, 0.05, 0.06, 0.5);
        }, 260 + i * 240);
      });
      window.setTimeout(() => {
        tone(c, out, "sine", 659, 655, 0.12, 0.004, 1.2);
        tone(c, out, "sine", 1318, 1310, 0.04, 0.004, 0.8);
      }, 1100);
      break;
  }
}
