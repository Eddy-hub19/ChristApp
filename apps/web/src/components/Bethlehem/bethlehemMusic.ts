// Тихая инструментальная музыка: «Радуйся, мир» (Joy to the World, 1839) и «Тихая ночь» (1818) по очереди; мелодии в общественном достоянии.
// Синтез через WebAudio: ни одного аудиофайла.
// Мягкая «шкатулка» + низкий пэд, ненавязчивая громкость. Запускается только по жесту пользователя (правило iOS), останавливается по выключателю.

const N: Record<string, number> = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
/** [нота, длительность в восьмых]; «Тихая ночь», размер 6/8. */
const SILENT_NIGHT: [string, number][] = [
  ["G4", 3], ["A4", 1], ["G4", 2], ["E4", 6], ["G4", 3], ["A4", 1], ["G4", 2], ["E4", 6],
  ["D5", 4], ["D5", 2], ["B4", 6], ["C5", 4], ["C5", 2], ["G4", 6],
  ["A4", 4], ["A4", 2], ["C5", 3], ["B4", 1], ["A4", 2], ["G4", 3], ["A4", 1], ["G4", 2], ["E4", 6],
  ["A4", 4], ["A4", 2], ["C5", 3], ["B4", 1], ["A4", 2], ["G4", 3], ["A4", 1], ["G4", 2], ["E4", 6],
  ["D5", 4], ["D5", 2], ["F5", 3], ["D5", 1], ["B4", 2], ["C5", 6], ["E5", 3], ["C5", 1], ["G4", 2], ["E4", 3], ["G4", 1], ["F4", 2], ["D4", 3], ["C4", 9],
];
/** «Радуйся, мир», размер 2/4. */
const JOY: [string, number][] = [
  ["C5", 2], ["B4", 1.5], ["A4", 0.5], ["G4", 3], ["F4", 1], ["E4", 2], ["D4", 2], ["C4", 3], ["G4", 1],
  ["A4", 3], ["A4", 1], ["B4", 3], ["B4", 1], ["C5", 3], ["C5", 1],
  ["C5", 1], ["B4", 1], ["A4", 1], ["G4", 1], ["G4", 1.5], ["F4", 0.5], ["E4", 1], ["C5", 1],
  ["C5", 1], ["B4", 1], ["A4", 1], ["G4", 1], ["G4", 1.5], ["F4", 0.5], ["E4", 1], ["E4", 1],
  ["E4", 1], ["E4", 1], ["E4", 1], ["E4", 0.5], ["F4", 0.5], ["G4", 3], ["F4", 0.5], ["E4", 0.5],
  ["D4", 1], ["D4", 1], ["D4", 1], ["D4", 0.5], ["E4", 0.5], ["F4", 3], ["E4", 0.5], ["D4", 0.5],
  ["C4", 1], ["C5", 2], ["A4", 1], ["G4", 1.5], ["F4", 0.5], ["E4", 1], ["F4", 1], ["E4", 2], ["D4", 2], ["C4", 4],
];
/** bass: по ноте на такт (bar восьмых), грубо по гармонии; eighth: длительность восьмой в секундах. */
export const SONGS = [
  { melody: JOY, bass: ["C4", "G4", "C4", "F4", "F4", "G4", "C4", "C4", "C4", "C4", "C4", "C4", "C4", "G4", "G4", "C4", "C4", "G4", "C4"], bar: 4, eighth: 0.3 },
  { melody: SILENT_NIGHT, bass: ["C4", "C4", "G4", "G4", "F4", "C4"], bar: 6, eighth: 0.36 },
];
/** Пауза между песнями, с. */
const REST = 1.8;

export interface Music {
  start(): void;
  stop(): void;
  /** Трубы ангелов; false, если музыка выключена. */
  fanfare(): boolean;
  readonly playing: boolean;
}

export function createMusic(): Music {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  // своя шина на каждый запуск: после паузы не доигрываются старые ноты поверх новых
  let bus: GainNode | null = null;
  let song = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let on = false;

  const note = (c: AudioContext, out: AudioNode, f: number, t: number, dur: number, vol: number, type: OscillatorType) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  };

  const loop = () => {
    if (!on || !ctx || !bus) return;
    const c = ctx;
    const out = bus;
    const { melody, bass, bar, eighth } = SONGS[song];
    let t = c.currentTime + 0.1;
    const t0 = t;
    for (const [n, e] of melody) {
      const dur = e * eighth;
      note(c, out, N[n], t, Math.min(2.4, dur * 1.5), 0.11, "sine");
      note(c, out, N[n] * 2, t, Math.min(1.2, dur), 0.025, "sine"); // «шкатулочный» обертон
      t += dur;
    }
    const bars = Math.ceil((t - t0) / (bar * eighth));
    for (let b = 0; b < bars; b++) note(c, out, N[bass[b % bass.length]] / 2, t0 + b * bar * eighth, bar * eighth * 1.1, 0.07, "triangle");
    timer = setTimeout(() => {
      song = (song + 1) % SONGS.length;
      loop();
    }, Math.max(500, (t + REST - c.currentTime) * 1000));
  };

  // труба: две слегка расстроенные пилы через фильтр, с «раскрывающейся» атакой и выдержкой
  const brass = (c: AudioContext, out: AudioNode, f: number, t: number, dur: number) => {
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(f * 1.5, t);
    lp.frequency.linearRampToValueAtTime(f * 4, t + 0.08);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.05);
    g.gain.setValueAtTime(0.07, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g).connect(out);
    for (const detune of [-6, 6]) {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  };

  return {
    fanfare() {
      if (!on || !ctx || !bus) return false;
      let t = ctx.currentTime + 0.05;
      for (const [n, dur] of [["G4", 0.18], ["G4", 0.18], ["C5", 0.36], ["E5", 0.36], ["G5", 1.2]] as const) {
        brass(ctx, bus, N[n], t, dur);
        t += dur;
      }
      return true;
    },
    get playing() {
      return on;
    },
    start() {
      if (on) return;
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx ??= new AC();
      void ctx.resume();
      if (!master) {
        master = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 2600;
        // лёгкое эхо вместо реверберации
        const delay = ctx.createDelay(1);
        delay.delayTime.value = 0.32;
        const fb = ctx.createGain();
        fb.gain.value = 0.32;
        delay.connect(fb).connect(delay);
        master.connect(lp);
        master.connect(delay);
        delay.connect(lp);
        lp.connect(ctx.destination);
      }
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.9, ctx.currentTime + 1.5);
      bus = ctx.createGain();
      bus.connect(master);
      on = true;
      loop();
    },
    stop() {
      on = false;
      if (timer) clearTimeout(timer);
      timer = null;
      if (ctx && master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime);
        master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
        const c = ctx;
        const old = bus;
        setTimeout(() => {
          old?.disconnect();
          if (!on) void c.suspend();
        }, 600);
      }
    },
  };
}
