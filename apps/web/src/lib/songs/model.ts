/** Песня: секции → строки → аккорды с позицией в тексте строки. Без пробелов-выравнивания и HTML. */

export const SECTION_KINDS = ["intro", "verse", "prechorus", "chorus", "bridge", "interlude", "instrumental", "outro", "custom"] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

export type SongChord = { at: number; chord: string };
export type SongLine = { text: string; chords: SongChord[] };
export type SongSection = { kind: SectionKind; name: string; repeat: number; lines: SongLine[] };

export type Song = {
  title: string;
  artist: string;
  authors: string;
  album: string;
  songKey: string;
  bpm: number | null;
  timeSignature: string;
  capo: number | null;
  sections: SongSection[];
};

export const emptySong = (): Song => ({ title: "", artist: "", authors: "", album: "", songKey: "", bpm: null, timeSignature: "", capo: null, sections: [] });
export const emptySection = (kind: SectionKind = "verse"): SongSection => ({ kind, name: "", repeat: 1, lines: [] });

export const SECTION_COLORS: Record<SectionKind, string> = {
  intro: "#7aa7c7",
  verse: "#9a9aa8",
  prechorus: "#c79a7a",
  chorus: "#d4af5a",
  bridge: "#a98bd8",
  interlude: "#7fbfa8",
  instrumental: "#6fb3b8",
  outro: "#c78aa0",
  custom: "#8fae7a",
};

export type Segment = { at: number; text: string; chords: string[] };

/** Строка для вывода: слова (их нельзя разрывать) из отрезков, над каждым - свои аккорды. */
export function lineWords(line: SongLine): Segment[][] {
  const length = Math.max(line.text.length, ...line.chords.map((c) => c.at));
  const text = line.text.padEnd(length);
  const starts = new Set([0, ...[...text.matchAll(/\s\S/g)].map((m) => m.index + 1)]);
  // строка из одних аккордов: каждый аккорд - отдельное «слово», чтобы строка переносилась
  if (!text.trim()) line.chords.forEach((c) => starts.add(c.at));
  const cuts = [...new Set([...starts, ...line.chords.map((c) => c.at), length])].sort((a, b) => a - b);
  const words: Segment[][] = [];
  for (let i = 0; i < cuts.length; i++) {
    const at = cuts[i];
    const chords = line.chords.filter((c) => c.at === at).map((c) => c.chord);
    const piece = text.slice(at, cuts[i + 1] ?? at);
    if (!piece && !chords.length) continue;
    if (starts.has(at) || !words.length) words.push([]);
    words[words.length - 1].push({ at, text: piece, chords });
  }
  return words;
}

/** Текст секции для поля ввода: строки дополнены пробелами до самого дальнего аккорда. */
export const sectionText = (lines: SongLine[]) => lines.map((l) => l.text.padEnd(Math.max(0, ...l.chords.map((c) => c.at)))).join("\n");

/**
 * Правка текста секции с сохранением аккордов: всё до и после изменённого места остаётся на своих словах.
 */
export function editSectionText(lines: SongLine[], next: string): SongLine[] {
  let offset = 0;
  const chords: SongChord[] = [];
  const previous = sectionText(lines);
  for (const line of lines) {
    chords.push(...line.chords.map((c) => ({ chord: c.chord, at: offset + c.at })));
    offset += sectionText([line]).length + 1;
  }

  const limit = Math.min(previous.length, next.length);
  let head = 0;
  while (head < limit && previous[head] === next[head]) head++;
  let tail = 0;
  while (tail < limit - head && previous[previous.length - 1 - tail] === next[next.length - 1 - tail]) tail++;

  const moved = chords.map((c) => {
    if (c.at < head) return c;
    if (c.at >= previous.length - tail) return { ...c, at: c.at + next.length - previous.length };
    return { ...c, at: head + Math.min(c.at - head, next.length - tail - head) };
  });

  let start = 0;
  return next.split("\n").map((text) => {
    const end = start + text.length;
    const line = { text, chords: moved.filter((c) => c.at >= start && c.at <= end).map((c) => ({ chord: c.chord, at: c.at - start })) };
    start = end + 1;
    return line;
  });
}
