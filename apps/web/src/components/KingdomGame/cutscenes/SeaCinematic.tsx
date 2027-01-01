"use client";

import { useCallback } from "react";
import type { Lang } from "../tutorial/types";
import KingdomCutscene, { type SceneCue, type SceneDraw } from "./KingdomCutscene";
import { CAPTURED_S, PIRATES_S, drawCapturedScene, drawPiratesScene } from "./pirateScenes";
import { COLLISION_S, DIVE_S, drawCollisionScene, drawDiveScene } from "./seaScenes";
import { drawWreckScene, WRECK_S } from "./wreckScene";

const SECONDS: Record<SeaScene, number> = { collision: COLLISION_S, dive: DIVE_S, pirates: PIRATES_S, captured: CAPTURED_S, wreck: WRECK_S };

export type SeaScene = "collision" | "dive" | "pirates" | "captured" | "wreck";

const CUES: Record<SeaScene, readonly SceneCue[]> = {
  collision: [[2.4, "build"], [2.5, "hurt"], [4.1, "drop"]],
  dive: [[1.3, "drop"], [6.8, "build"], [8, "eagle"]],
  pirates: [[1, "eagle"], [5, "build"], [5.8, "drop"], [7.4, "sword"]],
  captured: [[0.9, "sword"], [2.6, "hurt"], [4.6, "drop"], [6.4, "build"]],
  wreck: [[0.9, "build"], [3.2, "build"], [3.4, "hurt"], [5.2, "drop"], [9.4, "rescue"]],
};

/** Катсцены моря: маршрут «Затонувший корабль» (столкновение, камера под воду) и пиратский (погоня, плен). */
export default function SeaCinematic({ scene, skins, ...rest }: { scene: SeaScene; skins: readonly number[]; lang: Lang; caption: string; next: string; onDone: () => void }) {
  const draw = useCallback<SceneDraw>(
    (c, w, h, t, calm) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (scene === "collision") drawCollisionScene(c, w, h, t, calm, dpr);
      else if (scene === "dive") drawDiveScene(c, w, h, t, calm);
      else if (scene === "pirates") drawPiratesScene(c, w, h, t, calm);
      else if (scene === "captured") drawCapturedScene(c, w, h, t, calm, skins, dpr);
      else drawWreckScene(c, w, h, t, calm, skins, dpr);
    },
    [scene, skins],
  );
  return <KingdomCutscene draw={draw} seconds={SECONDS[scene]} cues={CUES[scene]} {...rest} />;
}
