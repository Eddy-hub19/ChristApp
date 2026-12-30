import { useCallback, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { accidentalFor, transposeChord } from "@/lib/songs/chords";
import { lineWords, SECTION_COLORS, type SongSection } from "@/lib/songs/model";
import ChordPopup from "./ChordPopup";
import type { SongControls } from "./useSongControls";
import s from "./Songs.module.scss";

/** Название секции: своё, иначе по типу; куплеты нумеруются, когда их несколько. */
export function useSectionName() {
  const t = useTranslations("songs.kinds");
  return useCallback(
    (sections: SongSection[], index: number) => {
      const section = sections[index];
      if (section.name) return section.name;
      const same = sections.filter((x) => x.kind === section.kind && !x.name);
      return section.kind === "verse" && same.length > 1 ? `${t(section.kind)} ${same.indexOf(section) + 1}` : t(section.kind);
    },
    [t],
  );
}

export default function SongView({ sections, songKey, controls, limit }: { sections: SongSection[]; songKey: string; controls: SongControls; limit?: number }) {
  const nameOf = useSectionName();
  const [open, setOpen] = useState<string | null>(null);
  const { steps, accidental, showChords } = controls;

  return (
    <div className={s.sections}>
      {sections.slice(0, limit).map((section, index) => (
        <section key={index} className={s.section} data-kind={section.kind} data-section={index} style={{ "--section": SECTION_COLORS[section.kind] } as CSSProperties}>
          <h4 className={s.sectionHead}>
            {nameOf(sections, index)}
            {section.repeat > 1 ? <span>×{section.repeat}</span> : null}
          </h4>
          {section.lines.map((line, l) => (
            <div key={l} className={s.line}>
              {lineWords(showChords ? line : { ...line, chords: [] }).map((word, w) => (
                <span key={w} className={s.word}>
                  {word.map((segment) => (
                    <span key={segment.at} className={s.segment}>
                      {showChords && line.chords.length ? (
                        <span className={s.chords}>
                          {segment.chords.map((written, c) => {
                            const chord = transposeChord(written, steps, songKey, accidental);
                            return (
                              <button key={c} type="button" className={s.chord} onClick={() => setOpen(chord)}>
                                {chord}
                              </button>
                            );
                          })}
                        </span>
                      ) : null}
                      <span>{segment.text || "\u00a0"}</span>
                    </span>
                  ))}
                </span>
              ))}
            </div>
          ))}
        </section>
      ))}
      {open ? <ChordPopup chord={open} accidental={accidentalFor(songKey, steps, accidental)} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}
