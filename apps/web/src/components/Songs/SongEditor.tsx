"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Move, Plus, Trash2, X } from "lucide-react";
import { accidentalFor, isChord, MAJOR_KEYS, MINOR_KEYS, noteName, pitchOf } from "@/lib/songs/chords";
import { editSectionText, emptySection, SECTION_COLORS, SECTION_KINDS, sectionText, type SectionKind, type Song, type SongLine, type SongSection } from "@/lib/songs/model";
import { parseInline, parseSongText } from "@/lib/songs/parse";
import { useSectionName } from "./SongView";
import s from "./Songs.module.scss";
import c from "@/components/Channels/Channels.module.scss";

const SIGNATURES = ["4/4", "3/4", "2/4", "6/8", "12/8", "2/2", "5/4", "7/8"];

/** Аккорды тональности и уже использованные в песне - чтобы не набирать их руками. */
function suggestions(song: Song) {
  const used = song.sections.flatMap((x) => x.lines.flatMap((l) => l.chords.map((ch) => ch.chord)));
  const minor = song.songKey.endsWith("m");
  const root = song.songKey ? pitchOf(minor ? song.songKey.slice(0, -1) : song.songKey) : null;
  const steps = minor ? [[0, "m"], [3, ""], [5, "m"], [7, "m"], [8, ""], [10, ""], [7, "7"]] : [[0, ""], [2, "m"], [4, "m"], [5, ""], [7, ""], [9, "m"], [7, "7"]];
  const diatonic = root === null ? ["C", "D", "E", "F", "G", "A", "Am", "Dm", "Em"] : steps.map(([n, q]) => noteName(root + Number(n), accidentalFor(song.songKey, 0, null)) + q);
  return [...new Set([...diatonic, ...used])].slice(0, 18);
}

type Cursor = { line: number; at: number; editing: boolean };

/** Расстановка аккордов нажатием на букву: синтаксис знать не нужно. */
function ChordBoard({ lines, options, onChange }: { lines: SongLine[]; options: string[]; onChange: (lines: SongLine[]) => void }) {
  const t = useTranslations("songs");
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [draft, setDraft] = useState("");
  const [moving, setMoving] = useState<string | null>(null);

  const chordAt = (line: number, at: number) => lines[line]?.chords.find((x) => x.at === at)?.chord;
  /** `remove` - позиции, чей аккорд убрать; `add` - что поставить. */
  const update = (line: number, remove: number[], add?: { at: number; chord: string }) =>
    onChange(
      lines.map((l, i) => {
        if (i !== line) return l;
        const chords = l.chords.filter((x) => !remove.includes(x.at));
        return { ...l, chords: [...chords, ...(add ? [add] : [])].sort((a, b) => a.at - b.at).slice(0, 40) };
      }),
    );
  const close = () => {
    setCursor(null);
    setMoving(null);
  };

  const tap = (line: number, at: number) => {
    if (moving && cursor) {
      const from = cursor;
      onChange(
        lines.map((l, i) => {
          let chords = l.chords;
          if (i === from.line) chords = chords.filter((x) => x.at !== from.at);
          if (i === line) chords = [...chords.filter((x) => x.at !== at), { at, chord: moving }].sort((a, b) => a.at - b.at);
          return { ...l, chords };
        }),
      );
      close();
      return;
    }
    const current = chordAt(line, at);
    setCursor({ line, at, editing: Boolean(current) });
    setDraft(current ?? "");
  };

  const put = (chord: string) => {
    if (!cursor || !isChord(chord)) return;
    update(cursor.line, [cursor.at], { at: cursor.at, chord });
    close();
  };
  const nudge = (by: number) => {
    if (!cursor) return;
    const at = cursor.at + by;
    const chord = chordAt(cursor.line, cursor.at);
    if (!chord || at < 0 || at > 240) return;
    update(cursor.line, [cursor.at, at], { at, chord });
    setCursor({ ...cursor, at });
  };

  return (
    <div className={s.board}>
      <p className={s.hint}>{moving ? t("tapTarget", { chord: moving }) : t("tapLetter")}</p>
      {lines.map((line, index) => {
        const length = Math.max(line.text.length, ...line.chords.map((x) => x.at));
        // последняя ячейка - аккорд после конца строки
        const cells = [...line.text.padEnd(length), "+"];
        return (
          <div key={index}>
            <div className={s.boardLine}>
              {cells.map((char, at) => {
                const chord = chordAt(index, at);
                const selected = cursor?.line === index && cursor.at === at;
                return (
                  <button key={at} type="button" className={s.cell} data-selected={selected || undefined} data-end={at === length || undefined} onClick={() => tap(index, at)} aria-label={chord ? `${chord} ${char}` : char}>
                    {chord ? <span className={s.chord}>{chord}</span> : null}
                    <span>{char === " " ? "\u00a0" : char}</span>
                  </button>
                );
              })}
            </div>
            {cursor?.line === index && !moving ? (
              <div className={s.picker}>
                <div className={s.toolbar}>
                  <input
                    className={`${c.input} ${s.chordInput}`}
                    value={draft}
                    maxLength={12}
                    placeholder="Am7"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label={t("chord")}
                    onChange={(e) => setDraft(e.target.value.replace(/\s/g, ""))}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), put(draft))}
                  />
                  <button type="button" className={s.tool} disabled={!isChord(draft)} onClick={() => put(draft)} aria-label={t("apply")}>
                    <Check size={16} aria-hidden />
                  </button>
                  {cursor.editing ? (
                    <>
                      <button type="button" className={s.tool} onClick={() => nudge(-1)} aria-label={t("moveLeft")}>
                        <ArrowLeft size={15} aria-hidden />
                      </button>
                      <button type="button" className={s.tool} onClick={() => nudge(1)} aria-label={t("moveRight")}>
                        <ArrowRight size={15} aria-hidden />
                      </button>
                      <button type="button" className={s.tool} onClick={() => setMoving(chordAt(cursor.line, cursor.at) ?? null)}>
                        <Move size={15} aria-hidden /> {t("move")}
                      </button>
                      <button
                        type="button"
                        className={s.tool}
                        onClick={() => {
                          update(cursor.line, [cursor.at]);
                          close();
                        }}
                        aria-label={t("remove")}
                      >
                        <Trash2 size={15} aria-hidden />
                      </button>
                    </>
                  ) : null}
                  <button type="button" className={s.tool} onClick={close} aria-label={t("close")}>
                    <X size={15} aria-hidden />
                  </button>
                </div>
                <div className={s.toolbar}>
                  {options.map((option) => (
                    <button key={option} type="button" className={s.chord} onClick={() => put(option)}>
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export default function SongEditor({ value, onChange }: { value: Song; onChange: (song: Song) => void }) {
  const t = useTranslations("songs");
  const nameOf = useSectionName();
  const [pasted, setPasted] = useState("");
  const [chordMode, setChordMode] = useState<number | null>(null);
  const set = (patch: Partial<Song>) => onChange({ ...value, ...patch });
  const sections = value.sections;
  const setSection = (index: number, patch: Partial<SongSection>) => set({ sections: sections.map((x, i) => (i === index ? { ...x, ...patch } : x)) });
  const move = (index: number, by: number) => {
    const next = [...sections];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    set({ sections: next });
    setChordMode(null);
  };

  const type = (index: number, text: string) => {
    // набранное или вставленное в скобках [Am] сразу становится аккордом
    const lines = editSectionText(sections[index].lines, text).map((line) => {
      if (!line.text.includes("[")) return line;
      const parsed = parseInline(line.text);
      return parsed.chords.length ? { text: parsed.text, chords: [...line.chords, ...parsed.chords].sort((a, b) => a.at - b.at) } : line;
    });
    setSection(index, { lines: lines.slice(0, 80).map((l) => ({ ...l, text: l.text.slice(0, 240) })) });
  };

  const text = (key: "title" | "artist" | "authors" | "album", max: number) => (
    <input className={c.input} placeholder={t(key === "title" ? "songTitle" : key)} maxLength={max} value={value[key]} onChange={(e) => set({ [key]: e.target.value })} />
  );

  return (
    <div className={s.editor}>
      {text("title", 160)}
      {text("artist", 160)}
      {text("authors", 240)}
      {text("album", 160)}
      <div className={s.fields}>
        <label>
          <span>{t("key")}</span>
          <select className={c.input} value={value.songKey} onChange={(e) => set({ songKey: e.target.value })}>
            <option value="">—</option>
            {[...MAJOR_KEYS, ...MINOR_KEYS].map((key) => (
              <option key={key}>{key}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{t("bpm")}</span>
          <input className={c.input} type="number" inputMode="numeric" min={20} max={400} value={value.bpm ?? ""} onChange={(e) => set({ bpm: e.target.value ? Math.round(Number(e.target.value)) : null })} />
        </label>
        <label>
          <span>{t("signature")}</span>
          <select className={c.input} value={value.timeSignature} onChange={(e) => set({ timeSignature: e.target.value })}>
            <option value="">—</option>
            {SIGNATURES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{t("capo")}</span>
          <select className={c.input} value={value.capo ?? ""} onChange={(e) => set({ capo: e.target.value ? Number(e.target.value) : null })}>
            <option value="">—</option>
            {Array.from({ length: 11 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      </div>

      <details className={s.paste} open={!sections.length || undefined}>
        <summary>{t("pasteSong")}</summary>
        <textarea className={c.input} rows={7} value={pasted} placeholder={t("pastePlaceholder")} onChange={(e) => setPasted(e.target.value)} />
        <button
          type="button"
          className={s.tool}
          disabled={!pasted.trim()}
          onClick={() => {
            set({ sections: [...sections, ...parseSongText(pasted)].slice(0, 40) });
            setPasted("");
          }}
        >
          <Check size={15} aria-hidden /> {t("parse")}
        </button>
      </details>

      {sections.map((section, index) => (
        <fieldset key={index} className={s.block} style={{ "--section": SECTION_COLORS[section.kind] } as React.CSSProperties}>
          <legend>{nameOf(sections, index)}</legend>
          <div className={s.toolbar}>
            <select className={s.tool} value={section.kind} onChange={(e) => setSection(index, { kind: e.target.value as SectionKind })} aria-label={t("sectionKind")}>
              {SECTION_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {t(`kinds.${kind}`)}
                </option>
              ))}
            </select>
            <select className={s.tool} value={section.repeat} onChange={(e) => setSection(index, { repeat: Number(e.target.value) })} aria-label={t("repeat")}>
              {Array.from({ length: 16 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  ×{i + 1}
                </option>
              ))}
            </select>
            <button type="button" className={s.tool} disabled={index === 0} onClick={() => move(index, -1)} aria-label={t("moveUp")}>
              <ArrowUp size={15} aria-hidden />
            </button>
            <button type="button" className={s.tool} disabled={index === sections.length - 1} onClick={() => move(index, 1)} aria-label={t("moveDown")}>
              <ArrowDown size={15} aria-hidden />
            </button>
            <button
              type="button"
              className={s.tool}
              onClick={() => {
                if (section.lines.length && !window.confirm(t("confirmRemoveSection"))) return;
                set({ sections: sections.filter((_, i) => i !== index) });
                setChordMode(null);
              }}
              aria-label={t("remove")}
            >
              <Trash2 size={15} aria-hidden />
            </button>
          </div>
          {section.kind === "custom" ? <input className={c.input} placeholder={t("sectionName")} maxLength={60} value={section.name} onChange={(e) => setSection(index, { name: e.target.value })} /> : null}
          <div className={s.toolbar} role="group">
            <button type="button" className={s.tool} aria-pressed={chordMode !== index} onClick={() => setChordMode(null)}>
              {t("textTab")}
            </button>
            <button type="button" className={s.tool} aria-pressed={chordMode === index} disabled={!section.lines.length} onClick={() => setChordMode(index)}>
              {t("chordsTab")}
            </button>
          </div>
          {chordMode === index ? (
            <ChordBoard lines={section.lines} options={suggestions(value)} onChange={(lines) => setSection(index, { lines })} />
          ) : (
            <textarea className={c.input} rows={Math.max(3, section.lines.length + 1)} value={sectionText(section.lines)} placeholder={t("lyricsPlaceholder")} onChange={(e) => type(index, e.target.value)} />
          )}
        </fieldset>
      ))}

      <div className={s.toolbar}>
        {SECTION_KINDS.map((kind) => (
          <button key={kind} type="button" className={s.tool} disabled={sections.length >= 40} onClick={() => set({ sections: [...sections, emptySection(kind)] })}>
            <Plus size={13} aria-hidden /> {t(`kinds.${kind}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
