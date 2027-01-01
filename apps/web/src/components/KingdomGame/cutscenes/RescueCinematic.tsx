"use client";

import { useCallback } from "react";
import type { Lang } from "../tutorial/types";
import KingdomCutscene, { type SceneCue, type SceneDraw } from "./KingdomCutscene";
import { drawRescueScene, RESCUE_S } from "./rescueScene";

const CUES: readonly SceneCue[] = [[0.6, "build"], [5, "rescue"], [9.6, "tap"], [13.4, "tap"], [17.8, "eagle"], [21.6, "chapter"]];

/** Катсцена спасения кроличьим судном: идёт перед диалогом финала главы 12. */
export default function RescueCinematic({ skins, ...rest }: { skins: readonly number[]; lang: Lang; caption: string; next: string; onDone: () => void }) {
  const draw = useCallback<SceneDraw>((c, w, h, t, calm) => drawRescueScene(c, w, h, t, calm, skins, Math.min(2, window.devicePixelRatio || 1)), [skins]);
  return <KingdomCutscene draw={draw} seconds={RESCUE_S} cues={CUES} {...rest} />;
}
