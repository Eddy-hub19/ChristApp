"use client";

import { useEffect, useRef } from "react";
import SkinPreview from "../FlockMiniGame/FlockSkinPreview";
import { drawCreatureCached } from "../FlockMiniGame/flockSprites";
import { drawVipSheep, OCEAN_COSTUMES, VIP_COSTUMES } from "./kingdomCostumes";
import { drawPirateOutfit, PIRATE_SKINS } from "./kingdomPirates";

export const isVipSkin = (id: number) => VIP_COSTUMES.has(id);

/** Телосложение: множитель размера овечки (чисто внешний вид). */
export const BODY_SCALE: readonly number[] = [1, 0.88, 1.14];

export function drawKingdomSheep(c: CanvasRenderingContext2D, skin: number, r: number, ang: number, phase: number, wobble: number, dpr: number, time: number) {
  const pirate = PIRATE_SKINS.get(skin);
  if (pirate) {
    drawCreatureCached(c, 0, 0, 0, r, ang, phase, wobble, 1, dpr, time);
    drawPirateOutfit(c, pirate, r, ang, phase, wobble);
    return;
  }
  const costume = VIP_COSTUMES.get(skin) ?? OCEAN_COSTUMES.get(skin);
  if (costume) drawVipSheep(c, costume, r, ang, phase, wobble);
  else drawCreatureCached(c, skin, 0, 0, r, ang, phase, wobble, 1, dpr, time);
}

export default function KingdomSkinPreview({ skinId, size = 56 }: { skinId: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const vip = isVipSkin(skinId) || OCEAN_COSTUMES.has(skinId) || PIRATE_SKINS.has(skinId);
  useEffect(() => {
    if (!vip) return;
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, (size * dpr) / 2, (size * dpr) / 2);
    drawKingdomSheep(ctx, skinId, size * 0.4, -0.52, 0, 0, dpr, 0);
  }, [vip, skinId, size]);
  if (!vip) return <SkinPreview skinId={skinId} size={size} />;
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden />;
}
