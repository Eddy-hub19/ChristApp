/**
 * Карта «Снежная деревня» (id 13): клиентское зеркало сервера (flock.snow.ts) и вся отрисовка.
 * Снег - сетка g x g уровней 0..lv (целые). Скорость клетки умножается на snowFactor(уровень) - та же формула, что на сервере; уровни приходят
 * строкой в welcome и пачками `sn` (числа idx * 8 + уровень). Тропы общие и не зарастают; падающий снег - только картинка.
 * Всё рисуется из кэшированных спрайтов, без shadowBlur и градиентов в кадре.
 */
export const SNOW_MAP_ID = 13;

const TAU = Math.PI * 2;

/** Поле welcome.snow. */
export interface SnowWelcome {
  g: number;
  n: number;
  lv: number;
  ms: number;
  /** Сетка уровней строкой цифр (n*n символов). */
  d: string;
  /** Снежки на земле [id, x, y]. */
  balls: [number, number, number][];
  /** Сколько снежков держит клетка; сколько уже в кармане при входе. */
  carry: number;
  have: number;
  range: number;
  speed: number;
}

/** Уровни снега в мире (дубль серверной SnowGrid без глубин). */
export class SnowField {
  readonly g: number;
  readonly n: number;
  readonly lv: number;
  readonly ms: number;
  readonly level: Uint8Array;

  constructor(w: SnowWelcome) {
    this.g = w.g;
    this.n = w.n;
    this.lv = w.lv;
    this.ms = w.ms;
    this.level = new Uint8Array(w.n * w.n);
    for (let i = 0; i < this.level.length; i++) this.level[i] = Math.min(w.lv, Math.max(0, (w.d.charCodeAt(i) || 48) - 48));
  }

  /** Пачка `sn`: числа idx * 8 + уровень. */
  apply(packed: number[] | undefined) {
    for (const v of packed ?? []) {
      const idx = Math.floor(v / 8);
      if (idx >= 0 && idx < this.level.length) this.level[idx] = Math.min(this.lv, v & 7);
    }
  }

  levelAt(x: number, y: number): number {
    const cx = Math.min(this.n - 1, Math.max(0, Math.floor(x / this.g)));
    const cy = Math.min(this.n - 1, Math.max(0, Math.floor(y / this.g)));
    return this.level[cy * this.n + cx];
  }
}

/** Множитель скорости на снегу (дубль snowFactor сервера): 1 - maxSlow * уровень / levels. */
export function snowFactorOf(f: SnowField | null | undefined, x: number, y: number): number {
  if (!f) return 1;
  return 1 - (f.ms * f.levelAt(x, y)) / f.lv;
}

// ---------- кэш спрайтов ----------
const cache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  let cv = cache.get(key);
  if (!cv) {
    cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const c = cv.getContext("2d");
    if (c) draw(c);
    cache.set(key, cv);
  }
  return cv;
}

function hash(i: number): number {
  const x = Math.sin(i * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

// ---------- земля: снег и тропы ----------
/** Цвет вытоптанного снега по уровню (чем меньше уровень, тем темнее и голубее). */
const TRAIL_COLORS = ["rgba(104,134,172,0.46)", "rgba(110,140,178,0.40)", "rgba(116,146,184,0.34)", "rgba(122,152,190,0.28)", "rgba(130,160,196,0.22)", "rgba(140,168,203,0.16)", "rgba(150,176,210,0.10)"];

export const moundSprite = () =>
  sprite("snow-mound", 96, 64, (c) => {
    c.translate(48, 34);
    c.fillStyle = "rgba(110,140,180,0.28)";
    c.beginPath();
    c.ellipse(3, 8, 40, 16, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.ellipse(0, 0, 38, 17, 0, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.0)";
    c.fillStyle = "#eef5fc";
    c.beginPath();
    c.ellipse(-6, -4, 24, 9, 0, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(200,220,240,0.7)";
    c.beginPath();
    c.ellipse(10, 7, 22, 6, 0, 0, TAU);
    c.fill();
  });

/**
 * Глубокий снег и тропы в видимой области. Вытоптанные ячейки рисуются кругами одним путём на уровень (объединение даёт мягкие края
 * тропы), в глубоком снегу - спрайты сугробов (на дальней камере пропускаются).
 */
export function drawSnowField(ctx: CanvasRenderingContext2D, f: SnowField, x0: number, x1: number, y0: number, y1: number, scale: number) {
  const g = f.g;
  const i0 = Math.max(0, Math.floor(x0 / g) - 1);
  const i1 = Math.min(f.n - 1, Math.floor(x1 / g) + 1);
  const j0 = Math.max(0, Math.floor(y0 / g) - 1);
  const j1 = Math.min(f.n - 1, Math.floor(y1 / g) + 1);
  const R = g * 0.74;
  for (let lv = 0; lv < f.lv; lv++) {
    ctx.beginPath();
    let any = false;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (f.level[j * f.n + i] !== lv) continue;
        any = true;
        const cx = (i + 0.5) * g;
        const cy = (j + 0.5) * g;
        ctx.moveTo(cx + R, cy);
        ctx.arc(cx, cy, R, 0, TAU);
      }
    }
    if (!any) continue;
    ctx.fillStyle = TRAIL_COLORS[Math.min(TRAIL_COLORS.length - 1, lv)];
    ctx.fill();
  }
  if (scale < 0.16) return;
  const img = moundSprite();
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const lv = f.level[j * f.n + i];
      if (lv < f.lv - 1) continue;
      const seed = j * f.n + i;
      const k = lv === f.lv ? 3 : 1;
      for (let m = 0; m < k; m++) {
        const hx = hash(seed * 7 + m * 13);
        const hy = hash(seed * 11 + m * 5 + 3);
        const w = g * (0.5 + hash(seed + m * 17) * 0.4);
        ctx.drawImage(img, i * g + hx * g - w / 2, j * g + hy * g - w * 0.33, w, w * (64 / 96));
      }
    }
  }
}

// ---------- домики ----------
/** Домик-укрытие (вид сверху) для спрайта куста: заснеженная двускатная крыша, труба, тёплые окна и свет у двери. Рисуется в (0,0), r - радиус куста. */
export function drawCottage(c: CanvasRenderingContext2D, r: number) {
  // тёплое пятно света на снегу
  const glow = c.createRadialGradient(0, r * 0.15, r * 0.2, 0, r * 0.15, r * 1.02);
  glow.addColorStop(0, "rgba(255,206,120,0.42)");
  glow.addColorStop(1, "rgba(255,206,120,0)");
  c.fillStyle = glow;
  c.beginPath();
  c.arc(0, r * 0.15, r * 1.02, 0, TAU);
  c.fill();
  // тень от дома
  c.fillStyle = "rgba(70,96,140,0.30)";
  c.beginPath();
  c.ellipse(r * 0.08, r * 0.22, r * 0.86, r * 0.62, 0, 0, TAU);
  c.fill();
  const w = r * 1.3;
  const h = r * 0.98;
  const x = -w / 2;
  const y = -h / 2 - r * 0.08;
  // стена, выглядывающая из-под южного свеса
  c.fillStyle = "#8a5a38";
  c.fillRect(x + w * 0.03, y + h * 0.82, w * 0.94, h * 0.34);
  c.fillStyle = "#6e4528";
  c.fillRect(x + w * 0.03, y + h * 1.1, w * 0.94, h * 0.06);
  // окна и дверь
  const wy = y + h * 0.9;
  for (const wx of [x + w * 0.14, x + w * 0.68]) {
    c.fillStyle = "rgba(255,210,120,0.45)";
    c.beginPath();
    c.ellipse(wx + w * 0.09, wy + h * 0.08, w * 0.17, h * 0.2, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#ffd98a";
    c.fillRect(wx, wy, w * 0.18, h * 0.16);
    c.strokeStyle = "#5a3a20";
    c.lineWidth = Math.max(1, r * 0.018);
    c.strokeRect(wx, wy, w * 0.18, h * 0.16);
    c.beginPath();
    c.moveTo(wx + w * 0.09, wy);
    c.lineTo(wx + w * 0.09, wy + h * 0.16);
    c.stroke();
  }
  c.fillStyle = "#5a3a20";
  c.fillRect(-w * 0.07, y + h * 0.9, w * 0.14, h * 0.26);
  // луч света от двери
  c.fillStyle = "rgba(255,214,130,0.26)";
  c.beginPath();
  c.moveTo(-w * 0.07, y + h * 1.16);
  c.lineTo(w * 0.07, y + h * 1.16);
  c.lineTo(w * 0.2, y + h * 1.5);
  c.lineTo(-w * 0.2, y + h * 1.5);
  c.closePath();
  c.fill();
  // крыша: два ската со снегом, конёк, тёмный свес
  c.fillStyle = "#7a4a2c";
  c.beginPath();
  c.roundRect(x - w * 0.06, y - h * 0.06, w * 1.12, h * 0.98, r * 0.1);
  c.fill();
  c.fillStyle = "#f6faff";
  c.beginPath();
  c.roundRect(x - w * 0.02, y - h * 0.02, w * 1.04, h * 0.45, r * 0.08);
  c.fill();
  c.fillStyle = "#e3edf8";
  c.beginPath();
  c.roundRect(x - w * 0.02, y + h * 0.43, w * 1.04, h * 0.45, r * 0.08);
  c.fill();
  c.strokeStyle = "#c4d4e6";
  c.lineWidth = Math.max(1.5, r * 0.04);
  c.beginPath();
  c.moveTo(x - w * 0.02, y + h * 0.43);
  c.lineTo(x + w * 1.02, y + h * 0.43);
  c.stroke();
  // снежные «шапки» и сосульки по свесу
  c.fillStyle = "#ffffff";
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.ellipse(x + w * (0.1 + i * 0.16), y + h * 0.88, w * 0.07, h * 0.05, 0, 0, TAU);
    c.fill();
  }
  // труба с шапкой снега
  c.fillStyle = "#9a4a3a";
  c.fillRect(x + w * 0.72, y + h * 0.1, w * 0.17, h * 0.22);
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.roundRect(x + w * 0.7, y + h * 0.06, w * 0.21, h * 0.09, r * 0.03);
  c.fill();
}

const puffSprite = () =>
  sprite("cottage-puff", 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, "rgba(236,242,250,0.85)");
    g.addColorStop(1, "rgba(236,242,250,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(32, 32, 30, 0, TAU);
    c.fill();
  });

/** Дымок из труб (анимация): три мягких облачка поднимаются от трубы и тают. Труба - там же, где в drawCottage (x +0.40 r, y -0.51 r). */
export function drawCottageSmoke(ctx: CanvasRenderingContext2D, thorns: readonly { id: number; x: number; y: number; mass: number }[], radiusOf: (mass: number) => number, time: number, x0: number, x1: number, y0: number, y1: number) {
  const img = puffSprite();
  for (const t of thorns) {
    const r = radiusOf(t.mass);
    if (t.x < x0 - r * 2 || t.x > x1 + r * 2 || t.y < y0 - r * 3 || t.y > y1 + r) continue;
    const bx = t.x + r * 0.4;
    const by = t.y - r * 0.51;
    for (let k = 0; k < 3; k++) {
      const ph = (time * 0.22 + k / 3 + hash(t.id)) % 1;
      const s = r * (0.28 + ph * 0.5);
      ctx.globalAlpha = (1 - ph) * 0.8;
      ctx.drawImage(img, bx + ph * r * 0.35 - s / 2, by - ph * r * 1.1 - s / 2, s, s);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- снежки ----------
/** Видимость снежка на белом снегу: тёмно-синий контур и мягкая тень (всё запекается в спрайт, в кадре только drawImage). */
export const SNOW_BALL_OUTLINE = "rgba(38,76,140,0.95)";
export const SNOW_BALL_OUTLINE_W = 3.5;
export const SNOW_BALL_SHADOW = "rgba(40,70,120,0.5)";
/** Хвост полёта: число копий и шаг по времени (с). */
export const SNOW_TRAIL_STEPS = 3;
export const SNOW_TRAIL_DT = 0.024;

const ballSprite = () =>
  sprite("snowball", 64, 64, (c) => {
    c.translate(32, 32);
    c.fillStyle = SNOW_BALL_SHADOW;
    c.beginPath();
    c.ellipse(3, 19, 17, 7, 0, 0, TAU);
    c.fill();
    const g = c.createRadialGradient(-6, -8, 2, 0, 0, 22);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.6, "#e6f0ff");
    g.addColorStop(1, "#a9c6ea");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 20, 0, TAU);
    c.fill();
    c.strokeStyle = SNOW_BALL_OUTLINE;
    c.lineWidth = SNOW_BALL_OUTLINE_W;
    c.stroke();
  });

/** Хвост: голубоватый кружок с тёмным контуром, чтобы след читался и на белом. */
const trailSprite = () =>
  sprite("snowball-trail", 64, 64, (c) => {
    c.translate(32, 32);
    c.fillStyle = "rgba(120,170,235,0.9)";
    c.beginPath();
    c.arc(0, 0, 18, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(38,76,140,0.9)";
    c.lineWidth = 3;
    c.stroke();
  });

const ringSprite = () =>
  sprite("snowball-ring", 64, 64, (c) => {
    c.strokeStyle = "rgba(190,225,255,0.9)";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(32, 32, 28, 0, TAU);
    c.stroke();
  });

export interface SnowBall {
  id: number;
  x: number;
  y: number;
}
export interface SnowShot {
  id: number;
  pid: number;
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  at: number;
  life: number;
}
export interface SnowFx {
  x: number;
  y: number;
  at: number;
  /** 0 - разбился (м=1 о домик), 1 - попал, 2 - отражён щитом. */
  k: 0 | 1 | 2;
  m: number;
}

/** Снежки на земле: пульсирующее кольцо подсказывает, что их можно брать. */
export function drawSnowBalls(ctx: CanvasRenderingContext2D, balls: Iterable<SnowBall>, time: number, x0: number, x1: number, y0: number, y1: number, radius: number) {
  const img = ballSprite();
  const ring = ringSprite();
  for (const b of balls) {
    if (b.x < x0 - radius * 2 || b.x > x1 + radius * 2 || b.y < y0 - radius * 2 || b.y > y1 + radius * 2) continue;
    const pulse = 1 + Math.sin(time * 3 + b.id) * 0.07;
    const s = radius * 2 * pulse;
    ctx.globalAlpha = 0.45 + 0.25 * Math.sin(time * 3 + b.id);
    ctx.drawImage(ring, b.x - s * 0.8, b.y - s * 0.8, s * 1.6, s * 1.6);
    ctx.globalAlpha = 1;
    ctx.drawImage(img, b.x - s / 2, b.y - s / 2, s, s);
  }
}

/** Снежки в полёте: прямая от точки броска; за ними короткий след. */
export function drawSnowShots(ctx: CanvasRenderingContext2D, shots: Iterable<SnowShot>, nowMs: number, radius: number) {
  const img = ballSprite();
  const tr = trailSprite();
  for (const s of shots) {
    const t = Math.min((nowMs - s.at) / 1000, s.life / 1000);
    if (t < 0) continue;
    for (let k = SNOW_TRAIL_STEPS; k >= 1; k--) {
      const tt = Math.max(0, t - k * SNOW_TRAIL_DT);
      ctx.globalAlpha = 0.16 * (SNOW_TRAIL_STEPS + 1 - k);
      const r = radius * (1 - k * 0.16);
      ctx.drawImage(tr, s.x0 + s.vx * tt - r, s.y0 + s.vy * tt - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(img, s.x0 + s.vx * t - radius, s.y0 + s.vy * t - radius, radius * 2, radius * 2);
  }
}

export const SNOW_FX_MS = 520;

/** Эффект попадания: брызги снега (попал / разбился), голубое кольцо (щит) и «-N» над целью. */
export function drawSnowFx(ctx: CanvasRenderingContext2D, fx: readonly SnowFx[], nowMs: number, radius: number) {
  const img = ballSprite();
  const ring = ringSprite();
  for (const e of fx) {
    const q = (nowMs - e.at) / SNOW_FX_MS;
    if (q < 0 || q > 1) continue;
    if (e.k === 2) {
      const s = radius * 2 * (1.2 + q * 2.2);
      ctx.globalAlpha = 1 - q;
      ctx.drawImage(ring, e.x - s / 2, e.y - s / 2, s, s);
      ctx.globalAlpha = 1;
      continue;
    }
    const n = e.k === 1 ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + hash(i + e.x) * 0.6;
      const d = radius * (0.6 + q * (e.k === 1 ? 3.4 : 2.2)) * (0.7 + hash(i * 3 + e.y) * 0.6);
      const s = radius * (e.k === 1 ? 0.9 : 0.7) * (1 - q * 0.7);
      ctx.globalAlpha = 1 - q;
      ctx.drawImage(img, e.x + Math.cos(a) * d - s / 2, e.y + Math.sin(a) * d - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    if (e.k === 1 && e.m > 0) {
      ctx.font = `800 ${Math.round(radius * 2.2)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = Math.max(2, radius * 0.4);
      ctx.strokeStyle = `rgba(20,40,80,${(1 - q).toFixed(2)})`;
      ctx.fillStyle = `rgba(255,255,255,${(1 - q).toFixed(2)})`;
      const ty = e.y - radius * 2.4 - q * radius * 3;
      ctx.strokeText(`-${e.m}`, e.x, ty);
      ctx.fillText(`-${e.m}`, e.x, ty);
    }
  }
}

// ---------- падающий снег (экранные координаты) ----------
const flakeSprite = () =>
  sprite("snow-flake", 24, 24, (c) => {
    const g = c.createRadialGradient(12, 12, 1, 12, 12, 11);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.6, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(12, 12, 11, 0, TAU);
    c.fill();
  });

const FLAKES = 90;

/** Лёгкий снегопад поверх сцены: один спрайт, позиции считаются из времени (без аллокаций). Только картинка, на игру не влияет. */
export function drawSnowfall(ctx: CanvasRenderingContext2D, W: number, H: number, time: number) {
  const img = flakeSprite();
  const base = Math.max(6, Math.min(W, H) * 0.012);
  for (let i = 0; i < FLAKES; i++) {
    const s1 = (i * 0.61803398875) % 1;
    const s2 = (i * 0.38196601125 + 0.13) % 1;
    const size = base * (0.6 + s2 * 1.1);
    const speed = 0.045 + s2 * 0.06;
    const y = (((time * speed + s1 * 7.3) % 1) * (H + size * 2)) - size;
    const sway = Math.sin(time * (0.6 + s1) + i) * (14 + s2 * 18);
    const x = ((s1 * W * 1.1 + time * 6 * (0.4 + s2)) % (W + 40)) - 20 + sway;
    ctx.globalAlpha = 0.45 + s2 * 0.5;
    ctx.drawImage(img, x, y, size, size);
  }
  ctx.globalAlpha = 1;
}

// ---------- мини-карта ----------
export function drawSnowMinimap(ctx: CanvasRenderingContext2D, thorns: readonly { x: number; y: number; mass: number }[], radiusOf: (mass: number) => number, size: number, world: number) {
  const k = size / world;
  ctx.fillStyle = "rgba(232,242,252,0.92)";
  ctx.fillRect(0, 0, size, size);
  for (const t of thorns) {
    const r = Math.max(2, radiusOf(t.mass) * k);
    ctx.fillStyle = "#8a5a38";
    ctx.fillRect(t.x * k - r, t.y * k - r * 0.8, r * 2, r * 1.6);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(t.x * k - r, t.y * k - r * 0.8, r * 2, r * 0.9);
  }
}

// ---------- иконка снежка (HUD) ----------
/** Пути для SVG-иконки снежка (кнопка «Бросить», счётчик, тост карты). */
export const SNOWBALL_ICON = {
  body: "M12 3.2a8.8 8.8 0 1 0 0 17.6a8.8 8.8 0 0 0 0-17.6Z",
  shine: "M8.2 8.6a4.6 3.2 -28 0 1 5.4-2.6",
};
