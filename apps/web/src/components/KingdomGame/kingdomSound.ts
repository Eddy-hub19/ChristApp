/**
 * Лёгкие звуки «Королевства»: синтез на WebAudio (без файлов и зависимостей). Контекст создаётся лениво после первого жеста пользователя,
 * звук можно выключить - выбор хранится в localStorage. Тесты/SSR: без AudioContext всё молча пропускается.
 */
export type Sfx = "chop" | "mine" | "fruit" | "build" | "sword" | "hurt" | "wolf" | "birth" | "rescue" | "chapter" | "tap" | "chatIn" | "chatOut" | "emote" | "buy" | "drop" | "sheathe";

const KEY = "kingdom.sound";
let ctx: AudioContext | null = null;
let on: boolean | null = null;
const last: Partial<Record<Sfx, number>> = {};
/** Минимальная пауза между одинаковыми звуками, мс: частые события не превращаются в кашу. */
const GAP: Record<Sfx, number> = { chop: 140, mine: 140, fruit: 120, build: 300, sword: 120, hurt: 250, wolf: 3000, birth: 600, rescue: 600, chapter: 1000, tap: 60, chatIn: 400, chatOut: 200, emote: 200, buy: 300, drop: 150, sheathe: 200 };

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

/** Общая шина: мягкое «эхо» (короткая задержка с затуханием и срезом верха) делает синтез тёплым, а не «пищалкой». */
let bus: GainNode | null = null;
function out(c: AudioContext): AudioNode {
  if (bus) return bus;
  const master = c.createGain();
  master.gain.value = 0.85;
  const delay = c.createDelay(0.5);
  delay.delayTime.value = 0.13;
  const fb = c.createGain();
  fb.gain.value = 0.28;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2600;
  const wet = c.createGain();
  wet.gain.value = 0.3;
  master.connect(c.destination);
  master.connect(delay);
  delay.connect(lp).connect(fb).connect(delay);
  lp.connect(wet).connect(c.destination);
  bus = master;
  return bus;
}

function tone(c: AudioContext, t0: number, f0: number, f1: number, dur: number, type: OscillatorType, vol: number, attack = 0.012) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out(c));
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** Колокольчик: основной тон + тихая октава, быстрый удар и долгое затухание. */
function bell(c: AudioContext, t0: number, f: number, dur: number, vol: number) {
  tone(c, t0, f, f, dur, "sine", vol, 0.006);
  tone(c, t0, f * 2, f * 2, dur * 0.5, "sine", vol * 0.3, 0.006);
}

function noise(c: AudioContext, t0: number, dur: number, freq: number, vol: number, kind: BiquadFilterType = "bandpass") {
  const n = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = kind;
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = vol;
  s.connect(f).connect(g).connect(out(c));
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
    case "chop": {
      // топор по дереву: резкий «хряп» лезвия + полый «тук» ствола + короткий треск волокон
      const j = 1 + (Math.random() - 0.5) * 0.18;
      noise(c, t, 0.03, 1900, 0.26);
      noise(c, t, 0.14, 420 * j, 0.34, "lowpass");
      tone(c, t, 175 * j, 78, 0.17, "triangle", 0.34, 0.002);
      tone(c, t + 0.012, 310 * j, 150, 0.08, "sine", 0.14, 0.002);
      noise(c, t + 0.05, 0.05, 3200, 0.07, "highpass");
      break;
    }
    case "mine": {
      // кирка по камню: сухой «клак», звонкий металлический «цинь» и мелкая каменная крошка
      const j = 1 + (Math.random() - 0.5) * 0.16;
      noise(c, t, 0.025, 3800, 0.3, "highpass");
      tone(c, t, 2100 * j, 1700 * j, 0.14, "square", 0.05, 0.001);
      tone(c, t, 3150 * j, 2700 * j, 0.22, "sine", 0.07, 0.001);
      tone(c, t, 140, 70, 0.1, "sine", 0.22, 0.002);
      noise(c, t + 0.035, 0.07, 1500, 0.1, "bandpass");
      noise(c, t + 0.07, 0.04, 2400, 0.05, "bandpass");
      break;
    }
    case "fruit": // мягкий «поп» с искоркой
      tone(c, t, 520, 880, 0.08, "sine", 0.16, 0.006);
      bell(c, t + 0.06, 1175, 0.22, 0.1);
      break;
    case "build": // стук молотка и два тёплых тона
      noise(c, t, 0.08, 500, 0.25);
      bell(c, t + 0.08, 392, 0.3, 0.16);
      bell(c, t + 0.2, 523, 0.4, 0.16);
      break;
    case "sword": // «свист» клинка
      noise(c, t, 0.16, 1800, 0.18);
      tone(c, t, 800, 320, 0.12, "sine", 0.06);
      break;
    case "hurt": // глухой удар, не резкий
      tone(c, t, 210, 85, 0.22, "sine", 0.3, 0.005);
      noise(c, t, 0.1, 380, 0.2, "lowpass");
      break;
    case "wolf": // далёкий вой
      tone(c, t, 280, 440, 0.4, "sine", 0.16, 0.08);
      tone(c, t + 0.35, 440, 200, 0.7, "sine", 0.16, 0.04);
      tone(c, t + 0.35, 880, 400, 0.7, "sine", 0.03, 0.04);
      break;
    case "birth": // «ля-до-ми» колокольчиками
      bell(c, t, 784, 0.35, 0.15);
      bell(c, t + 0.1, 988, 0.4, 0.15);
      bell(c, t + 0.2, 1319, 0.55, 0.13);
      break;
    case "rescue": // восходящая пентатоника
      for (const [i, f] of [523, 659, 784, 1047].entries()) bell(c, t + i * 0.09, f, 0.45, 0.14);
      break;
    case "chapter": // мягкая фанфара
      for (const [i, f] of [392, 523, 659, 784, 1047].entries()) bell(c, t + i * 0.12, f, 0.7, 0.15);
      break;
    case "tap": // тихий щелчок интерфейса
      tone(c, t, 900, 700, 0.05, "sine", 0.07, 0.003);
      break;
    case "chatIn": // входящее сообщение: два нежных тона
      bell(c, t, 740, 0.25, 0.1);
      bell(c, t + 0.09, 988, 0.35, 0.1);
      break;
    case "chatOut": // отправка: лёгкий «вжух» вверх
      tone(c, t, 520, 880, 0.08, "sine", 0.08, 0.004);
      break;
    case "emote": // весёлый «пуньк»
      tone(c, t, 660, 990, 0.07, "sine", 0.12, 0.004);
      bell(c, t + 0.07, 1320, 0.2, 0.09);
      break;
    case "buy": // «монетка»
      tone(c, t, 1319, 1319, 0.07, "triangle", 0.1, 0.003);
      bell(c, t + 0.07, 1760, 0.4, 0.14);
      break;
    case "drop": // предмет упал на землю
      tone(c, t, 320, 150, 0.1, "sine", 0.2, 0.004);
      noise(c, t, 0.08, 600, 0.12, "lowpass");
      break;
    case "sheathe": // «шинг» убираемого меча
      noise(c, t, 0.1, 3200, 0.14);
      tone(c, t, 1300, 800, 0.08, "sine", 0.05);
      break;
  }
}
