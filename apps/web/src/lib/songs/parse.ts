import { isChord } from "./chords";
import { emptySection, type SectionKind, type SongLine, type SongSection } from "./model";

/** Разбор вставленного текста: ChordPro ([C]слово), аккорды строкой над словами и заголовки секций. */

const HEADERS: [SectionKind, string][] = [
  ["prechorus", "предприпев|передприспів|pre[- ]?chorus"],
  ["chorus", "припев|приспів|chorus"],
  ["verse", "куплет|заспів|verse"],
  ["intro", "вступление|вступ|интро|intro"],
  ["bridge", "бридж|міст|bridge"],
  ["interlude", "проигрыш|програш|interlude"],
  ["instrumental", "инструментал(?:ьная часть)?|інструментал|instrumental|solo|соло"],
  ["outro", "финал|фінал|кода|концовка|outro|coda|ending"],
];

function header(line: string): SongSection | null {
  const directive = /^\{\s*(?:start_of_(chorus|verse|bridge)|so([cvb]))\b.*\}$/i.exec(line);
  if (directive) {
    const code = (directive[1] ?? directive[2]).toLowerCase()[0];
    return emptySection(code === "c" ? "chorus" : code === "b" ? "bridge" : "verse");
  }
  const clean = line.replace(/^\{\s*(?:c|comment)\s*:\s*(.*)\}$/i, "$1").replace(/^\[(.*)\]/, "$1").trim();
  if (clean.length > 40) return null;
  for (const [kind, words] of HEADERS) {
    const match = new RegExp(`^(?:\\d+\\s*)?(?:${words})(?![\\p{L}])\\s*\\d*\\s*[:.]?\\s*(?:[(\\[]?\\s*(?:[x×х]\\s*(\\d+)|(\\d+)\\s*(?:[x×х]|раза?|р\\.?))\\s*[)\\]]?)?\\s*:?$`, "iu").exec(clean);
    if (match) return { ...emptySection(kind), repeat: Math.min(16, Number(match[1] ?? match[2]) || 1) };
  }
  return null;
}

const isChordRow = (line: string) => {
  const tokens = line.split(/[\s|]+/).filter((t) => t && t !== "-");
  return tokens.length > 0 && tokens.every(isChord);
};

export function parseInline(line: string): SongLine {
  let text = "";
  let last = 0;
  const chords: SongLine["chords"] = [];
  for (const match of line.matchAll(/\[([^\][]{1,16})\]/g)) {
    if (!isChord(match[1])) continue;
    text += line.slice(last, match.index);
    chords.push({ at: text.length, chord: match[1].trim() });
    last = match.index + match[0].length;
  }
  return { text: (text + line.slice(last)).trimEnd().padEnd(chords.at(-1)?.at ?? 0), chords };
}

export function parseSongText(raw: string): SongSection[] {
  const rows = raw.replace(/\r/g, "").replace(/\t/g, "    ").split("\n");
  const sections: SongSection[] = [];
  let current: SongSection | null = null;
  const open = (next: SongSection) => {
    current = next;
    sections.push(next);
  };
  const push = (line: SongLine) => {
    if (!current) open(emptySection());
    current!.lines.push({ text: line.text.slice(0, 240), chords: line.chords.filter((c) => c.at <= 240).slice(0, 40) });
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i].trimEnd();
    const trimmed = row.trim();
    if (!trimmed) {
      if (current && (current as SongSection).lines.length) current = null;
      continue;
    }
    const found = header(trimmed);
    if (found) {
      open(found);
      continue;
    }
    // прочие директивы ChordPro ({title: …}) в текст не попадают
    if (/^\{.*\}$/.test(trimmed)) continue;
    if (isChordRow(row)) {
      const chords = [...row.matchAll(/[^\s|]+/g)].filter((m) => m[0] !== "-").map((m) => ({ at: m.index, chord: m[0] }));
      const below = rows[i + 1]?.trimEnd() ?? "";
      if (below.trim() && !isChordRow(below) && !header(below.trim()) && !below.includes("[")) {
        push({ text: below.padEnd(chords.at(-1)?.at ?? 0), chords });
        i++;
      } else {
        push({ text: "".padEnd(chords.at(-1)?.at ?? 0), chords });
      }
      continue;
    }
    push(parseInline(row));
  }
  return sections.filter((s) => s.lines.length).slice(0, 40).map((s) => ({ ...s, lines: s.lines.slice(0, 80) }));
}
