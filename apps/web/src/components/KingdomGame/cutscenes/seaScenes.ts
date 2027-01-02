/**
 * Катсцены подэтапа 5.3: «Столкновение» (корабль налетает на риф, юнга падает за борт) и «Под воду» (якорь уходит на дно, камера
 * ныряет следом: затонувший корабль и глаз в темноте). Корабль - тот же игровой спрайт, овечки - из заставки. Только рисунок.
 */
import { buildShipSprites, type ShipSprites } from "../kingdomShip";
import { drawSheep } from "../tutorial/intro/cinematic/crew";
import { clamp01, glow, mix, smooth, TAU } from "../tutorial/intro/cinematic/iso";

export const COLLISION_S = 7;
export const DIVE_S = 11;

/** Случайность, зависящая только от номера: кадр не «дрожит». */
const hash = (i: number) => {
  const v = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  return v - Math.floor(v);
};

let ship: ShipSprites | null = null;
/** Готовый корабль строится один раз на обе сцены. */
export const shipArt = () => (ship ??= buildShipSprites(9, true, 2, false));

export function drawHull(c: CanvasRenderingContext2D, x: number, y: number, k: number, tilt: number) {
  const art = shipArt();
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  for (const s of [art.base, art.rig]) c.drawImage(s.cv, -s.ax * k, -s.ay * k, s.cv.width * s.k * k, s.cv.height * s.k * k);
  c.restore();
}

export function sky(c: CanvasRenderingContext2D, w: number, horizon: number, dark: number) {
  const g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, dark > 0.5 ? "#2b4257" : "#5f93b8");
  g.addColorStop(1, dark > 0.5 ? "#7b8f9c" : "#cfe6ee");
  c.fillStyle = g;
  c.fillRect(0, 0, w, horizon);
}

/** Полоса волн: гребни бегут, нижний край уходит за кадр. */
export function waves(c: CanvasRenderingContext2D, w: number, y: number, bottom: number, amp: number, time: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, bottom);
  for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, y + Math.sin(x * 0.028 + time * 2.2) * amp + Math.sin(x * 0.071 - time * 3.1) * amp * 0.45);
  c.lineTo(w, bottom);
  c.closePath();
  c.fill();
}

export function splash(c: CanvasRenderingContext2D, x: number, y: number, u: number, age: number, n: number) {
  if (age <= 0 || age > 1.4) return;
  c.fillStyle = `rgba(236,250,255,${1 - age / 1.4})`;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.15 + 0.7 * hash(i));
    const v = (90 + 190 * hash(i + 50)) * u;
    const px = x + Math.cos(a) * v * age;
    const py = y + Math.sin(a) * v * age + 260 * u * age * age;
    c.beginPath();
    c.arc(px, py, (2 + 4 * hash(i + 9)) * u, 0, TAU);
    c.fill();
  }
}

export function reef(c: CanvasRenderingContext2D, x: number, y: number, u: number) {
  for (let i = 0; i < 5; i++) {
    const bx = x + (i - 2) * 30 * u;
    const bh = (40 + 70 * hash(i + 3)) * u;
    c.fillStyle = "#3f4a4e";
    c.beginPath();
    c.moveTo(bx - 28 * u, y);
    c.lineTo(bx - 8 * u, y - bh * 0.7);
    c.lineTo(bx + 3 * u, y - bh);
    c.lineTo(bx + 24 * u, y);
    c.closePath();
    c.fill();
    c.fillStyle = "#68777b";
    c.beginPath();
    c.moveTo(bx - 8 * u, y - bh * 0.7);
    c.lineTo(bx + 3 * u, y - bh);
    c.lineTo(bx, y);
    c.closePath();
    c.fill();
  }
}

/** Юнга - тот же, что в экипаже: овечка в синей шапочке с помпоном. */
export function cabinBoy(c: CanvasRenderingContext2D, x: number, ground: number, r: number, time: number, dpr: number) {
  drawSheep(c, 0, x, ground, r, Math.PI / 2, { time, wow: 1, dpr });
  const top = ground - r * 1.62;
  c.fillStyle = "#3d6fb4";
  c.beginPath();
  c.ellipse(x, top, r * 0.56, r * 0.4, 0, Math.PI, TAU);
  c.fill();
  c.fillStyle = "#f3f6fb";
  c.fillRect(x - r * 0.58, top - r * 0.08, r * 1.16, r * 0.14);
  c.beginPath();
  c.arc(x, top - r * 0.44, r * 0.17, 0, TAU);
  c.fill();
}

/** Столкновение: корабль идёт на риф, удар, крен, юнга перелетает через борт и барахтается в волнах. */
export function drawCollisionScene(c: CanvasRenderingContext2D, w: number, h: number, t: number, calm: number, dpr: number) {
  const u = Math.min(w / 720, h / 560);
  const sea = h * 0.5;
  const HIT = 2.4;
  const hit = t >= HIT ? Math.exp(-(t - HIT) * 1.4) : 0;
  c.save();
  c.translate(Math.sin(t * 55) * 11 * u * hit * calm, Math.cos(t * 47) * 7 * u * hit * calm);
  sky(c, w, sea, smooth(0.5, HIT, t));
  waves(c, w, sea, h, 5 * u, t * 0.6, "#3b7891");
  const rx = w * 0.72;
  const ry = sea + 100 * u;
  const x = mix(w * 0.12, rx - 150 * u, smooth(0, HIT, t));
  const bob = Math.sin(t * 2.1) * 5 * u * calm;
  const tilt = (t >= HIT ? 0.17 * smooth(HIT, HIT + 0.25, t) - 0.08 * smooth(HIT + 0.6, HIT + 2, t) : 0) * calm;
  drawHull(c, x, ry - 6 * u + bob, 0.55 * u, tilt);
  reef(c, rx, ry + 16 * u, u);
  waves(c, w, ry + 4 * u, h, 8 * u, t, "rgba(47,111,138,0.92)");
  splash(c, rx - 40 * u, ry, u * 1.5, t - HIT, 60);
  if (t >= HIT) {
    const k = clamp01((t - HIT - 0.2) / 1.5);
    const fx = mix(x + 20 * u, w * 0.4, k);
    const land = ry + 74 * u;
    const fy = mix(ry - 90 * u, land, k * k) - Math.sin(Math.PI * k) * 110 * u;
    if (k < 1) {
      c.save();
      c.translate(fx, fy);
      c.rotate(-k * TAU * calm);
      cabinBoy(c, 0, 22 * u, 26 * u, t, dpr);
      c.restore();
    } else {
      splash(c, fx, land, u, t - HIT - 1.7, 40);
      const sink = Math.sin(t * 5) * 7 * u * calm;
      cabinBoy(c, fx, land + 30 * u + sink, 26 * u, t, dpr);
      waves(c, w, land + 6 * u, h, 7 * u, t * 1.4, "rgba(52,122,150,0.96)");
    }
  }
  waves(c, w, h * 0.9, h, 10 * u, t * 1.8, "#245e78");
  c.restore();
  fade(c, w, h, 1 - smooth(0, 0.6, t));
}

/** Якорь и камера под воду: цепь уходит вниз, камера едет следом до затонувшего корабля. */
export function drawDiveScene(c: CanvasRenderingContext2D, w: number, h: number, t: number, calm: number) {
  const u = Math.min(w / 720, h / 560);
  const depth = 760 * u;
  const surface = h * 0.52;
  // камера: смотрим на корабль, потом ныряем
  const cam = depth * smooth(2.4, 7.5, t);
  const bed = surface + depth + h * 0.3;
  const ax = w * 0.46;
  const ay = mix(surface - 40 * u, bed - 30 * u, smooth(1, 6.8, t));
  c.save();
  c.translate(0, -cam);
  const water = c.createLinearGradient(0, surface, 0, bed);
  water.addColorStop(0, "#3c90ab");
  water.addColorStop(0.35, "#19607f");
  water.addColorStop(1, "#061c2d");
  c.fillStyle = water;
  c.fillRect(0, surface, w, bed - surface + h);
  sky(c, w, surface, 0);
  drawHull(c, w * 0.4, surface + 6 * u + Math.sin(t * 2) * 4 * u * calm, 0.5 * u, 0);
  waves(c, w, surface + 2 * u, surface + 34 * u, 5 * u, t, "rgba(60,144,171,0.85)");

  // лучи света
  for (let i = 0; i < 6; i++) {
    const x = w * (0.08 + 0.17 * i) + Math.sin(t * 0.6 + i) * 20 * u * calm;
    const ray = c.createLinearGradient(0, surface, 0, surface + depth * 0.7);
    ray.addColorStop(0, "rgba(190,240,240,0.16)");
    ray.addColorStop(1, "rgba(190,240,240,0)");
    c.fillStyle = ray;
    c.beginPath();
    c.moveTo(x, surface);
    c.lineTo(x + 30 * u, surface);
    c.lineTo(x - 30 * u, surface + depth * 0.7);
    c.lineTo(x - 110 * u, surface + depth * 0.7);
    c.fill();
  }

  seabed(c, w, h, bed, u);
  wreck(c, w * 0.66, bed - 10 * u, u, t, calm);
  squidEyes(c, w * 0.86, bed - 130 * u, u, t, smooth(8, 9.2, t));

  // цепь и якорь
  c.strokeStyle = "#9aa7ad";
  c.lineWidth = 3 * u;
  for (let y = surface; y < ay - 26 * u; y += 13 * u) {
    c.beginPath();
    c.ellipse(ax, y, (Math.round(y / (13 * u)) % 2 ? 2.4 : 5) * u, 8 * u, 0, 0, TAU);
    c.stroke();
  }
  anchor(c, ax, ay, u);
  splash(c, ax, surface, u, t - 1.3, 30);

  // пузыри и рыбки
  c.strokeStyle = "rgba(210,245,255,0.55)";
  c.lineWidth = 1.4 * u;
  for (let i = 0; i < 46; i++) {
    const life = (t * (0.12 + 0.2 * hash(i)) + hash(i + 7)) % 1;
    const y = surface + 20 * u + (1 - life) * depth * (0.25 + 0.75 * hash(i + 2));
    const x = (i < 16 ? ax : w * hash(i + 4)) + Math.sin(t * 3 + i) * 7 * u * calm;
    c.beginPath();
    c.arc(x, y, (1.5 + 3.5 * hash(i + 5)) * u, 0, TAU);
    c.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const dir = i % 2 ? 1 : -1;
    const x = ((((hash(i + 20) + t * 0.05 * dir * calm) % 1) + 1) % 1) * (w + 80) - 40;
    const y = surface + depth * (0.2 + 0.7 * hash(i + 21));
    fish(c, x, y, (7 + 6 * hash(i + 22)) * u, dir, i % 3 === 0 ? "#f0a64a" : "#9fd2d8");
  }
  c.restore();
  fade(c, w, h, 1 - smooth(0, 0.6, t));
}

export function seabed(c: CanvasRenderingContext2D, w: number, h: number, bed: number, u: number) {
  c.fillStyle = "#1c2c2a";
  c.beginPath();
  c.moveTo(0, bed + h);
  for (let x = 0; x <= w + 30; x += 30) c.lineTo(x, bed - 20 * u * hash(Math.round(x / 30)));
  c.lineTo(w, bed + h);
  c.fill();
  c.strokeStyle = "#2f6b52";
  c.lineWidth = 5 * u;
  c.lineCap = "round";
  for (let i = 0; i < 22; i++) {
    const x = w * hash(i + 60);
    const tall = (30 + 60 * hash(i + 61)) * u;
    c.beginPath();
    c.moveTo(x, bed);
    c.quadraticCurveTo(x + 18 * u * (hash(i) - 0.5) * 2, bed - tall * 0.5, x + 6 * u, bed - tall);
    c.stroke();
  }
}

/** Лежащий на боку корпус со сломанной мачтой и приоткрытым сундуком. */
export function wreck(c: CanvasRenderingContext2D, x: number, y: number, u: number, t: number, calm: number) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.13);
  c.fillStyle = "#3a2c22";
  c.beginPath();
  c.moveTo(-130 * u, -46 * u);
  c.quadraticCurveTo(-95 * u, 12 * u, 20 * u, 10 * u);
  c.quadraticCurveTo(110 * u, 4 * u, 140 * u, -70 * u);
  c.lineTo(62 * u, -44 * u);
  c.lineTo(40 * u, -62 * u);
  c.lineTo(18 * u, -36 * u);
  c.closePath();
  c.fill();
  c.strokeStyle = "#5a442f";
  c.lineWidth = 3 * u;
  for (let i = 1; i < 4; i++) {
    c.beginPath();
    c.moveTo(-122 * u + i * 8 * u, -46 * u + i * 13 * u);
    c.quadraticCurveTo(0, -30 * u + i * 13 * u, 126 * u - i * 12 * u, -66 * u + i * 13 * u);
    c.stroke();
  }
  c.lineWidth = 9 * u;
  c.beginPath();
  c.moveTo(-40 * u, -40 * u);
  c.lineTo(-66 * u, -170 * u);
  c.stroke();
  c.lineWidth = 5 * u;
  c.beginPath();
  c.moveTo(-96 * u, -132 * u);
  c.lineTo(-24 * u, -146 * u);
  c.stroke();
  c.restore();
  const cx = x - 160 * u;
  const cy = y - 4 * u;
  glow(c, cx, cy - 22 * u, 52 * u, "255,206,90", 0.35 + 0.15 * Math.sin(t * 3) * calm);
  c.fillStyle = "#7a5230";
  c.fillRect(cx - 24 * u, cy - 22 * u, 48 * u, 24 * u);
  c.fillStyle = "#e6c24a";
  c.fillRect(cx - 24 * u, cy - 26 * u, 48 * u, 6 * u);
  c.fillRect(cx - 4 * u, cy - 20 * u, 8 * u, 9 * u);
}

/** Два огромных глаза в темноте: кальмара пока не видно целиком. */
export function squidEyes(c: CanvasRenderingContext2D, x: number, y: number, u: number, t: number, open: number) {
  if (open <= 0) return;
  const blink = t % 2.6 < 0.14 ? 0.15 : 1;
  for (const dx of [-34, 34]) {
    glow(c, x + dx * u, y, 44 * u, "255,96,70", 0.4 * open);
    c.fillStyle = `rgba(255,190,90,${open})`;
    c.beginPath();
    c.ellipse(x + dx * u, y, 17 * u, 12 * u * open * blink, dx > 0 ? -0.25 : 0.25, 0, TAU);
    c.fill();
    c.fillStyle = `rgba(30,6,6,${open})`;
    c.beginPath();
    c.ellipse(x + dx * u, y, 3.5 * u, 10 * u * open * blink, 0, 0, TAU);
    c.fill();
  }
}

export function anchor(c: CanvasRenderingContext2D, x: number, y: number, u: number) {
  c.strokeStyle = "#5d6a72";
  c.lineWidth = 8 * u;
  c.lineCap = "round";
  c.beginPath();
  c.arc(x, y - 30 * u, 8 * u, 0, TAU);
  c.moveTo(x, y - 22 * u);
  c.lineTo(x, y + 26 * u);
  c.moveTo(x - 20 * u, y - 10 * u);
  c.lineTo(x + 20 * u, y - 10 * u);
  c.moveTo(x - 30 * u, y + 4 * u);
  c.quadraticCurveTo(x - 24 * u, y + 30 * u, x, y + 28 * u);
  c.quadraticCurveTo(x + 24 * u, y + 30 * u, x + 30 * u, y + 4 * u);
  c.stroke();
}

export function fish(c: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, s, s * 0.5, 0, 0, TAU);
  c.moveTo(x - dir * s * 0.8, y);
  c.lineTo(x - dir * s * 1.6, y - s * 0.5);
  c.lineTo(x - dir * s * 1.6, y + s * 0.5);
  c.fill();
}

export function fade(c: CanvasRenderingContext2D, w: number, h: number, a: number) {
  if (a <= 0) return;
  c.fillStyle = `rgba(4,14,22,${a})`;
  c.fillRect(0, 0, w, h);
}
