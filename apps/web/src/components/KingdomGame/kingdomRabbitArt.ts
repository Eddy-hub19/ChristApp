/**
 * Кролики Королевства (главы 12-13): выразительные персонажи для катсцен и поселения. Уши живут своей жизнью, моргают, машут лапой;
 * роль различается одеждой. Только рисунок.
 */
import { TAU } from "./tutorial/intro/cinematic/iso";

export type RabbitRole = "folk" | "sailor" | "captain" | "queen" | "cook" | "guard";

export interface RabbitLook {
  role?: RabbitRole;
  fur?: string;
  face?: 1 | -1;
  time: number;
  /** 0..1 - машет лапой. */
  wave?: number;
  /** Рот открыт: говорит, ест или радуется. */
  joy?: boolean;
  /** Постоянное зерно для движений и цвета одежды; в мире обязательно, иначе дрожит при движении камеры. */
  seed?: number;
}

export const FUR = ["#d9c2a3", "#f1ece3", "#a98e74", "#8f8a86", "#c9a27e"] as const;

/** Кролик, стоящий на (x, ground); `r` - размер туловища. */
export function drawRabbit(c: CanvasRenderingContext2D, x: number, ground: number, r: number, { role = "folk", fur = FUR[0], face = 1, time, wave = 0, joy = false, seed: own }: RabbitLook) {
  c.save();
  c.translate(x, ground);
  c.scale(face, 1);
  const oval = (px: number, py: number, rx: number, ry: number, color: string, rot = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(px * r, py * r, rx * r, ry * r, rot, 0, TAU);
    c.fill();
  };
  const seed = own ?? x * 0.013;
  const breath = Math.sin(time * 2.4 + seed) * 0.03;
  oval(0, 0, 0.72, 0.16, "rgba(30,20,10,0.3)");
  oval(-0.5, -0.42, 0.22, 0.22, "#fbf7ee"); // хвостик
  for (const dx of [-0.26, 0.3]) oval(dx, -0.1, 0.3, 0.14, fur);
  oval(0, -0.64, 0.46, 0.58, fur);
  oval(0.1, -0.56, 0.24, 0.38, "#fbf3e6");
  // одежда
  if (role === "sailor") {
    c.strokeStyle = "#2e6da4";
    c.lineWidth = r * 0.1;
    for (const py of [-0.8, -0.56, -0.34]) {
      c.beginPath();
      c.moveTo(-0.4 * r, py * r);
      c.quadraticCurveTo(0, (py + 0.1) * r, 0.42 * r, py * r);
      c.stroke();
    }
  } else if (role === "captain") {
    oval(0, -0.66, 0.47, 0.5, "#27476e");
    oval(0.08, -0.62, 0.16, 0.38, "#fbf3e6");
    for (let i = 0; i < 3; i++) oval(0.3, -0.86 + i * 0.2, 0.05, 0.05, "#e8c35a");
  } else if (role === "queen") {
    oval(0, -0.56, 0.52, 0.56, "#7a3f8f");
    oval(0, -0.98, 0.36, 0.12, "#fbf7ee");
    for (let i = -2; i <= 2; i++) oval(i * 0.16, -0.98, 0.04, 0.04, "#3a2a2a");
  } else if (role === "cook") {
    oval(0.06, -0.5, 0.34, 0.42, "#fbfbfb");
    c.fillStyle = "#d8485c";
    c.fillRect(-0.28 * r, -0.94 * r, 0.62 * r, 0.1 * r);
  } else if (role === "guard") {
    oval(0, -0.66, 0.47, 0.5, "#6a7d4a");
    c.strokeStyle = "#7a5230";
    c.lineWidth = r * 0.09;
    c.beginPath();
    c.moveTo(0.62 * r, 0);
    c.lineTo(0.62 * r, -2.1 * r);
    c.stroke();
    oval(0.62, -2.18, 0.1, 0.2, "#c9cdd2");
  } else oval(0, -0.86, 0.4, 0.16, ["#d8485c", "#3f8f4f", "#e0a030", "#3d6fb4"][Math.abs(Math.floor(seed * 11)) % 4]);
  // лапы
  const lift = wave > 0 ? Math.sin(time * 9) * 0.5 : 0;
  oval(-0.34, -0.66, 0.13, 0.22, fur, 0.5);
  if (wave > 0) oval(0.52 + lift * 0.16, -1.12, 0.12, 0.26, fur, -0.5 + lift * 0.5);
  else oval(0.36, -0.62, 0.13, 0.22, fur, -0.5);
  c.translate(0, breath * r);
  // уши: покачиваются, одно иногда подгибается
  const twitch = (time * 0.37 + seed) % 1 < 0.12 ? 0.35 : 0;
  for (const [side, extra] of [[-1, 0], [1, twitch]] as const) {
    const lean = side * 0.14 + Math.sin(time * 1.7 + side + seed) * 0.06 + extra;
    c.save();
    c.translate(side * 0.2 * r, -1.62 * r);
    c.rotate(lean);
    oval(0, -0.42, 0.14, 0.5, fur);
    oval(0, -0.42, 0.07, 0.36, "#eaa6ae");
    c.restore();
  }
  oval(0.04, -1.36, 0.46, 0.4, fur);
  oval(0.16, -1.2, 0.26, 0.17, "#fbf3e6");
  const blink = (time * 0.29 + seed) % 1 < 0.05;
  for (const px of [-0.08, 0.3]) {
    oval(px, -1.44, 0.085, blink ? 0.015 : 0.11, "#241812");
    if (!blink) oval(px + 0.03, -1.48, 0.03, 0.035, "#fff");
  }
  oval(-0.18, -1.24, 0.1, 0.06, "rgba(232,130,140,0.55)");
  oval(0.18, -1.27, 0.065, 0.045, "#d87680");
  if (joy) {
    oval(0.18, -1.12, 0.09, 0.08, "#7a2f38");
  } else {
    c.strokeStyle = "#6a4a3a";
    c.lineWidth = r * 0.035;
    c.beginPath();
    c.moveTo(0.06 * r, -1.14 * r);
    c.quadraticCurveTo(0.18 * r, -1.07 * r, 0.3 * r, -1.14 * r);
    c.stroke();
  }
  c.fillStyle = "#fff";
  c.fillRect(0.14 * r, -1.13 * r, 0.08 * r, 0.09 * r);
  // головные уборы
  if (role === "captain") {
    c.fillStyle = "#1d3252";
    c.beginPath();
    c.ellipse(0.04 * r, -1.72 * r, 0.44 * r, 0.22 * r, 0, Math.PI, TAU);
    c.fill();
    c.fillStyle = "#e8c35a";
    c.fillRect(-0.4 * r, -1.75 * r, 0.9 * r, 0.08 * r);
    oval(0.04, -1.84, 0.07, 0.07, "#e8c35a");
  } else if (role === "sailor") {
    oval(0.04, -1.74, 0.34, 0.1, "#fbfbfb");
    oval(0.04, -1.84, 0.08, 0.08, "#d8485c");
  } else if (role === "queen") {
    c.fillStyle = "#f0c24a";
    c.beginPath();
    c.moveTo(-0.28 * r, -1.68 * r);
    for (let i = 0; i < 3; i++) {
      c.lineTo((-0.2 + i * 0.22) * r, -2.04 * r);
      c.lineTo((-0.08 + i * 0.22) * r, -1.84 * r);
    }
    c.lineTo(0.38 * r, -1.68 * r);
    c.fill();
    for (const px of [-0.06, 0.06, 0]) oval(px + 0.02, -1.76 - (px ? 0 : 0.05), 0.05, 0.05, "#3f8f4f"); // клевер
  } else if (role === "cook") {
    for (const [px, py, s] of [[-0.18, -1.9, 0.18], [0.04, -2.0, 0.22], [0.28, -1.9, 0.18]]) oval(px, py, s, s, "#fff");
    c.fillStyle = "#fff";
    c.fillRect(-0.24 * r, -1.9 * r, 0.56 * r, 0.22 * r);
  }
  c.restore();
}
