/** Левиафан-угорь: тело дугами из дна, гребень, светящиеся глаза, чёрные цепи до освобождения, разряды и открытая пасть в окне. */
import { ell } from "./kingdomFort";

type C = CanvasRenderingContext2D;
export interface LeviathanLook {
  /** 0 ждёт, 1..3 фазы боя. */
  phase: number;
  /** Выдохся - окно для удара. */
  weak: boolean;
  free: boolean;
  /** Замах перед атакой, 0..1. */
  cast: number;
  /** Цепи ещё держат (сам смирен, но не освобождён). */
  chained: boolean;
}

export function drawLeviathan(c: C, x: number, ground: number, z: number, now: number, o: LeviathanLook) {
  const skin = o.free ? "#3f9aa8" : o.phase === 3 ? "#28506a" : "#2a5a66";
  const belly = o.free ? "#bfeee0" : "#6a9a94";
  const droop = o.weak ? 26 * z : 0;
  const sway = (k: number) => Math.sin(now / (o.weak ? 1100 : 520) + k) * (o.weak ? 4 : 11) * z;
  ell(c, x, ground, 88 * z, 24 * z, "rgba(0,0,0,0.35)");

  // кольцо тела за спиной и шея к голове: цепочка кругов по кривой
  const path = (t: number): [number, number] => {
    const px = x + Math.sin(t * Math.PI * 2) * 74 * z * (1 - t * 0.5) + sway(t * 5) * t;
    const py = ground - 8 * z - Math.max(0, Math.sin(t * Math.PI * 1.5)) * 46 * z - t * t * (112 * z - droop);
    return [px, py];
  };
  const head = path(1);
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const [px, py] = path(t);
    const r = (9 + Math.sin(t * Math.PI) * 11 + t * 6) * z;
    if (i % 3 === 1) {
      c.fillStyle = o.free ? "#ffd27a" : "#123038";
      c.beginPath();
      c.moveTo(px - r * 0.5, py - r * 0.7);
      c.lineTo(px + sway(i) * 0.3, py - r * 1.8);
      c.lineTo(px + r * 0.5, py - r * 0.7);
      c.fill();
    }
    ell(c, px, py, r, r * 0.9, skin);
    ell(c, px, py + r * 0.35, r * 0.6, r * 0.35, belly);
  }

  // голова
  const [hx, hy] = head;
  const gape = (o.weak ? 10 : 4 + o.cast * 16) * z;
  ell(c, hx, hy - 12 * z, 30 * z, 20 * z, skin);
  ell(c, hx + 6 * z, hy + 4 * z + gape, 22 * z, 9 * z, belly);
  ell(c, hx + 8 * z, hy - 2 * z + gape * 0.4, 16 * z, Math.max(1, gape * 0.5), "#0a1418");
  for (const s of [-1, 1]) {
    c.fillStyle = o.free ? "#ffd27a" : "#1a3a46";
    c.beginPath();
    c.moveTo(hx + s * 22 * z, hy - 20 * z);
    c.quadraticCurveTo(hx + s * 52 * z, hy - 44 * z + sway(s) * 0.5, hx + s * 42 * z, hy - 6 * z);
    c.fill();
    c.strokeStyle = skin;
    c.lineWidth = 2.5 * z;
    c.beginPath();
    c.moveTo(hx + s * 14 * z, hy);
    c.quadraticCurveTo(hx + s * 34 * z, hy + 22 * z, hx + s * 30 * z + sway(s * 2), hy + 40 * z);
    c.stroke();
    if (o.weak && !o.free) {
      c.strokeStyle = "#d8f0ff";
      c.beginPath();
      c.moveTo(hx + s * 6 * z, hy - 18 * z);
      c.lineTo(hx + s * 16 * z, hy - 16 * z);
      c.stroke();
    } else ell(c, hx + s * 11 * z, hy - 18 * z, 5 * z, 3.5 * z, o.free ? "#ffe27a" : o.phase >= 2 ? "#b8f6ff" : "#ff7a4a");
  }

  // чёрные цепи
  if (o.chained && !o.free) {
    c.strokeStyle = "#0b0d12";
    c.lineWidth = 3 * z;
    for (const [t, dx] of [[0.35, -1], [0.6, 1], [0.85, -1]] as const) {
      const [px, py] = path(t);
      const ax = x + dx * 96 * z;
      for (let i = 0; i <= 9; i++) {
        const k = i / 9;
        c.beginPath();
        c.ellipse(px + (ax - px) * k, py + (ground - py) * k * k, 6 * z, 3.5 * z, i % 2 ? 0.9 : -0.3, 0, Math.PI * 2);
        c.stroke();
      }
    }
  }

  // разряды вдоль тела во второй и третьей фазе
  if (o.phase >= 2 && !o.weak && !o.free) {
    c.strokeStyle = "rgba(190,245,255,0.9)";
    c.lineWidth = 2 * z;
    const beat = Math.floor(now / 110);
    for (let i = 0; i < 3; i++) {
      const [px, py] = path(((beat * 7 + i * 11) % 24) / 24);
      c.beginPath();
      c.moveTo(px, py);
      for (let k = 1; k <= 4; k++) c.lineTo(px + Math.sin(beat + i * 3 + k * 2.4) * 16 * z, py - k * 9 * z);
      c.stroke();
    }
  }
}
