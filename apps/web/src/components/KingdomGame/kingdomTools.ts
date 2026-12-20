/** Инструменты в лапках овечки на Canvas: топор и кирка (на время добычи), мотыга, лейка, мешочек семян и ножницы (на грядках). */

export type ToolKind = 1 | 2 | 3 | 4 | 5 | 6; // 1 топор, 2 кирка, 3 мотыга, 4 лейка, 5 семена, 6 ножницы

export interface WorkPose {
  kind: ToolKind;
  /** Подъём 0 (удар) ... 1 (замах вверху). */
  k: number;
  /** Прозрачность появления/исчезновения. */
  alpha: number;
  /** Мировой угол на цель добычи. */
  ang: number;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Подъём инструмента по фазе цикла u (0 - момент удара, 1 - следующий удар): отскок, плавный замах, быстрый удар. */
export function swingLift(u: number): number {
  const x = ((u % 1) + 1) % 1;
  if (x < 0.2) return 0.28 * smooth(x / 0.2);
  if (x < 0.8) return 0.28 + 0.72 * smooth((x - 0.2) / 0.6);
  const d = (x - 0.8) / 0.2;
  return 1 - d * d;
}

/** Рисует инструмент у лапки. `a` - экранный угол взгляда овечки, `r` - её радиус. */
export function drawTool(c: CanvasRenderingContext2D, kind: ToolKind, X: number, Y: number, r: number, a: number, k: number, alpha: number) {
  r *= 1.22;
  const fx = Math.cos(a);
  const fy = Math.sin(a);
  // лапка со стороны, откуда тянется «правая» рука на экране; поднятый инструмент уходит от мордочки наружу
  const s = -fy > 0.3 ? 1 : -fy < -0.3 ? -1 : 1;
  const px = -fy * s;
  const py = fx * s;
  const gx = X + fx * 0.5 * r + px * 0.62 * r;
  const gy = Y + fy * 0.5 * r * 0.8 + py * 0.62 * r * 0.8 + 0.05 * r;
  const hx = fx;
  const hy = fy * 0.75 + 0.35;
  const rx = -fx * 0.65 + px * 0.7;
  const ry = -1;
  let dx = hx + (rx - hx) * k;
  let dy = hy + (ry - hy) * k;
  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl;
  dy /= dl;
  const nx = -dy;
  const ny = dx;
  const L = 1.05 * r;
  const P = (u: number, v: number): [number, number] => [gx + dx * u + nx * v, gy + dy * u + ny * v];
  const lw = Math.max(2.2, r * 0.15);
  c.save();
  c.globalAlpha = alpha;
  c.lineCap = "round";
  c.lineJoin = "round";
  if (kind >= 4) {
    heldSmall(c, kind, P, r, k);
    c.fillStyle = "#3d2f26";
    c.beginPath();
    c.arc(gx, gy, Math.max(1.6, r * 0.13), 0, Math.PI * 2);
    c.fill();
    c.restore();
    return;
  }
  // рукоятка с тёмным контуром
  const [t0x, t0y] = P(-0.18 * r, 0);
  const [t1x, t1y] = P(L, 0);
  c.strokeStyle = "#4e3217";
  c.lineWidth = lw + 1.6;
  c.beginPath();
  c.moveTo(t0x, t0y);
  c.lineTo(t1x, t1y);
  c.stroke();
  c.strokeStyle = "#9a6a38";
  c.lineWidth = lw;
  c.beginPath();
  c.moveTo(t0x, t0y);
  c.lineTo(t1x, t1y);
  c.stroke();
  c.strokeStyle = "rgba(255,226,170,0.45)";
  c.lineWidth = Math.max(0.8, lw * 0.28);
  c.beginPath();
  c.moveTo(...P(0, -lw * 0.18));
  c.lineTo(...P(L * 0.95, -lw * 0.18));
  c.stroke();
  c.fillStyle = "#cfd6df";
  c.strokeStyle = "#69727f";
  c.lineWidth = Math.max(1, r * 0.07);
  c.beginPath();
  if (kind === 1) {
    // топор: клин лезвия с одной стороны рукоятки
    const pts: [number, number][] = [P(L - 0.34 * r, 0), P(L - 0.38 * r, 0.3 * r), P(L + 0.04 * r, 0.52 * r), P(L + 0.12 * r, 0.1 * r), P(L + 0.06 * r, -0.05 * r)];
    c.moveTo(...pts[0]);
    for (const q of pts.slice(1)) c.lineTo(...q);
    c.closePath();
    c.fill();
    c.stroke();
    // блик на режущей кромке
    c.strokeStyle = "rgba(255,255,255,0.8)";
    c.lineWidth = Math.max(0.8, r * 0.05);
    c.beginPath();
    c.moveTo(...P(L + 0.02 * r, 0.46 * r));
    c.lineTo(...P(L + 0.1 * r, 0.14 * r));
    c.stroke();
  } else if (kind === 3) {
    // мотыга: плоское лезвие, повёрнутое к земле, на конце рукоятки
    c.moveTo(...P(L - 0.12 * r, -0.04 * r));
    c.lineTo(...P(L + 0.3 * r, -0.04 * r));
    c.lineTo(...P(L + 0.36 * r, 0.44 * r));
    c.lineTo(...P(L - 0.06 * r, 0.4 * r));
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.lineWidth = Math.max(0.8, r * 0.05);
    c.beginPath();
    c.moveTo(...P(L + 0.34 * r, 0.42 * r));
    c.lineTo(...P(L - 0.04 * r, 0.38 * r));
    c.stroke();
  } else {
    // кирка: изогнутая головка поперёк рукоятки, заострённые концы
    c.moveTo(...P(L - 0.22 * r, -0.62 * r));
    c.quadraticCurveTo(...P(L + 0.2 * r, -0.28 * r), ...P(L + 0.12 * r, 0));
    c.quadraticCurveTo(...P(L + 0.2 * r, 0.28 * r), ...P(L - 0.22 * r, 0.62 * r));
    c.quadraticCurveTo(...P(L - 0.02 * r, 0.26 * r), ...P(L - 0.06 * r, 0));
    c.quadraticCurveTo(...P(L - 0.02 * r, -0.26 * r), ...P(L - 0.22 * r, -0.62 * r));
    c.closePath();
    c.fill();
    c.stroke();
  }
  // копытце на рукоятке
  c.fillStyle = "#3d2f26";
  c.beginPath();
  c.arc(gx, gy, Math.max(1.6, r * 0.13), 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** Небольшие предметы в лапке (лейка, семена, ножницы): `k` - наклон лейки / раскрытие ножниц. */
function heldSmall(c: CanvasRenderingContext2D, kind: ToolKind, P: (u: number, v: number) => [number, number], r: number, k: number) {
  const outline = Math.max(1, r * 0.07);
  c.lineWidth = outline;
  if (kind === 4) {
    // лейка: корпус, ручка сзади и носик, который при поливе задирается вверх
    c.fillStyle = "#4f86c4";
    c.strokeStyle = "#2c5788";
    c.beginPath();
    c.moveTo(...P(0.3 * r, -0.3 * r));
    c.lineTo(...P(0.92 * r, -0.26 * r));
    c.lineTo(...P(0.96 * r, 0.3 * r));
    c.lineTo(...P(0.26 * r, 0.3 * r));
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = "#2c5788";
    c.lineWidth = Math.max(1.4, r * 0.1);
    c.beginPath();
    c.moveTo(...P(0.3 * r, -0.2 * r));
    c.quadraticCurveTo(...P(0.05 * r, -0.05 * r), ...P(0.28 * r, 0.22 * r));
    c.stroke();
    c.beginPath();
    c.moveTo(...P(0.94 * r, 0.1 * r));
    c.lineTo(...P(1.45 * r, 0.1 * r - (0.18 + 0.5 * k) * r));
    c.stroke();
    c.fillStyle = "#9fc2e6";
    c.beginPath();
    c.ellipse(...P(1.47 * r, 0.1 * r - (0.18 + 0.5 * k) * r), r * 0.11, r * 0.11, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.32)";
    c.fillRect(...P(0.34 * r, -0.26 * r), r * 0.12, r * 0.5);
  } else if (kind === 5) {
    // мешочек с семенами
    const [x, y] = P(0.75 * r, 0.05 * r);
    c.fillStyle = "#cfa86b";
    c.strokeStyle = "#7a5a2e";
    c.beginPath();
    c.ellipse(x, y + r * 0.08, r * 0.34, r * 0.3, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#a9824a";
    c.beginPath();
    c.ellipse(x, y - r * 0.2, r * 0.2, r * 0.1, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#5a3a1c";
    for (const [dx, dy] of [[-0.1, 0.02], [0.08, 0.1], [0, 0.2]]) {
      c.beginPath();
      c.arc(x + dx * r, y + dy * r, Math.max(0.9, r * 0.04), 0, Math.PI * 2);
      c.fill();
    }
  } else {
    // ножницы: два лезвия раскрываются при срезе, ручки-кольца у лапки
    const open = 0.1 + 0.34 * (1 - k);
    c.strokeStyle = "#69727f";
    c.lineCap = "round";
    for (const sgn of [-1, 1]) {
      c.lineWidth = Math.max(1.6, r * 0.12);
      c.beginPath();
      c.moveTo(...P(0.25 * r, -sgn * 0.08 * r));
      c.lineTo(...P(1.2 * r, sgn * open * r));
      c.stroke();
      c.strokeStyle = "#cfd6df";
      c.lineWidth = Math.max(0.9, r * 0.06);
      c.beginPath();
      c.moveTo(...P(0.3 * r, -sgn * 0.08 * r));
      c.lineTo(...P(1.18 * r, sgn * open * r));
      c.stroke();
      c.strokeStyle = "#e08a2f";
      c.lineWidth = Math.max(1.2, r * 0.09);
      c.beginPath();
      c.arc(...P(0.08 * r, -sgn * 0.22 * r), r * 0.14, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = "#69727f";
    }
  }
}
