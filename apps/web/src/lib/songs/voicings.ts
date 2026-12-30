import { pitchOf, splitChord } from "./chords";

/**
 * Аппликатуры не набраны руками, а выведены из состава аккорда: в схеме гитары и клавиш не может оказаться
 * чужой ноты. Для неизвестного обозначения аппликатуры нет вовсе - лучше ничего, чем неверное.
 */

// интервалы в полутонах; `optional` - ступени, которые на гитаре допустимо опустить
const QUALITIES: Record<string, { notes: number[]; optional?: number[] }> = {
  "": { notes: [0, 4, 7] },
  m: { notes: [0, 3, 7] },
  "5": { notes: [0, 7] },
  "6": { notes: [0, 4, 7, 9], optional: [7] },
  m6: { notes: [0, 3, 7, 9], optional: [7] },
  "7": { notes: [0, 4, 7, 10], optional: [7] },
  maj7: { notes: [0, 4, 7, 11], optional: [7] },
  m7: { notes: [0, 3, 7, 10], optional: [7] },
  mMaj7: { notes: [0, 3, 7, 11], optional: [7] },
  "9": { notes: [0, 4, 7, 10, 14], optional: [7] },
  maj9: { notes: [0, 4, 7, 11, 14], optional: [7] },
  m9: { notes: [0, 3, 7, 10, 14], optional: [7] },
  "11": { notes: [0, 7, 10, 14, 17], optional: [7, 14] },
  m11: { notes: [0, 3, 7, 10, 14, 17], optional: [7, 14] },
  "13": { notes: [0, 4, 7, 10, 14, 21], optional: [7, 14] },
  add9: { notes: [0, 4, 7, 14] },
  madd9: { notes: [0, 3, 7, 14] },
  add11: { notes: [0, 4, 7, 17] },
  sus2: { notes: [0, 2, 7] },
  sus4: { notes: [0, 5, 7] },
  "7sus4": { notes: [0, 5, 7, 10] },
  dim: { notes: [0, 3, 6] },
  dim7: { notes: [0, 3, 6, 9] },
  m7b5: { notes: [0, 3, 6, 10] },
  aug: { notes: [0, 4, 8] },
  "7#5": { notes: [0, 4, 8, 10] },
  "7b5": { notes: [0, 4, 6, 10] },
  "7b9": { notes: [0, 4, 7, 10, 13], optional: [7] },
  "7#9": { notes: [0, 4, 7, 10, 15], optional: [7] },
};

const ALIASES: Record<string, string> = {
  M: "", maj: "", min: "m", "-": "m", min7: "m7", "-7": "m7", M7: "maj7", "Δ": "maj7", "Δ7": "maj7",
  sus: "sus4", "2": "sus2", "4": "sus4", "+": "aug", "°": "dim", "°7": "dim7", "ø": "m7b5", "ø7": "m7b5",
  "m7-5": "m7b5", "m(maj7)": "mMaj7", "(add9)": "add9", "7sus": "7sus4",
};

export function chordNotes(chord: string) {
  const parts = splitChord(chord);
  if (!parts) return null;
  const name = ALIASES[parts.quality] ?? parts.quality;
  if (!Object.hasOwn(QUALITIES, name)) return null;
  const root = pitchOf(parts.root);
  const { notes, optional = [] } = QUALITIES[name];
  return {
    root,
    bass: parts.bass ? pitchOf(parts.bass) : root,
    notes: notes.map((n) => (root + n) % 12),
    intervals: notes,
    required: notes.filter((n) => !optional.includes(n)).map((n) => (root + n) % 12),
  };
}

/** Лады от 6-й струны к 1-й; -1 - струна не звучит. */
export type Frets = number[];
const TUNING = [40, 45, 50, 55, 59, 64];

export function guitarVoicings(chord: string, limit = 3): Frets[] {
  const info = chordNotes(chord);
  if (!info) return [];
  const allowed = new Set([...info.notes, info.bass]);
  const minStrings = info.notes.length < 3 ? 2 : 4;
  const found = new Map<string, number>();

  for (let base = 1; base <= 9; base++) {
    const options = TUNING.map((open) => [-1, 0, base, base + 1, base + 2, base + 3].filter((f) => f < 0 || allowed.has((open + f) % 12)));
    const frets: number[] = [];
    const walk = (string: number) => {
      if (string === 6) {
        const score = rate(frets, info, minStrings);
        if (score !== null) found.set(frets.join(","), score);
        return;
      }
      for (const fret of options[string]) {
        frets[string] = fret;
        walk(string + 1);
      }
    };
    walk(0);
  }
  return [...found]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key]) => key.split(",").map(Number));
}

function rate(frets: Frets, info: NonNullable<ReturnType<typeof chordNotes>>, minStrings: number) {
  const sounding = frets.flatMap((f, i) => (f >= 0 ? [i] : []));
  if (sounding.length < minStrings) return null;
  const first = sounding[0];
  const last = sounding[sounding.length - 1];
  // заглушить струну посреди аккорда трудно - такие не предлагаем
  if (last - first + 1 !== sounding.length) return null;
  const pitches = sounding.map((i) => (TUNING[i] + frets[i]) % 12);
  if (pitches[0] !== info.bass || !info.required.every((p) => pitches.includes(p))) return null;

  const pressed = sounding.filter((i) => frets[i] > 0);
  let fingers = pressed.length;
  let barre = false;
  let low = 0;
  let high = 0;
  if (pressed.length) {
    low = Math.min(...pressed.map((i) => frets[i]));
    high = Math.max(...pressed.map((i) => frets[i]));
    if (high - low > 3) return null;
    const barred = pressed.filter((i) => frets[i] === low);
    // баррэ: от первой прижатой этим пальцем струны до последней нет открытых
    barre = barred.length > 1 && frets.slice(barred[0], barred[barred.length - 1] + 1).every((f) => f >= low);
    if (barre) fingers -= barred.length - 1;
    if (fingers > 4) return null;
  }
  const open = sounding.length - pressed.length;
  if (open && high > 3) return null;
  return sounding.length * 10 + open * 4 - high * 4 - fingers * 3 - (5 - last) * 8 + (barre ? 8 : 0) - (open && fingers === 4 ? 6 : 0);
}
