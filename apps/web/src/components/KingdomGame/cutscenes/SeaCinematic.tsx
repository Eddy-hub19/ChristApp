"use client";

import { useCallback } from "react";
import type { Lang } from "../tutorial/types";
import KingdomCutscene, { type SceneCue, type SceneDraw } from "./KingdomCutscene";
import { COLLISION_S, DIVE_S, drawCollisionScene, drawDiveScene } from "./seaScenes";

export type SeaScene = "collision" | "dive";

const CUES: Record<SeaScene, readonly SceneCue[]> = {
  collision: [[2.4, "build"], [2.5, "hurt"], [4.1, "drop"]],
  dive: [[1.3, "drop"], [6.8, "build"], [8, "eagle"]],
};

/** Катсцены моря: переходы подэтапа 5.3 (столкновение, якорь и камера под воду). */
export default function SeaCinematic({ scene, ...rest }: { scene: SeaScene; lang: Lang; caption: string; next: string; onDone: () => void }) {
  const draw = useCallback<SceneDraw>(
    (c, w, h, t, calm) => (scene === "collision" ? drawCollisionScene(c, w, h, t, calm, Math.min(2, window.devicePixelRatio || 1)) : drawDiveScene(c, w, h, t, calm)),
    [scene],
  );
  return <KingdomCutscene draw={draw} seconds={scene === "collision" ? COLLISION_S : DIVE_S} cues={CUES[scene]} {...rest} />;
}
