"use client";

import { useEffect, useRef } from "react";
import { PORTRAIT_SIZE, drawPortrait } from "./kingdomPortraitDraw";

/** Портрет говорящего в диалоге: рисуется один раз на Canvas при смене говорящего. */
export default function KingdomPortrait({ speaker, size = PORTRAIT_SIZE }: { speaker: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(size * dpr);
    cv.height = Math.round(size * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPortrait(c, size, speaker);
  }, [speaker, size]);
  return <canvas ref={ref} width={size} height={size} style={{ width: size, height: size, borderRadius: size * 0.18, flex: "none" }} aria-hidden />;
}
