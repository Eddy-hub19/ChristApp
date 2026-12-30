import { BadRequestException } from '@nestjs/common';
import { parseText } from './channel-rules';

/** Песня в публикации: поля и разбор структуры «секции → строки → аккорды по позициям». */
export const SONG_LIMITS = {
  sections: 40,
  linesPerSection: 80,
  lineLength: 240,
  chordsPerLine: 40,
  songsPerList: 500,
} as const;

export const SECTION_KINDS = ['intro', 'verse', 'prechorus', 'chorus', 'bridge', 'interlude', 'instrumental', 'outro', 'custom'] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

export type SongChord = { at: number; chord: string };
export type SongLine = { text: string; chords: SongChord[] };
export type SongSection = { kind: SectionKind; name: string; repeat: number; lines: SongLine[] };

const KEY_RE = /^[A-G][#b]?m?$/;
const CHORD_RE = /^[A-G][#b]?[A-Za-z0-9#+()°Δø-]{0,10}(\/[A-G][#b]?)?$/;
const SIGNATURE_RE = /^([1-9]|1[0-6])\/(2|4|8|16)$/;

const invalid = () => new BadRequestException('song_invalid');

const whole = (v: unknown, min: number, max: number) => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw invalid();
  return v;
};

const optional = (v: unknown, pattern: RegExp) => {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v !== 'string' || !pattern.test(v)) throw invalid();
  return v;
};

function parseLine(raw: unknown): SongLine {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  // пробелы в начале не срезаем: по ним стоят позиции аккордов
  const text = typeof v.text === 'string' ? v.text.replace(/[\r\n\t]/g, ' ') : '';
  const list = Array.isArray(v.chords) ? (v.chords as Record<string, unknown>[]) : [];
  if (text.length > SONG_LIMITS.lineLength || list.length > SONG_LIMITS.chordsPerLine) throw invalid();
  const chords = list.map((c) => {
    const at = whole(c?.at, 0, SONG_LIMITS.lineLength);
    const chord = optional(c?.chord, CHORD_RE);
    if (at === null || !chord) throw invalid();
    return { at, chord };
  });
  return { text, chords: chords.sort((a, b) => a.at - b.at) };
}

function parseSections(raw: unknown): SongSection[] {
  const list = Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [];
  if (list.length > SONG_LIMITS.sections) throw invalid();
  return list.map((s) => {
    const lines = Array.isArray(s?.lines) ? s.lines : [];
    if (lines.length > SONG_LIMITS.linesPerSection) throw invalid();
    return {
      kind: SECTION_KINDS.find((kind) => kind === s?.kind) ?? 'verse',
      name: parseText(s?.name, 60, 'song_invalid'),
      repeat: whole(s?.repeat, 1, 16) ?? 1,
      lines: lines.map(parseLine),
    };
  });
}

/** null - у публикации нет песни. */
export function parseSong(raw: unknown) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object') throw invalid();
  const v = raw as Record<string, unknown>;
  const title = parseText(v.title, 160, 'song_title_invalid', true);
  const artist = parseText(v.artist, 160, 'song_invalid');
  const authors = parseText(v.authors, 240, 'song_invalid');
  const album = parseText(v.album, 160, 'song_invalid');
  const sections = parseSections(v.sections);
  const lyrics = sections.flatMap((s) => s.lines.map((l) => l.text));
  return {
    title,
    artist,
    authors,
    album,
    songKey: optional(v.songKey, KEY_RE),
    bpm: whole(v.bpm, 20, 400),
    timeSignature: optional(v.timeSignature, SIGNATURE_RE),
    capo: whole(v.capo, 0, 11),
    sections,
    searchText: searchable([title, artist, authors, album, ...lyrics].join(' ')),
  };
}

/** Поиск не различает регистр, «ё/е» и лишние пробелы. */
export const searchable = (text: string) => text.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
