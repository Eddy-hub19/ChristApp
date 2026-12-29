/** Воздух над морем: облака, их тени, чайки и тёплый свет по краям кадра. */
import { TAU, glow, makeCanvas, random } from "./iso";

export function cloudArt(seed: number): HTMLCanvasElement {
  const { cv, g } = makeCanvas(420, 220);
  const r = random(seed);
  // низ облака в тени, верх освещён
  for (let i = 0; i < 46; i++) {
    const x = 210 + (r() - 0.5) * 270;
    const y = 125 - (1 - Math.abs(x - 210) / 170) * r() * 55;
    glow(g, x, y + 14, 34 + r() * 36, "176,205,226", 0.34);
    glow(g, x - 6, y - 4, 26 + r() * 34, "255,252,244", 0.5);
  }
  return cv;
}

export function drawCloud(c: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, w: number, alpha: number) {
  if (alpha <= 0.01) return;
  c.globalAlpha = alpha;
  c.drawImage(img, x - w / 2, y - w * 0.26, w, w * 0.52);
  c.globalAlpha = 1;
}

/** Чайка: тело, два крыла с чёрными кончиками. `flap` -1..1. */
export function drawGull(c: CanvasRenderingContext2D, x: number, y: number, s: number, flap: number, dir: 1 | -1) {
  c.save();
  c.translate(x, y);
  c.scale(s * dir, s);
  const tip = -flap * 15;
  for (const [side, fill] of [[-1, "#cfdbe4"], [1, "#fdfdfa"]] as const) {
    const sx = side * 1.5;
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(3, -1);
    c.quadraticCurveTo(sx + side * 9, -9 + tip * 0.35, sx + side * 27, tip);
    c.quadraticCurveTo(sx + side * 11, -1 + tip * 0.3, -5, 2);
    c.fill();
    c.fillStyle = "#343b47";
    c.beginPath();
    c.moveTo(sx + side * 27, tip);
    c.lineTo(sx + side * 18, tip * 0.75 - 3.6);
    c.lineTo(sx + side * 18, tip * 0.7 + 0.8);
    c.closePath();
    c.fill();
  }
  c.fillStyle = "#fdfdfa";
  c.beginPath();
  c.ellipse(0, 1, 9, 3.6, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.arc(8, -1.5, 3, 0, TAU);
  c.fill();
  c.fillStyle = "#f2a42c";
  c.beginPath();
  c.moveTo(10.5, -2.4);
  c.lineTo(15, -0.8);
  c.lineTo(10.5, 0.2);
  c.fill();
  c.fillStyle = "#1d222b";
  c.fillRect(8.6, -2.8, 1.3, 1.3);
  c.restore();
}

/** Тёплый свет слева сверху и мягкая виньетка - в координатах экрана. */
export function drawGrade(c: CanvasRenderingContext2D, w: number, h: number) {
  const warm = c.createLinearGradient(0, 0, w * 0.7, h * 0.7);
  warm.addColorStop(0, "rgba(255,214,140,0.22)");
  warm.addColorStop(0.55, "rgba(255,214,140,0)");
  c.fillStyle = warm;
  c.fillRect(0, 0, w, h);
  const v = c.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.hypot(w, h) * 0.62);
  v.addColorStop(0, "rgba(8,24,48,0)");
  v.addColorStop(1, "rgba(8,24,48,0.46)");
  c.fillStyle = v;
  c.fillRect(0, 0, w, h);
}
