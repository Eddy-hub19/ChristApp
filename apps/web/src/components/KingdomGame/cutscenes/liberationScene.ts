/**
 * Катсцена освобождения (финал главы 15): три луча сходятся на кристалле, проклятие уходит тёмным дымом, Страж поднимает голову
 * свободным; вдали на миг проступает тень с короной - первый знак того, кто за этим стоял.
 */
import { drawWardenGuardian } from "../kingdomWardenBoss";
import { drawSheep } from "../tutorial/intro/cinematic/crew";
import { clamp01, glow, smooth, TAU } from "../tutorial/intro/cinematic/iso";
import { fade, waves } from "./seaScenes";

export const LIBERATION_S = 14;

type C = CanvasRenderingContext2D;
const blend = (a: readonly number[], b: readonly number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`;

/** Тень с короной: только силуэт и два глаза. */
function shadowKing(c: C, x: number, y: number, u: number, a: number) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha = a;
  c.fillStyle = "#140a22";
  c.beginPath();
  c.moveTo(x - 90 * u, y + 110 * u);
  c.quadraticCurveTo(x - 60 * u, y - 10 * u, x - 34 * u, y - 30 * u);
  c.lineTo(x - 44 * u, y - 96 * u);
  c.lineTo(x - 18 * u, y - 66 * u);
  c.lineTo(x, y - 110 * u);
  c.lineTo(x + 18 * u, y - 66 * u);
  c.lineTo(x + 44 * u, y - 96 * u);
  c.lineTo(x + 34 * u, y - 30 * u);
  c.quadraticCurveTo(x + 60 * u, y - 10 * u, x + 90 * u, y + 110 * u);
  c.fill();
  c.fillStyle = "#d070ff";
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + s * 14 * u, y - 36 * u, 7 * u, 3 * u, s * 0.3, 0, TAU);
    c.fill();
  }
  c.restore();
}

export function drawLiberationScene(c: C, w: number, h: number, t: number, calm: number, skins: readonly number[], dpr: number) {
  const u = Math.min(w / 720, h / 520);
  const time = t * calm;
  const beams = smooth(1, 3.5, t);
  const free = smooth(4, 7, t);
  const floor = h * 0.74;

  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, blend([8, 18, 18], [120, 190, 220], free));
  bg.addColorStop(1, blend([16, 40, 38], [255, 224, 170], free));
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  shadowKing(c, w * 0.8, h * 0.3, u, smooth(8.4, 9.6, t) * (1 - smooth(10.8, 12, t)) * 0.85);
  // колонны зала
  for (const k of [0.06, 0.22, 0.78, 0.94]) {
    c.fillStyle = blend([34, 48, 42], [168, 172, 140], free);
    c.fillRect(w * k - 20 * u, floor - 280 * u, 40 * u, 280 * u);
    c.fillRect(w * k - 28 * u, floor - 296 * u, 56 * u, 18 * u);
  }
  c.fillStyle = blend([40, 58, 50], [186, 188, 146], free);
  c.fillRect(0, floor, w, h - floor);
  // вода уходит из зала
  const level = floor + 10 * u + free * 90 * u;
  waves(c, w, level, h, 3 * u, time, `rgba(70,160,180,${0.55 * (1 - free * 0.7)})`);

  const gx = w * 0.5;
  const gs = u * 1.5;
  const rise = smooth(6, 8, t);
  drawWardenGuardian(c, gx, floor + 14 * u, gs, time * 1000, { phase: t < 5 ? 3 : 0, free: t >= 5, weak: t >= 2 && t < 7.6 });

  // три луча в кристалл
  if (beams > 0 && free < 1) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const ky = floor + 14 * u - 76 * gs + 20 * gs;
    for (const [sx, sy] of [[0, h * 0.15], [w, h * 0.2], [w * 0.5, 0]] as const) {
      c.strokeStyle = `rgba(255,232,150,${0.55 * beams * (1 - free)})`;
      c.lineWidth = (6 + 4 * Math.sin(time * 6)) * u;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + (gx - sx) * beams, sy + (ky - sy) * beams);
      c.stroke();
    }
    c.restore();
  }
  glow(c, gx, floor - 90 * u, 260 * u, "255,240,190", Math.max(0, 1 - Math.abs(t - 5) / 1.6));
  // проклятие уходит тёмным дымом вверх
  for (let i = 0; i < 22; i++) {
    const life = clamp01((t - 4.4 - (i % 6) * 0.18) / 3.2);
    if (life <= 0 || life >= 1) continue;
    const x = gx + Math.sin(i * 2.3 + time * 2) * (30 + life * 90) * u;
    glow(c, x + life * w * 0.28, floor - 100 * u - life * h * 0.5, (22 + (i % 3) * 8) * u, "90,40,130", 0.75 * (1 - life));
  }

  skins.slice(0, 2).forEach((skin, i) => {
    const joy = clamp01((t - 11.6) * 1.5);
    const hop = Math.abs(Math.sin(time * 5 + i * 1.4)) * 10 * u * joy;
    drawSheep(c, skin, w * (i ? 0.68 : 0.32), floor + 46 * u, 28 * u, i ? 2.7 : 0.4, { hop, time: time + i, wow: smooth(8.6, 9.2, t) * (1 - smooth(10.8, 11.4, t)), dpr, index: i });
  });
  c.fillStyle = "#fff3b0";
  for (let i = 0; i < 26; i++) {
    const life = (time * 0.12 + i * 0.137) % 1;
    c.globalAlpha = rise * (1 - life);
    c.beginPath();
    c.arc(((i * 0.618) % 1) * w, floor + 40 * u - life * h * 0.55, 2.4 * u, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  fade(c, w, h, 1 - smooth(0, 0.6, t));
}
