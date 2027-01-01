/**
 * Граница больших глав 9 и 10 на карте кампании: полузатопленные древние врата в проливе между куриным королевством и древним островом.
 * Только вид карты: в игровом мире их нет. Морской маршрут проходит между столбами.
 */
import { ISO_X, ISO_Y } from "../kingdomMap";

/** Показываем с этой подглавы (глава 9 достигнута): раньше это было бы подсказкой о будущем. */
export const THRESHOLD_FROM = 28;
const X = 4320;
const POSTS = [
  { y: 1565, h: 62, broken: false },
  { y: 1795, h: 44, broken: true },
] as const;

type Item = { y: number; draw: () => void };

export function collectThreshold(items: Item[], c: CanvasRenderingContext2D, cam: { x: number; y: number; z: number }, t: number, viewW: number, viewH: number) {
  const z = cam.z;
  for (const post of POSTS) {
    const sx = (X - post.y) * ISO_X * z + cam.x;
    const sy = (X + post.y) * ISO_Y * z + cam.y;
    if (sx < -60 * z || sx > viewW + 60 * z || sy < -20 * z || sy > viewH + 100 * z) continue;
    items.push({ y: (X + post.y) * ISO_Y, draw: () => column(c, sx, sy, z, post.h, post.broken, t + post.y) });
  }
}

function column(c: CanvasRenderingContext2D, x: number, y: number, z: number, h: number, broken: boolean, t: number) {
  const w = 11 * z;
  const top = y - h * z;
  c.save();
  // круги на воде у основания
  c.strokeStyle = "rgba(230,248,255,0.55)";
  c.lineWidth = Math.max(1, 1.4 * z);
  for (let i = 0; i < 2; i++) {
    const k = (t * 0.35 + i / 2) % 1;
    c.globalAlpha = 1 - k;
    c.beginPath();
    c.ellipse(x, y, w * (1.4 + k * 1.6), w * (0.6 + k * 0.7), 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.globalAlpha = 1;
  // ствол: освещённая и теневая грани
  c.fillStyle = "#8f9d96";
  c.fillRect(x - w, top, w, h * z);
  c.fillStyle = "#65746f";
  c.fillRect(x, top, w, h * z);
  c.fillStyle = "#aab8af";
  c.beginPath();
  if (broken) {
    c.moveTo(x - w, top);
    c.lineTo(x - w * 0.3, top - 9 * z);
    c.lineTo(x + w * 0.1, top - 2 * z);
    c.lineTo(x + w, top - 11 * z);
    c.lineTo(x + w, top);
  } else {
    c.rect(x - w * 1.35, top - 7 * z, w * 2.7, 7 * z);
  }
  c.closePath();
  c.fill();
  // мох у ватерлинии
  c.fillStyle = "rgba(95,138,98,0.85)";
  c.beginPath();
  c.ellipse(x, y - 2 * z, w * 1.15, 4 * z, 0, 0, Math.PI * 2);
  c.fill();
  // руна мерцает, как на камнях древнего острова
  const glow = 0.55 + 0.35 * Math.sin(t * 2);
  const ry = y - h * 0.58 * z;
  const g = c.createRadialGradient(x, ry, 0, x, ry, 18 * z);
  g.addColorStop(0, `rgba(110,235,225,${0.5 * glow})`);
  g.addColorStop(1, "rgba(110,235,225,0)");
  c.fillStyle = g;
  c.fillRect(x - 18 * z, ry - 18 * z, 36 * z, 36 * z);
  c.strokeStyle = `rgba(190,255,245,${glow})`;
  c.lineWidth = Math.max(1, 1.8 * z);
  c.beginPath();
  c.arc(x, ry, 4.5 * z, 0, Math.PI * 2);
  c.moveTo(x, ry - 8 * z);
  c.lineTo(x, ry + 8 * z);
  c.stroke();
  c.restore();
}
