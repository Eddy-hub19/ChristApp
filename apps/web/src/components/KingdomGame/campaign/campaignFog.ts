/**
 * Туман войны. Не рисуется прямоугольниками территорий: все закрытые острова одним проходом превращаются в мягкую маску низкого
 * разрешения (облачные пятна по площади острова), которая растягивается на весь мир с сглаживанием. Границы получаются естественными.
 * Маска перерисовывается только когда меняется раскрытие (рассеивание тумана при прохождении главы), дрейф облаков - отдельно и дёшево.
 */
import { TERRITORIES } from "../kingdomMap";
import { iso, WORLD_BOUNDS, type Pt } from "./campaignConfig";

/** Мировых единиц карты в одном пикселе маски. */
const CELL = 14;
const TWO_PI = Math.PI * 2;

/** Детерминированные пятна острова: центры в игровых координатах и радиусы. */
export interface Puff {
  gx: number;
  gy: number;
  /** Радиус в игровых единицах. */
  r: number;
  ph: number;
}

const puffCache = new Map<number, Puff[]>();
export function puffsOf(territory: number): Puff[] {
  let v = puffCache.get(territory);
  if (v) return v;
  const R = TERRITORIES[territory].rect;
  let s = territory * 7919 + 17;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const w = R.x1 - R.x0;
  const h = R.y1 - R.y0;
  const out: Puff[] = [];
  const nx = Math.max(3, Math.round(w / 150));
  const ny = Math.max(3, Math.round(h / 150));
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= ny; j++) {
      out.push({ gx: R.x0 + (w * (i + (rnd() - 0.5) * 0.7)) / nx, gy: R.y0 + (h * (j + (rnd() - 0.5) * 0.7)) / ny, r: 170 + rnd() * 120, ph: rnd() * TWO_PI });
    }
  }
  puffCache.set(territory, (v = out));
  return v;
}

export class FogField {
  private cv: HTMLCanvasElement | null = null;
  private lastKey = "";
  private blob: HTMLCanvasElement | null = null;

  private blobTex(): HTMLCanvasElement {
    if (this.blob) return this.blob;
    const b = (this.blob = document.createElement("canvas"));
    b.width = b.height = 64;
    const g = b.getContext("2d")!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.55, "rgba(255,255,255,0.7)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return b;
  }

  /** Перерисовывает маску, если изменилось раскрытие какого-либо острова. `rev` - раскрытие 0..1 по острову. */
  update(rev: ReadonlyMap<number, number>) {
    let key = "";
    for (const t of TERRITORIES) key += `${Math.round((rev.get(t.id) ?? 0) * 100)},`;
    if (key === this.lastKey && this.cv) return;
    this.lastKey = key;
    const w = Math.ceil((WORLD_BOUNDS.x1 - WORLD_BOUNDS.x0) / CELL);
    const h = Math.ceil((WORLD_BOUNDS.y1 - WORLD_BOUNDS.y0) / CELL);
    if (!this.cv) {
      this.cv = document.createElement("canvas");
      this.cv.width = w;
      this.cv.height = h;
    }
    const g = this.cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    const blob = this.blobTex();
    for (const t of TERRITORIES) {
      const r = rev.get(t.id) ?? 0;
      if (r >= 0.999) continue;
      const fog = 1 - r;
      // при раскрытии пятна расходятся и тают
      const spread = 1 + r * 0.9;
      const R = TERRITORIES[t.id].rect;
      const cx = (R.x0 + R.x1) / 2;
      const cy = (R.y0 + R.y1) / 2;
      g.globalAlpha = Math.min(1, fog * 1.15) * 0.82;
      for (const p of puffsOf(t.id)) {
        const q = iso(cx + (p.gx - cx) * spread, cy + (p.gy - cy) * spread);
        const rx = (p.r * 1.25 * 0.8 + p.r * 0.5 * 0.8) / CELL;
        const ry = rx * 0.62;
        const x = (q.x - WORLD_BOUNDS.x0) / CELL;
        const y = (q.y - WORLD_BOUNDS.y0) / CELL;
        g.drawImage(blob, x - rx, y - ry, rx * 2, ry * 2);
      }
    }
    g.globalAlpha = 1;
    // окраска: холодный сине-серый туман (белая маска -> цвет через source-in)
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#6a809f";
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
  }

  /** Рисует маску в экранных координатах (одно изображение на весь мир, сглаживание даёт мягкие края). */
  draw(c: CanvasRenderingContext2D, cam: { x: number; y: number; z: number }) {
    if (!this.cv) return;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(this.cv, WORLD_BOUNDS.x0 * cam.z + cam.x, WORLD_BOUNDS.y0 * cam.z + cam.y, this.cv.width * CELL * cam.z, this.cv.height * CELL * cam.z);
  }

  /** Центр острова на карте (для облаков-дрейфа). */
  static center(territory: number): Pt {
    const R = TERRITORIES[territory].rect;
    return iso((R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2);
  }

  dispose() {
    if (this.cv) this.cv.width = this.cv.height = 0;
    if (this.blob) this.blob.width = this.blob.height = 0;
    this.cv = this.blob = null;
    this.lastKey = "";
  }
}
