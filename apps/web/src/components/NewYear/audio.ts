/** Звуки события синтезируются в браузере - лицензий на чужие записи не нужно. Музыка - свои колядки «Отары». */
export const MUSIC_SRC = "/sounds/flock/map-xmas.mp3";

let context: AudioContext | null = null;

function ctx() {
  if (typeof window === "undefined" || !window.AudioContext) return null;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume().catch(() => {});
  return context;
}

function note(frequency: number, at: number, length: number, volume: number, type: OscillatorType = "sine") {
  const audio = ctx();
  if (!audio) return;
  const start = audio.currentTime + at;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + length + 0.05);
}

/** Мягкий перезвон, когда игрушка повешена. */
export const chime = () => [1318.5, 1568, 2093].forEach((f, i) => note(f, i * 0.07, 0.9, 0.06));
export const tick = () => note(880, 0, 0.18, 0.07, "triangle");
/** Торжественные аккорды в полночь. */
export function fanfare() {
  [[523.25, 659.25, 783.99], [587.33, 739.99, 880], [659.25, 830.61, 987.77], [783.99, 987.77, 1318.5]].forEach((chord, i) =>
    chord.forEach((f) => note(f, i * 0.45, i === 3 ? 2.6 : 0.7, 0.07, "triangle")),
  );
}
