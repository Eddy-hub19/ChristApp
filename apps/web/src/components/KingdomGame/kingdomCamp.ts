/**
 * Костёр, казан и готовые блюда (только вид; логика на сервере). Рисуется в экранных координатах вокруг точки (X, Y) - центр костра на земле.
 * Все анимации считаются от `now` и номера костра: без состояния и без аллокаций в кадре.
 */
export interface CampDraw {
  id: number;
  lit: boolean;
  /** Доля топлива 0..1 (от запаса в 10 дров). */
  fuelK: number;
  pot: boolean;
  /** 0 ничего не варится, 1 варится, 2 варка на паузе (огонь погас). */
  cooking: 0 | 1 | 2;
  recipe: number;
  /** Прогресс варки 0..1. */
  progress: number;
  /** Готовые блюда (коды j, m, x). */
  ready: string;
  /** Сколько мс назад блюдо дозрело (для искр), и сколько мс назад огонь погас. */
  doneAge: number;
  outAge: number;
  night: number;
  now: number;
}

const STONES = 11;
const LOG = "#6d4423";
const LOG_DARK = "#3a2616";
const CHAR = "#241a14";

function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function stone(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, shade: number) {
  c.fillStyle = `rgb(${96 + shade * 40},${99 + shade * 40},${104 + shade * 38})`;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = `rgba(255,255,255,${0.12 + shade * 0.1})`;
  c.beginPath();
  c.ellipse(x - rx * 0.22, y - ry * 0.35, rx * 0.55, ry * 0.4, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(20,20,26,0.35)";
  c.beginPath();
  c.ellipse(x + rx * 0.2, y + ry * 0.5, rx * 0.8, ry * 0.4, 0, 0, Math.PI);
  c.fill();
}

function ring(c: CanvasRenderingContext2D, X: number, Y: number, z: number, back: boolean, lit: boolean, now: number, id: number) {
  for (let i = 0; i < STONES; i++) {
    const a = (i / STONES) * Math.PI * 2 + 0.3;
    const sn = Math.sin(a);
    if (back ? sn >= 0 : sn < 0) continue;
    const h = hash(id * 7 + i);
    const rx = (6.5 + h * 3) * z;
    const x = X + Math.cos(a) * 27 * z;
    const y = Y + sn * 13.5 * z;
    stone(c, x, y, rx, rx * 0.62, h);
    if (lit && !back) {
      // отсвет огня на передних камнях
      c.fillStyle = `rgba(255,150,60,${0.2 + 0.08 * Math.sin(now / 90 + i)})`;
      c.beginPath();
      c.ellipse(x, y - 1 * z, rx * 0.8, rx * 0.4, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function log(c: CanvasRenderingContext2D, X: number, Y: number, z: number, ang: number, len: number, thick: number, burnt: boolean) {
  c.save();
  c.translate(X, Y);
  c.rotate(ang);
  c.fillStyle = burnt ? CHAR : LOG_DARK;
  c.beginPath();
  c.roundRect(-len / 2, -thick / 2 + thick * 0.18, len, thick, thick / 2);
  c.fill();
  c.fillStyle = burnt ? "#3a2b22" : LOG;
  c.beginPath();
  c.roundRect(-len / 2, -thick / 2, len, thick * 0.82, thick / 2);
  c.fill();
  c.fillStyle = burnt ? "#52392b" : "#c79760";
  c.beginPath();
  c.ellipse(len / 2 - thick * 0.25, -thick * 0.05, thick * 0.3, thick * 0.4, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function logs(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: CampDraw) {
  const n = 3 + Math.round(o.fuelK * 3);
  const burnt = !o.lit;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.5;
    const r = (i < 3 ? 8 : 4) * z;
    const lift = i < 3 ? 0 : 5 * z;
    log(c, X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.5 - lift, z, a * 0.5 + (Math.PI / 6) * Math.sin(a), 24 * z, 6.5 * z, burnt && i < 3);
  }
}

function tongue(c: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, sway: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(X - w, Y);
  c.quadraticCurveTo(X - w * 1.1, Y - h * 0.45, X + sway * 0.6, Y - h * 0.75);
  c.quadraticCurveTo(X + sway, Y - h * 0.92, X + sway * 1.3, Y - h);
  c.quadraticCurveTo(X + w * 0.55 + sway * 0.4, Y - h * 0.55, X + w, Y - h * 0.1);
  c.quadraticCurveTo(X, Y + h * 0.1, X - w, Y);
  c.fill();
}

function flame(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: CampDraw) {
  const t = o.now;
  const k = 0.95 + 0.25 * o.fuelK;
  const fl = 1 + 0.08 * Math.sin(t / 70 + o.id) + 0.05 * Math.sin(t / 43);
  const base = Y - 2 * z;
  const layers: [string, number, number][] = [
    ["rgba(214,64,24,0.92)", 1, 1],
    ["rgba(255,140,32,0.95)", 0.78, 0.82],
    ["rgba(255,205,70,0.96)", 0.56, 0.62],
    ["rgba(255,248,205,0.95)", 0.32, 0.4],
  ];
  c.save();
  for (let li = 0; li < layers.length; li++) {
    const [col, ws, hs] = layers[li];
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 8 * z * ws;
      const ph = t / (95 + i * 27 + li * 11) + i * 2.1 + o.id;
      const sway = Math.sin(ph) * 5 * z * hs;
      const h = (30 + (i === 1 ? 12 : 0) + Math.sin(ph * 1.7) * 5) * z * hs * k * fl;
      tongue(c, X + off, base - (li === 3 ? 1 : 0) * z, 7.5 * z * ws * (i === 1 ? 1.15 : 0.9), h, sway, col);
    }
  }
  c.restore();
}

function sparks(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: CampDraw) {
  const t = o.now;
  for (let i = 0; i < 8; i++) {
    const ph = (t / (1300 + i * 90) + i / 8 + o.id * 0.137) % 1;
    const x = X + Math.sin(i * 7.3 + ph * 5 + o.id) * (6 + ph * 14) * z;
    const y = Y - (10 + ph * 62) * z;
    c.globalAlpha = (1 - ph) * 0.95;
    c.fillStyle = i % 3 === 0 ? "#fff2a8" : "#ff9a30";
    const s = (1.6 - ph) * 1.5 * z;
    c.fillRect(x - s / 2, y - s / 2, s, s);
  }
  c.globalAlpha = 1;
}

function smoke(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: CampDraw, strong: number) {
  const t = o.now;
  const n = strong > 0.6 ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const ph = (t / (3200 + i * 260) + i / n + o.id * 0.21) % 1;
    const x = X + Math.sin(ph * 6 + i * 2 + o.id) * (5 + ph * 12) * z + ph * 8 * z;
    const y = Y - (30 + ph * 90) * z;
    const r = (4 + ph * 11) * z;
    c.fillStyle = `rgba(${150 - ph * 20},${150 - ph * 20},${156 - ph * 20},${(1 - ph) * 0.2 * strong})`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
}

function steam(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: CampDraw) {
  const t = o.now;
  for (let i = 0; i < 6; i++) {
    const ph = (t / (1800 + i * 170) + i / 6 + o.id * 0.31) % 1;
    const x = X + Math.sin(ph * 7 + i * 1.7) * (6 + ph * 10) * z;
    const y = Y - (4 + ph * 50) * z;
    const r = (5 + ph * 10) * z;
    c.fillStyle = `rgba(245,248,250,${(1 - ph) * 0.42})`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
}

function tripodBack(c: CanvasRenderingContext2D, X: number, Y: number, z: number) {
  c.strokeStyle = "#4b3220";
  c.lineWidth = 3.2 * z;
  c.lineCap = "round";
  const top = Y - 58 * z;
  c.beginPath();
  c.moveTo(X - 26 * z, Y - 4 * z);
  c.lineTo(X, top);
  c.moveTo(X + 26 * z, Y - 4 * z);
  c.lineTo(X, top);
  c.stroke();
}

function tripodFront(c: CanvasRenderingContext2D, X: number, Y: number, z: number) {
  const top = Y - 58 * z;
  c.strokeStyle = "#5b3d26";
  c.lineWidth = 3.6 * z;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(X + 2 * z, Y + 18 * z);
  c.lineTo(X, top);
  c.stroke();
  c.strokeStyle = "#2f2118";
  c.lineWidth = 1.6 * z;
  c.beginPath();
  c.moveTo(X, top);
  c.lineTo(X, top + 12 * z);
  c.stroke();
  // перекрутка верёвки наверху
  c.fillStyle = "#8a6a43";
  c.fillRect(X - 3.5 * z, top - 2 * z, 7 * z, 4 * z);
}

function pot(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: CampDraw) {
  const cy = Y - 36 * z;
  const rx = 17 * z;
  const ry = 8 * z;
  // корпус
  const g = c.createLinearGradient(X - rx, 0, X + rx, 0);
  g.addColorStop(0, "#1c1f26");
  g.addColorStop(0.35, "#4b5160");
  g.addColorStop(0.6, "#2a2e38");
  g.addColorStop(1, "#14161b");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(X - rx, cy);
  c.bezierCurveTo(X - rx * 1.08, cy + 16 * z, X - rx * 0.6, cy + 22 * z, X, cy + 22 * z);
  c.bezierCurveTo(X + rx * 0.6, cy + 22 * z, X + rx * 1.08, cy + 16 * z, X + rx, cy);
  c.closePath();
  c.fill();
  // отсвет огня снизу
  if (o.lit) {
    c.fillStyle = "rgba(255,130,40,0.28)";
    c.beginPath();
    c.ellipse(X, cy + 17 * z, rx * 0.8, 5 * z, 0, 0, Math.PI);
    c.fill();
  }
  // внутренность и вода
  c.fillStyle = "#101216";
  c.beginPath();
  c.ellipse(X, cy, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  const hasWater = o.cooking > 0 || o.ready.length > 0 || true;
  if (hasWater) {
    const wt = o.cooking === 1 ? 1 : 0;
    c.fillStyle = o.recipe === 2 ? "#b9803a" : "#4f86a6";
    c.beginPath();
    c.ellipse(X, cy + 1 * z, rx * 0.86, ry * 0.8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.16)";
    c.beginPath();
    c.ellipse(X - 3 * z, cy - 1 * z, rx * 0.45, ry * 0.3, 0, 0, Math.PI * 2);
    c.fill();
    if (wt) {
      // кипение: пузыри, всплески
      for (let i = 0; i < 7; i++) {
        const ph = (o.now / (520 + i * 70) + i * 0.37) % 1;
        const bx = X + Math.cos(i * 2.4 + o.id) * rx * 0.55;
        const by = cy + 1 * z + Math.sin(i * 2.4 + o.id) * ry * 0.5;
        const r = (1 + ph * 2.6) * z;
        c.strokeStyle = `rgba(235,248,255,${1 - ph})`;
        c.lineWidth = 1 * z;
        c.beginPath();
        c.arc(bx, by - ph * 2 * z, r, 0, Math.PI * 2);
        c.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const ph = (o.now / (380 + i * 90) + i * 0.4) % 1;
        c.fillStyle = `rgba(230,244,255,${(1 - ph) * 0.8})`;
        c.fillRect(X + (i - 1) * 6 * z, cy - ph * 7 * z, 1.5 * z, 1.5 * z);
      }
    }
  }
  // кромка и ручки
  c.strokeStyle = "#8a93a6";
  c.lineWidth = 2.2 * z;
  c.beginPath();
  c.ellipse(X, cy, rx, ry, 0, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = "#555c6c";
  c.lineWidth = 2 * z;
  c.beginPath();
  c.arc(X, cy - 1 * z, rx + 3 * z, Math.PI * 1.06, Math.PI * 1.94);
  c.stroke();
  c.fillStyle = "#6b7387";
  c.fillRect(X - rx - 3 * z, cy - 2 * z, 4 * z, 4 * z);
  c.fillRect(X + rx - 1 * z, cy - 2 * z, 4 * z, 4 * z);
}

function skewer(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: CampDraw) {
  const cy = Y - 24 * z;
  c.strokeStyle = "#5b3d26";
  c.lineWidth = 2.6 * z;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(X - 24 * z, Y + 4 * z);
  c.lineTo(X - 24 * z, cy - 2 * z);
  c.moveTo(X + 24 * z, Y + 4 * z);
  c.lineTo(X + 24 * z, cy - 2 * z);
  c.stroke();
  c.strokeStyle = "#7a5733";
  c.lineWidth = 2 * z;
  c.beginPath();
  c.moveTo(X - 30 * z, cy);
  c.lineTo(X + 30 * z, cy);
  c.stroke();
  // рыба
  const k = o.cooking ? Math.min(1, o.progress) : 0;
  const r = 150 + k * (-60);
  const gr = 156 + k * (-70);
  const b = 150 + k * (-100);
  c.fillStyle = `rgb(${r + 40 * (1 - k)},${gr - 10},${b - 20 + k * 0})`;
  c.beginPath();
  c.ellipse(X, cy + 1 * z, 14 * z, 5 * z, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(X + 12 * z, cy + 1 * z);
  c.lineTo(X + 22 * z, cy - 5 * z);
  c.lineTo(X + 22 * z, cy + 7 * z);
  c.closePath();
  c.fill();
  c.fillStyle = "#1e1c1a";
  c.beginPath();
  c.arc(X - 9 * z, cy, 1.2 * z, 0, Math.PI * 2);
  c.fill();
  if (o.cooking === 1) {
    for (let i = 0; i < 4; i++) {
      const ph = (o.now / (300 + i * 70) + i * 0.3) % 1;
      c.fillStyle = `rgba(255,${190 + i * 10},90,${1 - ph})`;
      c.fillRect(X + (i - 1.5) * 8 * z, cy - ph * 10 * z, 1.6 * z, 1.6 * z);
    }
  }
}

/** Иконка блюда над костром. */
export function drawDishGlyph(c: CanvasRenderingContext2D, X: number, Y: number, s: number, code: string, now = 0) {
  c.save();
  c.translate(X, Y);
  c.fillStyle = "rgba(255,248,230,0.95)";
  c.strokeStyle = "rgba(90,60,30,0.55)";
  c.lineWidth = Math.max(1, s * 0.07);
  c.beginPath();
  c.arc(0, 0, s * 0.62, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  if (code === "x") {
    // миска с ухой
    c.fillStyle = "#7c5a3a";
    c.beginPath();
    c.ellipse(0, s * 0.08, s * 0.44, s * 0.3, 0, 0, Math.PI);
    c.fill();
    c.fillStyle = "#e29a3c";
    c.beginPath();
    c.ellipse(0, s * 0.06, s * 0.44, s * 0.16, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#f6d98a";
    c.fillRect(-s * 0.15, s * 0.02, s * 0.1, s * 0.07);
    c.fillStyle = "rgba(255,255,255,0.6)";
    for (let i = 0; i < 2; i++) {
      const ph = (now / 900 + i * 0.5) % 1;
      c.beginPath();
      c.arc(-s * 0.12 + i * s * 0.24, -s * 0.12 - ph * s * 0.22, s * 0.07, 0, Math.PI * 2);
      c.fill();
    }
  } else {
    // рыба: жареная - золотистая, варёная - светлая с паром
    c.fillStyle = code === "j" ? "#c07a2c" : "#d9dfe3";
    c.beginPath();
    c.ellipse(-s * 0.04, 0, s * 0.34, s * 0.17, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(s * 0.26, 0);
    c.lineTo(s * 0.46, -s * 0.15);
    c.lineTo(s * 0.46, s * 0.15);
    c.closePath();
    c.fill();
    c.fillStyle = "#2b2218";
    c.beginPath();
    c.arc(-s * 0.22, -s * 0.02, s * 0.03, 0, Math.PI * 2);
    c.fill();
    if (code === "j") {
      c.strokeStyle = "rgba(110,60,15,0.7)";
      c.lineWidth = s * 0.04;
      for (let i = -1; i <= 1; i++) {
        c.beginPath();
        c.moveTo(i * s * 0.1 - s * 0.03, -s * 0.12);
        c.lineTo(i * s * 0.1 + s * 0.03, s * 0.12);
        c.stroke();
      }
    } else {
      c.fillStyle = "rgba(255,255,255,0.7)";
      const ph = (now / 900) % 1;
      c.beginPath();
      c.arc(0, -s * 0.22 - ph * s * 0.18, s * 0.07, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}

function sparkle(c: CanvasRenderingContext2D, X: number, Y: number, z: number, age: number) {
  const k = age / 1200;
  c.save();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.4;
    const r = (10 + k * 34) * z;
    c.globalAlpha = 1 - k;
    c.fillStyle = i % 2 ? "#fff3b0" : "#ffd25e";
    const s = (3 - k * 2) * z;
    c.fillRect(X + Math.cos(a) * r - s / 2, Y + Math.sin(a) * r * 0.7 - s / 2, s, s);
  }
  c.restore();
}

/** Тёплое ночное освещение вокруг костра (радиальное, мерцает). */
export function drawCampGlow(c: CanvasRenderingContext2D, X: number, Y: number, z: number, night: number, lit: boolean, now: number, id: number) {
  if (night < 0.04) return;
  const fl = lit ? 0.88 + 0.12 * Math.sin(now / 80 + id) + 0.06 * Math.sin(now / 47) : 0.1;
  const a = night * fl * (lit ? 1 : 0.35);
  const R = (lit ? 190 : 46) * z;
  c.save();
  c.globalCompositeOperation = "lighter";
  const g = c.createRadialGradient(X, Y - 10 * z, 0, X, Y - 10 * z, R);
  g.addColorStop(0, `rgba(255,170,70,${0.5 * a})`);
  g.addColorStop(0.35, `rgba(255,128,38,${0.22 * a})`);
  g.addColorStop(1, "rgba(255,100,20,0)");
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(X, Y - 10 * z, R, R * 0.7, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export function drawCamp(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: CampDraw) {
  // подпалённая земля и пепел
  c.fillStyle = "rgba(30,22,16,0.3)";
  c.beginPath();
  c.ellipse(X, Y + 2 * z, 36 * z, 18 * z, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = o.lit ? "rgba(70,40,20,0.9)" : "rgba(110,106,100,0.7)";
  c.beginPath();
  c.ellipse(X, Y + 1 * z, 22 * z, 10.5 * z, 0, 0, Math.PI * 2);
  c.fill();
  if (!o.lit) {
    // угли остывают
    const em = Math.max(0, 1 - o.outAge / 20000) * 0.7;
    if (em > 0.02) {
      c.fillStyle = `rgba(255,${90 + 40 * Math.sin(o.now / 400 + o.id)},30,${em * 0.55})`;
      c.beginPath();
      c.ellipse(X, Y, 11 * z, 5 * z, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  ring(c, X, Y, z, true, o.lit, o.now, o.id);
  if (o.pot) tripodBack(c, X, Y, z);
  logs(c, X, Y, z, o);
  if (o.lit) flame(c, X, Y, z, o);
  if (!o.pot && o.recipe === 0 && o.cooking) skewer(c, X, Y, z, o);
  if (o.pot) pot(c, X, Y, z, o);
  if (o.pot) tripodFront(c, X, Y, z);
  ring(c, X, Y, z, false, o.lit, o.now, o.id);
  if (o.lit) {
    sparks(c, X, Y, z, o);
    smoke(c, X, Y - (o.pot ? 40 : 0) * z, z, o, 1);
    if (o.cooking === 1 && (o.pot || o.recipe === 0)) steam(c, X, Y - (o.pot ? 48 : 30) * z, z, o);
  } else if (o.outAge < 9000) {
    smoke(c, X, Y, z, o, 0.9 * (1 - o.outAge / 9000));
  }
  if (o.doneAge >= 0 && o.doneAge < 1200) sparkle(c, X, Y - 30 * z, z, o.doneAge);
  drawCampGlow(c, X, Y, z, o.night, o.lit, o.now, o.id);
}

/** Значки над костром: готовое блюдо (парит) и кольцо прогресса варки. */
export function drawCampBadges(c: CanvasRenderingContext2D, X: number, Y: number, z: number, o: CampDraw) {
  const top = Y - (o.pot ? 88 : 70) * z;
  if (o.cooking) {
    const dim = o.cooking === 2;
    c.save();
    c.globalAlpha = dim ? 0.55 : 1;
    c.lineWidth = 4 * z;
    c.strokeStyle = "rgba(20,20,26,0.55)";
    c.beginPath();
    c.arc(X, top, 10 * z, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = dim ? "#c7b28a" : "#ffb24a";
    c.lineCap = "round";
    c.beginPath();
    c.arc(X, top, 10 * z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, Math.min(1, o.progress)));
    c.stroke();
    if (dim) {
      c.fillStyle = "#fff";
      c.fillRect(X - 3.5 * z, top - 4 * z, 2.6 * z, 8 * z);
      c.fillRect(X + 0.9 * z, top - 4 * z, 2.6 * z, 8 * z);
    }
    c.restore();
  }
  if (o.ready.length) {
    const bob = Math.sin(o.now / 420 + o.id) * 2.5 * z;
    const y = top - (o.cooking ? 24 : 4) * z + bob;
    drawDishGlyph(c, X, y, 20 * z, o.ready[0], o.now);
    if (o.ready.length > 1) {
      c.fillStyle = "#d9542b";
      c.beginPath();
      c.arc(X + 11 * z, y - 9 * z, 6 * z, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.font = `700 ${Math.round(9 * z)}px system-ui, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(String(o.ready.length), X + 11 * z, y - 8.5 * z);
    }
  }
}

/** Призрак места установки: полупрозрачный костёр и кольцо (зелёное - можно, красное - нельзя). */
export function drawCampGhost(c: CanvasRenderingContext2D, X: number, Y: number, z: number, ok: boolean, now: number) {
  c.save();
  c.globalAlpha = 0.58;
  drawCamp(c, X, Y, z, { id: 0, lit: false, fuelK: 0.3, pot: false, cooking: 0, recipe: -1, progress: 0, ready: "", doneAge: -1, outAge: 1e9, night: 0, now });
  c.globalAlpha = 0.9;
  c.lineWidth = 3 * z;
  c.setLineDash([7 * z, 5 * z]);
  c.lineDashOffset = -now / 60;
  c.strokeStyle = ok ? "#6fe08a" : "#ff6a5a";
  c.beginPath();
  c.ellipse(X, Y + 2 * z, 40 * z, 20 * z, 0, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

/** Тёплый отсвет огня на сидящей овечке со стороны костра (screen dir от овечки к огню). */
export function drawFireTint(c: CanvasRenderingContext2D, X: number, Y: number, r: number, dx: number, dy: number, strength: number) {
  if (strength <= 0.01) return;
  const d = Math.hypot(dx, dy) || 1;
  c.save();
  c.globalCompositeOperation = "lighter";
  const g = c.createRadialGradient(X + (dx / d) * r * 0.6, Y + (dy / d) * r * 0.4, 0, X + (dx / d) * r * 0.6, Y + (dy / d) * r * 0.4, r * 0.95);
  g.addColorStop(0, `rgba(255,150,60,${0.34 * strength})`);
  g.addColorStop(1, "rgba(255,120,40,0)");
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(X, Y, r, r * 0.9, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
