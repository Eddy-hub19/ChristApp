/**
 * Лёгкие звуки «Королевства»: синтез на WebAudio (без файлов и зависимостей). Контекст создаётся лениво после первого жеста пользователя,
 * звук можно выключить - выбор хранится в localStorage. Тесты/SSR: без AudioContext всё молча пропускается.
 */
export type Sfx = "chop" | "mine" | "fruit" | "build" | "sword" | "hurt" | "wolf" | "birth" | "rescue" | "chapter";

const KEY = "kingdom.sound";
let ctx: AudioContext | null = null;
let on: boolean | null = null;
const last: Partial<Record<Sfx, number>> = {};
/** Минимальная пауза между одинаковыми звуками, мс: частые события не превращаются в кашу. */
const GAP: Record<Sfx, number> = { chop: 140, mine: 140, fruit: 120, build: 300, sword: 120, hurt: 250, wolf: 3000, birth: 600, rescue: 600, chapter: 1000 };

export function soundOn(): boolean {
  if (on === null) {
    try {
      on = typeof localStorage === "undefined" ? true : localStorage.getItem(KEY) !== "0";
    } catch {
      on = true;
    }
  }
  return on;
}

export function setSoundOn(v: boolean) {
  on = v;
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {
    /* приватный режим: настройка живёт до перезагрузки */
  }
}

function audio(): AudioContext | null {
  if (ctx) return ctx;
  const C = typeof window === "undefined" ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!C) return null;
  try {
    ctx = new C();
  } catch {
    return null;
  }
  return ctx;
}

/** Разбудить контекст из обработчика жеста (политика автозапуска браузеров). */
export function unlockSound() {
  const c = audio();
  if (c && c.state === "suspended") void c.resume();
}

function tone(c: AudioContext, t0: number, f0: number, f1: number, dur: number, type: OscillatorType, vol: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(c: AudioContext, t0: number, dur: number, freq: number, vol: number) {
  const n = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination);
  s.start(t0);
}

export function playSfx(name: Sfx, now = Date.now()) {
  if (!soundOn()) return;
  if (now - (last[name] ?? -1e9) < GAP[name]) return;
  const c = audio();
  if (!c || c.state !== "running") return;
  last[name] = now;
  const t = c.currentTime;
  switch (name) {
    case "chop":
      noise(c, t, 0.08, 900, 0.35);
      tone(c, t, 190, 90, 0.1, "triangle", 0.25);
      break;
    case "mine":
      noise(c, t, 0.05, 3200, 0.3);
      tone(c, t, 1300, 700, 0.07, "square", 0.08);
      break;
    case "fruit":
      tone(c, t, 520, 880, 0.09, "sine", 0.18);
      tone(c, t + 0.07, 780, 1175, 0.1, "sine", 0.14);
      break;
    case "build":
      noise(c, t, 0.07, 500, 0.4);
      tone(c, t + 0.09, 330, 330, 0.12, "triangle", 0.2);
      tone(c, t + 0.2, 440, 440, 0.16, "triangle", 0.2);
      break;
    case "sword":
      noise(c, t, 0.14, 2400, 0.28);
      tone(c, t, 900, 300, 0.12, "sawtooth", 0.07);
      break;
    case "hurt":
      tone(c, t, 220, 90, 0.2, "sawtooth", 0.22);
      noise(c, t, 0.1, 400, 0.3);
      break;
    case "wolf":
      tone(c, t, 260, 420, 0.35, "sine", 0.2);
      tone(c, t + 0.3, 420, 180, 0.6, "sine", 0.2);
      break;
    case "birth":
      tone(c, t, 660, 660, 0.1, "sine", 0.18);
      tone(c, t + 0.1, 880, 880, 0.16, "sine", 0.18);
      break;
    case "rescue":
      for (const [i, f] of [523, 659, 784, 1047].entries()) tone(c, t + i * 0.09, f, f, 0.2, "triangle", 0.2);
      break;
    case "chapter":
      for (const [i, f] of [392, 523, 659, 784, 1047].entries()) tone(c, t + i * 0.12, f, f, 0.3, "triangle", 0.22);
      break;
  }
}
