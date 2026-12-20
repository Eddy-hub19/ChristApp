/** Туман войны: рисуется один раз на маленьком Canvas (0.3 масштаба) и растягивается CSS, поэтому края мягкие, а цикла отрисовки нет. */
import { TERRITORIES, TILE, type Rect } from "./campaignConfig";
import { territoryRevealed } from "./campaignProgress";

export const FOG_SCALE = 0.3;
export const FOG_FEATHER = 44;

export interface FogHole {
  rect: Rect;
  /** 0..1: доля раскрытия (анимация рассеивания). */
  amount: number;
}

/** Территории, которые раскрыты при данной текущей главе, с долей раскрытия. */
export function fogHoles(current: number, amounts: Readonly<Record<string, number>> = {}): FogHole[] {
  return TERRITORIES.filter((t) => territoryRevealed(t.chapter, current)).map((t) => ({
    rect: { x0: t.col * TILE.w - FOG_FEATHER * 0.4, y0: t.row * TILE.h - FOG_FEATHER * 0.4, x1: (t.col + 1) * TILE.w + FOG_FEATHER * 0.4, y1: (t.row + 1) * TILE.h + FOG_FEATHER * 0.4 },
    amount: amounts[t.id] ?? 1,
  }));
}

/** Детерминированный «шум» для облаков: одинаков между запусками. */
const rnd = (seed: number) => {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function drawFog(ctx: CanvasRenderingContext2D, bounds: Rect, holes: readonly FogHole[], lockedRects: readonly Rect[]) {
  const s = FOG_SCALE;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(16,30,62,0.80)");
  g.addColorStop(1, "rgba(10,18,40,0.86)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // облака над закрытыми территориями (под вырезом, поэтому в открытых областях их не остаётся)
  lockedRects.forEach((r, i) => {
    for (let k = 0; k < 4; k++) {
      const a = rnd(i * 17 + k * 3 + 1);
      const b = rnd(i * 31 + k * 5 + 2);
      const cx = (r.x0 + (r.x1 - r.x0) * (0.12 + 0.76 * a) - bounds.x0) * s;
      const cy = (r.y0 + (r.y1 - r.y0) * (0.12 + 0.76 * b) - bounds.y0) * s;
      const rad = (70 + 60 * rnd(i * 7 + k)) * s;
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      rg.addColorStop(0, "rgba(190,205,235,0.32)");
      rg.addColorStop(1, "rgba(190,205,235,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad * 1.5, rad, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // вырезы: прямоугольник рисуется за краем холста, тень (blur) попадает внутрь, получается мягкий край
  ctx.globalCompositeOperation = "destination-out";
  const OFF = 20000;
  for (const hole of holes) {
    if (hole.amount <= 0) continue;
    const r = hole.rect;
    const inset = (1 - hole.amount) * 0.5 * Math.min(r.x1 - r.x0, r.y1 - r.y0);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,1)";
    ctx.shadowBlur = FOG_FEATHER * s;
    ctx.shadowOffsetX = OFF;
    ctx.fillStyle = "#000";
    ctx.globalAlpha = Math.min(1, hole.amount * 1.4);
    ctx.fillRect((r.x0 + inset - bounds.x0) * s - OFF, (r.y0 + inset - bounds.y0) * s, (r.x1 - r.x0 - inset * 2) * s, (r.y1 - r.y0 - inset * 2) * s);
    ctx.restore();
  }
  ctx.globalCompositeOperation = "source-over";
}
