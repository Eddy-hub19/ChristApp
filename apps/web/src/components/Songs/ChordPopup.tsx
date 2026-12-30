"use client";

import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { noteName, splitChord, type Accidental } from "@/lib/songs/chords";
import { chordNotes, guitarVoicings, type Frets } from "@/lib/songs/voicings";
import s from "./Songs.module.scss";

function Guitar({ frets }: { frets: Frets }) {
  const high = Math.max(...frets);
  const start = high <= 4 ? 1 : Math.min(...frets.filter((f) => f > 0));
  const x = (i: number) => 18 + i * 16;
  return (
    <svg width="116" height="128" viewBox="0 0 116 128" role="img" aria-label={frets.map((f) => (f < 0 ? "x" : f)).join(" ")}>
      {frets.map((_, i) => (
        <line key={i} x1={x(i)} x2={x(i)} y1="24" y2="119" strokeWidth="1" opacity="0.5" />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <line key={i} x1="18" x2="98" y1={24 + i * 19} y2={24 + i * 19} strokeWidth={i === 0 && start === 1 ? 4 : 1} opacity="0.5" />
      ))}
      {start > 1 ? (
        <text x="3" y="38" fontSize="11" stroke="none">
          {start}
        </text>
      ) : null}
      {frets.map((f, i) =>
        f > 0 ? (
          <circle key={i} cx={x(i)} cy={24 + (f - start) * 19 + 9.5} r="6" stroke="none" />
        ) : f === 0 ? (
          <circle key={i} cx={x(i)} cy="13" r="4" fill="none" strokeWidth="1.3" />
        ) : (
          <path key={i} d={`M${x(i) - 3.5} 9.5l7 7m0 -7l-7 7`} strokeWidth="1.3" fill="none" />
        ),
      )}
    </svg>
  );
}

const WHITE = [0, 2, 4, 5, 7, 9, 11];
const BLACK: [pitch: number, after: number][] = [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5]];

/** Две октавы; подсвечены ноты аккорда вверх от основного тона, бас slash-аккорда - отдельно слева. */
function Piano({ keys }: { keys: Set<number> }) {
  const octaves = [0, 1, 2];
  return (
    <svg width="420" height="80" viewBox="0 0 420 80" aria-hidden>
      {octaves.flatMap((o) =>
        WHITE.map((pitch, i) => (
          <rect key={`${o}-${pitch}`} x={o * 140 + i * 20} y="0" width="20" height="80" rx="2" fill={keys.has(o * 12 + pitch) ? "var(--song-gold)" : "#f6f2ea"} stroke="#55505c" />
        )),
      )}
      {octaves.flatMap((o) =>
        BLACK.map(([pitch, after]) => (
          <rect key={`${o}-${pitch}`} x={o * 140 + after * 20 + 13} y="0" width="14" height="50" rx="2" fill={keys.has(o * 12 + pitch) ? "#a8822f" : "#25222b"} stroke="#55505c" />
        )),
      )}
    </svg>
  );
}

export default function ChordPopup({ chord, accidental, onClose }: { chord: string; accidental: Accidental; onClose: () => void }) {
  const t = useTranslations("songs");
  const info = chordNotes(chord);
  const voicings = useMemo(() => guitarVoicings(chord), [chord]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const written = splitChord(chord);
  const spelling: Accidental = written?.root.endsWith("b") ? "flat" : written?.root.endsWith("#") ? "sharp" : accidental;
  const slash = info && info.bass !== info.root;
  const keys = new Set(info ? [...info.intervals.map((n) => info.root + n + (slash ? 12 : 0)), ...(slash ? [info.bass] : [])] : []);

  return createPortal(
    <div className={s.popupBack} onClick={onClose}>
      <div className={s.popup} role="dialog" aria-modal="true" aria-label={chord} onClick={(e) => e.stopPropagation()}>
        <header>
          {chord}
          <button type="button" className={s.tool} onClick={onClose} aria-label={t("close")}>
            <X size={16} aria-hidden />
          </button>
        </header>
        {info ? (
          <>
            <p className={s.hint}>{[...new Set([...(slash ? [info.bass] : []), ...info.notes])].map((n) => noteName(n, spelling)).join(" · ")}</p>
            <p className={s.hint}>{t("guitar")}</p>
            <div className={s.diagrams}>
              {voicings.map((frets) => (
                <Guitar key={frets.join()} frets={frets} />
              ))}
              {voicings.length ? null : <p className={s.hint}>{t("noDiagram")}</p>}
            </div>
            <p className={s.hint}>{t("piano")}</p>
            <Piano keys={keys} />
          </>
        ) : (
          <p className={s.hint}>{t("noDiagram")}</p>
        )}
      </div>
    </div>,
    document.body,
  );
}
