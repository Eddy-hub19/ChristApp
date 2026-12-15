"use client";

import { useEffect, useRef } from "react";
import SkinPreview from "../FlockMiniGame/FlockSkinPreview";
import { drawCreature } from "../FlockMiniGame/flockRender";
import { skinOf } from "../FlockMiniGame/flockSkins";
import { drawCreatureCached } from "../FlockMiniGame/flockSprites";

/** VIP-скины королевства (вне нумерации «Отары»): «Паук-герой», «Ниндзя», «Герой-акробат». Дзеркало: VIP_SKINS на сервере. */
export const VIP_SKINS: readonly number[] = [100, 101, 102];
export const isVipSkin = (id: number) => id >= 100 && VIP_SKINS.includes(id);
/** Под VIP-костюмом - обычная белая овечка. */
const BASE_SKIN = 0;

/** Телосложение: множитель размера овечки (чисто внешний вид). */
export const BODY_SCALE: readonly number[] = [1, 0.88, 1.14];

const TAU = Math.PI * 2;

function ellipse(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
}

/** Костюм поверх овечки: рисуется в системе координат центра овечки, `ang` - куда смотрит голова. */
export function drawVipCostume(c: CanvasRenderingContext2D, id: number, r: number, ang: number) {
  c.save();
  // назад - плащ/хвост повязки (позади головы), затем голова в локальных осях: +x вперёд, +y вбок
  c.rotate(ang);
  const hx = r * 0.58;
  const hr = r * 0.44;
  if (id === 100) {
    // «Паук-герой»: красная маска с чёрной паутиной и белыми глазами, синий пояс, паучок на спине
    c.fillStyle = "#2547a8";
    ellipse(c, -r * 0.12, 0, r * 0.62, r * 0.82);
    c.globalAlpha = 0.9;
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = "#1a1a1a";
    ellipse(c, -r * 0.34, 0, r * 0.1, r * 0.1);
    c.fill();
    c.strokeStyle = "#1a1a1a";
    c.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      c.beginPath();
      c.moveTo(-r * 0.34, 0);
      c.lineTo(-r * 0.34 + Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
      c.stroke();
    }
    c.fillStyle = "#d62828";
    ellipse(c, hx, 0, hr, hr * 0.92);
    c.fill();
    c.strokeStyle = "rgba(20,20,20,0.75)";
    c.lineWidth = Math.max(1, r * 0.028);
    c.beginPath();
    c.moveTo(hx - hr, 0);
    c.lineTo(hx + hr, 0);
    c.moveTo(hx, -hr * 0.9);
    c.lineTo(hx, hr * 0.9);
    for (const k of [0.45, 0.8]) {
      c.moveTo(hx + hr * k * 0.2, -hr * k);
      c.quadraticCurveTo(hx + hr * k * 0.55, 0, hx + hr * k * 0.2, hr * k);
    }
    c.stroke();
    c.fillStyle = "#fff";
    c.strokeStyle = "#111";
    c.lineWidth = Math.max(1, r * 0.04);
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(hx + hr * 0.18, s * hr * 0.42, hr * 0.34, hr * 0.17, s * -0.5, 0, TAU);
      c.fill();
      c.stroke();
    }
  } else if (id === 101) {
    // «Ниндзя»: чёрный капюшон с прорезью для глаз, красная повязка с развевающимися концами, чёрная накидка
    c.fillStyle = "#1b1b24";
    ellipse(c, -r * 0.1, 0, r * 0.6, r * 0.8);
    c.globalAlpha = 0.9;
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = "#1b1b24";
    ellipse(c, hx, 0, hr, hr * 0.95);
    c.fill();
    c.fillStyle = "#f2c9a0";
    c.beginPath();
    c.roundRect(hx + hr * 0.05, -hr * 0.62, hr * 0.5, hr * 1.24, hr * 0.2);
    c.fill();
    c.fillStyle = "#111";
    for (const s of [-1, 1]) {
      ellipse(c, hx + hr * 0.3, s * hr * 0.28, hr * 0.09, hr * 0.13);
      c.fill();
    }
    c.fillStyle = "#c1121f";
    c.beginPath();
    c.roundRect(hx - hr * 0.35, -hr * 0.98, hr * 0.4, hr * 1.96, hr * 0.12);
    c.fill();
    c.strokeStyle = "#c1121f";
    c.lineWidth = Math.max(1.5, r * 0.07);
    c.lineCap = "round";
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(hx - hr * 0.35, s * hr * 0.55);
      c.quadraticCurveTo(hx - hr * 1.2, s * hr * 1.1, hx - hr * 1.9, s * hr * 0.6);
      c.stroke();
    }
  } else if (id === 102) {
    // «Герой-акробат»: синий капюшон с золотой звездой, золотая полумаска, красный плащ
    c.fillStyle = "#c1121f";
    c.beginPath();
    c.moveTo(-r * 0.1, -r * 0.7);
    c.quadraticCurveTo(-r * 1.15, 0, -r * 0.1, r * 0.7);
    c.closePath();
    c.fill();
    c.fillStyle = "#1d4ed8";
    ellipse(c, hx, 0, hr, hr * 0.95);
    c.fill();
    c.fillStyle = "#f5c518";
    c.beginPath();
    c.roundRect(hx + hr * 0.1, -hr * 0.7, hr * 0.5, hr * 1.4, hr * 0.2);
    c.fill();
    c.fillStyle = "#fff";
    for (const s of [-1, 1]) {
      ellipse(c, hx + hr * 0.36, s * hr * 0.3, hr * 0.1, hr * 0.14);
      c.fill();
    }
    c.fillStyle = "#f5c518";
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? hr * 0.12 : hr * 0.3;
      const a = (i / 10) * TAU - Math.PI / 2;
      c.lineTo(hx - hr * 0.3 + Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  }
  c.restore();
}

/** Рисует овечку-игрока: обычный скин через общий кеш «Отары», VIP - белая овечка + костюм. */
export function drawKingdomSheep(c: CanvasRenderingContext2D, skin: number, r: number, ang: number, phase: number, wobble: number, dpr: number, time: number) {
  if (!isVipSkin(skin)) {
    drawCreatureCached(c, skin, 0, 0, r, ang, phase, wobble, 1, dpr, time);
    return;
  }
  drawCreatureCached(c, BASE_SKIN, 0, 0, r, ang, phase, wobble, 1, dpr, time);
  drawVipCostume(c, skin, r, ang);
}

/** Превью скина: VIP-костюмы рисует сами, остальное - общий компонент «Отары». */
export default function KingdomSkinPreview({ skinId, size = 56 }: { skinId: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const vip = isVipSkin(skinId);
  useEffect(() => {
    if (!vip) return;
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const r = size * 0.34;
    ctx.save();
    ctx.translate(size / 2, size / 2 + 1);
    drawCreature(ctx, skinOf(BASE_SKIN), 0, 0, r, 0.5, 0, 0, 0);
    drawVipCostume(ctx, skinId, r, 0.5);
    ctx.restore();
  }, [vip, skinId, size]);
  if (!vip) return <SkinPreview skinId={skinId} size={size} />;
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden />;
}
