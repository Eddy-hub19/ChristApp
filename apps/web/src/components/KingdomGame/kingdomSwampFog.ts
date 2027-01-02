/**
 * Движущийся туман болот поверх сцены: мягкие клубы из одной заранее нарисованной кисти (дёшево и на телефоне), вокруг овечек
 * всегда прозрачнее - видно, куда идёшь.
 */
let puff: HTMLCanvasElement | null = null;

function brush(): HTMLCanvasElement {
  if (puff) return puff;
  const cv = (puff = document.createElement("canvas"));
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, "rgba(196,214,200,0.9)");
  grd.addColorStop(0.55, "rgba(196,214,200,0.4)");
  grd.addColorStop(1, "rgba(196,214,200,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return cv;
}

/** `density` 0..1; `eyes` - экранные точки овечек. */
export function drawFog(c: CanvasRenderingContext2D, W: number, H: number, now: number, density: number, eyes: readonly { X: number; Y: number }[], z: number) {
  if (density <= 0) return;
  const tex = brush();
  const n = W < 700 ? 11 : 20;
  const t = now / 1000;
  const alpha = c.globalAlpha;
  for (let i = 0; i < n; i++) {
    const r = (110 + ((i * 53) % 90)) * z * (W < 700 ? 1.15 : 1);
    const span = W + r * 2;
    const x = ((((i * 0.618) % 1) * span + t * (10 + (i % 5) * 6) * (i % 2 ? 1 : -1)) % span + span) % span - r;
    const y = ((i * 0.381 + 0.07) % 1) * H + Math.sin(t * 0.3 + i) * 24 * z;
    let near = 1;
    for (const e of eyes) near = Math.min(near, Math.max(0, (Math.hypot(e.X - x, e.Y - y) - 70 * z) / (r + 60 * z)));
    const a = density * (0.16 + 0.5 * near);
    if (a < 0.03) continue;
    c.globalAlpha = a;
    c.drawImage(tex, x - r, y - r * 0.6, r * 2, r * 1.2);
  }
  c.globalAlpha = alpha;
}
