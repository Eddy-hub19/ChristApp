/**
 * Катсцена очищения топей (финал главы 14): башня зажигает фонарь, туман уходит, вода светлеет, раскрываются кувшинки,
 * жабы выходят из хижин к овечкам. Только рисунок.
 */
import { drawToad } from "../kingdomSwampVillage";
import { drawSheep } from "../tutorial/intro/cinematic/crew";
import { clamp01, glow, smooth, TAU } from "../tutorial/intro/cinematic/iso";
import { fade, waves } from "./seaScenes";

export const PURIFY_S = 13;

type C = CanvasRenderingContext2D;
const blend = (a: readonly number[], b: readonly number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`;

function tree(c: C, x: number, y: number, u: number, life: number, sway: number) {
  c.strokeStyle = blend([36, 30, 24], [106, 74, 44], life);
  c.lineCap = "round";
  c.lineWidth = 11 * u;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + 10 * u, y - 70 * u, x - 4 * u + sway, y - 130 * u);
  c.moveTo(x + 2 * u, y - 70 * u);
  c.lineTo(x + 46 * u, y - 112 * u);
  c.moveTo(x - 2 * u, y - 90 * u);
  c.lineTo(x - 44 * u, y - 128 * u);
  c.stroke();
  if (life <= 0) return;
  for (const [dx, dy, r] of [[-44, -138, 34], [46, -122, 32], [-2, -158, 44]] as const) {
    c.fillStyle = "#57a44c";
    c.beginPath();
    c.arc(x + dx * u + sway, y + dy * u, r * u * life, 0, TAU);
    c.fill();
  }
}

export function drawPurifyScene(c: C, w: number, h: number, t: number, calm: number, skins: readonly number[], dpr: number) {
  const u = Math.min(w / 720, h / 520);
  const time = t * calm;
  const beam = smooth(1, 3, t);
  const clear = smooth(3, 8, t);
  const bloom = smooth(6, 9, t);
  const horizon = h * 0.46;

  const sky = c.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, blend([12, 22, 22], [92, 180, 226], clear));
  sky.addColorStop(1, blend([44, 62, 50], [255, 226, 180], clear));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, horizon);
  glow(c, w * 0.18, h * 0.16, 130 * u, "255,232,160", 0.85 * clear);
  // дальний берег
  c.fillStyle = blend([20, 34, 26], [86, 150, 92], clear);
  c.beginPath();
  c.moveTo(0, horizon);
  for (let i = 0; i <= 12; i++) c.lineTo((i / 12) * w, horizon - (26 + ((i * 37) % 40)) * u);
  c.lineTo(w, horizon);
  c.fill();

  const water = c.createLinearGradient(0, horizon, 0, h);
  water.addColorStop(0, blend([28, 48, 34], [120, 206, 214], clear));
  water.addColorStop(1, blend([10, 20, 14], [36, 116, 140], clear));
  c.fillStyle = water;
  c.fillRect(0, horizon, w, h - horizon);
  waves(c, w, horizon + 40 * u, horizon + 46 * u, 2 * u, time * 0.6, `rgba(220,250,255,${0.08 + 0.3 * clear})`);

  // башня с фонарём и лучами
  const tx = w * 0.7;
  const top = horizon - 190 * u;
  c.fillStyle = blend([40, 52, 46], [140, 156, 146], clear);
  c.fillRect(tx - 28 * u, top, 56 * u, 200 * u);
  c.fillStyle = "#2f3b32";
  c.beginPath();
  c.moveTo(tx - 40 * u, top - 22 * u);
  c.lineTo(tx, top - 62 * u);
  c.lineTo(tx + 40 * u, top - 22 * u);
  c.fill();
  c.fillStyle = blend([30, 40, 34], [255, 242, 176], beam);
  c.beginPath();
  c.arc(tx, top - 8 * u, 16 * u, 0, TAU);
  c.fill();
  if (beam > 0) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const len = w * 1.2 * beam;
    for (let i = 0; i < 4; i++) {
      const a = time * 0.35 + (i * TAU) / 4;
      c.fillStyle = `rgba(255,234,150,${0.16 * beam * (1 - clear * 0.6)})`;
      c.beginPath();
      c.moveTo(tx, top - 8 * u);
      c.lineTo(tx + Math.cos(a - 0.09) * len, top - 8 * u + Math.sin(a - 0.09) * len * 0.5);
      c.lineTo(tx + Math.cos(a + 0.09) * len, top - 8 * u + Math.sin(a + 0.09) * len * 0.5);
      c.fill();
    }
    c.restore();
    glow(c, tx, top - 8 * u, 90 * u, "255,240,170", 0.8 * beam);
  }

  tree(c, w * 0.08, horizon + 60 * u, u, bloom, Math.sin(time) * 3 * u);
  tree(c, w * 0.93, horizon + 40 * u, u * 0.8, bloom, Math.sin(time + 2) * 3 * u);

  // кувшинки
  for (let i = 0; i < 16; i++) {
    const x = ((i * 0.618 + 0.05) % 1) * w;
    const y = horizon + 36 * u + ((i * 0.381) % 1) * (h - horizon - 60 * u);
    const k = clamp01(bloom * 2 - (i % 8) * 0.12);
    if (k <= 0) continue;
    c.fillStyle = "#4f9a46";
    c.beginPath();
    c.ellipse(x, y, 24 * u * k, 9 * u * k, 0, 0.3, TAU);
    c.lineTo(x, y);
    c.fill();
    if (i % 2) continue;
    c.fillStyle = "#ffd3e4";
    for (let j = 0; j < 5; j++) {
      c.beginPath();
      c.ellipse(x + Math.cos((j * TAU) / 5) * 6 * u * k, y - 6 * u + Math.sin((j * TAU) / 5) * 3 * u * k, 5 * u * k, 3.4 * u * k, 0, 0, TAU);
      c.fill();
    }
  }

  // мостки, овечки и жабы
  const deck = h * 0.8;
  c.fillStyle = blend([58, 46, 30], [146, 106, 60], clear);
  c.fillRect(w * 0.12, deck - 8 * u, w * 0.76, 30 * u);
  c.strokeStyle = "rgba(30,18,8,0.5)";
  c.lineWidth = 2 * u;
  for (let x = w * 0.12; x < w * 0.88; x += 34 * u) {
    c.beginPath();
    c.moveTo(x, deck - 8 * u);
    c.lineTo(x, deck + 22 * u);
    c.stroke();
  }
  const joy = clamp01((t - 10) * 1.4);
  skins.slice(0, 2).forEach((skin, i) => {
    const hop = Math.abs(Math.sin(time * 5 + i * 1.4)) * 10 * u * joy;
    drawSheep(c, skin, w * (0.4 + i * 0.11), deck, 26 * u, i ? -0.5 : 0.2, { hop, time: time + i, wow: smooth(3, 4, t) * (1 - smooth(6, 7, t)), dpr, index: i });
  });
  for (let i = 0; i < 6; i++) {
    const k = smooth(7.2 + i * 0.35, 8.4 + i * 0.35, t);
    if (k <= 0) continue;
    const side = i % 2 ? 1 : -1;
    const x = w * 0.46 + side * (w * (0.5 - 0.3 * k) + (i >> 1) * 40 * u * side);
    drawToad(c, Math.max(w * 0.04, Math.min(w * 0.96, x)), deck + (i >> 1) * 7 * u, u * 2.2, time * 1000, { seed: i + 3, elder: i === 5 });
  }

  // туман уползает в стороны
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1;
    const x = ((i * 0.618) % 1) * w + Math.sin(time * 0.5 + i) * 20 * u + side * clear * w;
    const y = h * (0.3 + ((i * 0.381) % 1) * 0.6);
    glow(c, x, y, (110 + (i % 4) * 30) * u, "196,214,200", 0.42 * (1 - clear));
  }
  // искры после очищения
  c.fillStyle = "#fff3b0";
  for (let i = 0; i < 26; i++) {
    const life = (time * 0.12 + i * 0.137) % 1;
    c.globalAlpha = bloom * (1 - life);
    c.beginPath();
    c.arc(((i * 0.618) % 1) * w, h * 0.9 - life * h * 0.5, 2.4 * u, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  fade(c, w, h, 1 - smooth(0, 0.6, t));
}
