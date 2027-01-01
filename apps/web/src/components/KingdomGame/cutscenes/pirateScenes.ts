/**
 * Катсцены подэтапа 5.5: «Паруса на горизонте» (пираты-еноты догоняют и капитан разглядывает добычу) и «Плен»
 * (абордажные крюки, еноты на канатах, сеть и решётка трюма). Только рисунок.
 */
import { drawPirateShip, drawRaccoon } from "../kingdomPirateArt";
import { drawSheep } from "../tutorial/intro/cinematic/crew";
import { clamp01, glow, mix, smooth, TAU } from "../tutorial/intro/cinematic/iso";
import { drawHull, fade, sky, splash, waves } from "./seaScenes";

export const PIRATES_S = 11;
export const CAPTURED_S = 10;

/** Погоня: тёмный корабль вырастает на горизонте, предупредительный выстрел, капитан с подзорной трубой. */
export function drawPiratesScene(c: CanvasRenderingContext2D, w: number, h: number, t: number, calm: number) {
  const u = Math.min(w / 720, h / 560);
  const sea = h * 0.48;
  const SHOT = 5;
  const CLOSE = 7.2;
  const hit = t >= SHOT ? Math.exp(-(t - SHOT - 0.8) * 2.5) * (t >= SHOT + 0.8 ? 1 : 0) : 0;
  c.save();
  if (t < CLOSE) {
    c.translate(Math.sin(t * 50) * 9 * u * hit * calm, 0);
    sky(c, w, sea, smooth(1, 4.5, t));
    waves(c, w, sea, h, 4 * u, t * 0.6, "#3b7891");
    // приближаются: из точки на горизонте во весь кадр
    const k = smooth(0.4, 5.6, t);
    const size = mix(0.07, 0.62, k * k) * u;
    const px = mix(w * 0.86, w * 0.7, k);
    const py = mix(sea + 2 * u, sea + 130 * u, k);
    drawPirateShip(c, px, py, size, t);
    waves(c, w, py + 14 * size, h, 7 * u * (0.3 + k), t, "rgba(47,111,138,0.93)");
    drawHull(c, w * 0.2, h * 0.86 + Math.sin(t * 2) * 5 * u * calm, 0.5 * u, -0.02);
    if (t >= SHOT && t < SHOT + 0.8) {
      const q = (t - SHOT) / 0.8;
      glow(c, px - 170 * size, py, 90 * u * (1 - q), "255,200,90", 1 - q);
      c.fillStyle = "#1b1b1f";
      c.beginPath();
      c.arc(mix(px - 170 * size, w * 0.4, q), mix(py, h * 0.84, q) - Math.sin(Math.PI * q) * 120 * u, 9 * u, 0, TAU);
      c.fill();
    }
    splash(c, w * 0.4, h * 0.84, u * 1.3, t - SHOT - 0.8, 50);
    waves(c, w, h * 0.92, h, 10 * u, t * 1.8, "#245e78");
  } else {
    // крупный план: капитан на палубе
    sky(c, w, h * 0.7, 1);
    waves(c, w, h * 0.55, h, 6 * u, t * 0.7, "#2b617a");
    c.fillStyle = "#3a2a22";
    c.fillRect(0, h * 0.74, w, h * 0.26);
    c.strokeStyle = "#5a4232";
    c.lineWidth = 3 * u;
    for (let y = h * 0.78; y < h; y += 30 * u) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    const push = smooth(CLOSE, PIRATES_S, t);
    const r = mix(90, 106, push) * u;
    drawRaccoon(c, w * 0.78, h * 0.86, r * 0.62, { time: t, face: -1, holds: "sabre" });
    drawRaccoon(c, w * 0.2, h * 0.86, r * 0.6, { time: t + 2, face: 1, holds: "torch" });
    drawRaccoon(c, w * 0.52, h * 0.92, r, { captain: true, face: -1, holds: "spyglass", time: t });
    c.fillStyle = "#281c18";
    c.fillRect(0, h * 0.9, w, 16 * u);
    for (let x = 20 * u; x < w; x += 90 * u) c.fillRect(x, h * 0.9, 14 * u, h * 0.1);
  }
  c.restore();
  fade(c, w, h, Math.max(1 - smooth(0, 0.6, t), 1 - clamp01(Math.abs(t - CLOSE) / 0.45)));
}

/** Плен: крюки впиваются в борт, еноты перелетают на канатах, накрывают сетью; потом - решётка трюма. */
export function drawCapturedScene(c: CanvasRenderingContext2D, w: number, h: number, t: number, calm: number, skins: readonly number[], dpr: number) {
  const u = Math.min(w / 720, h / 560);
  const HOLD = 6.2;
  const deck = h * 0.76;
  const crew = skins.slice(0, 3);
  const spot = (i: number) => w * 0.5 + (i - (crew.length - 1) / 2) * 120 * u;
  if (t < HOLD) {
    sky(c, w, h * 0.55, 1);
    drawPirateShip(c, w * 0.72, h * 0.62, 0.62 * u, t);
    waves(c, w, h * 0.64, h, 6 * u, t, "#2b617a");
    c.fillStyle = "#7a5636";
    c.fillRect(0, deck, w, h - deck);
    c.strokeStyle = "#5a3d26";
    c.lineWidth = 3 * u;
    for (let y = deck + 24 * u; y < h; y += 28 * u) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    // крюки на канатах
    for (let i = 0; i < 3; i++) {
      const k = smooth(0.4 + i * 0.35, 1.1 + i * 0.35, t);
      if (k <= 0) continue;
      const x = mix(w * 0.72, w * (0.12 + i * 0.3), k);
      const y = mix(h * 0.3, deck, k) - Math.sin(Math.PI * k) * 110 * u;
      c.strokeStyle = "#cfa968";
      c.lineWidth = 2.5 * u;
      c.beginPath();
      c.moveTo(w * 0.72, h * 0.34);
      c.quadraticCurveTo((w * 0.72 + x) / 2, Math.max(y, h * 0.34) + 40 * u, x, y);
      c.stroke();
      c.strokeStyle = "#8d989e";
      c.lineWidth = 5 * u;
      c.beginPath();
      c.arc(x, y, 11 * u, 0, Math.PI * 1.4);
      c.stroke();
    }
    crew.forEach((skin, i) => drawSheep(c, skin, spot(i), deck + 26 * u, 34 * u, Math.PI / 2, { time: t + i, wow: smooth(0.6, 1.4, t), dpr, index: i }));
    // еноты перелетают на канатах
    for (let i = 0; i < 4; i++) {
      const k = smooth(2 + i * 0.4, 3.1 + i * 0.4, t);
      if (k <= 0) continue;
      const to = w * [0.16, 0.86, 0.3, 0.72][i];
      const x = mix(w * 0.72, to, k);
      const y = mix(h * 0.36, deck + 40 * u, k * k) - Math.sin(Math.PI * k) * 90 * u;
      if (k < 1) {
        c.strokeStyle = "#cfa968";
        c.lineWidth = 2 * u;
        c.beginPath();
        c.moveTo(w * 0.72, h * 0.08);
        c.lineTo(x, y - 60 * u);
        c.stroke();
      }
      drawRaccoon(c, x, y, 40 * u, { captain: i === 1, face: to < w / 2 ? 1 : -1, holds: "sabre", time: t + i });
    }
    // сеть
    const net = smooth(4.2, 5, t);
    if (net > 0) {
      const top = mix(-220 * u, deck - 70 * u, net);
      const half = (crew.length * 62 + 20) * u;
      c.strokeStyle = "rgba(214,184,126,0.95)";
      c.lineWidth = 2.5 * u;
      for (let i = 0; i <= 8; i++) {
        const x = w / 2 - half + (i * half) / 4;
        c.beginPath();
        c.moveTo(w / 2 + (x - w / 2) * 0.35, top - 30 * u);
        c.quadraticCurveTo(x, top, x, top + 100 * u);
        c.stroke();
      }
      for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.moveTo(w / 2 - half * (0.55 + j * 0.15), top + j * 30 * u);
        c.quadraticCurveTo(w / 2, top + (j * 30 - 18) * u, w / 2 + half * (0.55 + j * 0.15), top + j * 30 * u);
        c.stroke();
      }
    }
  } else {
    hold(c, w, h, u, t - HOLD, calm, crew, spot, dpr);
  }
  fade(c, w, h, Math.max(1 - smooth(0, 0.6, t), 1 - clamp01(Math.abs(t - HOLD) / 0.5)));
}

/** Трюм: доски, фонарь, овечки за решёткой, енот с ключом уходит. */
function hold(c: CanvasRenderingContext2D, w: number, h: number, u: number, t: number, calm: number, crew: readonly number[], spot: (i: number) => number, dpr: number) {
  c.fillStyle = "#1d130e";
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "#2e1f16";
  c.lineWidth = 4 * u;
  for (let x = 0; x < w; x += 46 * u) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, h * 0.72);
    c.stroke();
  }
  c.fillStyle = "#34241a";
  c.fillRect(0, h * 0.72, w, h * 0.28);
  const swing = Math.sin(t * 1.7) * 14 * u * calm;
  glow(c, w / 2 + swing, h * 0.24, 260 * u, "255,180,80", 0.38);
  c.strokeStyle = "#6b5a46";
  c.lineWidth = 2 * u;
  c.beginPath();
  c.moveTo(w / 2, 0);
  c.lineTo(w / 2 + swing, h * 0.22);
  c.stroke();
  c.fillStyle = "#ffd75e";
  c.fillRect(w / 2 + swing - 9 * u, h * 0.22, 18 * u, 24 * u);
  crew.forEach((skin, i) => drawSheep(c, skin, spot(i), h * 0.8, 36 * u, Math.PI / 2, { time: t + i, dpr, index: i }));
  drawRaccoon(c, mix(w * 0.8, w * 1.1, smooth(1, 3.6, t)), h * 0.93, 48 * u, { face: 1, holds: "torch", time: t });
  c.strokeStyle = "#5b646a";
  c.lineWidth = 9 * u;
  for (let x = w * 0.5 - 300 * u; x <= w * 0.5 + 300 * u; x += 50 * u) {
    c.beginPath();
    c.moveTo(x, h * 0.4);
    c.lineTo(x, h * 0.86);
    c.stroke();
  }
  for (const y of [0.4, 0.86]) {
    c.beginPath();
    c.moveTo(w * 0.5 - 312 * u, h * y);
    c.lineTo(w * 0.5 + 312 * u, h * y);
    c.stroke();
  }
}
