/** Северное сияние: волнистые ленты в маленьком холсте (растягиваются на кадр) и блики на открытой воде. */
import { TERRITORIES, inWater } from "../kingdomMap";
import { AURORA_MS } from "./fairConfig";

const SCALE = 5;
const REDRAW_MS = 70;
const BANDS = [
  { rgb: "80,255,170", y: 0.12, amp: 0.05, len: 0.9, speed: 1 / 5200, tall: 0.3 },
  { rgb: "70,200,255", y: 0.2, amp: 0.07, len: 1.4, speed: -1 / 6800, tall: 0.26 },
  { rgb: "170,110,255", y: 0.07, amp: 0.04, len: 2.1, speed: 1 / 8300, tall: 0.2 },
];
const AUTO = "kingdom.winter.aurora";

/** Местная настройка графики. */
export function auroraOn() {
  try {
    return localStorage.getItem(AUTO) !== "0";
  } catch {
    return true;
  }
}
export const saveAurora = (on: boolean) => {
  try {
    localStorage.setItem(AUTO, on ? "1" : "0");
  } catch { /* storage unavailable */ }
};

/** Яркость 0..1: мягкое появление и исчезновение по 25 с. */
export function auroraPower(start: number, clock: number) {
  if (!start) return 0;
  const age = clock - start;
  return Math.max(0, Math.min(1, age / 25_000, (AURORA_MS - age) / 25_000));
}

type Proj = (x: number, y: number) => { X: number; Y: number };

export class Aurora {
  private cv: HTMLCanvasElement | null = null;
  private drawnAt = 0;
  private fades: CanvasGradient[] = [];
  private water: [number, number][] | null = null;
  private waterChapter = -1;
  private glints: HTMLCanvasElement[] = [];

  free() {
    if (this.cv) this.cv.width = this.cv.height = 0;
    this.cv = null;
    this.water = null;
    this.glints = [];
  }

  private paint(w: number, h: number, now: number) {
    if (!this.cv || this.cv.width !== w || this.cv.height !== h) {
      const cv = (this.cv ??= document.createElement("canvas"));
      cv.width = w;
      cv.height = h;
      const g = cv.getContext("2d")!;
      this.fades = BANDS.map((b) => {
        const f = g.createLinearGradient(0, -b.tall * h, 0, 0);
        f.addColorStop(0, `rgba(${b.rgb},0)`);
        f.addColorStop(0.7, `rgba(${b.rgb},0.55)`);
        f.addColorStop(1, `rgba(${b.rgb},0)`);
        return f;
      });
    }
    const g = this.cv.getContext("2d")!;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    const step = Math.max(2, Math.round(w / 90));
    BANDS.forEach((b, i) => {
      const t = now * b.speed;
      g.fillStyle = this.fades[i];
      for (let x = 0; x < w; x += step) {
        const u = x / w;
        const y = (b.y + b.amp * Math.sin(u * b.len * 6.3 + t * 3) + b.amp * 0.6 * Math.sin(u * 13 + t * 5 + i)) * h + b.tall * h * 0.5;
        // столбики разной высоты и яркости дают складки «занавеса»
        g.globalAlpha = 0.55 + 0.45 * Math.sin(u * 27 + t * 9 + i * 2);
        g.setTransform(1, 0, 0, 1, x, y);
        g.fillRect(0, -b.tall * h, step, b.tall * h);
      }
    });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number, k: number, now: number) {
    if (now - this.drawnAt > REDRAW_MS || !this.cv) {
      this.drawnAt = now;
      this.paint(Math.max(64, Math.round(W / SCALE)), Math.max(48, Math.round(H / SCALE)), now);
    }
    c.save();
    c.fillStyle = `rgba(60,220,170,${(0.05 * k).toFixed(3)})`;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "screen";
    c.globalAlpha = 0.6 * k;
    c.drawImage(this.cv!, 0, 0, W, H);
    c.restore();
  }

  /** Отражение на воде: редкие мягкие штрихи вокруг открытых островов. */
  reflect(c: CanvasRenderingContext2D, pt: Proj, z: number, W: number, H: number, k: number, now: number, chapter: number) {
    if (!this.water || this.waterChapter !== chapter) {
      this.waterChapter = chapter;
      this.water = [];
      for (const t of TERRITORIES) {
        if (t.chapter > chapter) continue;
        const r = t.rect;
        for (let x = r.x0 - 200; x <= r.x1 + 200; x += 110)
          for (let y = r.y0 - 200; y <= r.y1 + 200; y += 110) {
            const px = x + ((x * 7 + y * 13) % 60);
            const py = y + ((x * 11 + y * 3) % 60);
            if (inWater(chapter, px, py)) this.water.push([px, py]);
          }
      }
    }
    if (!this.glints.length) this.glints = BANDS.map((b) => glint(b.rgb));
    c.save();
    c.globalCompositeOperation = "screen";
    this.water.forEach(([x, y], i) => {
      const p = pt(x, y);
      if (p.X < -60 || p.Y < -30 || p.X > W + 60 || p.Y > H + 30) return;
      const wave = 0.5 + 0.5 * Math.sin(now / 1400 + i * 1.7);
      c.globalAlpha = k * (0.25 + 0.45 * wave);
      const w = (70 + 30 * wave) * z;
      c.drawImage(this.glints[i % 3], p.X - w / 2, p.Y - 7 * z, w, 14 * z);
    });
    c.restore();
  }
}

function glint(rgb: string) {
  const cv = document.createElement("canvas");
  cv.width = 64;
  cv.height = 16;
  const g = cv.getContext("2d")!;
  g.setTransform(1, 0, 0, 0.25, 0, 0);
  const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, `rgba(${rgb},0.8)`);
  f.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = f;
  g.fillRect(0, 0, 64, 64);
  return cv;
}
