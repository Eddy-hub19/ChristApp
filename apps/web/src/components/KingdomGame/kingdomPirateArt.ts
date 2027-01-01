/**
 * Пираты-еноты (подэтап 5.5): большой чёрный корабль и сами еноты. Только рисунок: им пользуются катсцены и сцены боя.
 */
import { glow, mix, TAU } from "./tutorial/intro/cinematic/iso";

export interface PirateLook {
  /** 0..1 - пробоины в борту. */
  damage?: number;
  /** 0..1 - пожар на палубе и парусах. */
  fire?: number;
}

const hash = (i: number) => {
  const v = Math.sin(i * 91.7 + 13.1) * 43758.5453;
  return v - Math.floor(v);
};

export function flame(c: CanvasRenderingContext2D, x: number, y: number, s: number, time: number, seed: number) {
  glow(c, x, y - s * 0.4, s * 2.2, "255,140,40", 0.4);
  for (let i = 0; i < 3; i++) {
    const h = s * (1.1 + 0.45 * Math.sin(time * 11 + seed + i * 2)) * (1 - i * 0.25);
    const w = s * (0.6 - i * 0.15);
    c.fillStyle = ["#d8431f", "#ff9a2a", "#ffe27a"][i];
    c.beginPath();
    c.moveTo(x - w, y);
    c.quadraticCurveTo(x - w * 0.9, y - h * 0.6, x + Math.sin(time * 7 + seed) * w * 0.5, y - h * 1.4);
    c.quadraticCurveTo(x + w * 0.9, y - h * 0.6, x + w, y);
    c.fill();
  }
  c.fillStyle = "rgba(40,36,36,0.35)";
  for (let i = 0; i < 3; i++) {
    const life = (time * 0.4 + i / 3 + hash(seed)) % 1;
    c.beginPath();
    c.arc(x + life * s * 1.6, y - s * 2 - life * s * 4, s * (0.4 + life), 0, TAU);
    c.fill();
  }
}

/** Мордочка енота на флаге и парусе. */
export function badge(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.fillStyle = "#d8dde0";
  c.beginPath();
  c.moveTo(x - r, y - r);
  c.lineTo(x - r * 0.3, y - r * 0.5);
  c.lineTo(x + r * 0.3, y - r * 0.5);
  c.lineTo(x + r, y - r);
  c.lineTo(x + r * 0.9, y + r * 0.2);
  c.lineTo(x, y + r);
  c.lineTo(x - r * 0.9, y + r * 0.2);
  c.fill();
  c.fillStyle = "#1b1e22";
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + side * r * 0.42, y - r * 0.05, r * 0.34, r * 0.24, side * 0.4, 0, TAU);
    c.fill();
  }
  c.beginPath();
  c.arc(x, y + r * 0.55, r * 0.16, 0, TAU);
  c.fill();
  c.fillStyle = "#ffd75e";
  for (const side of [-1, 1]) c.fillRect(x + side * r * 0.42 - r * 0.07, y - r * 0.12, r * 0.14, r * 0.14);
}

/**
 * Галеон пиратов в профиль, носом влево. (x, y) - середина ватерлинии, `u` - масштаб (длина корпуса ≈ 520·u).
 */
export function drawPirateShip(c: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, { damage = 0, fire = 0 }: PirateLook = {}) {
  const P = (px: number, py: number): [number, number] => [x + px * u, y + py * u];
  const path = (pts: readonly (readonly [number, number])[]) => {
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(...P(px, py)) : c.moveTo(...P(px, py))));
  };
  const poly = (pts: readonly (readonly [number, number])[], fill: string) => {
    path(pts);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  const stroke = (pts: readonly (readonly [number, number])[], color: string, width: number) => {
    path(pts);
    c.strokeStyle = color;
    c.lineWidth = width * u;
    c.stroke();
  };
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";

  // мачты и паруса
  const masts = [
    { x: -120, top: -330, w: 150 },
    { x: 30, top: -400, w: 176 },
    { x: 170, top: -300, w: 128 },
  ];
  masts.forEach((m, n) => {
    stroke([[m.x, -60], [m.x, m.top]], "#33231a", 11);
    const tiers = n === 1 ? 3 : 2;
    const span = (-80 - (m.top + 30)) / tiers;
    for (let t = 0; t < tiers; t++) {
      const top = m.top + 30 + t * span;
      const h = span * 0.86;
      const half = (m.w / 2) * (0.7 + (0.3 * (t + 1)) / tiers);
      const belly = (22 + Math.sin(time * 1.8 + n + t) * 5) * u;
      c.beginPath();
      c.moveTo(...P(m.x - half, top));
      c.lineTo(...P(m.x + half, top));
      c.quadraticCurveTo(x + (m.x + half * 0.9) * u - belly, y + (top + h * 0.55) * u, ...P(m.x + half, top + h));
      // рваный нижний край
      for (let i = 1; i <= 6; i++) c.lineTo(...P(m.x + half - (i * half) / 3, top + h - (i % 2 ? 12 : 0)));
      c.quadraticCurveTo(x + (m.x - half * 1.1) * u - belly, y + (top + h * 0.55) * u, ...P(m.x - half, top));
      c.fillStyle = "#2b2f36";
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = "#8e2f36";
      for (let i = -2; i <= 2; i += 2) c.fillRect(x + (m.x + i * half * 0.36 - half * 0.16) * u - belly * 0.5, y + top * u, half * 0.32 * u, h * u);
      c.restore();
      stroke([[m.x - half - 8, top], [m.x + half + 8, top]], "#4a3424", 7);
      if (n === 1 && t === 1) badge(c, x + m.x * u - belly * 0.7, y + (top + h * 0.48) * u, 30 * u);
      if (fire > 0 && hash(n * 7 + t) < fire * 0.7) flame(c, ...P(m.x - half * 0.4, top + h * 0.8), 16 * u, time, n * 7 + t);
    }
  });
  // воронье гнездо с дозорным флагом
  poly([[8, -408], [52, -408], [46, -384], [14, -384]], "#4a3424");
  const wave = Math.sin(time * 5) * 8;
  poly([[30, -408], [30, -470], [110, -462 + wave], [96, -440 + wave], [112, -418 + wave], [30, -428]], "#15171b");
  badge(c, x + 64 * u, y + (-446 + wave * 0.5) * u, 13 * u);
  // снасти
  stroke([[-340, -108], [-120, -330], [30, -400], [170, -300], [270, -132]], "rgba(30,22,18,0.8)", 2.5);

  // корпус: высокая корма, длинный бушприт
  stroke([[-236, -76], [-350, -118]], "#33231a", 12);
  poly([[-262, -84], [-210, -56], [110, -50], [150, -130], [276, -142], [262, -20], [196, 34], [-180, 36], [-232, -6]], "#3a2a22");
  poly([[-232, -6], [262, -20], [196, 34], [-180, 36]], "#281c18");
  c.save();
  for (const [dy, color] of [[-34, "#6b1f27"], [-16, "#4f3a2c"], [12, "#4f3a2c"]] as const) stroke([[-236, dy - 8], [0, dy], [264, dy - 14]], color, dy === -34 ? 10 : 4);
  c.restore();
  stroke([[-262, -84], [-210, -56], [110, -50], [150, -130], [276, -142]], "#d9a13a", 6);
  // окна кормы и пушечные порты
  for (let i = 0; i < 3; i++) {
    glow(c, ...P(178 + i * 32, -96), 22 * u, "255,190,80", 0.5);
    c.fillStyle = "#ffca62";
    c.fillRect(x + (168 + i * 32) * u, y - 108 * u, 18 * u, 24 * u);
  }
  for (let i = 0; i < 7; i++) {
    const px = -170 + i * 58;
    c.fillStyle = "#14100e";
    c.fillRect(x + (px - 13) * u, y - 12 * u, 26 * u, 22 * u);
    c.fillStyle = "#565c63";
    c.beginPath();
    c.arc(...P(px, -1), 7.5 * u, 0, TAU);
    c.fill();
  }
  // носовая фигура - золотая голова енота
  c.fillStyle = "#d9a13a";
  c.beginPath();
  c.arc(...P(-264, -74), 19 * u, 0, TAU);
  c.fill();
  badge(c, ...P(-268, -74), 14 * u);
  // фонарь на корме
  glow(c, ...P(282, -172), 46 * u, "255,180,70", 0.55 + 0.1 * Math.sin(time * 8));
  stroke([[272, -142], [282, -166]], "#33231a", 5);
  c.fillStyle = "#ffd75e";
  c.fillRect(x + 273 * u, y - 184 * u, 18 * u, 22 * u);

  const holes = Math.round(damage * 6);
  for (let i = 0; i < holes; i++) {
    const hx = -160 + hash(i + 3) * 340;
    const hy = -36 + hash(i + 9) * 50;
    poly(Array.from({ length: 8 }, (_, k) => {
      const a = (k / 8) * TAU;
      const r = (k % 2 ? 9 : 19) * (0.8 + hash(i * 8 + k) * 0.5);
      return [hx + Math.cos(a) * r, hy + Math.sin(a) * r * 0.8] as const;
    }), "#0b0807");
  }
  for (let i = 0; i < Math.round(fire * 6); i++) flame(c, ...P(mix(-190, 220, hash(i + 20)), -58), 22 * u, time, i + 30);
  c.restore();
}

export interface RaccoonLook {
  captain?: boolean;
  /** 1 - смотрит вправо, -1 - влево. */
  face?: 1 | -1;
  /** Что в лапе. */
  holds?: "sabre" | "spyglass" | "torch" | null;
  time: number;
}

/** Енот-пират, стоящий на (x, ground); `r` - размер туловища. */
export function drawRaccoon(c: CanvasRenderingContext2D, x: number, ground: number, r: number, { captain = false, face = -1, holds = "sabre", time }: RaccoonLook) {
  c.save();
  c.translate(x, ground);
  c.scale(face, 1);
  const breath = Math.sin(time * 2.6 + x) * r * 0.03;
  const oval = (px: number, py: number, rx: number, ry: number, color: string, rot = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(px * r, py * r, rx * r, ry * r, rot, 0, TAU);
    c.fill();
  };
  oval(0, 0, 0.8, 0.18, "rgba(30,18,10,0.35)");
  // полосатый хвост
  const sway = Math.sin(time * 3) * 0.1;
  for (let i = 0; i < 6; i++) oval(-0.55 - i * 0.19, -0.5 - i * i * 0.032 + sway * i * 0.2, 0.3 - i * 0.018, 0.25 - i * 0.015, i % 2 ? "#2b2e33" : "#8b929a");
  for (const dx of [-0.28, 0.28]) oval(dx, -0.14, 0.2, 0.16, "#2b2e33");
  // туловище: камзол капитана или тельняшка
  oval(0, -0.72, 0.55, 0.62, captain ? "#7a1f2b" : "#8b929a");
  if (captain) {
    oval(0.08, -0.66, 0.22, 0.46, "#c9cdd2");
    c.fillStyle = "#e6c24a";
    for (let i = 0; i < 3; i++) oval(0.36, -0.92 + i * 0.24, 0.06, 0.06, "#e6c24a");
    c.fillRect(-0.55 * r, -0.5 * r, 1.1 * r, 0.12 * r);
  } else {
    c.strokeStyle = "#3d6fb4";
    c.lineWidth = r * 0.11;
    for (const py of [-0.86, -0.62, -0.4]) {
      c.beginPath();
      c.moveTo(-0.46 * r, py * r);
      c.quadraticCurveTo(0, (py + 0.12) * r, 0.46 * r, py * r);
      c.stroke();
    }
  }
  // голова
  c.translate(0, breath);
  const ear = (px: number) => {
    c.fillStyle = "#6d747c";
    c.beginPath();
    c.moveTo((px - 0.2) * r, -1.62 * r);
    c.lineTo(px * r, -2.02 * r);
    c.lineTo((px + 0.2) * r, -1.62 * r);
    c.fill();
  };
  ear(-0.34);
  ear(0.42);
  oval(0.06, -1.44, 0.56, 0.46, "#a7aeb5");
  oval(0.3, -1.46, 0.42, 0.2, "#23262b", -0.1);
  oval(-0.2, -1.44, 0.22, 0.17, "#23262b", 0.25);
  oval(0.32, -1.24, 0.28, 0.19, "#e8ebee");
  oval(0.58, -1.28, 0.09, 0.08, "#15171b");
  oval(0.34, -1.48, 0.085, 0.095, "#ffd75e");
  oval(0.36, -1.48, 0.035, 0.06, "#15171b");
  if (captain) {
    // повязка на дальнем глазу и треуголка с пером
    oval(-0.12, -1.46, 0.14, 0.14, "#15171b");
    c.fillStyle = "#1f2228";
    c.beginPath();
    c.moveTo(-0.72 * r, -1.74 * r);
    c.quadraticCurveTo(0.05 * r, -2.6 * r, 0.82 * r, -1.74 * r);
    c.quadraticCurveTo(0.05 * r, -1.96 * r, -0.72 * r, -1.74 * r);
    c.fill();
    c.strokeStyle = "#e6c24a";
    c.lineWidth = r * 0.06;
    c.stroke();
    badge(c, 0.06 * r, -2.02 * r, 0.14 * r);
    c.strokeStyle = "#d8485c";
    c.lineWidth = r * 0.12;
    c.beginPath();
    c.moveTo(-0.3 * r, -2.1 * r);
    c.quadraticCurveTo(-0.8 * r, -2.6 * r, -1.0 * r, -2.2 * r);
    c.stroke();
  } else {
    c.fillStyle = "#b52f3c";
    c.beginPath();
    c.ellipse(0.04 * r, -1.72 * r, 0.52 * r, 0.24 * r, 0, Math.PI, TAU);
    c.fill();
    oval(-0.52, -1.66, 0.13, 0.1, "#b52f3c");
  }
  c.translate(0, -breath);
  // лапа с предметом
  oval(0.5, -0.74, 0.17, 0.14, "#6d747c", 0.5);
  c.lineCap = "round";
  if (holds === "sabre") {
    c.strokeStyle = "#e4ecef";
    c.lineWidth = r * 0.11;
    c.beginPath();
    c.moveTo(0.64 * r, -0.76 * r);
    c.quadraticCurveTo(1.25 * r, -1.05 * r, 1.2 * r, -1.62 * r);
    c.stroke();
    c.strokeStyle = "#e6c24a";
    c.beginPath();
    c.moveTo(0.54 * r, -0.9 * r);
    c.lineTo(0.76 * r, -0.62 * r);
    c.stroke();
  } else if (holds === "spyglass") {
    c.strokeStyle = "#b08a3a";
    c.lineWidth = r * 0.22;
    c.beginPath();
    c.moveTo(0.42 * r, -1.44 * r);
    c.lineTo(1.3 * r, -1.52 * r);
    c.stroke();
    glow(c, 1.34 * r, -1.52 * r, 0.3 * r, "220,250,255", 0.8);
  } else if (holds === "torch") {
    c.strokeStyle = "#6b4a2c";
    c.lineWidth = r * 0.14;
    c.beginPath();
    c.moveTo(0.6 * r, -0.6 * r);
    c.lineTo(0.9 * r, -1.3 * r);
    c.stroke();
    flame(c, 0.93 * r, -1.34 * r, 0.22 * r, time, 5);
  }
  c.restore();
}
