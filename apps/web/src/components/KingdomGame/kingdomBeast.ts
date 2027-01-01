/**
 * Сюжетные звери глав 23-25: медведь и король лисиц (векторные спрайты в стиле остальных существ), предупреждающие сектора,
 * дальние снаряды лис. Рисуем в экранных координатах (X, Y - точка на земле).
 */
import { ISO_X, ISO_Y } from "./kingdomMap";
import type { BeastView, ConeView, FoeShotView } from "./kingdomWorld";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (t: number) => t * t * (3 - 2 * t);

interface Pose {
  /** Подъём корпуса на задние лапы (0..1). */
  rear: number;
  /** Угол передней лапы / оружия: -1 замах назад-вверх, 0 вперёд, 1 удар вниз-вперёд. */
  swing: number;
  /** Корпус прижат к земле и наклонён вперёд (рывок). */
  lean: number;
  /** Открытый рот / голова назад. */
  roar: number;
  /** Подпрыгивание и топанье. */
  stomp: number;
  /** Вскинутые вверх лапы / оружие. */
  raise: number;
  /** Мгновение удара: след от когтей/клинка (0..1, затухает). */
  slash: number;
  /** Дрожь от рёва / ярости (px до зума). */
  shake: number;
  /** Текущая атака (код) или -1. */
  code: number;
  /** 0..1 прогресс замаха; > 1 нет. */
  wind: number;
}

function poseOf(b: BeastView, now: number): Pose {
  const P: Pose = { rear: 0, swing: -0.2, lean: 0, roar: 0, stomp: 0, raise: 0, slash: 0, shake: 0, code: -1, wind: 0 };
  const a = b.atk;
  if (!a) return P;
  const dur = Math.max(1, a.until - a.from);
  const p = clamp01((now - a.from) / dur);
  const after = now - a.until;
  const hot = after >= 0;
  P.code = a.code;
  P.wind = p;
  switch (a.code) {
    case 0: // удар лапой
    case 7: // удар мечом
      if (!hot) {
        P.rear = ease(p) * (a.code === 0 ? 0.75 : 0.25);
        P.swing = -ease(p);
        P.raise = ease(p) * 0.5;
      } else {
        const k = clamp01(after / 160);
        P.rear = (a.code === 0 ? 0.55 : 0.2) * (1 - clamp01(after / 520));
        P.swing = -1 + 2.3 * ease(k);
        P.slash = after < 330 ? 1 - after / 330 : 0;
      }
      break;
    case 1: // рывок медведя
    case 8: // рывок короля
      P.lean = ease(Math.min(1, p * 1.2)) * 0.9;
      P.swing = a.code === 8 ? 0.9 : 0.3;
      if (hot && after < 500) P.lean = 0.9 * (1 - after / 500);
      P.shake = !hot ? p * 1.2 : 0;
      break;
    case 2: // удар по площади
      if (!hot) {
        P.rear = ease(p);
        P.raise = ease(p);
        P.swing = -ease(p);
      } else {
        const k = clamp01(after / 140);
        P.rear = 1 - ease(k);
        P.swing = -1 + 2 * ease(k);
        P.stomp = after < 300 ? 1 - after / 300 : 0;
        P.slash = after < 380 ? 1 - after / 380 : 0;
      }
      break;
    case 3: // рёв
      P.roar = hot ? Math.max(0, 1 - after / 300) : clamp01(p * 3);
      P.rear = !hot ? 0.45 * Math.sin(Math.min(1, p * 1.2) * Math.PI * 0.8) : 0.2 * Math.max(0, 1 - after / 300);
      P.shake = !hot ? 1 : 0;
      P.raise = P.roar * 0.6;
      break;
    case 4: // призыв
      P.raise = hot ? Math.max(0, 1 - after / 300) : ease(p);
      P.swing = -1;
      P.shake = 0.4;
      break;
    case 5: // веер клинков
      P.swing = hot ? 0.6 * (1 - clamp01(after / 260)) : -0.4 * ease(p);
      P.raise = !hot ? ease(p) * 0.4 : 0;
      P.rear = !hot ? 0.15 * ease(p) : 0;
      P.slash = hot && after < 240 ? 1 - after / 240 : 0;
      break;
    case 6: // ловушки: топот
      P.stomp = !hot ? 0.5 + 0.5 * Math.abs(Math.sin(p * Math.PI * 3)) : after < 260 ? 1 - after / 260 : 0;
      P.raise = !hot ? ease(p) * 0.4 : 0;
      P.swing = 0.8;
      break;
    case 9: // обвал потолка: встаёт на дыбы, рёв и топот
      P.rear = !hot ? 0.7 * ease(p) : 0.7 * Math.max(0, 1 - after / 400);
      P.raise = !hot ? ease(p) : Math.max(0, 1 - after / 300);
      P.roar = !hot ? clamp01(p * 2) : Math.max(0, 1 - after / 300);
      P.shake = !hot ? 0.9 : 0;
      P.stomp = hot && after < 300 ? 1 - after / 300 : 0;
      break;
    default:
      break;
  }
  return P;
}

function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fill();
}

/** Скругленная лапа/рука: толстая линия с круглыми концами. */
function limb(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, col: string) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}

/** Лицом ли зверь вправо на экране: по мировому углу (проекция вектора). */
function faceRight(ang: number): number {
  return Math.cos(ang) - Math.sin(ang) >= 0 ? 1 : -1;
}

/** Альфа и подъём падающего зверя: 0 - не рисовать. */
function fallState(b: BeastView, now: number): { fall: number; alpha: number } {
  if (!b.dyingAt) return { fall: 0, alpha: 1 };
  const t = now - b.dyingAt;
  return { fall: clamp01(t / 800), alpha: t < 1800 ? 1 : Math.max(0, 1 - (t - 1800) / 1000) };
}

function claws(c: CanvasRenderingContext2D, x: number, y: number, u: number) {
  c.fillStyle = "#f2ead8";
  for (let i = -1; i <= 1; i++) {
    c.beginPath();
    c.moveTo(x + i * 0.17 * u - 0.05 * u, y);
    c.lineTo(x + i * 0.17 * u, y + 0.3 * u);
    c.lineTo(x + i * 0.17 * u + 0.05 * u, y);
    c.closePath();
    c.fill();
  }
}

/** Царапины когтей: три дуги на месте удара (ф-ция в экранных координатах зверя, после scale(face)). */
function clawArcs(c: CanvasRenderingContext2D, x: number, y: number, u: number, k: number) {
  c.save();
  c.globalAlpha = k;
  c.strokeStyle = "rgba(255,244,214,0.95)";
  c.lineCap = "round";
  for (let i = -1; i <= 1; i++) {
    c.lineWidth = (2.6 - Math.abs(i) * 0.7) * (u / 24);
    c.beginPath();
    c.arc(x + i * 0.2 * u, y, 1.05 * u, -0.9, 0.9);
    c.stroke();
  }
  c.restore();
}

/**
 * Медведь: большой бурый зверь. Фазы: рёв перед сильными атаками, подъём на задние лапы, рывок наклоном, удар по земле.
 * `cave` - пещерный медведь главы 27: серо-фиолетовая шкура, шрам через морду, горняцкая каска с лампой, светящиеся кристаллы на спине, янтарные глаза.
 */
export function drawBear(c: CanvasRenderingContext2D, X: number, Y: number, z: number, b: BeastView, now: number, cave = false) {
  const { fall, alpha } = fallState(b, now);
  if (alpha <= 0) return;
  const u = (cave ? 27 : 24) * z;
  const moving = Math.hypot(b.tx - b.x, b.ty - b.y) > 2;
  const t = now / (moving ? 130 : 600) + b.id;
  const pose = poseOf(b, now);
  const hurt = now - b.hitAt < 140;
  const rage = b.phase >= 2;
  const fur = hurt ? "#e9c4b0" : cave ? (rage ? "#5e4a60" : "#5a5766") : rage ? "#7a4030" : "#6b4a32";
  const furD = hurt ? "#d8aa94" : cave ? (rage ? "#443347" : "#403e4c") : rage ? "#5c2e24" : "#4f3624";
  const furL = cave ? (rage ? "#7b6180" : "#767389") : rage ? "#9a5a44" : "#8a6444";
  const face = faceRight(b.ang);
  const shake = (pose.shake * Math.sin(now / 24) * 1.6 + (b.phaseAt > 0 && now - b.phaseAt < 600 ? Math.sin(now / 20) * 2 : 0)) * z;
  c.save();
  c.globalAlpha = alpha;
  c.translate(X + shake, Y);
  // тень
  ell(c, 0, 3 * z, u * (1.7 + pose.lean * 0.2), u * 0.55, "rgba(15,20,12,0.28)");
  // ярость: красное свечение на земле
  if (rage && !fall) {
    const pulse = 0.5 + 0.5 * Math.sin(now / 150);
    const g = c.createRadialGradient(0, 0, u * 0.3, 0, 0, u * 2.4);
    g.addColorStop(0, cave ? `rgba(255,170,40,${0.24 + 0.12 * pulse})` : `rgba(255,60,40,${0.22 + 0.12 * pulse})`);
    g.addColorStop(1, cave ? "rgba(255,170,40,0)" : "rgba(255,60,40,0)");
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, u * 2.4, u * 1.1, 0, 0, Math.PI * 2);
    c.fill();
  }
  // пыль за рывком
  if (pose.code === 1 && moving) {
    for (let i = 0; i < 4; i++) {
      c.globalAlpha = alpha * (0.35 - i * 0.07);
      ell(c, -face * (i + 1) * 0.55 * u * (b.ang > 0 ? 1 : 1), -u * 0.2 - i * 2 * z, (0.5 + i * 0.18) * u, (0.3 + i * 0.1) * u, "#cdbb94");
    }
    c.globalAlpha = alpha;
  }
  c.scale(face, 1);
  // падение: заваливается на бок и лежит
  if (fall > 0) {
    c.translate(0, -fall * u * 0.1);
    c.rotate(fall * 1.45);
  }
  const bob = fall ? 0 : Math.sin(t * 2) * (moving ? 1.6 : 0.7) * z;
  const lift = (pose.stomp > 0 ? -pose.stomp * 5 * z : 0) + bob;
  c.translate(0, lift);
  const lean = pose.lean;
  const leg = moving ? Math.sin(t * 2) : 0;
  // задние лапы
  for (const [dx, ph] of [[-0.95, 0], [-0.4, Math.PI]] as [number, number][]) {
    const sw = moving ? Math.sin(t * 2 + ph) * 0.35 * u : 0;
    limb(c, dx * u, -0.8 * u, dx * u + sw, -0.05 * u - (pose.rear > 0.5 ? 0 : 0), 0.62 * u, furD);
    ell(c, dx * u + sw + 0.1 * u, -0.02 * u, 0.4 * u, 0.2 * u, furD);
  }
  // хвост
  ell(c, -1.55 * u, -1.15 * u, 0.22 * u, 0.2 * u, furD);
  // корпус с поворотом вокруг бёдер: подъём на дыбы и наклон рывка
  c.save();
  const px = -0.85 * u;
  const py = -0.95 * u;
  c.translate(px, py);
  c.rotate(-pose.rear * 0.95 + lean * 0.28);
  c.translate(-px, -py);
  // дальняя передняя лапа
  const armBase = (a: number, w: number) => {
    const sx = 0.75 * u;
    const sy = -1.1 * u;
    // a: 0 вниз, 1 вперёд-вверх; swing меняется -1..1.3
    const ang = Math.PI / 2 - a * 1.9;
    const len = 1.05 * u;
    const ex = sx + Math.cos(ang) * len;
    const ey = sy + Math.sin(ang) * len;
    limb(c, sx, sy, ex, ey, 0.62 * u, w ? fur : furD);
    ell(c, ex, ey, 0.3 * u, 0.26 * u, w ? fur : furD);
    return { ex, ey };
  };
  const idle = moving ? leg * 0.35 : 0;
  const pawing = !cave && pose.code === 1 && b.atk && now < b.atk.until ? Math.sin(pose.wind * Math.PI * 5) : 0;
  armBase(pose.code >= 0 && (pose.code === 0 || pose.code === 2) ? Math.max(0.1, 0.3 + pose.raise * 0.3) : 0.1 + idle, 0);
  // туловище и холка
  ell(c, 0, -1.15 * u, 1.45 * u, 1.0 * u, fur);
  ell(c, 0.15 * u, -1.0 * u, 1.1 * u, 0.55 * u, furL);
  ell(c, 0.55 * u, -1.75 * u, 0.85 * u, 0.62 * u, fur);
  if (cave) {
    // кристаллы, проросшие на спине: холодное свечение, лёгкое мерцание
    const glowK = 0.65 + 0.35 * Math.sin(now / 380 + b.id);
    for (const [cx, cy, h, w] of [[-0.55, -2.0, 0.95, 0.22], [-0.1, -2.25, 1.25, 0.26], [0.35, -2.2, 0.9, 0.2], [-0.95, -1.75, 0.7, 0.18]] as const) {
      const g = c.createRadialGradient(cx * u, (cy - h * 0.4) * u, 0, cx * u, (cy - h * 0.4) * u, h * 1.3 * u);
      g.addColorStop(0, `rgba(120,230,255,${0.34 * glowK})`);
      g.addColorStop(1, "rgba(120,230,255,0)");
      c.fillStyle = g;
      c.fillRect((cx - h * 1.3) * u, (cy - h * 1.7) * u, h * 2.6 * u, h * 2.6 * u);
      c.fillStyle = rage ? "#e0a8ff" : "#7fe6ff";
      c.beginPath();
      c.moveTo((cx - w) * u, cy * u);
      c.lineTo(cx * u, (cy - h) * u);
      c.lineTo((cx + w) * u, cy * u);
      c.closePath();
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.55)";
      c.beginPath();
      c.moveTo(cx * u, (cy - h) * u);
      c.lineTo((cx + w) * u, cy * u);
      c.lineTo((cx + w * 0.2) * u, cy * u);
      c.closePath();
      c.fill();
    }
  }
  // голова
  const head = pose.roar;
  const hx = 1.4 * u;
  const hy = -1.55 * u - head * 0.1 * u;
  c.save();
  c.translate(hx, hy);
  c.rotate(-head * 0.45);
  ell(c, -0.35 * u, 0.1 * u, 0.5 * u, 0.4 * u, furD);
  // уши
  ell(c, -0.1 * u, -0.5 * u, 0.2 * u, 0.2 * u, furD);
  ell(c, 0.28 * u, -0.5 * u, 0.2 * u, 0.2 * u, fur);
  ell(c, 0.02 * u, -0.5 * u, 0.1 * u, 0.1 * u, "#a8785a");
  // нижняя челюсть
  if (head > 0.05) {
    c.save();
    c.translate(0.25 * u, 0.2 * u);
    c.rotate(head * 0.55);
    ell(c, 0.35 * u, 0.05 * u, 0.5 * u, 0.2 * u, furD);
    ell(c, 0.4 * u, -0.08 * u, 0.4 * u, 0.1 * u, "#8a2b2b");
    c.fillStyle = "#f6efe2";
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(0.12 * u + i * 0.2 * u, -0.1 * u);
      c.lineTo(0.18 * u + i * 0.2 * u, -0.3 * u);
      c.lineTo(0.24 * u + i * 0.2 * u, -0.1 * u);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  ell(c, 0, 0, 0.62 * u, 0.5 * u, fur);
  ell(c, 0.5 * u, 0.1 * u, 0.42 * u, 0.3 * u, "#c8a070");
  ell(c, 0.82 * u, 0.0, 0.14 * u, 0.1 * u, "#1c1410");
  if (cave) {
    // шрам через морду
    c.strokeStyle = "#d9b9a2";
    c.lineWidth = 2.2 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(0.05 * u, -0.34 * u);
    c.lineTo(0.62 * u, 0.28 * u);
    c.stroke();
    c.strokeStyle = "rgba(60,20,20,0.8)";
    c.lineWidth = 0.9 * z;
    c.stroke();
    // горняцкая каска: жёлтый купол, козырёк и лампа с тёплым светом
    c.fillStyle = "#e8b53a";
    c.beginPath();
    c.ellipse(0.02 * u, -0.4 * u, 0.5 * u, 0.3 * u, -0.1, Math.PI, 0);
    c.lineTo(0.52 * u, -0.38 * u);
    c.lineTo(-0.48 * u, -0.38 * u);
    c.closePath();
    c.fill();
    c.fillStyle = "#b98a20";
    c.fillRect(-0.5 * u, -0.4 * u, 1.05 * u, 0.1 * u);
    const lamp = 0.7 + 0.3 * Math.sin(now / 130);
    const lg = c.createRadialGradient(0.42 * u, -0.52 * u, 0, 0.42 * u, -0.52 * u, 0.9 * u);
    lg.addColorStop(0, `rgba(255,236,150,${0.55 * lamp})`);
    lg.addColorStop(1, "rgba(255,220,120,0)");
    c.fillStyle = lg;
    c.fillRect(-0.5 * u, -1.4 * u, 1.8 * u, 1.8 * u);
    ell(c, 0.42 * u, -0.52 * u, 0.1 * u, 0.09 * u, "#fff6c0");
  }
  // верхние клыки при рёве
  if (head > 0.2) {
    c.fillStyle = "#f6efe2";
    for (const dx of [0.45, 0.65]) {
      c.beginPath();
      c.moveTo(dx * u, 0.22 * u);
      c.lineTo((dx + 0.05) * u, 0.4 * u);
      c.lineTo((dx + 0.1) * u, 0.22 * u);
      c.closePath();
      c.fill();
    }
  }
  // глаз: в ярости красный
  ell(c, 0.28 * u, -0.12 * u, 0.1 * u, 0.09 * u, cave ? "#ffb830" : rage ? "#ff3b2a" : "#1c1410");
  if (rage && !cave) {
    c.strokeStyle = "#1c1410";
    c.lineWidth = 1.8 * z;
    c.beginPath();
    c.moveTo(0.12 * u, -0.3 * u);
    c.lineTo(0.42 * u, -0.17 * u);
    c.stroke();
  }
  c.restore();
  // ближняя передняя лапа: главная в ударах
  const swingA = pose.code === 0 || pose.code === 2 ? pose.swing : pose.code === 1 ? 0.2 : 0;
  const k = pose.code === 0 || pose.code === 2 ? (swingA + 1) / 2.3 : 0.12 + idle;
  const { ex, ey } = armBase(k + (pose.code === 0 || pose.code === 2 ? 0.1 : 0) + Math.max(0, pawing) * 0.45, 1);
  claws(c, ex, ey, u);
  if (pose.slash > 0 && pose.code === 0) clawArcs(c, ex + 0.4 * u, ey - 0.2 * u, u, pose.slash);
  c.restore();
  c.restore();
  const a = b.atk;
  if (!cave && !fall) {
    bearFx(c, X, Y, z, u, face, b, now);
    c.globalAlpha = alpha;
  }
  // удар по площади: расходящееся кольцо пыли на земле (в мировом масштабе)
  if (a && a.code === 2 && now >= a.until && now - a.until < 520 && !fall) {
    const k2 = (now - a.until) / 520;
    const r = 135 * k2;
    c.save();
    c.translate(X, Y);
    c.globalAlpha = (1 - k2) * 0.8;
    c.strokeStyle = "#e8dcc0";
    c.lineWidth = (7 - 5 * k2) * z;
    c.beginPath();
    c.ellipse(0, 0, r * ISO_X * Math.SQRT2 * z, r * ISO_Y * Math.SQRT2 * z, 0, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = (1 - k2) * 0.35;
    c.fillStyle = "#cdbb94";
    c.beginPath();
    c.ellipse(0, 0, r * ISO_X * Math.SQRT2 * z, r * ISO_Y * Math.SQRT2 * z, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.globalAlpha = 1;
}

/** Эффекты атак лесного медведя: комья земли перед рывком, полосы скорости, дуга удара лапой, пар и вспышка ярости. */
function bearFx(c: CanvasRenderingContext2D, X: number, Y: number, z: number, u: number, face: number, b: BeastView, now: number) {
  const a = b.atk;
  c.save();
  c.translate(X, Y);
  if (a?.code === 1) {
    if (now < a.until) {
      // скребёт лапой: комья летят назад, всё чаще к моменту броска
      const p = clamp01((now - a.from) / Math.max(1, a.until - a.from));
      for (let i = 0; i < 7; i++) {
        const ph = (now / (260 - 120 * p) + i / 7) % 1;
        c.globalAlpha = (1 - ph) * p;
        ell(c, face * u * (1.1 - ph * 2.2), -Math.sin(ph * Math.PI) * u * (0.4 + (i % 3) * 0.25), (3 - ph) * z, (2.4 - ph) * z, i % 2 ? "#8a6a44" : "#cdbb94");
      }
    } else if (now - a.until < 430) {
      c.strokeStyle = "rgba(255,244,214,0.8)";
      c.lineCap = "round";
      c.lineWidth = 2.4 * z;
      for (let i = 0; i < 4; i++) {
        const ly = -u * (0.5 + i * 0.5);
        const off = ((now / 60 + i * 0.37) % 1) * u;
        c.beginPath();
        c.moveTo(-face * (u * 1.9 + off), ly);
        c.lineTo(-face * (u * 3.2 + off), ly);
        c.stroke();
      }
    }
  }
  if (a?.code === 0 && now >= a.until && now - a.until < 260) {
    // дуга по траве в сторону удара: по мировому углу, как сектор предупреждения (радиус 88)
    const k = (now - a.until) / 260;
    c.globalAlpha = (1 - k) * 0.85;
    c.strokeStyle = "#fff2d6";
    c.lineCap = "round";
    c.lineWidth = (6 - 4 * k) * z;
    c.beginPath();
    for (let i = 0; i <= 10; i++) {
      const ang = b.ang - 0.85 + 1.7 * k * 0.4 + (1.7 * 0.6 * i) / 10;
      const x = (Math.cos(ang) - Math.sin(ang)) * ISO_X * 82 * z;
      const y = (Math.cos(ang) + Math.sin(ang)) * ISO_Y * 82 * z;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  }
  if (b.phase >= 2) {
    // пар из ноздрей
    for (let i = 0; i < 3; i++) {
      const ph = (now / 620 + i / 3) % 1;
      c.globalAlpha = (1 - ph) * 0.55;
      ell(c, face * u * (2.35 + ph * 0.9), -u * (1.45 + ph * 0.7), u * (0.12 + ph * 0.28), u * (0.1 + ph * 0.22), "#f4eee6");
    }
    const burst = b.phaseAt > 0 ? (now - b.phaseAt) / 700 : 1;
    if (burst < 1) {
      c.globalAlpha = 1 - burst;
      c.strokeStyle = "#ff6a45";
      c.lineWidth = (8 - 6 * burst) * z;
      c.beginPath();
      c.ellipse(0, 0, u * (1.5 + burst * 5), u * (0.7 + burst * 2.4), 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
  c.restore();
}

/** Огненная аура и искры короля. */
function kingAura(c: CanvasRenderingContext2D, u: number, now: number, phase: number) {
  if (phase < 2) return;
  const rage = phase >= 3;
  const pulse = 0.5 + 0.5 * Math.sin(now / (rage ? 90 : 200));
  const g = c.createRadialGradient(0, -u * 1.2, u * 0.4, 0, -u * 1.2, u * (rage ? 3 : 2.4));
  g.addColorStop(0, rage ? `rgba(255,60,30,${0.32 + 0.16 * pulse})` : `rgba(255,200,70,${0.22 + 0.1 * pulse})`);
  g.addColorStop(1, rage ? "rgba(255,60,30,0)" : "rgba(255,200,70,0)");
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, -u * 1.2, u * (rage ? 3 : 2.4), u * (rage ? 3.2 : 2.6), 0, 0, Math.PI * 2);
  c.fill();
  const n = rage ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const ph = (now / (rage ? 520 : 900) + i / n) % 1;
    const ang = (i / n) * Math.PI * 2 + now / 1300;
    const rx = Math.cos(ang) * u * (1.0 + 0.5 * Math.sin(i * 2.1));
    const ry = -u * (0.4 + ph * 2.4);
    c.globalAlpha = (1 - ph) * 0.9;
    if (rage) {
      c.fillStyle = i % 2 ? "#ff7a2a" : "#ffd86a";
      c.beginPath();
      c.moveTo(rx - 3 * (u / 19), ry + 6 * (u / 19));
      c.quadraticCurveTo(rx - 4 * (u / 19), ry, rx, ry - 8 * (u / 19));
      c.quadraticCurveTo(rx + 4 * (u / 19), ry, rx + 3 * (u / 19), ry + 6 * (u / 19));
      c.closePath();
      c.fill();
    } else {
      c.fillStyle = "#ffe27a";
      c.beginPath();
      c.arc(rx, ry, 2 * (u / 19), 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}

/** Король лисиц: большая рыжая лиса в красной мантии и золотой короне, с пылающим клинком. */
export function drawKing(c: CanvasRenderingContext2D, X: number, Y: number, z: number, b: BeastView, now: number) {
  const { fall, alpha } = fallState(b, now);
  if (alpha <= 0) return;
  const u = 19 * z;
  const moving = Math.hypot(b.tx - b.x, b.ty - b.y) > 2;
  const t = now / (moving ? 110 : 520) + b.id;
  const pose = poseOf(b, now);
  const hurt = now - b.hitAt < 140;
  const rage = b.phase >= 3;
  const fur = hurt ? "#ffe0d0" : rage ? "#e8561f" : "#e0782b";
  const furD = hurt ? "#f0c8b8" : "#b85a1c";
  const cream = "#f6efe2";
  const face = faceRight(b.ang);
  const shake = (pose.shake * Math.sin(now / 24) * 1.4 + (b.phaseAt > 0 && now - b.phaseAt < 700 ? Math.sin(now / 20) * 2.2 : 0)) * z;
  c.save();
  c.globalAlpha = alpha;
  c.translate(X + shake, Y);
  ell(c, 0, 3 * z, u * 1.55, u * 0.5, "rgba(20,15,12,0.3)");
  if (!fall) kingAura(c, u, now, b.phase);
  // красное свечение зоны призыва (круг рисует общая сетка предупреждений; здесь - огонь у ног)
  if (pose.code === 4) {
    const k = pose.raise;
    c.strokeStyle = `rgba(255,214,110,${0.85 * k})`;
    c.lineWidth = 2.5 * z;
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      c.ellipse(0, 0, u * (1.2 + i * 0.6 + k * 0.4), u * (0.5 + i * 0.25 + k * 0.15), now / 900 * (i ? -1 : 1), 0, Math.PI * 1.5);
      c.stroke();
    }
  }
  // пыль и искры за рывком
  if (pose.code === 8) {
    for (let i = 0; i < 4; i++) {
      c.globalAlpha = alpha * (0.38 - i * 0.08);
      ell(c, -face * (i + 1) * 0.5 * u, -u * 0.25, (0.45 + i * 0.15) * u, (0.28 + i * 0.08) * u, "#d9c9a0");
    }
    c.globalAlpha = alpha;
  }
  c.scale(face, 1);
  if (fall > 0) {
    c.rotate(fall * 1.45);
  }
  const bob = fall ? 0 : Math.sin(t * 2) * (moving ? 1.4 : 0.8) * z;
  const jump = pose.code === 6 ? -pose.stomp * 7 * z : 0;
  c.translate(0, bob + jump);
  const lean = pose.lean * 0.3;
  // хвост с белым кончиком
  const wag = Math.sin(now / (rage ? 130 : 330)) * 0.18;
  c.save();
  c.translate(-0.9 * u, -1.0 * u);
  c.rotate(-0.55 + wag);
  ell(c, -0.9 * u, 0, 1.05 * u, 0.42 * u, fur);
  ell(c, -1.7 * u, 0, 0.42 * u, 0.3 * u, cream);
  c.restore();
  // мантия: красная, с золотой каймой, колышется
  const sway = Math.sin(now / 280 + b.id) * 0.12 + pose.lean * 0.5 + (moving ? 0.2 : 0);
  const mantle = (alphaC: number) => {
    c.fillStyle = rage ? `rgba(220,24,24,${alphaC})` : `rgba(180,26,34,${alphaC})`;
    c.beginPath();
    c.moveTo(0.25 * u, -1.95 * u);
    c.quadraticCurveTo(-0.7 * u - sway * u, -1.7 * u, -1.35 * u - sway * u * 1.5, -0.2 * u);
    c.quadraticCurveTo(-0.5 * u - sway * u * 0.6, -0.05 * u + Math.sin(now / 240) * 0.05 * u, 0.15 * u, -0.25 * u);
    c.lineTo(0.35 * u, -1.2 * u);
    c.closePath();
    c.fill();
    c.strokeStyle = GOLD_M;
    c.lineWidth = 2.2 * z;
    c.stroke();
  };
  mantle(1);
  c.save();
  c.translate(0, 0);
  c.rotate(lean);
  // задние и передние лапы
  const lg = moving ? Math.sin(t * 2) * 0.28 * u : 0;
  limb(c, -0.3 * u, -0.75 * u, -0.35 * u - lg, -0.04 * u, 0.4 * u, furD);
  limb(c, 0.28 * u, -0.75 * u, 0.3 * u + lg, -0.04 * u, 0.4 * u, fur);
  ell(c, -0.3 * u - lg, 0, 0.3 * u, 0.13 * u, "#3a2418");
  ell(c, 0.4 * u + lg, 0, 0.3 * u, 0.13 * u, "#3a2418");
  // корпус
  ell(c, 0, -1.2 * u, 0.85 * u, 0.82 * u, fur);
  ell(c, 0.3 * u, -1.1 * u, 0.5 * u, 0.58 * u, cream);
  // меховой воротник и застёжка мантии
  ell(c, 0.15 * u, -1.8 * u, 0.62 * u, 0.2 * u, cream);
  ell(c, 0.15 * u, -1.74 * u, 0.12 * u, 0.12 * u, GOLD_M);
  // голова
  const roar = pose.roar;
  const hx = 0.75 * u;
  const hy = -2.2 * u - roar * 0.1 * u;
  c.save();
  c.translate(hx, hy);
  c.rotate(-roar * 0.4);
  ell(c, 0, 0, 0.58 * u, 0.48 * u, fur);
  // уши
  c.fillStyle = fur;
  c.beginPath();
  c.moveTo(-0.3 * u, -0.25 * u);
  c.lineTo(-0.42 * u, -0.95 * u);
  c.lineTo(0.0, -0.4 * u);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(0.1 * u, -0.38 * u);
  c.lineTo(0.28 * u, -0.98 * u);
  c.lineTo(0.5 * u, -0.25 * u);
  c.closePath();
  c.fill();
  c.fillStyle = "#3a2418";
  c.beginPath();
  c.moveTo(-0.32 * u, -0.45 * u);
  c.lineTo(-0.38 * u, -0.8 * u);
  c.lineTo(-0.15 * u, -0.5 * u);
  c.closePath();
  c.fill();
  // морда
  ell(c, 0.5 * u, 0.1 * u, 0.5 * u, 0.26 * u, cream);
  if (roar > 0.05) {
    ell(c, 0.5 * u, 0.28 * u + roar * 0.1 * u, 0.4 * u, 0.12 * u + roar * 0.1 * u, "#8a2b2b");
  }
  ell(c, 0.98 * u, 0.02 * u, 0.1 * u, 0.08 * u, "#1c1410");
  // глаза: светятся
  ell(c, 0.32 * u, -0.1 * u, 0.1 * u, 0.085 * u, rage || b.phase >= 2 ? "#ffd23a" : "#2b1d14");
  if (rage) {
    c.strokeStyle = "#7a0a0a";
    c.lineWidth = 1.8 * z;
    c.beginPath();
    c.moveTo(0.16 * u, -0.28 * u);
    c.lineTo(0.5 * u, -0.1 * u);
    c.stroke();
  }
  // корона
  c.fillStyle = GOLD_M;
  c.beginPath();
  c.moveTo(-0.28 * u, -0.38 * u);
  c.lineTo(-0.34 * u, -0.78 * u);
  c.lineTo(-0.14 * u, -0.6 * u);
  c.lineTo(0.02 * u, -0.9 * u);
  c.lineTo(0.18 * u, -0.6 * u);
  c.lineTo(0.38 * u, -0.78 * u);
  c.lineTo(0.32 * u, -0.38 * u);
  c.closePath();
  c.fill();
  c.strokeStyle = "#a07a1c";
  c.lineWidth = 1.2 * z;
  c.stroke();
  for (const [jx, col] of [[-0.12, "#d33"], [0.02, "#3a8ad8"], [0.17, "#d33"]] as [number, string][]) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(jx * u, -0.5 * u, 0.05 * u, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  // рука с клинком
  const sx = 0.5 * u;
  const sy = -1.55 * u;
  // swing: -1 замах назад-вверх ... +1 удар вперёд-вниз; raise поднимает клинок вертикально
  let bladeA = -1.0 + (pose.swing + 1) * 1.1;
  if (pose.code === 4) bladeA = -Math.PI / 2;
  if (pose.code === 3) bladeA = -1.3;
  if (pose.code === 6) bladeA = 1.1;
  if (pose.code === 8) bladeA = 2.6;
  if (pose.code === 5) bladeA = pose.swing;
  if (pose.code < 0) bladeA = -0.85 + Math.sin(now / 520) * 0.05;
  const armLen = 0.8 * u;
  const hxd = sx + Math.cos(bladeA * 0.8) * armLen * 0.7;
  const hyd = sy + Math.sin(bladeA * 0.8) * armLen * 0.7 + 0.3 * u;
  limb(c, sx, sy, hxd, hyd, 0.34 * u, fur);
  ell(c, hxd, hyd, 0.17 * u, 0.15 * u, "#3a2418");
  // клинок: золотая гарда, пылающее лезвие со свечением
  c.save();
  c.translate(hxd, hyd);
  c.rotate(bladeA);
  const len = 1.9 * u;
  const glowK = 0.55 + 0.25 * Math.sin(now / 130) + (b.phase - 1) * 0.15 + pose.slash * 0.6;
  const gr = c.createLinearGradient(0, 0, len, 0);
  gr.addColorStop(0, `rgba(255,214,110,${glowK})`);
  gr.addColorStop(1, `rgba(255,70,30,${glowK * 0.4})`);
  c.fillStyle = gr;
  c.beginPath();
  c.ellipse(len * 0.5, 0, len * 0.62, 0.55 * u, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffcf5a";
  c.beginPath();
  c.moveTo(0.1 * u, -0.1 * u);
  c.lineTo(len * 0.92, -0.06 * u);
  c.lineTo(len, 0);
  c.lineTo(len * 0.92, 0.1 * u);
  c.lineTo(0.1 * u, 0.1 * u);
  c.closePath();
  c.fill();
  c.fillStyle = "#fff4c0";
  c.fillRect(0.2 * u, -0.03 * u, len * 0.7, 0.05 * u);
  c.fillStyle = GOLD_M;
  c.fillRect(0.02 * u, -0.28 * u, 0.12 * u, 0.56 * u);
  c.fillStyle = "#7a1a1a";
  c.fillRect(-0.2 * u, -0.07 * u, 0.22 * u, 0.14 * u);
  c.restore();
  // след клинка при ударе
  if (pose.slash > 0 && (pose.code === 7 || pose.code === 5 || pose.code === 2)) {
    c.save();
    c.globalAlpha = pose.slash * 0.9;
    c.strokeStyle = "#ffe28a";
    c.lineWidth = 4 * z * pose.slash;
    c.lineCap = "round";
    c.beginPath();
    c.arc(sx + 0.2 * u, sy + 0.1 * u, 2.1 * u, -1.1, 1.15);
    c.stroke();
    c.strokeStyle = "rgba(255,90,40,0.8)";
    c.lineWidth = 2 * z;
    c.beginPath();
    c.arc(sx + 0.2 * u, sy + 0.1 * u, 2.3 * u, -1.0, 1.05);
    c.stroke();
    c.restore();
  }
  // заряд перед веером клинков
  if (pose.code === 5 && b.atk && now < b.atk.until) {
    const k = pose.wind;
    c.fillStyle = `rgba(255,214,110,${0.4 + 0.5 * k})`;
    c.beginPath();
    c.arc(sx + 1.5 * u, sy - 0.2 * u, (0.2 + 0.5 * k) * u, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = `rgba(255,80,40,${0.5 * k})`;
    c.beginPath();
    c.arc(sx + 1.5 * u, sy - 0.2 * u, (0.12 + 0.3 * k) * u, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  c.restore();
  // топот: трещины и круг пыли вокруг при ловушках
  if (b.atk && b.atk.code === 6 && now >= b.atk.until && now - b.atk.until < 400) {
    const k2 = (now - b.atk.until) / 400;
    c.save();
    c.translate(X, Y);
    c.globalAlpha = (1 - k2) * 0.7;
    c.strokeStyle = "#ffcf5a";
    c.lineWidth = (4 - 3 * k2) * z;
    c.beginPath();
    c.ellipse(0, 0, 60 * k2 * ISO_X * Math.SQRT2 * z, 60 * k2 * ISO_Y * Math.SQRT2 * z, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  c.globalAlpha = 1;
}
const GOLD_M = "#e8c050";

/** Предупреждающий сектор перед ударом лапой/клинком: растёт и пульсирует до момента удара. */
export function drawCone(c: CanvasRenderingContext2D, P: (x: number, y: number) => { X: number; Y: number }, z: number, cn: ConeView, now: number) {
  const left = cn.until - now;
  const p = clamp01((now - cn.from) / Math.max(1, cn.until - cn.from));
  const pulse = 0.5 + 0.5 * Math.sin(now / (left > 300 ? 120 : 55));
  const steps = 12;
  const apex = P(cn.x, cn.y);
  const rim: { X: number; Y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = cn.ang - cn.arc / 2 + (cn.arc * i) / steps;
    rim.push(P(cn.x + Math.cos(a) * cn.range, cn.y + Math.sin(a) * cn.range));
  }
  c.save();
  c.fillStyle = `rgba(229,83,75,${0.12 + 0.1 * pulse})`;
  c.beginPath();
  c.moveTo(apex.X, apex.Y);
  for (const q of rim) c.lineTo(q.X, q.Y);
  c.closePath();
  c.fill();
  // заполнение от вершины к краю по мере приближения удара
  c.fillStyle = `rgba(229,83,75,${0.22 + 0.2 * p})`;
  c.beginPath();
  c.moveTo(apex.X, apex.Y);
  for (let i = 0; i <= steps; i++) {
    const a = cn.ang - cn.arc / 2 + (cn.arc * i) / steps;
    const q = P(cn.x + Math.cos(a) * cn.range * p, cn.y + Math.sin(a) * cn.range * p);
    c.lineTo(q.X, q.Y);
  }
  c.closePath();
  c.fill();
  c.strokeStyle = left > 0 ? "rgba(255,120,100,0.95)" : "rgba(255,255,255,0.9)";
  c.lineWidth = 3 * z;
  c.setLineDash([10 * z, 7 * z]);
  c.beginPath();
  c.moveTo(apex.X, apex.Y);
  for (const q of rim) c.lineTo(q.X, q.Y);
  c.closePath();
  c.stroke();
  c.restore();
}

/** Снаряд лис: клинок короля (светящийся полумесяц со шлейфом) или стрела лучника. */
export function drawFoeShot(c: CanvasRenderingContext2D, P: (x: number, y: number) => { X: number; Y: number }, z: number, s: FoeShotView, now: number) {
  const k = Math.max(0, Math.min(s.life, now - s.born)) / 1000;
  const d = s.speed * k;
  const wx = s.x + Math.cos(s.ang) * d;
  const wy = s.y + Math.sin(s.ang) * d;
  const p = P(wx, wy);
  const q = P(wx - Math.cos(s.ang) * 40, wy - Math.sin(s.ang) * 40);
  const lift = 15 * z;
  // направление на экране
  const sa = Math.atan2(p.Y - q.Y, p.X - q.X);
  c.save();
  // тень на земле
  c.fillStyle = "rgba(10,10,10,0.22)";
  c.beginPath();
  c.ellipse(p.X, p.Y + 1 * z, 6 * z, 2.4 * z, 0, 0, Math.PI * 2);
  c.fill();
  c.translate(p.X, p.Y - lift);
  if (s.kind === 0) {
    const tail = c.createLinearGradient(0, 0, -Math.cos(sa) * 46 * z, -Math.sin(sa) * 46 * z);
    tail.addColorStop(0, "rgba(255,170,60,0.85)");
    tail.addColorStop(1, "rgba(255,60,30,0)");
    c.strokeStyle = tail;
    c.lineWidth = 7 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-Math.cos(sa) * 46 * z, -Math.sin(sa) * 46 * z);
    c.stroke();
    c.rotate(sa);
    const g = c.createRadialGradient(0, 0, 1, 0, 0, 20 * z);
    g.addColorStop(0, "rgba(255,230,140,0.7)");
    g.addColorStop(1, "rgba(255,90,40,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 20 * z, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#ff6a2a";
    c.lineWidth = 6 * z;
    c.beginPath();
    c.arc(-5 * z, 0, 12 * z, -1.15, 1.15);
    c.stroke();
    c.strokeStyle = "#fff2b0";
    c.lineWidth = 2.6 * z;
    c.beginPath();
    c.arc(-5 * z, 0, 12 * z, -1.1, 1.1);
    c.stroke();
  } else {
    c.rotate(sa);
    c.strokeStyle = "#7a5230";
    c.lineWidth = 2 * z;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-14 * z, 0);
    c.lineTo(10 * z, 0);
    c.stroke();
    c.fillStyle = "#cfd3da";
    c.beginPath();
    c.moveTo(15 * z, 0);
    c.lineTo(9 * z, -3 * z);
    c.lineTo(9 * z, 3 * z);
    c.closePath();
    c.fill();
    c.fillStyle = "#c92a2a";
    c.beginPath();
    c.moveTo(-14 * z, 0);
    c.lineTo(-19 * z, -3.5 * z);
    c.lineTo(-10 * z, 0);
    c.lineTo(-19 * z, 3.5 * z);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/** Stone armor, animated sword and the barrier powered by the three ward pedestals. */
export function drawGuardian(c: CanvasRenderingContext2D, X: number, Y: number, z: number, b: BeastView, now: number) {
  const face = Math.cos(b.ang) - Math.sin(b.ang) >= 0 ? 1 : -1;
  const stride = Math.sin(b.walk / 18);
  const wind = b.atk ? Math.max(0, Math.min(1, (now - b.atk.from) / Math.max(1, b.atk.until - b.atk.from))) : 0;
  const dying = b.dyingAt ? Math.min(1, (now - b.dyingAt) / 1100) : 0;
  const rage = b.phase === 3;
  const rune = rage ? "#ff7c49" : "#ffce74";
  const plate = (coords: number[][], fill: string | CanvasGradient) => {
    c.fillStyle = fill;
    c.strokeStyle = "#29242e";
    c.lineWidth = 2.4;
    c.beginPath();
    coords.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.closePath();
    c.fill();
    c.stroke();
  };
  c.save();
  c.translate(X, Y);
  c.scale(z * face, z);
  c.globalAlpha = 1 - dying;
  c.fillStyle = "rgba(12,9,16,0.55)";
  c.beginPath();
  c.ellipse(0, 0, 59, 22, 0, 0, Math.PI * 2);
  c.fill();
  c.translate(0, 22 * dying);
  for (const side of [-1, 1]) {
    const x = side * 19 + stride * side * 8;
    plate([[x - 11, -53], [x + 11, -51], [x + 13, -8], [x + 20, 1], [x - 14, 1], [x - 12, -18]], "#6e6573");
  }
  const body = c.createLinearGradient(-38, -80, 33, -43);
  body.addColorStop(0, "#988d96");
  body.addColorStop(0.45, "#6f6571");
  body.addColorStop(1, "#4e4657");
  plate([[-42, -95], [-23, -113], [25, -113], [43, -94], [33, -65], [22, -43], [-22, -43], [-34, -62]], body);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    plate([[23, -110], [44, -113], [60, -97], [51, -74], [30, -79]], "#938591");
    plate([[42, -80], [55, -77], [56, -53], [46, -44], [37, -53]], "#716676");
    c.restore();
  }
  c.save();
  c.translate(47, -59);
  c.rotate(b.atk?.code === 7 ? -1.45 * Math.sin(wind * Math.PI) : -0.25 + stride * 0.06);
  plate([[-4, 13], [5, 13], [7, -11], [19, -13], [18, -20], [8, -19], [14, -66], [1, -93], [-13, -70], [-8, -18], [-19, -19], [-19, -11], [-6, -12]], "#aaa1a6");
  c.fillStyle = "#ded1c4";
  c.fillRect(-2, -71, 3, 52);
  c.restore();
  plate([[-20, -145], [-8, -157], [13, -155], [24, -142], [21, -121], [11, -113], [-12, -117], [-24, -127]], "#726878");
  plate([[-17, -141], [17, -143], [18, -128], [-16, -128]], "#29222b");
  c.shadowColor = rune;
  c.shadowBlur = 11;
  c.fillStyle = rune;
  c.fillRect(-12, -137, 8, 3);
  c.fillRect(5, -137, 8, 3);
  c.strokeStyle = rune;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-12, -83);
  c.lineTo(0, -98);
  c.lineTo(12, -83);
  c.lineTo(0, -69);
  c.closePath();
  c.stroke();
  c.shadowBlur = 0;
  c.strokeStyle = rage ? "#f8895d" : "#382e3b";
  c.lineWidth = rage ? 2.5 : 1.7;
  for (const [x, y] of [[-31, -90], [15, -57], [38, -100], [-7, -148]]) {
    c.beginPath();
    c.moveTo(x - 6, y - 5);
    c.lineTo(x + 3, y);
    c.lineTo(x, y + 7);
    c.lineTo(x + 12, y + 11);
    c.stroke();
  }
  if (b.wards) {
    c.strokeStyle = "#6de5e2";
    c.lineWidth = 3;
    c.setLineDash([13, 8]);
    c.lineDashOffset = -now / 24;
    c.beginPath();
    c.ellipse(0, -67, 71, 92, 0, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
  }
  if (b.atk || b.walk > 0) {
    for (let i = 0; i < 8; i++) {
      const k = (now / 600 + i / 8) % 1;
      const a = i * 2.4;
      c.fillStyle = rage ? `rgba(255,133,88,${0.6 * (1 - k)})` : `rgba(205,179,164,${0.45 * (1 - k)})`;
      c.fillRect(Math.cos(a) * (17 + k * 32), Math.sin(a) * 13 - k * 28, 4, 3);
    }
  }
  c.restore();
}
