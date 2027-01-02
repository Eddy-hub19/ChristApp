"use client";

import { useCallback } from "react";
import type { Lang } from "../tutorial/types";
import KingdomCutscene, { type SceneCue, type SceneDraw } from "./KingdomCutscene";
import { drawSongScene, SONG_S } from "./songScene";

/** Моменты звуков, секунды: раковины, цепи лопаются, Левиафан поднимается, дар, радость. */
const CUES: readonly SceneCue[] = [[1, "build"], [2.2, "build"], [5.4, "chapter"], [9, "drop"], [11.4, "rescue"]];

/** Катсцена освобождения Левиафана и дара: после неё игра продолжается в спокойных глубинах. */
export default function SongCinematic({ skins, ...rest }: { skins: readonly number[]; lang: Lang; caption: string; next: string; onDone: () => void }) {
  const draw = useCallback<SceneDraw>((c, w, h, t, calm) => drawSongScene(c, w, h, t, calm, skins, Math.min(2, window.devicePixelRatio || 1)), [skins]);
  return <KingdomCutscene draw={draw} seconds={SONG_S} cues={CUES} {...rest} />;
}
