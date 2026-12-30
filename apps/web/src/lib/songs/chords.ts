/** Аккорды: разбор, транспонирование, тональности. Исходная публикация не меняется - только то, что на экране. */

export type Accidental = "sharp" | "flat";

const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const NATURAL: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORD_RE = /^([A-G][#b]?)([A-Za-z0-9#+()°Δø-]{0,10})(?:\/([A-G][#b]?))?$/;

export const MAJOR_KEYS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const MINOR_KEYS = ["Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "Bbm", "Bm"];
const FLAT_KEYS = new Set(["F", "Bb", "Eb", "Ab", "Db", "Gb", "Dm", "Gm", "Cm", "Fm", "Bbm", "Ebm"]);

export const pitchOf = (note: string) => (NATURAL[note[0]] + (note[1] === "#" ? 1 : note[1] === "b" ? 11 : 0)) % 12;
export const noteName = (pitch: number, accidental: Accidental) => (accidental === "flat" ? FLATS : SHARPS)[((pitch % 12) + 12) % 12];

export function splitChord(chord: string) {
  const match = CHORD_RE.exec(chord.trim());
  return match ? { root: match[1], quality: match[2], bass: match[3] ?? null } : null;
}

export const isChord = (value: string) => {
  const parts = splitChord(value);
  // «Gospel», «Dear» - не аккорды: после основного тона допустимы только музыкальные обозначения
  return Boolean(parts && /^(?:maj|min|mMaj|m|M|dim|aug|sus|add|[0-9#b+()°Δø-])*$/.test(parts.quality));
};

/** Тональность после сдвига, в привычной записи (Bb, а не A#). */
export function shiftKey(key: string, steps: number) {
  const minor = key.endsWith("m");
  const root = minor ? key.slice(0, -1) : key;
  const list = minor ? MINOR_KEYS : MAJOR_KEYS;
  return list[(((pitchOf(root) + steps) % 12) + 12) % 12];
}

export function accidentalFor(key: string, steps: number, chosen: Accidental | null): Accidental {
  if (chosen) return chosen;
  return key && FLAT_KEYS.has(shiftKey(key, steps)) ? "flat" : "sharp";
}

/** Сдвигает основной тон и бас slash-аккорда; без сдвига и выбора знаков - как записано автором. */
export function transposeChord(chord: string, steps: number, key: string, chosen: Accidental | null) {
  if (!steps && !chosen) return chord;
  const parts = splitChord(chord);
  if (!parts) return chord;
  const accidental = accidentalFor(key, steps, chosen);
  const move = (note: string) => noteName(pitchOf(note) + steps, accidental);
  return `${move(parts.root)}${parts.quality}${parts.bass ? `/${move(parts.bass)}` : ""}`;
}
