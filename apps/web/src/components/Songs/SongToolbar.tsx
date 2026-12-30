import { useTranslations } from "next-intl";
import { Minus, Music2, Plus, RotateCcw } from "lucide-react";
import { MAJOR_KEYS, MINOR_KEYS, pitchOf, shiftKey } from "@/lib/songs/chords";
import type { SongControls } from "./useSongControls";
import s from "./Songs.module.scss";

export default function SongToolbar({ songKey, controls }: { songKey: string; controls: SongControls }) {
  const t = useTranslations("songs");
  const { steps, accidental, showChords, shift, reset, setAccidental, toggleChords } = controls;
  const minor = songKey.endsWith("m");
  const rootOf = (key: string) => pitchOf(minor ? key.slice(0, -1) : key);

  return (
    <div className={s.toolbar} role="group" aria-label={t("chordTools")}>
      <button type="button" className={s.tool} aria-pressed={showChords} onClick={toggleChords}>
        <Music2 size={15} aria-hidden /> {t("chords")}
      </button>
      {showChords ? (
        <>
          <button type="button" className={s.tool} onClick={() => shift(-1)} aria-label={t("semitoneDown")}>
            <Minus size={15} aria-hidden />
          </button>
          {songKey ? (
            <select className={s.tool} value={shiftKey(songKey, steps)} onChange={(e) => shift(rootOf(e.target.value) - rootOf(shiftKey(songKey, steps)))} aria-label={t("key")}>
              {(minor ? MINOR_KEYS : MAJOR_KEYS).map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          ) : (
            <span className={s.hint}>{steps > 0 ? `+${steps}` : steps}</span>
          )}
          <button type="button" className={s.tool} onClick={() => shift(1)} aria-label={t("semitoneUp")}>
            <Plus size={15} aria-hidden />
          </button>
          <button type="button" className={s.tool} aria-pressed={accidental === "sharp"} onClick={() => setAccidental(accidental === "sharp" ? null : "sharp")} aria-label={t("sharps")}>
            ♯
          </button>
          <button type="button" className={s.tool} aria-pressed={accidental === "flat"} onClick={() => setAccidental(accidental === "flat" ? null : "flat")} aria-label={t("flats")}>
            ♭
          </button>
          {steps || accidental ? (
            <button type="button" className={s.tool} onClick={reset}>
              <RotateCcw size={14} aria-hidden /> {t("original")}
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
