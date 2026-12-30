import { useState } from "react";
import type { Accidental } from "@/lib/songs/chords";

/** Что человек делает с аккордами на экране. Публикация и аудио не меняются. */
export function useSongControls() {
  const [steps, setSteps] = useState(0);
  const [accidental, setAccidental] = useState<Accidental | null>(null);
  const [showChords, setShowChords] = useState(true);
  return {
    steps,
    accidental,
    showChords,
    // держим сдвиг в пределах октавы: -11…11 → -5…6
    shift: (by: number) => setSteps((s) => ((((s + by + 5) % 12) + 12) % 12) - 5),
    reset: () => {
      setSteps(0);
      setAccidental(null);
    },
    setAccidental,
    toggleChords: () => setShowChords((v) => !v),
  };
}
export type SongControls = ReturnType<typeof useSongControls>;
