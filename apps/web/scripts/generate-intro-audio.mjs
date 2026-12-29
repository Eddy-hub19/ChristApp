/**
 * Звук вступления Sheep Kingdom: оригинальная музыка и скрип корабля (синтез, без чужих сэмплов)
 * и «губы» Варнавы - огибающая громкости каждой реплики. Нужен ffmpeg.
 *   node scripts/generate-intro-audio.mjs
 */
import { execFileSync } from "node:child_process";
import { readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const OUT = `${root}public/kingdom/audio/intro/`;
const VOICE = `${root}public/kingdom/audio/voice/intro/`;
const SR = 32000;
const TAU = Math.PI * 2;

let seed = 7;
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

function encode(name, data, peak, kbps) {
  let max = 0;
  for (const v of data) max = Math.max(max, Math.abs(v));
  const pcm = Buffer.alloc(data.length * 2);
  data.forEach((v, i) => pcm.writeInt16LE(Math.round((v / max) * peak * 32767), i * 2));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", String(SR), "-ac", "1", "-i", "-", "-codec:a", "libmp3lame", "-b:a", `${kbps}k`, `${OUT}${name}.mp3`], { input: pcm });
}

// ---------- музыка: ре мажор, 8 тактов по 4 доли, замкнута в кольцо ----------
const BEAT = 60 / 72;
const BAR = BEAT * 4;
const LEN = Math.round(BAR * 8 * SR);
const music = new Float32Array(LEN);
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Нота пишется по кольцу: хвост за концом попадает в начало, шва не слышно. */
function note(at, dur, midi, amp, voice) {
  const f = hz(midi);
  const { attack, release, partials, vibrato = 0, decay = 0 } = voice;
  const n = Math.round((dur + release) * SR);
  const start = Math.round(at * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / attack) * (t > dur ? Math.max(0, 1 - (t - dur) / release) ** 2 : 1) * (decay ? Math.exp(-t / decay) : 1);
    const phase = TAU * f * t + (vibrato ? vibrato * Math.min(1, t * 2) * Math.sin(TAU * 5.2 * t) : 0);
    let v = 0;
    for (const [k, a] of partials) v += a * Math.sin(phase * k);
    music[(start + i) % LEN] += v * env * amp;
  }
}

const STRINGS = { attack: 0.55, release: 0.9, partials: [[1, 1], [2, 0.42], [3, 0.2], [4, 0.09], [1.004, 0.8], [2.008, 0.3]], vibrato: 0.012 };
const HARP = { attack: 0.006, release: 0.5, partials: [[1, 1], [2, 0.5], [3, 0.22], [4, 0.1]], decay: 0.55 };
const FLUTE = { attack: 0.09, release: 0.25, partials: [[1, 1], [2, 0.16], [3, 0.05]], vibrato: 0.11 };
const BASS = { attack: 0.08, release: 0.5, partials: [[1, 1], [2, 0.25]], decay: 2.4 };

// D, A/C#, Bm, G, D/F#, G, Em7, A
const CHORDS = [[50, 62, 66, 69], [49, 61, 64, 69], [47, 59, 62, 66], [43, 59, 62, 67], [42, 62, 66, 69], [43, 59, 62, 67], [40, 59, 62, 67], [45, 61, 64, 69]];
CHORDS.forEach(([bass, ...tones], bar) => {
  const at = bar * BAR;
  note(at, BAR * 0.98, bass, 0.2, BASS);
  for (const m of tones) note(at, BAR * 0.95, m, 0.055, STRINGS);
  const harp = [0, 1, 2, 3, 2, 1, 2, 1].map((i) => (i === 3 ? tones[0] + 12 : tones[i]));
  harp.forEach((m, i) => note(at + (i * BEAT) / 2, BEAT, m + 12, 0.075, HARP));
});
// мелодия флейты: [такт, доля, длина, нота]
for (const [bar, beat, dur, midi] of [
  [0, 0, 2, 78], [0, 2, 1, 81], [0, 3, 1, 78], [1, 0, 3, 76], [1, 3, 1, 73],
  [2, 0, 2, 74], [2, 2, 1, 76], [2, 3, 1, 78], [3, 0, 4, 71],
  [4, 0, 1.5, 74], [4, 1.5, 0.5, 76], [4, 2, 2, 81], [5, 0, 2, 79], [5, 2, 2, 78],
  [6, 0, 2, 76], [6, 2, 2, 79], [7, 0, 3, 76], [7, 3, 1, 73],
]) note(bar * BAR + beat * BEAT, dur * BEAT * 0.94, midi, 0.085, FLUTE);

// мягкий зал: несколько задержек по тому же кольцу
const wet = Float32Array.from(music);
for (const [delay, gain] of [[0.089, 0.28], [0.151, 0.22], [0.233, 0.18], [0.367, 0.12], [0.521, 0.08]]) {
  const d = Math.round(delay * SR);
  for (let i = 0; i < LEN; i++) wet[(i + d) % LEN] += music[i] * gain;
}
encode("music", wet, 0.7, 80);

// ---------- скрип дерева: редкие протяжные «трения» с плывущей высотой ----------
const creak = new Float32Array(SR * 9);
for (const [at, dur, base, amp] of [[0.6, 0.9, 62, 1], [3.4, 0.55, 88, 0.7], [5.9, 1.2, 48, 0.9]]) {
  let phase = 0;
  let y1 = 0;
  let y2 = 0;
  const res = TAU * (base * 9) / SR;
  for (let i = 0; i < dur * SR; i++) {
    const t = i / (dur * SR);
    const rate = base * (1 + 0.5 * Math.sin(t * Math.PI) + (rnd() - 0.5) * 0.35);
    phase += rate / SR;
    const click = phase >= 1 ? ((phase -= 1), 1) : 0;
    // щелчки трения через резонатор - получается «деревянный» тембр
    const y = click * (0.6 + rnd() * 0.4) + 2 * 0.985 * Math.cos(res) * y1 - 0.985 * 0.985 * y2;
    y2 = y1;
    y1 = y;
    creak[Math.round(at * SR) + i] += y * amp * Math.sin(t * Math.PI) ** 1.5;
  }
}
encode("creak", creak, 0.6, 64);

// ---------- губы Варнавы: 20 значений в секунду, 0..9 ----------
const FPS = 20;
const lips = {};
for (const file of readdirSync(VOICE).filter((f) => f.endsWith(".mp3")).sort()) {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", `${VOICE}${file}`, "-f", "s16le", "-ar", "8000", "-ac", "1", "-"], { maxBuffer: 1 << 28 });
  const step = 8000 / FPS;
  const rms = [];
  for (let i = 0; i < raw.length / 2; i += step) {
    let sum = 0;
    let n = 0;
    for (let j = i; j < Math.min(i + step, raw.length / 2); j++, n++) sum += (raw.readInt16LE(j * 2) / 32768) ** 2;
    rms.push(Math.sqrt(sum / n));
  }
  const loud = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.92)];
  // тише порога - пауза, рот закрыт
  lips[file.replace(".mp3", "")] = rms.map((v) => Math.round(Math.max(0, Math.min(1, (v / loud - 0.12) / 0.8)) * 9)).join("");
}
writeFileSync(
  `${root}src/components/KingdomGame/tutorial/intro/lipsync.ts`,
  `// Сгенерировано scripts/generate-intro-audio.mjs - не править руками.\nexport const LIP_FPS = ${FPS};\nexport const LIPS: Readonly<Record<string, string>> = ${JSON.stringify(lips, null, 2)};\n`,
);
console.log("готово:", Object.keys(lips).join(", "));
