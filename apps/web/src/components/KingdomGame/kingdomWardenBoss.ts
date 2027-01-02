/**
 * Страж затопленного храма (глава 15): великан из камня и корней с рогами-ветвями и кристаллом в груди. Только рисунок:
 * фазу, замах и слабость задаёт вызывающий. Освобождённый светится тёплым золотом и склоняет голову.
 */
import { ell, poly } from "./kingdomFort";

type C = CanvasRenderingContext2D;

export interface WardenLook {
  /** 1 - корни, 2 - вода, 3 - рушит платформы; 0 - дремлет. */
  phase?: 0 | 1 | 2 | 3;
  /** Замах перед ударом 0..1: руки идут вверх, по полу - тревожное кольцо. */
  cast?: number;
  /** Ослаблен механизмом: оседает, кристалл открыт. */
  weak?: boolean;
  free?: boolean;
}

const AURA = ["#6fae72", "#7fc85a", "#4aa8e8", "#e0663a"] as const;

function limb(c: C, pts: readonly (readonly [number, number])[], width: number, color: string) {
  c.strokeStyle = color;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(...pts[0]);
  c.quadraticCurveTo(...pts[1], ...pts[2]);
  c.stroke();
}

export function drawWardenGuardian(c: C, x: number, ground: number, z: number, now: number, { phase = 0, cast = 0, weak = false, free = false }: WardenLook = {}) {
  const t = now / 1000;
  const breathe = Math.sin(t * (phase ? 2.4 : 1.1)) * 3 * z;
  const sag = (weak ? 22 : free ? 10 : phase ? 0 : 16) * z;
  const aura = free ? "#ffd76a" : AURA[phase];
  const y = ground + sag - breathe;
  const P = (dx: number, dy: number): [number, number] => [x + dx * z, y + dy * z];
  const stone = free ? "#8a9a84" : "#4a5a50";
  const dark = free ? "#6d7d6a" : "#33413a";
  const root = free ? "#8a6a42" : "#3e3222";

  ell(c, x, ground + 4 * z, 68 * z, 24 * z, "rgba(0,0,0,0.38)");
  if (cast > 0) {
    c.strokeStyle = `rgba(255,120,70,${0.4 + cast * 0.6})`;
    c.lineWidth = 4 * z;
    c.beginPath();
    c.ellipse(x, ground, (60 + cast * 60) * z, (22 + cast * 22) * z, 0, 0, Math.PI * 2);
    c.stroke();
  }
  // ноги-глыбы
  for (const s of [-1, 1]) poly(c, [{ X: x + s * 12 * z, Y: y - 40 * z }, { X: x + s * 38 * z, Y: y - 36 * z }, { X: x + s * 44 * z, Y: ground }, { X: x + s * 14 * z, Y: ground }], dark);
  // руки-корни с кулаками: в замахе поднимаются
  for (const s of [-1, 1]) {
    const lift = cast * 70 + (phase ? Math.sin(t * 2 + s) * 5 : 0);
    const hand = P(s * (66 + cast * 8), -34 - lift);
    limb(c, [P(s * 34, -98), P(s * 74, -92 - lift * 0.4), hand], 17 * z, dark);
    limb(c, [P(s * 34, -96), P(s * 66, -70 - lift * 0.5), hand], 5 * z, root);
    ell(c, hand[0], hand[1], 16 * z, 14 * z, stone);
  }
  // туловище
  poly(c, [P(-40, -36), P(-48, -96), P(-22, -122), P(22, -122), P(48, -96), P(40, -36), P(0, -26)].map(([X, Y]) => ({ X, Y })), stone);
  poly(c, [P(0, -122), P(22, -122), P(48, -96), P(40, -36), P(0, -26)].map(([X, Y]) => ({ X, Y })), dark);
  for (const [dx, dy, r] of [[-30, -108, 14], [28, -104, 11], [-16, -40, 10]] as const) ell(c, ...P(dx, dy), r * z, r * 0.6 * z, free ? "#7fbf5a" : "#4f7a44");
  if (free) for (const [dx, dy] of [[-30, -112], [30, -108], [-14, -42]] as const) ell(c, ...P(dx, dy), 4 * z, 3 * z, "#ffd3e4");
  // трещины проклятия
  if (!free) {
    c.strokeStyle = "rgba(160,90,220,0.75)";
    c.lineWidth = 2 * z;
    for (const line of [[[-8, -74], [-24, -64], [-22, -46]], [[10, -70], [28, -80], [36, -66]], [[2, -60], [6, -44], [-2, -32]]] as [number, number][][]) {
      c.beginPath();
      c.moveTo(...P(...line[0]));
      c.lineTo(...P(...line[1]));
      c.lineTo(...P(...line[2]));
      c.stroke();
    }
  }
  // кристалл в груди
  const pulse = 0.5 + 0.5 * Math.sin(t * (weak ? 7 : 2.4));
  const [kx, ky] = P(0, -76);
  const g = c.createRadialGradient(kx, ky, 1, kx, ky, (weak ? 46 : 30) * z);
  g.addColorStop(0, aura);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.globalAlpha = 0.45 + pulse * 0.4;
  c.fillStyle = g;
  c.beginPath();
  c.arc(kx, ky, (weak ? 46 : 30) * z, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  poly(c, [{ X: kx, Y: ky - 15 * z }, { X: kx + 10 * z, Y: ky }, { X: kx, Y: ky + 15 * z }, { X: kx - 10 * z, Y: ky }], aura);
  // голова и рога-ветви
  const bow = (weak || free ? 10 : phase ? 0 : 8) + Math.sin(t * 0.8) * 1.5;
  ell(c, ...P(0, -134 + bow), 22 * z, 20 * z, stone);
  ell(c, ...P(0, -122 + bow), 14 * z, 10 * z, dark);
  for (const s of [-1, 1]) {
    limb(c, [P(s * 14, -148 + bow), P(s * 52, -176 + bow), P(s * 40, -128 + bow)], 9 * z, root);
    limb(c, [P(s * 28, -162 + bow), P(s * 40, -190 + bow), P(s * 58, -192 + bow)], 5 * z, root);
    const eye = phase === 0 && !free ? 0.8 : 3.4;
    ell(c, ...P(s * 8, -137 + bow), 3.6 * z, eye * z, aura);
  }
  // вторая и третья фазы: капли и осколки вокруг
  if (phase >= 2 && !free)
    for (let i = 0; i < 8; i++) {
      const a = t * (phase === 3 ? 1.9 : 1.1) + (i * Math.PI) / 4;
      const q = P(Math.cos(a) * 84, -70 + Math.sin(a) * 26);
      if (phase === 2) ell(c, q[0], q[1], 4 * z, 6 * z, "rgba(140,210,255,0.85)");
      else poly(c, [{ X: q[0], Y: q[1] - 7 * z }, { X: q[0] + 6 * z, Y: q[1] + 3 * z }, { X: q[0] - 6 * z, Y: q[1] + 5 * z }], "#8a8f98");
    }
}
