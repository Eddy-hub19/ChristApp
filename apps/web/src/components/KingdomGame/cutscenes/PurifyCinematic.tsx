"use client";

import { useCallback } from "react";
import type { Lang } from "../tutorial/types";
import KingdomCutscene, { type SceneCue, type SceneDraw } from "./KingdomCutscene";
import { drawPurifyScene, PURIFY_S } from "./purifyScene";

/** Моменты звуков, секунды: фонарь загорается, туман уходит, жабы выходят. */
const CUES: readonly SceneCue[] = [[1, "chapter"], [4, "drop"], [7.5, "birth"], [10, "rescue"]];

/** Катсцена очищения топей: после неё игра продолжается уже на светлом болоте. */
export default function PurifyCinematic({ skins, ...rest }: { skins: readonly number[]; lang: Lang; caption: string; next: string; onDone: () => void }) {
  const draw = useCallback<SceneDraw>((c, w, h, t, calm) => drawPurifyScene(c, w, h, t, calm, skins, Math.min(2, window.devicePixelRatio || 1)), [skins]);
  return <KingdomCutscene draw={draw} seconds={PURIFY_S} cues={CUES} {...rest} />;
}
