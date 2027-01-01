/** Брама Варрена (51): две створки в земляной арке, три шестерни на стене и рычаг. Состояние приходит снаружи, здесь только рисунок. */
import { TAU } from "./tutorial/intro/cinematic/iso";

export interface GateState {
  /** Сколько шестерён на местах, 0..3. */
  gears: number;
  /** Рычаг удерживают или заклинили. */
  lever: boolean;
  wedged: boolean;
  /** Насколько открыты створки, 0..1. */
  open: number;
}

const SLOTS = [[-66, -86, 17], [-66, -52, 13], [66, -74, 19]] as const;

function gear(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 20; i++) {
    const ang = a + (i * TAU) / 20;
    const rr = i % 4 < 2 ? r : r * 0.76;
    c.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
  }
  c.closePath();
  c.fill();
  c.fillStyle = "#3a2a1a";
  c.beginPath();
  c.arc(x, y, r * 0.28, 0, TAU);
  c.fill();
}

export function drawWarrenGate(c: CanvasRenderingContext2D, x: number, y: number, z: number, s: GateState, now: number) {
  const P = (px: number, py: number): [number, number] => [x + px * z, y + py * z];
  const arch = (r: number, top: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(...P(-r, 0));
    c.lineTo(...P(-r, top));
    c.quadraticCurveTo(...P(-r, top - r), ...P(0, top - r));
    c.quadraticCurveTo(...P(r, top - r), ...P(r, top));
    c.lineTo(...P(r, 0));
    c.closePath();
    c.fill();
  };
  arch(88, -62, "#5a402a");
  arch(52, -56, "#150d07");
  // свет города за створками
  if (s.open > 0) arch(46, -54, `rgba(255,196,110,${0.75 * s.open})`);
  const leaf = 48 * (1 - s.open * 0.86);
  for (const side of [-1, 1]) {
    const edge = side * 48;
    c.fillStyle = "#8a5a32";
    c.fillRect(x + Math.min(edge, edge - side * leaf) * z, y - 96 * z, leaf * z, 96 * z);
    c.fillStyle = "#5f3d20";
    for (const py of [-78, -22]) c.fillRect(x + Math.min(edge, edge - side * leaf) * z, y + py * z, leaf * z, 7 * z);
  }
  // морковный герб над аркой
  c.fillStyle = "#f08a2a";
  c.beginPath();
  c.moveTo(...P(-9, -134));
  c.lineTo(...P(9, -134));
  c.lineTo(...P(0, -110));
  c.fill();
  c.fillStyle = "#3f8f4f";
  c.fillRect(x - 2 * z, y - 146 * z, 4 * z, 12 * z);
  // шестерни: крутятся, пока ворота движутся
  const moving = s.open > 0 && s.open < 1;
  SLOTS.forEach(([px, py, r], i) => {
    if (i < s.gears) gear(c, ...P(px, py), r * z, moving ? (now / 300) * (i % 2 ? -1 : 1) : 0, "#c9a15a");
    else {
      c.strokeStyle = "rgba(255,225,150,0.5)";
      c.setLineDash([3 * z, 3 * z]);
      c.lineWidth = 1.5 * z;
      c.beginPath();
      c.arc(...P(px, py), r * z, 0, TAU);
      c.stroke();
      c.setLineDash([]);
    }
  });
  c.strokeStyle = "#7a5a34";
  c.lineWidth = 5 * z;
  c.beginPath();
  c.moveTo(...P(98, -10));
  c.lineTo(...P(s.lever ? 116 : 84, -44));
  c.stroke();
  c.fillStyle = "#d8485c";
  c.beginPath();
  c.arc(...P(s.lever ? 116 : 84, -46), 6 * z, 0, TAU);
  c.fill();
  if (s.wedged) {
    c.fillStyle = "#b98a4a";
    c.beginPath();
    c.moveTo(...P(96, -4));
    c.lineTo(...P(120, -4));
    c.lineTo(...P(120, -20));
    c.fill();
  }
}
