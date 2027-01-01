/**
 * Катсцена финала главы 12: сигнальный костёр, кроличье судно под парусом из лопуха замечает его, забирает овечек и привозит
 * на остров Королевства кроликов. Домой никто не возвращается. Только рисунок.
 */
import { drawRabbit, FUR } from "../kingdomRabbitArt";
import { flame } from "../kingdomPirateArt";
import { drawSheep } from "../tutorial/intro/cinematic/crew";
import { clamp01, glow, mix, smooth, TAU } from "../tutorial/intro/cinematic/iso";
import { fade, waves } from "./seaScenes";

export const RESCUE_S = 25;
/** Смены планов: берег (флаг, приглашение, посадка) → палуба → прибытие. */
const DECK = 13;
const ARRIVE = 17.5;
/** Шлюпка: идёт к берегу, ждёт овечек, увозит их на судно. */
const ROW = 6.6;
const LAND = 8.6;
const BOARD = 9.4;
const LEAVE = 11;

const hash = (i: number) => {
  const v = Math.sin(i * 73.1 + 9.2) * 43758.5453;
  return v - Math.floor(v);
};

function gradient(c: CanvasRenderingContext2D, w: number, y0: number, y1: number, top: string, bottom: string) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, y0, w, y1 - y0);
}

/** Флаг Королевства кроликов: белое полотнище с большой морковкой. (x, y) - верх мачты. */
function carrotFlag(c: CanvasRenderingContext2D, x: number, y: number, u: number, time: number) {
  const P = (px: number, py: number): [number, number] => [x + px * u, y + py * u];
  const wave = Math.sin(time * 5) * 6;
  c.strokeStyle = "#6e4c2c";
  c.lineWidth = 5 * u;
  c.beginPath();
  c.moveTo(...P(0, 0));
  c.lineTo(...P(0, -70));
  c.stroke();
  c.fillStyle = "#fdf6e6";
  c.beginPath();
  c.moveTo(...P(2, -70));
  c.quadraticCurveTo(...P(46, -70 + wave), ...P(94, -66));
  c.lineTo(...P(94, -20));
  c.quadraticCurveTo(...P(46, -14 + wave), ...P(2, -20));
  c.fill();
  c.fillStyle = "#f08a2a";
  c.beginPath();
  c.moveTo(...P(20, -53));
  c.lineTo(...P(76, -44 + wave * 0.4));
  c.lineTo(...P(24, -34));
  c.fill();
  c.strokeStyle = "#3f8f4f";
  c.lineWidth = 4 * u;
  c.beginPath();
  for (const [lx, ly] of [[8, -56], [6, -44], [10, -32]]) {
    c.moveTo(...P(22, -44));
    c.lineTo(...P(lx, ly));
  }
  c.stroke();
}

/** Кроличье судно: круглый деревянный корпус, мачта и огромный лист лопуха вместо паруса. (x, y) - ватерлиния. */
function rabbitShip(c: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, crew = true) {
  const P = (px: number, py: number): [number, number] => [x + px * u, y + py * u];
  c.strokeStyle = "#6e4c2c";
  c.lineWidth = 9 * u;
  c.beginPath();
  c.moveTo(...P(0, -20));
  c.lineTo(...P(0, -250));
  c.stroke();
  const puff = Math.sin(time * 1.8) * 8;
  c.fillStyle = "#5c9a4c";
  c.beginPath();
  c.moveTo(...P(2, -250));
  c.bezierCurveTo(...P(120 + puff, -250), ...P(140 + puff, -120), ...P(20, -56));
  c.bezierCurveTo(...P(-90 + puff, -80), ...P(-100 + puff, -200), ...P(2, -250));
  c.fill();
  c.strokeStyle = "#b9dc8a";
  c.lineWidth = 3.5 * u;
  c.beginPath();
  c.moveTo(...P(20, -60));
  c.quadraticCurveTo(...P(30 + puff, -160), ...P(2, -246));
  for (let i = 1; i <= 4; i++) {
    const py = -60 - i * 38;
    c.moveTo(...P(22 + puff * 0.6, py));
    c.lineTo(...P(70 + puff, py - 30));
    c.moveTo(...P(22 + puff * 0.6, py));
    c.lineTo(...P(-46 + puff, py - 22));
  }
  c.stroke();
  carrotFlag(c, ...P(0, -250), u, time);
  if (crew) {
    drawRabbit(c, ...P(-66, -30), 26 * u, { role: "captain", fur: FUR[1], time, wave: 1 });
    drawRabbit(c, ...P(62, -30), 24 * u, { role: "sailor", fur: FUR[2], time: time + 1, face: -1 });
  }
  c.fillStyle = "#9a6a3c";
  c.beginPath();
  c.moveTo(...P(-150, -46));
  c.quadraticCurveTo(...P(-120, 30), ...P(0, 34));
  c.quadraticCurveTo(...P(120, 30), ...P(156, -54));
  c.quadraticCurveTo(...P(0, -16), ...P(-150, -46));
  c.fill();
  c.strokeStyle = "#c9975a";
  c.lineWidth = 7 * u;
  c.beginPath();
  c.moveTo(...P(-150, -46));
  c.quadraticCurveTo(...P(0, -16), ...P(156, -54));
  c.stroke();
  for (let i = -2; i <= 2; i++) {
    c.fillStyle = "#3a2a1c";
    c.beginPath();
    c.arc(...P(i * 44, 0), 8 * u, 0, TAU);
    c.fill();
  }
  glow(c, ...P(150, -80), 40 * u, "255,200,110", 0.6);
  c.fillStyle = "#ffd75e";
  c.fillRect(x + 144 * u, y - 90 * u, 12 * u, 16 * u);
}

/** Берег на рассвете: костёр, дым сигнала, овечки машут; судно замечает и подходит. */
function beach(c: CanvasRenderingContext2D, w: number, h: number, u: number, t: number, calm: number, skins: readonly number[], dpr: number) {
  const horizon = h * 0.44;
  const day = smooth(0, DECK, t);
  gradient(c, w, 0, horizon, day > 0.5 ? "#5d7fb0" : "#243a63", day > 0.5 ? "#f3c49a" : "#c98a7a");
  glow(c, w * 0.72, horizon, 220 * u, "255,200,120", 0.3 + 0.35 * day);
  waves(c, w, horizon, h, 4 * u, t * 0.6, "#2f6d8c");
  const k = smooth(3, 8.4, t);
  const size = mix(0.1, 0.72, k * k) * u;
  const sx = mix(w * 0.9, w * 0.66, k);
  const sy = mix(horizon + 6 * u, horizon + 110 * u, k);
  if (t > 2.6) {
    // капитан с матросом уходят в шлюпку: на палубе их уже нет
    rabbitShip(c, sx, sy, size, t, t < ROW);
    waves(c, w, sy + 14 * size, h, 6 * u, t, "rgba(47,109,140,0.92)");
  }
  // песок
  const sand = h * 0.7;
  c.fillStyle = "#dcc086";
  c.beginPath();
  c.moveTo(0, h);
  c.lineTo(0, sand - 20 * u);
  c.bezierCurveTo(w * 0.25, sand - 40 * u, w * 0.5, sand + 50 * u, w * 0.72, h);
  c.fill();
  // костёр и сигнальный дым
  const fx = w * 0.12;
  const fy = h * 0.8;
  c.strokeStyle = "#6b4a2c";
  c.lineWidth = 9 * u;
  c.beginPath();
  c.moveTo(fx - 30 * u, fy + 8 * u);
  c.lineTo(fx + 26 * u, fy - 6 * u);
  c.moveTo(fx + 30 * u, fy + 8 * u);
  c.lineTo(fx - 26 * u, fy - 6 * u);
  c.stroke();
  flame(c, fx, fy, 22 * u, t, 3);
  for (let i = 0; i < 9; i++) {
    const life = (t * 0.22 + i / 9) % 1;
    c.fillStyle = `rgba(228,228,236,${0.6 * (1 - life)})`;
    c.beginPath();
    c.arc(fx + Math.sin(life * 6 + i) * 16 * u * calm + life * 60 * u, fy - 40 * u - life * h * 0.62, (10 + life * 30) * u, 0, TAU);
    c.fill();
  }
  const spotted = t > 5;
  // шлюпка: от судна к берегу, приглашение, посадка и обратно
  const come = smooth(ROW, LAND, t);
  const back = smooth(LEAVE, DECK, t);
  const bx = mix(mix(sx, w * 0.6, come), sx, back);
  const by = mix(mix(sy, h * 0.8, come), sy, back) + Math.sin(t * 3) * 3 * u * calm;
  const bs = mix(mix(size * 1.3, u, come), size * 1.3, back);
  const aboard: (() => void)[] = [];
  skins.slice(0, 3).forEach((skin, i) => {
    const step = smooth(BOARD + i * 0.35, BOARD + i * 0.35 + 0.8, t);
    const from = w * (0.22 + i * 0.12);
    const x = mix(from, bx + (i - 1) * 38 * bs, step);
    const y = mix(h * (0.83 + i * 0.03), by - 6 * bs, step);
    const hop = step > 0 && step < 1 ? Math.sin(step * Math.PI) * 44 * u : spotted && step === 0 ? Math.abs(Math.sin(t * 6 + i)) * 16 * u * calm : 0;
    const draw = () => drawSheep(c, skin, x, y, mix(28 * u, 20 * bs, step), Math.PI / 2, { time: t + i, hop, wow: spotted && t < 7 ? 1 : 0, dpr, index: i });
    if (step < 1) draw();
    else aboard.push(draw);
  });
  if (t > ROW) {
    for (const draw of aboard) draw();
    drawRabbit(c, bx + 66 * bs, by - 6 * bs, 22 * bs, { role: "captain", fur: FUR[1], face: -1, time: t, wave: t > LAND && t < LEAVE ? 1 : 0, joy: t > LAND && t < BOARD });
    drawRabbit(c, bx - 66 * bs, by - 6 * bs, 20 * bs, { role: "sailor", fur: FUR[2], time: t + 1 });
    c.fillStyle = "#9a6a3c";
    c.beginPath();
    c.moveTo(bx - 96 * bs, by - 14 * bs);
    c.quadraticCurveTo(bx, by + 44 * bs, bx + 96 * bs, by - 14 * bs);
    c.closePath();
    c.fill();
    c.strokeStyle = "#c9975a";
    c.lineWidth = 5 * bs;
    c.beginPath();
    c.moveTo(bx - 96 * bs, by - 14 * bs);
    c.lineTo(bx + 96 * bs, by - 14 * bs);
    c.stroke();
  }
  if (spotted && t < 7.4) {
    c.font = `900 ${Math.round(30 * u)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.fillStyle = "#ffd75e";
    c.fillText("!", sx - 66 * size, sy - 130 * size);
  }
}

/** Палуба: кролики кутают овечек в пледы и угощают морковкой. */
function deck(c: CanvasRenderingContext2D, w: number, h: number, u: number, t: number, calm: number, skins: readonly number[], dpr: number) {
  const horizon = h * 0.46;
  const roll = Math.sin(t * 1.4) * 0.02 * calm;
  gradient(c, w, 0, horizon, "#78a9d6", "#dcefe6");
  waves(c, w, horizon, h, 5 * u, t * 1.4, "#3a85a6");
  c.save();
  c.translate(w / 2, h);
  c.rotate(roll);
  c.translate(-w / 2, -h);
  const floor = h * 0.7;
  c.fillStyle = "#a97846";
  c.fillRect(-w * 0.1, floor, w * 1.2, h);
  c.strokeStyle = "#86582f";
  c.lineWidth = 3 * u;
  for (let y = floor + 26 * u; y < h + 20; y += 30 * u) {
    c.beginPath();
    c.moveTo(-w * 0.1, y);
    c.lineTo(w * 1.1, y);
    c.stroke();
  }
  for (let x = 0; x <= w; x += 70 * u) c.fillRect(x, floor - 50 * u, 12 * u, 52 * u);
  c.fillStyle = "#c9975a";
  c.fillRect(-w * 0.1, floor - 60 * u, w * 1.2, 14 * u);
  skins.slice(0, 3).forEach((skin, i) => {
    const x = w * 0.5 + (i - (Math.min(3, skins.length) - 1) / 2) * 130 * u;
    drawSheep(c, skin, x, h * 0.86, 34 * u, Math.PI / 2, { time: t + i, dpr, index: i });
    c.fillStyle = ["#c0563f", "#3d6fb4", "#3f8f4f"][i];
    c.beginPath();
    c.ellipse(x, h * 0.86 - 16 * u, 36 * u, 18 * u, 0, 0, Math.PI);
    c.fill();
  });
  drawRabbit(c, w * 0.17, h * 0.9, 44 * u, { role: "captain", fur: FUR[1], time: t, joy: true });
  drawRabbit(c, w * 0.82, h * 0.9, 38 * u, { role: "sailor", fur: FUR[0], face: -1, time: t + 2, wave: 1 });
  // морковка в лапе матроса
  c.fillStyle = "#f08a2a";
  c.beginPath();
  c.moveTo(w * 0.82 - 30 * u, h * 0.9 - 46 * u);
  c.lineTo(w * 0.82 - 66 * u, h * 0.9 - 34 * u);
  c.lineTo(w * 0.82 - 30 * u, h * 0.9 - 32 * u);
  c.fill();
  c.restore();
}

/** Прибытие: судно подходит к зелёному острову с норами, грядками, фонарями и встречающими. */
function arrival(c: CanvasRenderingContext2D, w: number, h: number, u: number, t: number, calm: number, skins: readonly number[], dpr: number) {
  const zoom = 1 + 0.14 * smooth(0, RESCUE_S - ARRIVE, t);
  c.save();
  c.translate(w / 2, h * 0.6);
  c.scale(zoom, zoom);
  c.translate(-w / 2, -h * 0.6);
  const shore = h * 0.66;
  gradient(c, w, -40, shore, "#6fa9dd", "#ffe6bd");
  glow(c, w * 0.18, h * 0.16, 130 * u, "255,236,170", 0.8);
  const hill = (cx: number, base: number, rx: number, ry: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(cx, base, rx, ry, 0, Math.PI, TAU);
    c.fill();
  };
  hill(w * 0.22, shore, w * 0.42, h * 0.26, "#79b35a");
  hill(w * 0.82, shore, w * 0.4, h * 0.3, "#6aa650");
  hill(w * 0.52, shore, w * 0.38, h * 0.36, "#88c264");
  // ворота Варрена
  const gx = w * 0.52;
  c.fillStyle = "#5a3b28";
  c.beginPath();
  c.arc(gx, shore - 26 * u, 58 * u, Math.PI, TAU);
  c.fillRect(gx - 58 * u, shore - 26 * u, 116 * u, 26 * u);
  c.fill();
  c.fillStyle = "#2a1b12";
  c.beginPath();
  c.arc(gx, shore - 24 * u, 42 * u, Math.PI, TAU);
  c.fill();
  c.fillRect(gx - 42 * u, shore - 24 * u, 84 * u, 24 * u);
  glow(c, gx, shore - 30 * u, 50 * u, "255,190,90", 0.6);
  // круглые двери нор с окошками и дымком
  for (const [nx, ny, col] of [[0.14, -0.1, "#c0563f"], [0.28, -0.17, "#3d6fb4"], [0.76, -0.19, "#e0a030"], [0.9, -0.09, "#7a3f8f"], [0.4, -0.25, "#3f8f4f"], [0.64, -0.27, "#c0563f"]] as const) {
    const x = w * nx;
    const y = shore + h * ny;
    c.fillStyle = "#e9d6ac";
    c.beginPath();
    c.arc(x, y, 24 * u, 0, TAU);
    c.fill();
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, 18 * u, 0, TAU);
    c.fill();
    c.fillStyle = "#ffd75e";
    c.beginPath();
    c.arc(x, y - 6 * u, 6 * u, 0, TAU);
    c.fill();
    for (let i = 0; i < 3; i++) {
      const life = (t * 0.3 + i / 3 + nx) % 1;
      c.fillStyle = `rgba(250,250,250,${0.4 * (1 - life)})`;
      c.beginPath();
      c.arc(x + 20 * u + life * 14 * u, y - 30 * u - life * 40 * u, (4 + life * 7) * u, 0, TAU);
      c.fill();
    }
  }
  // грядки моркови
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 9; i++) {
      const x = w * 0.04 + i * 26 * u + row * 10 * u;
      const y = shore - 30 * u + row * 13 * u;
      c.fillStyle = "#3f8f4f";
      c.fillRect(x - 1.5 * u, y - 10 * u, 3 * u, 10 * u);
      c.fillRect(x - 6 * u, y - 8 * u, 12 * u, 3 * u);
      c.fillStyle = "#f08a2a";
      c.fillRect(x - 3 * u, y - 1 * u, 6 * u, 5 * u);
    }
  // гирлянда фонарей над причалом
  c.strokeStyle = "#5a3b28";
  c.lineWidth = 2 * u;
  c.beginPath();
  c.moveTo(w * 0.36, shore - 96 * u);
  c.quadraticCurveTo(w * 0.52, shore - 56 * u, w * 0.68, shore - 96 * u);
  c.stroke();
  for (let i = 1; i < 8; i++) {
    const k = i / 8;
    const x = mix(w * 0.36, w * 0.68, k);
    const y = shore - 96 * u + 80 * u * k * (1 - k);
    glow(c, x, y + 8 * u, 16 * u, "255,190,90", 0.7 + 0.2 * Math.sin(t * 4 + i) * calm);
    c.fillStyle = "#ffb347";
    c.fillRect(x - 4 * u, y + 3 * u, 8 * u, 10 * u);
  }
  c.fillStyle = "#e6cf93";
  c.fillRect(-w * 0.1, shore - 2 * u, w * 1.2, 22 * u);
  // жители встречают
  for (let i = 0; i < 7; i++) {
    const x = w * (0.22 + 0.095 * i);
    const hop = Math.abs(Math.sin(t * 4 + i * 1.7)) * 8 * u * calm * (i % 2);
    drawRabbit(c, x, shore + (10 + 8 * hash(i)) * u - hop, (18 + 5 * hash(i + 3)) * u, { role: i === 3 ? "queen" : i === 0 || i === 6 ? "guard" : "folk", fur: FUR[i % FUR.length], face: x > w / 2 ? -1 : 1, time: t + i, wave: i % 2, joy: i % 3 === 0 });
  }
  waves(c, w, shore + 20 * u, h + 60, 4 * u, t, "#2f86a8");
  // мостки и подходящее судно
  c.fillStyle = "#8a6038";
  c.fillRect(w * 0.48, shore + 10 * u, 60 * u, 60 * u);
  const k = smooth(0, 4.6, t);
  const x = mix(-w * 0.25, w * 0.34, k);
  const y = shore + 110 * u + Math.sin(t * 2) * 3 * u * calm;
  rabbitShip(c, x, y, 0.62 * u, t, false);
  skins.slice(0, 3).forEach((skin, i) => drawSheep(c, skin, x + (i - 1) * 44 * u, y - 14 * u, 18 * u, Math.PI / 2, { time: t + i, wow: clamp01(k - 0.3), dpr, index: i }));
  drawRabbit(c, x + 74 * u, y - 16 * u, 18 * u, { role: "captain", fur: FUR[1], time: t, wave: 1 });
  waves(c, w, y + 8 * u, h + 60, 5 * u, t * 1.3, "rgba(41,120,150,0.94)");
  // лепестки клевера
  for (let i = 0; i < 24; i++) {
    const life = (t * 0.09 + hash(i + 40)) % 1;
    c.fillStyle = i % 2 ? "rgba(255,255,255,0.75)" : "rgba(244,170,200,0.75)";
    c.beginPath();
    c.ellipse(hash(i) * w + Math.sin(t + i) * 20 * u, life * h, 4 * u, 2.4 * u, t + i, 0, TAU);
    c.fill();
  }
  c.restore();
}

export function drawRescueScene(c: CanvasRenderingContext2D, w: number, h: number, t: number, calm: number, skins: readonly number[], dpr: number) {
  const u = Math.min(w / 720, h / 560);
  if (t < DECK) beach(c, w, h, u, t, calm, skins, dpr);
  else if (t < ARRIVE) deck(c, w, h, u, t - DECK, calm, skins, dpr);
  else arrival(c, w, h, u, t - ARRIVE, calm, skins, dpr);
  const cut = (at: number) => 1 - clamp01(Math.abs(t - at) / 0.7);
  fade(c, w, h, Math.max(1 - smooth(0, 0.6, t), cut(DECK), cut(ARRIVE)));
}
