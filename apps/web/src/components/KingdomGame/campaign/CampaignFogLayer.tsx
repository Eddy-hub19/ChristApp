"use client";

import { useEffect, useRef } from "react";
import { FRONTIER, TERRITORIES, TILE, WORLD_BOUNDS } from "./campaignConfig";
import { drawFog, FOG_SCALE, fogHoles } from "./campaignFog";
import { normChapter, territoryRevealed } from "./campaignProgress";

const REVEAL_MS = 1300;

/** Туман только над ещё не открытыми территориями. Рисуется один раз при смене прогресса; анимация рассеивания идёт ограниченное время. */
export default function CampaignFogLayer({ current, reduced }: { current: number; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const prev = useRef<number | null>(null);
  const b = WORLD_BOUNDS;

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const cur = normChapter(current);
    cv.width = Math.ceil((b.x1 - b.x0) * FOG_SCALE);
    cv.height = Math.ceil((b.y1 - b.y0) * FOG_SCALE);
    const locked = TERRITORIES.filter((t) => !territoryRevealed(t.chapter, cur)).map((t) => ({ x0: t.col * TILE.w, y0: t.row * TILE.h, x1: (t.col + 1) * TILE.w, y1: (t.row + 1) * TILE.h }));
    locked.push({ x0: FRONTIER.x - 170, y0: FRONTIER.y - 170, x1: FRONTIER.x + 170, y1: FRONTIER.y + 170 });
    const draw = (amounts: Record<string, number>) => drawFog(ctx, b, fogHoles(cur, amounts), locked);
    const from = prev.current;
    prev.current = cur;
    if (from === null || from >= cur || reduced) {
      draw({});
      return;
    }
    // новая территория открылась: края выреза расходятся от центра
    const fresh = TERRITORIES.filter((t) => territoryRevealed(t.chapter, cur) && !territoryRevealed(t.chapter, from)).map((t) => t.id);
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / REVEAL_MS);
      const e = 1 - Math.pow(1 - k, 3);
      draw(Object.fromEntries(fresh.map((id) => [id, e])));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [current, reduced, b]);

  return <canvas ref={ref} style={{ position: "absolute", left: b.x0, top: b.y0, width: b.x1 - b.x0, height: b.y1 - b.y0, pointerEvents: "none", zIndex: 2, maxWidth: "none" }} aria-hidden />;
}
