/**
 * Шерстяной доспех: стёганые боковины, кожаные ремни и небольшие металлические накладки. Только рисунок.
 * Координаты овечки те же, что у костюмов (1 = радиус, +x к морде): всё лежит внутри тела и позади головы,
 * поэтому лицо и облик видны, а меч, щит, груз, имя и сердечки доспех не задевает.
 */
const TAU = Math.PI * 2;
const BODY = { x: -0.12, rx: 0.93, ry: 0.72 };
/** Дальше вперёд начинается голова. */
const NECK = 0.2;

function line(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
}

function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

/** Боковина вдоль бока: `side` -1 или 1. Внутренний край выгнут, чтобы спина с окраской облика оставалась видна. */
function flank(c: CanvasRenderingContext2D, side: number) {
  c.beginPath();
  c.moveTo(-0.82, side * 0.34);
  c.quadraticCurveTo(-0.3, side * 0.27, NECK, side * 0.4);
  c.lineTo(NECK, side * 0.75);
  c.lineTo(-0.9, side * 0.75);
  c.closePath();
}

export function drawWoolArmor(c: CanvasRenderingContext2D, r: number, ang: number, phase: number, wobble: number) {
  const breath = Math.sin(phase * 2) * 0.035 * wobble;
  c.save();
  c.rotate(Math.sin(phase) * 0.07 * wobble);
  c.scale(r * (1 + breath), r * (1 - breath));
  c.rotate(ang);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  c.ellipse(BODY.x, 0, BODY.rx, BODY.ry, 0, 0, TAU);
  c.clip();

  for (const side of [-1, 1]) {
    c.save();
    flank(c, side);
    c.fillStyle = "#e7dcc3";
    c.fill();
    c.clip();
    // ромбовидная стёжка
    c.strokeStyle = "rgba(150,121,82,0.75)";
    c.lineWidth = 0.035;
    c.beginPath();
    for (let x = -1.4; x < 0.6; x += 0.24) {
      line(c, x, side * 0.25, x + 0.5, side * 0.75);
      line(c, x + 0.5, side * 0.25, x, side * 0.75);
    }
    c.stroke();
    c.restore();
    // кожаный кант
    flank(c, side);
    c.strokeStyle = "#7a5030";
    c.lineWidth = 0.075;
    c.stroke();
    // металлическая накладка на боку
    c.fillStyle = "#b9c2cc";
    c.strokeStyle = "#5c6672";
    c.lineWidth = 0.04;
    c.beginPath();
    c.ellipse(-0.28, side * 0.57, 0.2, 0.12, 0, 0, TAU);
    c.fill();
    c.stroke();
    dot(c, -0.33, side * 0.55, 0.035, "#eef2f6");
  }

  // ремни через спину и заклёпки
  for (const x of [-0.6, 0.04]) {
    c.strokeStyle = "#7a5030";
    c.lineWidth = 0.11;
    c.beginPath();
    line(c, x, -0.36, x, 0.36);
    c.stroke();
    dot(c, x, -0.34, 0.05, "#d7b45a");
    dot(c, x, 0.34, 0.05, "#d7b45a");
  }
  c.restore();
}
