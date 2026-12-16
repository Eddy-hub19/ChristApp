/** Инструменты добычи в лапках овечки: топор и кирка на Canvas (появляются только на время работы). */

export type ToolKind = 1 | 2; // 1 топор, 2 кирка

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
