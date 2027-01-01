/**
 * Катсцена крушения (конец шторма подглавы 41): волны несут корабль на рифы, он раскалывается, овечек выносит на берег.
 * Последний кадр - тихий песок незнакомого острова: с него начинается игра на острове. Только рисунок.
 */
import { drawSheep } from "../tutorial/intro/cinematic/crew";
import { clamp01, glow, mix, smooth, TAU } from "../tutorial/intro/cinematic/iso";
import { cabinBoy, drawHull, fade, reef, sky, splash, waves } from "./seaScenes";

export const WRECK_S = 12;
const HIT = 3.2;
const SHORE = 6.8;

const hash = (i: number) => {
  const v = Math.sin(i * 57.3 + 4.7) * 43758.5453;
  return v - Math.floor(v);
};

function plank(c: CanvasRenderingContext2D, x: number, y: number, len: number, ang: number, u: number) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.fillStyle = "#8a6038";
  c.fillRect(-len / 2, -4 * u, len, 8 * u);
  c.fillStyle = "#b7854c";
  c.fillRect(-len / 2, -4 * u, len, 3 * u);
  c.restore();
}

/** Боцман - та же овечка, что в экипаже: тёмно-синяя фуражка с якорем. */
function bosun(c: CanvasRenderingContext2D, x: number, ground: number, r: number, time: number, dpr: number) {
  drawSheep(c, 0, x, ground, r, Math.PI / 2, { time, wow: 1, dpr });
  const top = ground - r * 1.62;
  c.fillStyle = "#23395d";
  c.beginPath();
  c.ellipse(x, top, r * 0.62, r * 0.4, 0, Math.PI, TAU);
  c.fill();
  c.fillStyle = "#141f33";
  c.fillRect(x - r * 0.62, top - r * 0.06, r * 1.24, r * 0.15);
  c.fillStyle = "#e8c35a";
  c.beginPath();
  c.arc(x, top - r * 0.2, r * 0.09, 0, TAU);
  c.fill();
}

function bolt(c: CanvasRenderingContext2D, x: number, h: number, u: number, seed: number) {
  c.strokeStyle = "#f4fbff";
  c.lineWidth = 3 * u;
  c.beginPath();
  c.moveTo(x, 0);
  for (let i = 1; i <= 7; i++) c.lineTo(x + (hash(seed + i) - 0.5) * 80 * u, (h * 0.46 * i) / 7);
  c.stroke();
}

export function drawWreckScene(c: CanvasRenderingContext2D, w: number, h: number, t: number, calm: number, skins: readonly number[], dpr: number) {
  const u = Math.min(w / 720, h / 560);
  const crew = skins.slice(0, 3);
  if (t < SHORE) storm(c, w, h, u, t, calm, crew, dpr);
  else shore(c, w, h, u, t - SHORE, calm, crew, dpr);
  fade(c, w, h, Math.max(1 - smooth(0, 0.6, t), 1 - clamp01(Math.abs(t - SHORE) / 0.8)));
}

function storm(c: CanvasRenderingContext2D, w: number, h: number, u: number, t: number, calm: number, crew: readonly number[], dpr: number) {
  const sea = h * 0.46;
  const hit = t >= HIT ? Math.exp(-(t - HIT) * 1.1) : 0;
  c.save();
  c.translate(Math.sin(t * 47) * 14 * u * hit * calm, Math.cos(t * 39) * 9 * u * hit * calm);
  sky(c, w, sea, 1);
  const flash = (at: number) => t >= at && t < at + 0.16;
  if (calm && (flash(0.9) || flash(HIT) || flash(5.2))) {
    c.fillStyle = "rgba(220,235,255,0.45)";
    c.fillRect(0, 0, w, sea);
    bolt(c, w * (flash(HIT) ? 0.7 : 0.24), h, u, Math.round(t * 10));
  }
  waves(c, w, sea, h, 14 * u, t * 1.6, "#25566c");
  const rx = w * 0.68;
  const ry = sea + 120 * u;
  const heave = Math.sin(t * 3) * 16 * u * calm;
  const size = 0.55 * u;
  if (t < HIT) drawHull(c, mix(w * 0.08, rx - 130 * u, (t / HIT) ** 2), ry - 10 * u + heave, size, Math.sin(t * 2.6) * 0.13 * calm);
  else {
    // раскол: половины расходятся и кренятся в разные стороны, оседая в воду
    const k = smooth(HIT, SHORE, t);
    for (const side of [-1, 1]) {
      c.save();
      const x = rx - 130 * u + side * k * 90 * u;
      c.beginPath();
      c.rect(side < 0 ? -w : x, 0, side < 0 ? x + w : w * 2, h);
      c.clip();
      drawHull(c, x, ry - 10 * u + k * k * 90 * u + heave * 0.4, size, side * k * 0.45 * calm);
      c.restore();
    }
    for (let i = 0; i < 22; i++) {
      const age = t - HIT;
      const vx = (hash(i) - 0.5) * 300 * u;
      const y = ry - 40 * u - (60 + 200 * hash(i + 3)) * u * age + 190 * u * age * age;
      const floor = ry + (hash(i + 5) * 100 - 20) * u;
      plank(c, rx - 120 * u + vx * Math.min(age, 1.6), Math.min(y, floor + Math.sin(t * 4 + i) * 6 * u), (26 + 40 * hash(i + 7)) * u, y < floor ? age * (hash(i + 8) * 8 - 4) : Math.sin(t + i) * 0.3, u);
    }
  }
  reef(c, rx, ry + 22 * u, u * 1.4);
  waves(c, w, ry + 6 * u, h, 18 * u, t * 2, "rgba(36,90,112,0.9)");
  splash(c, rx - 30 * u, ry, u * 1.8, t - HIT, 70);
  if (t >= HIT + 0.3) {
    crew.forEach((skin, i) => {
      const k = clamp01((t - HIT - 0.3) / 2.6);
      const x = mix(rx - 130 * u, w * (0.16 + i * 0.2), k);
      const y = ry + (60 + i * 22) * u + Math.sin(t * 5 + i * 2) * 10 * u * calm;
      drawSheep(c, skin, x, y + 20 * u, 22 * u, Math.PI / 2, { time: t + i, wow: 1, dpr, index: i });
      waves(c, w, y + 8 * u, h, 8 * u, t * 2.4 + i, "rgba(36,90,112,0.55)");
    });
  }
  // боцман и юнга держатся за обломок: их уносит в другую сторону - найдутся уже на острове
  if (t >= HIT + 0.8) {
    const k = smooth(HIT + 0.8, SHORE, t);
    const x = mix(rx - 90 * u, w * 0.96, k);
    const y = ry + mix(30, -40, k) * u + Math.sin(t * 4) * 8 * u * calm;
    const s = 1 - k * 0.4;
    plank(c, x, y + 12 * u * s, 92 * u * s, Math.sin(t * 2) * 0.1, u * 1.6 * s);
    bosun(c, x - 20 * u * s, y + 16 * u * s, 18 * u * s, t, dpr);
    cabinBoy(c, x + 22 * u * s, y + 16 * u * s, 15 * u * s, t + 1, dpr);
  }
  waves(c, w, h * 0.9, h, 20 * u, t * 2.8, "#1a4558");
  // косой дождь
  c.strokeStyle = "rgba(205,228,255,0.4)";
  c.lineWidth = 1.4 * u;
  c.beginPath();
  for (let i = 0; i < 110; i++) {
    const x = (((hash(i) * w - t * 260 * u) % w) + w) % w;
    const y = (hash(i + 200) * h + t * 900 * u) % h;
    c.moveTo(x, y);
    c.lineTo(x - 9 * u, y + 26 * u);
  }
  c.stroke();
  c.restore();
}

/** Обломки «Горизонта» на мели - те самые, что стоят потом на берегу острова. */
function wreckedHull(c: CanvasRenderingContext2D, x: number, y: number, u: number) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.16);
  c.fillStyle = "#4a3322";
  c.beginPath();
  c.moveTo(-120 * u, -44 * u);
  c.quadraticCurveTo(-90 * u, 16 * u, 10 * u, 14 * u);
  c.lineTo(52 * u, -8 * u);
  c.lineTo(30 * u, -22 * u);
  c.lineTo(46 * u, -46 * u);
  c.lineTo(12 * u, -38 * u);
  c.closePath();
  c.fill();
  c.strokeStyle = "#6e4c2c";
  c.lineWidth = 3 * u;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo((-112 + i * 10) * u, (-36 + i * 15) * u);
    c.lineTo((30 + i * 4) * u, (-30 + i * 14) * u);
    c.stroke();
  }
  c.lineWidth = 8 * u;
  c.beginPath();
  c.moveTo(-40 * u, -38 * u);
  c.lineTo(-70 * u, -150 * u);
  c.stroke();
  c.fillStyle = "#e6dcc0";
  c.beginPath();
  c.moveTo(-68 * u, -142 * u);
  c.lineTo(-22 * u, -132 * u);
  c.lineTo(-40 * u, -118 * u);
  c.lineTo(-26 * u, -100 * u);
  c.lineTo(-57 * u, -102 * u);
  c.fill();
  c.restore();
}

/** Утро на берегу: прибой, обломки, овечки приходят в себя и встают. */
function shore(c: CanvasRenderingContext2D, w: number, h: number, u: number, t: number, calm: number, crew: readonly number[], dpr: number) {
  const horizon = h * 0.38;
  sky(c, w, horizon, 1);
  glow(c, w * 0.78, horizon - 30 * u, 180 * u, "255,214,150", 0.25 * smooth(0, 4, t));
  waves(c, w, horizon, h, 8 * u, t * 0.9, "#2b4a5c");
  wreckedHull(c, w * 0.3, horizon + 74 * u, u);
  waves(c, w, horizon + 84 * u, h, 7 * u, t * 1.1, "#27566a");
  const beach = h * 0.62;
  c.fillStyle = "#e2c98b";
  c.beginPath();
  c.moveTo(0, h);
  c.lineTo(0, beach + 30 * u);
  c.bezierCurveTo(w * 0.3, beach - 30 * u, w * 0.6, beach + 40 * u, w, beach - 10 * u);
  c.lineTo(w, h);
  c.fill();
  const surf = (Math.sin(t * 1.3) * 0.5 + 0.5) * 30 * u * calm;
  c.strokeStyle = "rgba(244,252,255,0.85)";
  c.lineWidth = 6 * u;
  c.beginPath();
  c.moveTo(0, beach + 30 * u + surf);
  c.bezierCurveTo(w * 0.3, beach - 30 * u + surf, w * 0.6, beach + 40 * u + surf, w, beach - 10 * u + surf);
  c.stroke();
  // пальмы незнакомого острова
  for (const [px, lean] of [[w * 0.08, 30], [w * 0.92, -36]] as const) {
    c.strokeStyle = "#7a5230";
    c.lineWidth = 16 * u;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(px, h * 0.84);
    c.quadraticCurveTo(px, h * 0.6, px + lean * u, h * 0.4);
    c.stroke();
    c.strokeStyle = "#3f8f4f";
    c.lineWidth = 9 * u;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI + (i * Math.PI) / 5 + Math.sin(t + i) * 0.05 * calm;
      c.beginPath();
      c.moveTo(px + lean * u, h * 0.4);
      c.quadraticCurveTo(px + lean * u + Math.cos(a) * 60 * u, h * 0.4 + Math.sin(a) * 50 * u - 20 * u, px + lean * u + Math.cos(a) * 100 * u, h * 0.4 + Math.sin(a) * 40 * u + 18 * u);
      c.stroke();
    }
  }
  for (let i = 0; i < 9; i++) plank(c, w * (0.14 + 0.09 * i), h * (0.7 + 0.2 * hash(i)), (30 + 34 * hash(i + 2)) * u, (hash(i + 4) - 0.5) * 1.6, u);
  crew.forEach((skin, i) => {
    const x = w / 2 + (i - (crew.length - 1) / 2) * 130 * u;
    const y = h * 0.8 + (i % 2) * 20 * u;
    // лежат на боку, потом по очереди поднимаются
    const up = smooth(1.4 + i * 0.5, 2.4 + i * 0.5, t);
    c.save();
    c.translate(x, y);
    c.rotate((1 - up) * (i % 2 ? 1.4 : -1.4));
    drawSheep(c, skin, 0, 0, 32 * u, Math.PI / 2, { time: t + i, wow: up < 1 ? 0 : clamp01(1 - (t - 3.4)), dpr, index: i });
    c.restore();
    if (up < 0.2) {
      c.fillStyle = "#fdf6e3";
      for (let k = 0; k < 3; k++) {
        const a = t * 4 + (k * TAU) / 3;
        c.beginPath();
        c.arc(x + Math.cos(a) * 24 * u, y - 70 * u + Math.sin(a) * 8 * u, 3 * u, 0, TAU);
        c.fill();
      }
    }
  });
}
