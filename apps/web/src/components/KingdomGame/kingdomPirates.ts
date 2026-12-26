/**
 * Пиратские скины «Легенды океана»: стандартная овечка Sheep Kingdom (её тело, шерсть, мордочка, ушки и лапки не меняются)
 * плюс небольшая одежда поверх. Рисуется в системе овечки: центр тела в (0,0), +x вперёд, единица = радиус тела.
 * Мордочка лежит на x 0.0..0.82, глаза на x 0.2, уши на ±100° (x -0.14, y ±0.77): шляпа сидит позади глаз, уши и мордочка свободны.
 */
const TAU = Math.PI * 2;

type Pt = readonly [number, number];

function blob(c: CanvasRenderingContext2D, pts: readonly Pt[]) {
  // замкнутая гладкая кривая через середины рёбер
  const n = pts.length;
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.beginPath();
  const s = mid(pts[n - 1], pts[0]);
  c.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    c.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
  }
  c.closePath();
}

function wool(c: CanvasRenderingContext2D, x: number, y: number, rr: number) {
  c.fillStyle = "#f6f1e7";
  c.beginPath();
  c.arc(x, y, rr, 0, TAU);
  c.fill();
}

/** Красный камзол: короткая накидка на плечах и спине, спереди открыта, по заднему краю выглядывает шерсть. */
function coat(c: CanvasRenderingContext2D, r: number) {
  // площадь меньше на 15%: масштаб 0.92 вокруг центра накидки
  c.save();
  c.translate(-0.3, 0);
  c.scale(0.92, 0.92);
  c.translate(0.3, 0);
  const shape: Pt[] = [[0.16, -0.5], [-0.12, -0.66], [-0.5, -0.62], [-0.72, -0.34], [-0.76, 0], [-0.72, 0.34], [-0.5, 0.62], [-0.12, 0.66], [0.16, 0.5], [0.04, 0.2], [0.04, -0.2]];
  // мягкая тень на шерсти
  c.save();
  c.translate(0.03, 0.05);
  c.globalAlpha = 0.18;
  c.fillStyle = "#2a1c10";
  blob(c, shape);
  c.fill();
  c.restore();
  const g = c.createLinearGradient(0.1, -0.6, -0.7, 0.6);
  g.addColorStop(0, "#d4474a");
  g.addColorStop(0.55, "#b3242d");
  g.addColorStop(1, "#7d1822");
  c.fillStyle = g;
  blob(c, shape);
  c.fill();
  c.lineWidth = 0.035;
  c.strokeStyle = "rgba(70,10,16,0.55)";
  c.stroke();
  // складки
  c.save();
  blob(c, shape);
  c.clip();
  c.strokeStyle = "rgba(60,8,14,0.32)";
  c.lineWidth = 0.04;
  c.lineCap = "round";
  for (const y of [-0.34, -0.12, 0.12, 0.34]) {
    c.beginPath();
    c.moveTo(-0.06, y * 0.7);
    c.quadraticCurveTo(-0.4, y * 1.05, -0.8, y * 1.2);
    c.stroke();
  }
  c.fillStyle = "rgba(255,160,150,0.22)";
  c.beginPath();
  c.ellipse(-0.1, -0.3, 0.32, 0.12, -0.35, 0, TAU);
  c.fill();
  c.restore();
  // воротник: два белых отворота у шеи
  for (const s of [-1, 1]) {
    c.fillStyle = "#f4efe4";
    c.beginPath();
    c.moveTo(0.12, s * 0.46);
    c.quadraticCurveTo(0.06, s * 0.22, 0.05, s * 0.05);
    c.lineTo(-0.1, s * 0.12);
    c.quadraticCurveTo(-0.08, s * 0.38, -0.04, s * 0.56);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(90,70,60,0.45)";
    c.lineWidth = 0.025;
    c.stroke();
  }
  // две пуговицы по центру спины и тонкий золотой кант только по передней кромке
  c.fillStyle = "#e2b23c";
  for (const x of [-0.3, -0.5]) {
    c.beginPath();
    c.arc(x, 0, 0.045, 0, TAU);
    c.fill();
  }
  c.strokeStyle = "#e2b23c";
  c.lineWidth = 0.03;
  c.beginPath();
  c.moveTo(0.14, -0.5);
  c.quadraticCurveTo(0.06, -0.26, 0.06, -0.2);
  c.moveTo(0.14, 0.5);
  c.quadraticCurveTo(0.06, 0.26, 0.06, 0.2);
  c.stroke();
  // шерсть выглядывает из-под заднего края
  for (const [x, y, rr] of [[-0.8, -0.2, 0.1], [-0.82, 0.06, 0.11], [-0.78, 0.28, 0.09], [-0.62, -0.5, 0.08], [-0.6, 0.52, 0.08]] as const) wool(c, x, y, rr);
  c.restore();
}

/** Положение шляпы: x - центр вдоль овечки (+вперёд), k - масштаб проекции. */
export interface HatPlacement {
  x: number;
  k: number;
}
export const HAT_DEFAULT: HatPlacement = { x: -0.17, k: 1 };

/** Стадия отрисовки шляпы: "shape" - только геометрия (тулья и поля), "full" - плюс золотой кант, якорь и перо. */
export type HatStage = "shape" | "full";

// Шляпа лежит на макушке в системе овечки (+x вперёд, единица - радиус тела), в той же проекции сверху, что и тело и камзол.
// Глаза: x 0.19..0.45, y ±(0.07..0.33); задний край мордочки x = -0.10. Передний край полей остаётся позади глаз (x <= 0.14).
const HAT_C: Pt = [-0.17, 0];
const HAT_R = 0.47;
const CROWN_R = 0.235;
/** Свет сверху-слева в экране (как блик на шерсти овечки). */
const LIGHT: Pt = [-0.55, -0.83];

/** Экранный вектор -> вектор в системе овечки. */
function toLocal(v: Pt, ang: number): Pt {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  return [v[0] * ca + v[1] * sa, -v[0] * sa + v[1] * ca];
}

/**
 * Контур мягких полей, как у настоящей треуголки сверху: три округлые лопасти (задняя и две боковые), между ними плавные
 * впадины, ни одной прямой стороны. Задняя лопасть длиннее, передняя часть короче (она остаётся позади глаз).
 */
function brimRadius(phi: number): number {
  const lobes = 0.85 + 0.15 * Math.cos(3 * (phi - Math.PI));
  return HAT_R * lobes * (1 - 0.14 * Math.cos(phi));
}

function brimPath(c: CanvasRenderingContext2D, k = 1) {
  const n = 96;
  c.beginPath();
  for (let q = 0; q <= n; q++) {
    const phi = (q / n) * TAU;
    const rr = brimRadius(phi) * k;
    const x = HAT_C[0] + Math.cos(phi) * rr;
    const y = HAT_C[1] + Math.sin(phi) * rr * 1.04;
    if (q === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
}

/**
 * Треуголка из мягкого матового фетра, вид сверху: волнистые поля, широкая круглая тулья, тёмная складка у её основания.
 * Лежит на макушке, закрывает шерсть позади глаз и поворачивается вместе с овечкой. Свет общий с овечкой, без бликов.
 */
function hatTop(c: CanvasRenderingContext2D, ang: number, stage: HatStage, at: HatPlacement) {
  const light = toLocal(LIGHT, ang);
  const [cx, cy] = HAT_C;
  c.save();
  // положение: сдвиг центра шляпы вдоль овечки и масштаб проекции (высота шляпы над головой приближает её к камере)
  c.translate(at.x - cx, 0);
  c.translate(cx, cy);
  c.scale(at.k, at.k);
  c.translate(-cx, -cy);
  c.lineJoin = "round";
  c.lineCap = "round";
  // мягкая контактная тень на шерсти
  c.save();
  c.translate(-light[0] * 0.05, -light[1] * 0.05);
  c.globalAlpha = 0.2;
  c.fillStyle = "#2a1c10";
  brimPath(c, 1.03);
  c.fill();
  c.restore();
  // поля: матовый фетр, чуть светлее со стороны света
  const g = c.createLinearGradient(cx + light[0] * HAT_R, cy + light[1] * HAT_R, cx - light[0] * HAT_R, cy - light[1] * HAT_R);
  g.addColorStop(0, "#6a6972");
  g.addColorStop(1, "#3d3c44");
  c.fillStyle = g;
  brimPath(c);
  c.fill();
  c.strokeStyle = "#1a191e";
  c.lineWidth = 0.025;
  c.stroke();
  // загнутая вверх кромка: узкая светлая полоса внутри края
  c.strokeStyle = "rgba(255,255,255,0.1)";
  c.lineWidth = 0.06;
  brimPath(c, 0.93);
  c.stroke();
  // тёмная складка у основания тульи: мягкая окклюзия
  c.save();
  brimPath(c);
  c.clip();
  const ao = c.createRadialGradient(cx, cy, CROWN_R * 0.9, cx, cy, CROWN_R * 1.55);
  ao.addColorStop(0, "rgba(0,0,0,0.6)");
  ao.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = ao;
  c.fillRect(cx - 1, cy - 1, 2, 2);
  c.restore();
  // тулья: широкий матовый купол, свет сбоку, без блика
  const cg = c.createRadialGradient(cx + light[0] * 0.08, cy + light[1] * 0.08, 0.02, cx, cy, CROWN_R);
  cg.addColorStop(0, "#4d4c55");
  cg.addColorStop(1, "#2b2a31");
  c.fillStyle = cg;
  c.beginPath();
  c.arc(cx, cy, CROWN_R, 0, TAU);
  c.fill();
  c.strokeStyle = "rgba(10,9,13,0.45)";
  c.lineWidth = 0.02;
  c.stroke();
  if (stage === "full") {
    // золотая тесьма по самой кромке
    c.strokeStyle = "#d9a93a";
    c.lineWidth = 0.022;
    brimPath(c, 0.985);
    c.stroke();
    // якорь на тулье
    c.save();
    c.translate(cx, cy);
    c.rotate(-Math.PI / 2);
    anchorMark(c, 0, 0.01, 0.8);
    c.restore();
    // перо у основания тульи, уходит назад-вправо к краю лопасти
    plume(c, cx - 0.1, cy + 0.17, -0.3, 0.17, 1);
  }
  c.restore();
}

function plume(c: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, size: number) {
  c.fillStyle = "#fbf7ee";
  c.strokeStyle = "rgba(110,100,90,0.55)";
  c.lineWidth = 0.02;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + dx * 0.2 * size, y + dy * 1.2 * size, x + dx * size, y + dy * size);
  c.quadraticCurveTo(x + dx * 0.9 * size, y + dy * 0.2 * size, x, y);
  c.fill();
  c.stroke();
}

function anchorMark(c: CanvasRenderingContext2D, x: number, y: number, k: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.strokeStyle = "#e6b53c";
  c.lineCap = "round";
  c.lineWidth = 0.03;
  c.beginPath();
  c.arc(0, -0.075, 0.026, 0, TAU);
  c.moveTo(0, -0.048);
  c.lineTo(0, 0.08);
  c.moveTo(-0.05, -0.01);
  c.lineTo(0.05, -0.01);
  c.moveTo(-0.075, 0.03);
  c.quadraticCurveTo(-0.07, 0.085, 0, 0.085);
  c.quadraticCurveTo(0.07, 0.085, 0.075, 0.03);
  c.stroke();
  c.restore();
}

export type PirateKind = "captain";
export const CAPTAIN_HAT: HatStage = "full";
export const PIRATE_SKINS: ReadonlyMap<number, PirateKind> = new Map([[110, "captain"]]);

/** Одежда поверх обычной овечки; контекст уже в центре овечки. */
export function drawPirateOutfit(c: CanvasRenderingContext2D, kind: PirateKind, r: number, ang: number, phase: number, wobble: number, stage: HatStage = CAPTAIN_HAT, at: HatPlacement = HAT_DEFAULT) {
  c.save();
  const breath = Math.sin(phase * 2) * 0.035 * wobble;
  c.rotate(Math.sin(phase) * 0.07 * wobble);
  c.scale(1 + breath, 1 - breath);
  c.scale(r, r);
  if (kind === "captain") {
    // тело, камзол и шляпа: одна система координат, один поворот
    c.rotate(ang);
    c.lineJoin = "round";
    coat(c, r);
    hatTop(c, ang, stage, at);
  }
  c.restore();
}
