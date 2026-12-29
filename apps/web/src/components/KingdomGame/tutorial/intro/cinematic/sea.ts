/** Море: глубина, два слоя волн с параллаксом и солнечные блики. Всё привязано к миру, не к экрану. */
import { KY, glow, hash, makeCanvas, random } from "./iso";

const TILE = 512;

/** Повторяющаяся плитка: каждый мазок дублируется через край, чтобы не было швов. */
function tile(seed: number, paint: (g: CanvasRenderingContext2D, x: number, y: number, r: () => number) => void, count: number) {
  const { cv, g } = makeCanvas(TILE, TILE);
  const r = random(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * TILE, y = r() * TILE;
    const state = Math.floor(r() * 1e9);
    for (const dx of [-TILE, 0, TILE]) for (const dy of [-TILE, 0, TILE]) paint(g, x + dx, y + dy, random(state));
  }
  return cv;
}

export interface SeaArt {
  depth: HTMLCanvasElement;
  swell: HTMLCanvasElement;
  ripple: HTMLCanvasElement;
}

export function seaArt(): SeaArt {
  return {
    depth: tile(3, (g, x, y, r) => {
      const dark = r() < 0.55;
      glow(g, x, y, 50 + r() * 110, dark ? "6,52,96" : "64,196,196", dark ? 0.3 : 0.2);
    }, 46),
    swell: tile(11, (g, x, y, r) => {
      const w = 34 + r() * 46;
      g.lineCap = "round";
      // тень под гребнем и светлая кромка над ней
      for (const [dy, width, color] of [[7, 9, "rgba(4,58,104,0.20)"], [0, 3.2, "rgba(190,240,246,0.30)"]] as const) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(x - w, y + dy + 6);
        g.quadraticCurveTo(x - w * 0.35, y + dy - 9, x, y + dy);
        g.quadraticCurveTo(x + w * 0.35, y + dy + 5, x + w, y + dy - 3);
        g.stroke();
      }
    }, 34),
    ripple: tile(23, (g, x, y, r) => {
      const w = 5 + r() * 13;
      g.lineCap = "round";
      g.lineWidth = 1 + r() * 1.6;
      g.strokeStyle = r() < 0.62 ? `rgba(215,250,252,${0.16 + r() * 0.22})` : "rgba(3,50,92,0.22)";
      g.beginPath();
      g.moveTo(x - w, y);
      g.quadraticCurveTo(x, y - 3.5, x + w, y);
      g.stroke();
    }, 190),
  };
}

export interface View {
  /** Видимая область в спроецированных координатах мира. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  zoom: number;
}

function layer(c: CanvasRenderingContext2D, img: HTMLCanvasElement, v: View, scale: number, dx: number, dy: number, alpha: number) {
  const p = c.createPattern(img, "repeat");
  if (!p || alpha <= 0) return;
  p.setTransform(new DOMMatrix().translate(dx, dy).scale(scale, scale * KY));
  c.globalAlpha = alpha;
  c.fillStyle = p;
  c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  c.globalAlpha = 1;
}

export function drawSea(c: CanvasRenderingContext2D, art: SeaArt, v: View, time: number) {
  const g = c.createLinearGradient(0, v.y0, 0, v.y1);
  g.addColorStop(0, "#58b9c9");
  g.addColorStop(0.45, "#2487b2");
  g.addColorStop(1, "#12567f");
  c.fillStyle = g;
  c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  layer(c, art.depth, v, 3.2, time * 4, time * 2, 1);
  // при сильном отдалении мелкая рябь превращается в шум - гасим её
  const near = Math.min(1, v.zoom * 1.1);
  layer(c, art.swell, v, 1.25, time * -9, time * 6 + Math.sin(time * 0.9) * 5, 0.9);
  layer(c, art.swell, v, 2.7, time * 7 + 190, time * 3 + Math.sin(time * 0.6 + 2) * 9, 0.45);
  layer(c, art.ripple, v, 0.62, time * -16, time * 9 + Math.sin(time * 1.7) * 3, 0.85 * near);
  // солнечная дорожка
  const w = v.x1 - v.x0, h = v.y1 - v.y0;
  glow(c, v.x0 + w * 0.12, v.y0 + h * 0.06, Math.max(w, h) * 0.75, "255,236,178", 0.34);
}

/** Блики: каждый вспыхивает в своей клетке мира. */
export function drawGlints(c: CanvasRenderingContext2D, v: View, time: number) {
  const cell = Math.max(46, 34 / v.zoom);
  const w = v.x1 - v.x0, h = v.y1 - v.y0;
  c.fillStyle = "#fffbe6";
  for (let i = Math.floor(v.x0 / cell); i * cell < v.x1; i++) {
    for (let j = Math.floor(v.y0 / cell); j * cell < v.y1; j++) {
      const k = hash(i, j);
      const x = (i + hash(j, i)) * cell, y = (j + hash(i + 57, j + 13)) * cell;
      // ближе к солнцу (левый верх) бликов больше
      const sunny = 1 - Math.hypot((x - v.x0) / w - 0.12, (y - v.y0) / h - 0.1);
      if (k > 0.14 + Math.max(0, sunny) * 0.5) continue;
      const a = Math.max(0, Math.sin(time * (1.6 + k * 3) + k * 90)) ** 6;
      if (a < 0.05) continue;
      const s = (2.2 + k * 6) * a * Math.max(1, 0.7 / v.zoom);
      c.globalAlpha = a * 0.9;
      c.beginPath();
      c.moveTo(x - s * 2.4, y);
      c.quadraticCurveTo(x, y, x, y - s);
      c.quadraticCurveTo(x, y, x + s * 2.4, y);
      c.quadraticCurveTo(x, y, x, y + s);
      c.quadraticCurveTo(x, y, x - s * 2.4, y);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}
