/**
 * Катсцена освобождения Левиафана и морского дара (финал главы 16): три раковины поют, чёрные цепи лопаются, Левиафан
 * поднимается и дарит каждой овечке пузырь света - под водой им больше не нужен воздух.
 */
import { drawLeviathan } from "../kingdomLeviathan";
import { drawSheep } from "../tutorial/intro/cinematic/crew";
import { clamp01, glow, smooth, TAU } from "../tutorial/intro/cinematic/iso";
import { fade } from "./seaScenes";

export const SONG_S = 15;

type C = CanvasRenderingContext2D;
const blend = (a: readonly number[], b: readonly number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`;

export function drawSongScene(c: C, w: number, h: number, t: number, calm: number, skins: readonly number[], dpr: number) {
  const u = Math.min(w / 720, h / 520);
  const time = t * calm;
  const free = smooth(5, 7.5, t);
  const gift = smooth(9, 11, t);
  const floor = h * 0.76;

  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, blend([4, 18, 32], [90, 190, 215], free));
  bg.addColorStop(1, blend([10, 34, 46], [40, 110, 140], free));
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  // башни Лазури и лучи сверху
  for (const [k, tall] of [[0.08, 230], [0.2, 320], [0.82, 300], [0.93, 220]] as const) {
    c.fillStyle = blend([16, 40, 54], [80, 150, 165], free);
    c.fillRect(w * k - 26 * u, floor - tall * u, 52 * u, tall * u);
    c.beginPath();
    c.ellipse(w * k, floor - tall * u, 26 * u, 22 * u, 0, Math.PI, 0);
    c.fill();
    c.fillStyle = `rgba(255,230,140,${0.15 + 0.7 * free})`;
    for (let i = 1; i < 4; i++) c.fillRect(w * k - 6 * u, floor - tall * u + i * 52 * u, 12 * u, 16 * u);
  }
  c.save();
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 5; i++) {
    const x = w * (0.15 + i * 0.18) + Math.sin(time * 0.6 + i) * 24 * u;
    c.fillStyle = `rgba(160,230,255,${0.03 + 0.07 * free})`;
    c.beginPath();
    c.moveTo(x - 14 * u, 0);
    c.lineTo(x + 14 * u, 0);
    c.lineTo(x + 80 * u, floor);
    c.lineTo(x + 10 * u, floor);
    c.fill();
  }
  c.restore();
  c.fillStyle = blend([24, 48, 54], [150, 170, 140], free);
  c.fillRect(0, floor, w, h - floor);

  const gx = w * 0.5;
  const lift = smooth(6.5, 9, t) * 34 * u;
  drawLeviathan(c, gx, floor - lift, u * 1.7, time * 1000, { phase: 0, weak: t < 5.4, free: t >= 5.4, chained: t < 5.4, cast: 0 });
  // песня: кольца звука идут от раковин к Левиафану
  for (let i = 0; i < 3; i++) {
    const at = 1 + i * 1.2;
    const life = clamp01((t - at) / 2.6);
    if (life <= 0 || life >= 1) continue;
    const sx = w * [0.5, 0.2, 0.8][i];
    const sy = floor + 50 * u;
    c.strokeStyle = `rgba(255,235,160,${1 - life})`;
    c.lineWidth = 3 * u;
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.arc(sx, sy, (20 + life * 220 + j * 16) * u, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
    }
  }
  // осколки цепей разлетаются
  const burst = clamp01((t - 5.2) / 1.8);
  if (burst > 0 && burst < 1) {
    c.strokeStyle = "#0b0d12";
    c.lineWidth = 4 * u;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const r = (40 + burst * 300) * u;
      c.beginPath();
      c.ellipse(gx + Math.cos(a) * r, floor - 110 * u + Math.sin(a) * r * 0.7 + burst * burst * 60 * u, 8 * u, 5 * u, a + burst * 6, 0, TAU);
      c.stroke();
    }
  }
  glow(c, gx, floor - 130 * u, 300 * u, "255,240,190", Math.max(0, 1 - Math.abs(t - 5.4) / 1.2));

  skins.slice(0, 2).forEach((skin, i) => {
    const x = w * (i ? 0.7 : 0.3);
    const y = floor + 50 * u;
    drawSheep(c, skin, x, y, 28 * u, i ? 2.7 : 0.4, { hop: Math.abs(Math.sin(time * 5 + i * 1.4)) * 10 * u * smooth(11.4, 12.2, t), time: time + i, wow: smooth(9, 9.6, t) * (1 - smooth(11.4, 12, t)), dpr, index: i });
    if (gift <= 0) return;
    // дар: жемчужина света летит от Левиафана и окутывает овечку пузырём
    const px = gx + (x - gx) * gift;
    const py = floor - 190 * u + (y - 10 * u - (floor - 190 * u)) * gift - Math.sin(gift * Math.PI) * 80 * u;
    glow(c, px, py, 40 * u, "200,245,255", 0.9);
    if (gift < 1) return;
    c.strokeStyle = "rgba(220,250,255,0.85)";
    c.lineWidth = 2.5 * u;
    c.beginPath();
    c.arc(x, y - 16 * u, (44 + Math.sin(time * 3 + i) * 2) * u, 0, TAU);
    c.stroke();
  });
  c.strokeStyle = "rgba(220,250,255,0.5)";
  c.lineWidth = 1.5 * u;
  for (let i = 0; i < 24; i++) {
    const life = (time * 0.1 + i * 0.137) % 1;
    c.beginPath();
    c.arc(((i * 0.618) % 1) * w, h - life * h, (2 + (i % 3) * 1.6) * u, 0, TAU);
    c.stroke();
  }
  fade(c, w, h, 1 - smooth(0, 0.6, t));
}
