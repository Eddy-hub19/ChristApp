/**
 * Шлюпка большого корабля (подэтап 5.4): стройка по частям на площадке, место на балках у борта, спуск и подъём на канатах, верёвочный трап.
 * На воде это обычная лодка с id `DINGHY.id` - её рисуют и ведут как все лодки. Здесь только то, чего у лодок нет.
 */
import { DINGHY, SHIP, SHIP_CODES } from "./kingdomMap";

type Scr = (x: number, y: number) => { X: number; Y: number };

/** Доля материалов текущей части (0..1). */
export function dinghyPart(stage: number, sd: readonly number[]): number {
  const need = DINGHY.stages[stage];
  if (!need) return 0;
  let all = 0;
  let got = 0;
  SHIP_CODES.forEach((c, i) => {
    all += need[c] ?? 0;
    got += Math.min(need[c] ?? 0, sd[i] ?? 0);
  });
  return all ? got / all : 0;
}

/** Где собирают шлюпку: на пустом стапеле рядом с площадкой (корма, ось; нос к морю). */
export const DINGHY_BUILD = { x: SHIP.slip.cx, y: SHIP.slip.y0 + 190, len: 96 } as const;

/** Обвод корпуса: полуширина по длине 0..1. */
const half = (t: number) => (t < 0.12 ? 15 + t * 60 : t < 0.55 ? 22.2 : 22.2 * Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)));

/** Строящаяся шлюпка на козлах: киль, борта, банки с вёслами, отделка. Каждая часть растёт по мере сданных материалов. */
export function drawDinghyBuild(c: CanvasRenderingContext2D, scr: Scr, z: number, stage: number, part: number) {
  const B = DINGHY_BUILD;
  const k = (i: number) => (i < stage ? 1 : i === stage ? part : 0);
  const P = (v: number, t: number, h: number): [number, number] => {
    const p = scr(B.x + v, B.y + t * B.len);
    return [p.X, p.Y - h * z];
  };
  const path = (pts: [number, number][], close = false) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (close) c.closePath();
  };
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  // козлы
  c.strokeStyle = "#6b4a2c";
  c.lineWidth = 4 * z;
  for (const t of [0.22, 0.72]) {
    path([P(-24, t, 0), P(-14, t, 9), P(14, t, 9), P(24, t, 0)]);
    c.stroke();
  }
  // 1. киль
  const kk = k(0);
  if (kk > 0) {
    c.strokeStyle = "#a9764a";
    c.lineWidth = 5 * z;
    path([P(0, 0, 11), P(0, kk, 11)]);
    c.stroke();
    if (kk >= 1) {
      path([P(0, 1, 11), P(0, 1.02, 28)]);
      c.stroke();
    }
  }
  // 2. борта: доски по очереди, снизу вверх
  const hulls = k(1) * 8;
  for (let n = 0; n < Math.ceil(hulls); n++) {
    const side = n % 2 ? 1 : -1;
    const row = Math.floor(n / 2);
    const pts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const w = 0.45 + row * 0.185;
      pts.push(P(side * half(t) * w, t, 11 + row * 4.4 + Math.max(0, t - 0.7) * 20));
    }
    c.strokeStyle = row % 2 ? "#c9975a" : "#b7854c";
    c.lineWidth = 5 * z;
    path(pts);
    c.stroke();
  }
  // 3. банки и вёсла
  const bk = k(2);
  c.strokeStyle = "#8a6038";
  c.lineWidth = 6 * z;
  [0.22, 0.45, 0.68].forEach((t, i) => {
    if (bk * 3 <= i) return;
    path([P(-half(t) * 0.9, t, 22), P(half(t) * 0.9, t, 22)]);
    c.stroke();
  });
  if (bk >= 1)
    for (const side of [-1, 1]) {
      c.lineWidth = 2.6 * z;
      path([P(side * 8, 0.15, 25), P(side * 34, 0.75, 14)]);
      c.stroke();
    }
  // 4. отделка: планширь и кольцо на носу
  const tk = k(3);
  if (tk > 0) {
    c.strokeStyle = "#e6c24a";
    c.lineWidth = 2.4 * z;
    for (const side of [-1, 1]) {
      const pts: [number, number][] = [];
      for (let i = 0; i <= Math.ceil(12 * tk); i++) {
        const t = Math.min(1, i / 12);
        pts.push(P(side * half(t) * 1.02, t, 25.5 + Math.max(0, t - 0.7) * 20));
      }
      path(pts);
      c.stroke();
    }
  }
  c.restore();
}

/** Пара канатов от корабельных балок к носу и корме шлюпки: пока она висит, спускается или поднимается. */
export function drawDavits(c: CanvasRenderingContext2D, z: number, deck: readonly [number, number][], boat: readonly [number, number][]) {
  c.save();
  c.lineCap = "round";
  for (let i = 0; i < 2; i++) {
    const [dx, dy] = deck[i];
    const [bx, by] = boat[i];
    c.strokeStyle = "#6e4c2c";
    c.lineWidth = 4 * z;
    c.beginPath();
    c.moveTo(dx, dy + 6 * z);
    c.lineTo(dx, dy - 18 * z);
    c.lineTo(bx, dy - 22 * z);
    c.stroke();
    c.strokeStyle = "#cfa968";
    c.lineWidth = 1.6 * z;
    c.beginPath();
    c.moveTo(bx, dy - 22 * z);
    c.lineTo(bx, by);
    c.stroke();
  }
  c.restore();
}

/** Верёвочный трап с борта к воде, слегка качается. */
export function drawRopeLadder(c: CanvasRenderingContext2D, z: number, top: [number, number], bottom: [number, number], now: number) {
  const sway = Math.sin(now / 700) * 2.4 * z;
  const at = (f: number, off: number): [number, number] => [top[0] + (bottom[0] - top[0]) * f + off * z + sway * Math.sin(Math.PI * f), top[1] + (bottom[1] - top[1]) * f];
  c.save();
  c.lineCap = "round";
  c.strokeStyle = "#cfa968";
  c.lineWidth = 2 * z;
  for (const off of [-7, 7]) {
    c.beginPath();
    for (let i = 0; i <= 8; i++) {
      const [x, y] = at(i / 8, off);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  }
  c.strokeStyle = "#8a6038";
  c.lineWidth = 2.6 * z;
  for (let i = 1; i <= 7; i++) {
    c.beginPath();
    c.moveTo(...at(i / 8, -7));
    c.lineTo(...at(i / 8, 7));
    c.stroke();
  }
  c.restore();
}
