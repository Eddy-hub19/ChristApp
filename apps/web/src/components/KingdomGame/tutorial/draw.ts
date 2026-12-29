/** Наставник в мире и метка цели. Рисуется в общем кадре игры после сцены, своего цикла нет. */
import { drawCreatureCached } from "../../FlockMiniGame/flockSprites";
import type { Point } from "./facts";
import type { Mentor } from "./types";

export interface Guide {
  mentor: Mentor;
  name: string;
  mark: Point | null;
  /** Где стоит наставник (сглаженно идёт к нужному месту). */
  at: Point | null;
  t: number;
  avoid?: Obstacle[];
  slot?: number;
  /** Идёт вводный урок с большим окном. */
  lesson?: boolean;
}

const GOLD = "#f2c14e";

/** Смещения от точки опоры (в мире): на экране это слева, справа, ниже и по бокам чуть выше. */
const SPOTS: Point[] = [
  { x: -31, y: 81 },
  { x: 81, y: -31 },
  { x: 87, y: 87 },
  { x: -81, y: 56 },
  { x: 56, y: -81 },
];

/** В режиме обучения внизу экрана окно наставника: стоит только сбоку или чуть выше опоры. */
const LESSON_SPOTS: Point[] = [
  { x: -68, y: 43 },
  { x: 43, y: -68 },
  { x: -95, y: 5 },
  { x: 5, y: -95 },
  { x: -81, y: -81 },
];

/** Что закрывает место: постройка (высокая), ресурс, игрок. Проверка в экранных осях изометрии. */
export interface Obstacle extends Point {
  tall: boolean;
}

const screen = (p: Point) => ({ x: (p.x - p.y) * 0.8, y: (p.x + p.y) * 0.4 });

function covered(spot: Point, obstacles: readonly Obstacle[]): number {
  const s = screen(spot);
  return obstacles.reduce((sum, o) => {
    const q = screen(o);
    const hit = o.tall
      ? Math.abs(s.x - q.x) < 95 && s.y > q.y - 140 && s.y < q.y + 35
      : Math.abs(s.x - q.x) < 45 && s.y > q.y - 90 && s.y < q.y + 20;
    return sum + (hit ? 1 : 0);
  }, 0);
}

/** Наставник стоит рядом с целью, если она близко, иначе возле игрока, не залезая на постройки. */
export function mentorSpot(me: Point, mark: Point | null, obstacles: readonly Obstacle[] = [], prefer = 0, spots: readonly Point[] = SPOTS): { at: Point; slot: number } {
  const near = mark && Math.hypot(mark.x - me.x, mark.y - me.y) < 260 ? mark : me;
  const all: Obstacle[] = [...obstacles, { ...me, tall: false }];
  let best = { at: { x: near.x, y: near.y }, slot: 0 };
  let bestScore = Infinity;
  spots.forEach((o, slot) => {
    const at = { x: near.x + o.x, y: near.y + o.y };
    // прежнее место держим, пока другое не станет заметно лучше, чтобы не метался
    const score = covered(at, all) * 10 + (slot === prefer ? 0 : 5 + slot);
    if (score < bestScore) {
      bestScore = score;
      best = { at, slot };
    }
  });
  return best;
}

export function stepMentor(g: Guide, me: Point, now: number) {
  const spot = mentorSpot(me, g.mark, g.avoid, g.slot, g.lesson ? LESSON_SPOTS : SPOTS);
  const to = spot.at;
  g.slot = spot.slot;
  const dt = Math.min(0.1, Math.max(0, (now - g.t) / 1000));
  g.t = now;
  if (!g.at || Math.hypot(g.at.x - to.x, g.at.y - to.y) > 600) g.at = { ...to };
  else {
    const k = 1 - Math.exp(-3 * dt);
    g.at.x += (to.x - g.at.x) * k;
    g.at.y += (to.y - g.at.y) * k;
  }
  return Math.hypot(g.at.x - to.x, g.at.y - to.y) > 4;
}

export function drawMark(c: CanvasRenderingContext2D, X: number, Y: number, z: number, now: number) {
  c.save();
  c.strokeStyle = GOLD;
  c.lineWidth = 3;
  c.setLineDash([9 * z, 7 * z]);
  c.lineDashOffset = -now / 60;
  c.beginPath();
  const beat = 1 + Math.sin(now / 260) * 0.09;
  c.ellipse(X, Y, 46 * z * beat, 24 * z * beat, 0, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);
  const bob = Math.sin(now / 220) * 5 * z;
  const top = Y - 92 * z + bob;
  c.fillStyle = GOLD;
  c.strokeStyle = "rgba(60,40,0,0.55)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(X, top + 30 * z);
  c.lineTo(X - 16 * z, top + 10 * z);
  c.lineTo(X - 6 * z, top + 10 * z);
  c.lineTo(X - 6 * z, top - 10 * z);
  c.lineTo(X + 6 * z, top - 10 * z);
  c.lineTo(X + 6 * z, top + 10 * z);
  c.lineTo(X + 16 * z, top + 10 * z);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

/** Седая борода, посох и шапочка (боцман - синяя фуражка) поверх обычной овечки. */
export function drawMentor(c: CanvasRenderingContext2D, X: number, Y: number, z: number, dpr: number, now: number, walking: boolean, mentor: Mentor, name: string) {
  const r = 21 * z;
  c.save();
  c.fillStyle = "rgba(0,0,0,0.22)";
  c.beginPath();
  c.ellipse(X, Y + 4 * z, r, r * 0.45, 0, 0, Math.PI * 2);
  c.fill();
  const body = Y - 14 * z;
  if (mentor !== "parrot") {
    // посох за правым боком
    c.strokeStyle = "#7a5230";
    c.lineCap = "round";
    c.lineWidth = 4 * z;
    c.beginPath();
    c.moveTo(X + 24 * z, Y + 6 * z);
    c.lineTo(X + 22 * z, body - 26 * z);
    c.quadraticCurveTo(X + 22 * z, body - 40 * z, X + 11 * z, body - 34 * z);
    c.stroke();
  }
  drawCreatureCached(c, mentor === "parrot" ? 1 : 0, X, body, r, Math.PI / 2, walking ? now / 140 : 0, 1, 1, dpr, now / 1000);
  if (mentor === "elder") drawElderBeard(c, X, body, r);
  else {
    c.fillStyle = "#e9e6df";
    c.strokeStyle = "rgba(90,85,75,0.6)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(X - 8 * z, body + 5 * z);
    c.quadraticCurveTo(X - 10 * z, body + 19 * z, X, body + 26 * z);
    c.quadraticCurveTo(X + 10 * z, body + 19 * z, X + 8 * z, body + 5 * z);
    c.quadraticCurveTo(X, body + 10 * z, X - 8 * z, body + 5 * z);
    c.fill();
    c.stroke();
  }
  if (mentor === "bosun") {
    c.fillStyle = "#23406b";
    c.beginPath();
    c.ellipse(X, body - 19 * z, 14 * z, 7 * z, 0, Math.PI, 0);
    c.fill();
    c.fillRect(X - 16 * z, body - 20 * z, 32 * z, 3 * z);
  }
  // без имени - это портрет в окне обучения
  if (!name) return c.restore();
  drawNamePlate(c, X, body - 42 * z, z, name);
  c.restore();
}

/** Плашка наставника: фон считается по размерам самого текста, поэтому вмещает его при любом зуме и языке. `bottom` - нижний край. */
function drawNamePlate(c: CanvasRenderingContext2D, X: number, bottom: number, z: number, name: string) {
  const size = Math.max(8.25, 9 * z);
  c.font = `700 ${size}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  const m = c.measureText(name);
  const ascent = m.actualBoundingBoxAscent || size * 0.8;
  const descent = m.actualBoundingBoxDescent || size * 0.2;
  const w = m.width + 24;
  const h = ascent + descent + 12;
  c.fillStyle = "rgba(22,30,34,0.78)";
  c.beginPath();
  c.roundRect(X - w / 2, bottom - h, w, h, Math.min(9, h / 2));
  c.fill();
  c.fillStyle = GOLD;
  c.fillText(name, X, bottom - 6 - descent);
}

/**
 * Контур бороды Старого Варнавы в долях радиуса овечки, по часовой стрелке от левого уса:
 * [x, y, выпуклость волны перед этой точкой]. Начинается под носом, глаза остаются открытыми.
 */
const BEARD: readonly (readonly [number, number, number])[] = [
  [-0.42, 0.66, 0.1],
  [-0.21, 0.66, 0.04],
  [0, 0.74, 0.04],
  [0.21, 0.66, 0.04],
  [0.42, 0.66, 0.04],
  [0.52, 0.94, 0.1],
  [0.43, 1.2, 0.11],
  [0.23, 1.39, 0.11],
  [0, 1.45, 0.1],
  [-0.23, 1.39, 0.1],
  [-0.43, 1.2, 0.11],
  [-0.52, 0.94, 0.11],
];

function drawElderBeard(c: CanvasRenderingContext2D, X: number, Y: number, r: number) {
  const trace = (dy: number) => {
    let [px, py] = BEARD[BEARD.length - 1];
    c.beginPath();
    c.moveTo(X + px * r, Y + py * r + dy);
    for (const [x, y, bulge] of BEARD) {
      // волна: середина отрезка, отодвинутая по нормали наружу
      const len = Math.hypot(x - px, y - py) || 1;
      const k = (bulge * 1.6) / len;
      c.quadraticCurveTo(X + ((px + x) / 2 + (y - py) * k) * r, Y + ((py + y) / 2 - (x - px) * k) * r + dy, X + x * r, Y + y * r + dy);
      [px, py] = [x, y];
    }
    c.closePath();
  };
  c.fillStyle = "rgba(40,32,22,0.22)";
  trace(r * 0.09);
  c.fill();
  c.fillStyle = "#efece5";
  c.strokeStyle = "rgba(110,102,88,0.55)";
  c.lineWidth = Math.max(1, r * 0.045);
  c.lineJoin = "round";
  trace(0);
  c.fill();
  c.stroke();
  // пряди
  c.strokeStyle = "rgba(130,122,108,0.35)";
  c.lineCap = "round";
  for (const [x, y] of [[-0.22, 0.98], [0.2, 0.96], [0, 1.18]]) {
    c.beginPath();
    c.moveTo(X + x * r, Y + y * r);
    c.quadraticCurveTo(X + (x + 0.07) * r, Y + (y + 0.1) * r, X + x * r, Y + (y + 0.18) * r);
    c.stroke();
  }
}

/** Цель за краем приближенного кадра: стрелка у границы экрана показывает, куда идти. */
export function drawPointer(c: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, pad: { top: number; bottom: number; right: number }, now: number) {
  const edge = 40;
  const x0 = edge, x1 = w - pad.right - edge, y0 = pad.top + edge, y1 = h - pad.bottom - edge;
  if (x1 <= x0 || y1 <= y0 || (X >= x0 && X <= x1 && Y >= y0 && Y <= y1)) return;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const a = Math.atan2(Y - cy, X - cx);
  const k = Math.min((x1 - cx) / Math.abs(Math.cos(a) || 1e-6), (y1 - cy) / Math.abs(Math.sin(a) || 1e-6));
  const bob = Math.sin(now / 180) * 6;
  c.save();
  c.translate(cx + Math.cos(a) * (k + bob - 6), cy + Math.sin(a) * (k + bob - 6));
  c.rotate(a);
  c.fillStyle = GOLD;
  c.strokeStyle = "rgba(60,40,0,0.7)";
  c.lineWidth = 2.5;
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(20, 0);
  c.lineTo(-8, -17);
  c.lineTo(-2, 0);
  c.lineTo(-8, 17);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}
