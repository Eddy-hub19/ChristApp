/** Помощник из домика на клиенте: состояние с сервера и его рисунок. Всё решает сервер, здесь только показ. */
export const HELPER_SITE = 24;
export const HELPER_NEAR = 90;
/** Кузница: без неё железо не добыть. */
export const FORGE_SITE = 6;
export const HELPER_BAG = 6;
export const HELPER_HP = 20;
export const HELPER_ORDERS = ["follow", "stay", "wood", "stone", "food", "iron", "haul", "build", "guard", "home"] as const;
export type HelperOrder = (typeof HELPER_ORDERS)[number];
export type HelperStatus = "rest" | "idle" | "walk" | "work" | "full" | "noTarget" | "stuck" | "down";

export interface HelperView {
  x: number;
  y: number;
  /** Откуда плавно едем к `x`, `y` и когда пришло обновление. */
  px: number;
  py: number;
  at: number;
  order: HelperOrder;
  status: HelperStatus;
  hp: number;
  bag: string;
  done: number;
  amount: number;
  face: 1 | -1;
  /** Радость после выполненного поручения: до какого времени. */
  happyUntil: number;
}

const STEP_MS = 200;

export function helperPos(h: HelperView, now: number): { x: number; y: number } {
  const k = Math.max(0, Math.min(1, (now - h.at) / STEP_MS));
  return { x: h.px + (h.x - h.px) * k, y: h.py + (h.y - h.py) * k };
}

/** Строка сервера [x, y, поручение, состояние, здоровье, рюкзак, доставлено, цель, хозяин]. */
export function helperFrom(row: readonly (string | number)[], prev: HelperView | null, now: number): HelperView {
  const x = Number(row[0]);
  const y = Number(row[1]);
  const from = prev ? helperPos(prev, now) : { x, y };
  const far = Math.hypot(x - from.x, y - from.y) > 200;
  const dx = x - from.x - (y - from.y);
  return {
    x,
    y,
    px: far ? x : from.x,
    py: far ? y : from.y,
    at: now,
    order: row[2] as HelperOrder,
    status: row[3] as HelperStatus,
    hp: Number(row[4]),
    bag: String(row[5] ?? ""),
    done: Number(row[6]),
    amount: Number(row[7]),
    face: Math.abs(dx) < 1 ? (prev?.face ?? 1) : dx > 0 ? 1 : -1,
    happyUntil: prev?.happyUntil ?? 0,
  };
}

/** Молодой барашек в соломенной шляпе, с зелёным платком и рюкзаком. (X, Y) - точка на земле, z - масштаб. */
export function drawHelper(c: CanvasRenderingContext2D, h: HelperView, X: number, Y: number, z: number, now: number) {
  const moving = h.status === "walk";
  const down = h.status === "down";
  const happy = now < h.happyUntil;
  const bob = moving ? Math.abs(Math.sin(now / 110)) * 3 : happy ? Math.abs(Math.sin(now / 140)) * 7 : Math.sin(now / 600) * 0.8;
  const circle = (x: number, y: number, r: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  c.save();
  c.translate(X, Y);
  c.scale(z, z);
  c.fillStyle = "rgba(20,50,20,0.22)";
  c.beginPath();
  c.ellipse(0, 1, 15, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.scale(h.face, 1);
  // ножки
  c.strokeStyle = "#5b4030";
  c.lineWidth = 3.5;
  c.lineCap = "round";
  const step = moving ? Math.sin(now / 110) * 3.5 : 0;
  c.beginPath();
  c.moveTo(-5, -8);
  c.lineTo(-5 + step, -1);
  c.moveTo(6, -8);
  c.lineTo(6 - step, -1);
  c.stroke();
  c.translate(0, down ? 4 : -bob);
  // рюкзак тем полнее, чем больше в нём лежит
  const bag = 5 + Math.min(HELPER_BAG, h.bag.length);
  c.fillStyle = "#2f7d4f";
  c.beginPath();
  c.roundRect(-12 - bag * 0.7, -24, bag * 1.3, 8 + bag, 3);
  c.fill();
  // тело и голова
  for (const [x, y, r] of [[-6, -15, 8], [3, -17, 9], [8, -12, 7], [-1, -11, 8]] as const) circle(x, y, r, "#f3e7cf");
  circle(9, -25, 8, "#c99f7c");
  circle(4, -27, 3.2, "#b98c6a");
  // глаза: спит, расстроен или смотрит
  c.strokeStyle = "#1d1612";
  c.lineWidth = 1.4;
  if (down || h.status === "rest") {
    c.beginPath();
    c.moveTo(8, -26);
    c.lineTo(11, -26);
    c.moveTo(13, -26);
    c.lineTo(15.5, -26);
    c.stroke();
  } else {
    circle(10, -26, 1.6, "#1d1612");
    circle(14.5, -26, 1.6, "#1d1612");
  }
  // платок и шляпа
  c.fillStyle = "#3f9a63";
  c.beginPath();
  c.moveTo(1, -19);
  c.lineTo(15, -19);
  c.lineTo(8, -12);
  c.closePath();
  c.fill();
  c.fillStyle = "#e3b954";
  c.beginPath();
  c.ellipse(9, -31, 11, 3.6, -0.08, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(9, -33, 6, 4.5, -0.08, Math.PI, Math.PI * 2);
  c.fill();
  c.fillStyle = "#b5532f";
  c.fillRect(3.5, -33.5, 11, 2);
  // инструмент в работе
  if (h.status === "work") {
    c.save();
    c.translate(13, -14);
    c.rotate(-1 + Math.abs(Math.sin(now / 170)) * 1.7);
    c.strokeStyle = "#7a5230";
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(3, -13);
    c.stroke();
    c.fillStyle = "#aeb7bd";
    c.fillRect(1, -17, 9, 5);
    c.restore();
  }
  c.restore();
  // эмоция над головой (не зеркалится)
  const mark = happy ? "heart" : down ? "cross" : h.status === "rest" ? "sleep" : h.status === "full" || h.status === "stuck" || h.status === "noTarget" ? "ask" : "";
  if (!mark) return;
  c.save();
  c.translate(X, Y - (48 + Math.sin(now / 300) * 2) * z);
  c.scale(z, z);
  c.textAlign = "center";
  c.font = "700 14px system-ui, sans-serif";
  c.lineWidth = 3;
  c.strokeStyle = "rgba(20,30,20,0.75)";
  const text = mark === "heart" ? "♥" : mark === "cross" ? "✚" : mark === "sleep" ? "z z" : "?";
  c.fillStyle = mark === "heart" || mark === "cross" ? "#ff6b7d" : mark === "ask" ? "#ffd24a" : "#cfe4ff";
  c.strokeText(text, 0, 0);
  c.fillText(text, 0, 0);
  c.restore();
}
