"use client";

import { useCallback } from "react";
import type { Lang } from "../tutorial/types";
import KingdomCutscene, { type SceneCue, type SceneDraw } from "./KingdomCutscene";
import { drawRescueScene, RESCUE_S, type RescuePart } from "./rescueScene";

const CUES: Record<RescuePart, readonly SceneCue[]> = {
  signal: [[0.6, "build"], [5, "rescue"], [9, "tap"]],
  arrival: [[0.4, "tap"], [4.8, "eagle"], [8.6, "chapter"]],
};

/** Катсцена кроличьего судна: "signal" - перед приглашением на борт, "arrival" - путь и прибытие после отплытия. */
export default function RescueCinematic({ part, skins, ...rest }: { part: RescuePart; skins: readonly number[]; lang: Lang; caption: string; next: string; onDone: () => void }) {
  const draw = useCallback<SceneDraw>((c, w, h, t, calm) => drawRescueScene(c, w, h, t, calm, skins, Math.min(2, window.devicePixelRatio || 1), part), [skins, part]);
  return <KingdomCutscene draw={draw} seconds={RESCUE_S[part]} cues={CUES[part]} {...rest} />;
}
