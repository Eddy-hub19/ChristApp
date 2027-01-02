/**
 * Стройплощадка корабля (подэтап 5.2): размеченная площадка у восточного борта, видимый контур будущего корабля
 * и перелёт сданных материалов из овечки на корпус. Только рисунок.
 */
import { SHIP, SHIP_STAGES, SHIP_CODES, type ShipCode } from "./kingdomMap";
import { DINGHY_BUILD } from "./kingdomDinghy";
import { deckU, deckHalf, shipScreenOffset, MAST_TOP, sheer } from "./kingdomShip";

type Scr = (x: number, y: number) => { X: number; Y: number };

/** Доля внесённых материалов текущей части (0..1). */
export function shipPart(stage: number, sd: readonly number[]): number {
  const need = SHIP_STAGES[stage]?.need;
  if (!need) return 0;
  let all = 0;
  let got = 0;
  SHIP_CODES.forEach((c, i) => {
    all += need[c] ?? 0;
    got += Math.min(need[c] ?? 0, sd[i] ?? 0);
  });
  return all ? got / all : 0;
}

/** Куда на корпусе ложится материал каждой из девяти частей: (поперёк, вдоль от кормы, высота). */
const TARGETS: readonly (readonly [number, number, number])[] = [
  [0, 0.5, 6],
  [30, 0.42, 38],
  [60, 0.55, 34],
  [10, 0.5, 66],
  [0, 0.2, 84],
  [0, 0.55, 190],
  [0, 0.62, 150],
  [12, 0.3, 96],
  [20, 0.9, 80],
];

/** Пунктирная площадка на земле: сюда встаёт овечка с материалами. */
export function drawShipSite(c: CanvasRenderingContext2D, scr: Scr, z: number, now: number) {
  const S = SHIP.site;
  const pts = [scr(S.x0, S.y0), scr(S.x1, S.y0), scr(S.x1, S.y1), scr(S.x0, S.y1)];
  c.save();
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p.X, p.Y) : c.moveTo(p.X, p.Y)));
  c.closePath();
  c.fillStyle = `rgba(255,214,120,${0.1 + 0.05 * Math.sin(now / 420)})`;
  c.fill();
  c.strokeStyle = "rgba(255,226,150,0.9)";
  c.lineWidth = 2.4 * z;
  c.setLineDash([12 * z, 8 * z]);
  c.lineDashOffset = -(now / 60) * z;
  c.stroke();
  c.restore();
}

/** Контур будущего корабля над стапелем: палуба, борта, форштевни и мачта. Рисуется поверх уже построенного, тонко. */
export function drawShipBlueprint(c: CanvasRenderingContext2D, scr: Scr, z: number) {
  const o = scr(SHIP.slip.cx, SHIP.slip.y0);
  const P = (v: number, u: number, h: number): [number, number] => {
    const [x, y] = shipScreenOffset(v, u, h, false);
    return [o.X + x * z, o.Y + y * z];
  };
  const line = (pts: [number, number][]) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  };
  const N = 30;
  const along = Array.from({ length: N + 1 }, (_, i) => (i / N) * SHIP.len);
  c.save();
  c.strokeStyle = "rgba(220,244,255,0.55)";
  c.lineWidth = 1.6 * z;
  c.setLineDash([6 * z, 6 * z]);
  for (const side of [1, -1]) line(along.map((u) => P(side * deckHalf(u) * 1.22, u, sheer(u / SHIP.len))));
  line(along.map((u) => P(0, u, 6)));
  for (const u of [0, SHIP.len]) line([P(0, u, 6), P(0, u, sheer(u / SHIP.len))]);
  line([P(0, MAST_TOP.u, deckU(MAST_TOP.u)), P(0, MAST_TOP.u, MAST_TOP.z)]);
  c.restore();
}

/** Один сданный предмет летит дугой от овечки к своей части корабля. `k` - 0..1. */
export function drawShipHaul(c: CanvasRenderingContext2D, scr: Scr, z: number, x: number, y: number, stage: number, code: ShipCode, n: number, k: number, dinghy = false) {
  const from = scr(x, y);
  const o = dinghy ? scr(DINGHY_BUILD.x, DINGHY_BUILD.y + DINGHY_BUILD.len / 2) : scr(SHIP.slip.cx, SHIP.slip.y0);
  const [v, u, h] = TARGETS[Math.max(0, Math.min(TARGETS.length - 1, stage))];
  // соседние предметы ложатся рядом, а не в одну точку
  const [tx, ty] = dinghy ? [((n % 5) - 2) * 9, -18] : shipScreenOffset(v, u * SHIP.len + ((n % 7) - 3) * 16, h, false);
  const e = k * k * (3 - 2 * k);
  const X = from.X + (o.X + tx * z - from.X) * e;
  const Y = from.Y - 22 * z + (o.Y + ty * z - from.Y + 22 * z) * e - Math.sin(Math.PI * k) * 70 * z;
  c.save();
  c.translate(X, Y);
  c.rotate((1 - k) * 1.4 * (n % 2 ? 1 : -1));
  c.scale(z, z);
  c.strokeStyle = "rgba(40,28,16,0.8)";
  c.lineWidth = 1.2;
  if (code === "P") {
    c.fillStyle = "#c9975a";
    c.fillRect(-16, -4, 32, 8);
    c.strokeRect(-16, -4, 32, 8);
  } else if (code === "F") {
    c.fillStyle = "#8f97a6";
    c.beginPath();
    c.moveTo(-8, -7);
    c.lineTo(8, -7);
    c.lineTo(8, 7);
    c.lineTo(3, 7);
    c.lineTo(3, -2);
    c.lineTo(-8, -2);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (code === "R") {
    c.strokeStyle = "#cfa968";
    c.lineWidth = 3;
    for (const r of [9, 5]) {
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.7, 0, 0, Math.PI * 2);
      c.stroke();
    }
  } else {
    c.fillStyle = "#f4ead0";
    c.beginPath();
    c.roundRect(-12, -7, 24, 14, 7);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-4, -7);
    c.lineTo(-4, 7);
    c.stroke();
  }
  c.restore();
}
