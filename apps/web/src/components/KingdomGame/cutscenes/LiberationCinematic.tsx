"use client";

import { useCallback } from "react";
import type { Lang } from "../tutorial/types";
import KingdomCutscene, { type SceneCue, type SceneDraw } from "./KingdomCutscene";
import { drawLiberationScene, LIBERATION_S } from "./liberationScene";

/** Моменты звуков, секунды: лучи, проклятие уходит, Страж поднимается, тень, радость. */
const CUES: readonly SceneCue[] = [[1, "build"], [4.6, "chapter"], [6.4, "drop"], [8.6, "eagle"], [11.6, "rescue"]];

/** Катсцена освобождения Стража: после неё игра продолжается в освобождённом храме. */
export default function LiberationCinematic({ skins, ...rest }: { skins: readonly number[]; lang: Lang; caption: string; next: string; onDone: () => void }) {
  const draw = useCallback<SceneDraw>((c, w, h, t, calm) => drawLiberationScene(c, w, h, t, calm, skins, Math.min(2, window.devicePixelRatio || 1)), [skins]);
  return <KingdomCutscene draw={draw} seconds={LIBERATION_S} cues={CUES} {...rest} />;
}
