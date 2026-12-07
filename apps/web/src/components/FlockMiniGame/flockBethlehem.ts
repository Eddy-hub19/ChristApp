/**
 * Карта «Снежный Вифлеем» (id 14): ночь, улочки, пещера с яслями и Звезда. Сервер (flock.config.ts, FLOCK_CONFIG.bethlehem) даёт игровую часть
 * (тёмный слой со светом игрока, домики-«кусты» вдоль улиц, пастухи-охранники); здесь - картинка. Геометрия (улицы, пещера в центре мира) -
 * дубль серверных констант: она не влияет на физику, поэтому расхождение не страшно.
 * «Огоньки» - обычная еда карты, нарисованная светящимися огоньками; поверх темноты они мягко светятся, чтобы их было видно издали.
 * Всё из кэшированных спрайтов: без shadowBlur и градиентов в кадре.
 */
import type { FlockModel } from "./flockModel";

export const BETHLEHEM_LANES: readonly number[] = [0.25, 0.5, 0.75];
export const BETHLEHEM_LANE_HALF = 110;
export const BETHLEHEM_CAVE_R = 330;

const TAU = Math.PI * 2;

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

function starPath(c: CanvasRenderingContext2D, x: number, y: number, R: number, points: number, inner: number) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rr = i % 2 === 0 ? R : R * inner;
    if (i === 0) c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

// ---------- огоньки (еда) ----------

/** Огонёк в дизайн-пространстве еды (±20): тёплое сияние и яркое ядро; вид 0 - свечка, 1 - три искорки, 2 - звёздочка. */
export function drawLightFood(c: CanvasRenderingContext2D, kind: number) {
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, 20);
  glow.addColorStop(0, "rgba(255,226,140,0.95)");
  glow.addColorStop(0.35, "rgba(255,190,80,0.5)");
  glow.addColorStop(1, "rgba(255,170,60,0)");
  c.fillStyle = glow;
  c.beginPath();
  c.arc(0, 0, 20, 0, TAU);
  c.fill();
  if (kind === 0) {
    c.fillStyle = "#fff3b8";
    c.beginPath();
    c.ellipse(0, 0, 4.4, 7.4, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.ellipse(0, 1.2, 2, 3.6, 0, 0, TAU);
    c.fill();
  } else if (kind === 1) {
    for (const [x, y, r] of [[-6, 4, 3.4], [6, 5, 3], [0, -6, 3.8]]) {
      c.fillStyle = "#fff3b8";
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(x - r * 0.2, y - r * 0.2, r * 0.45, 0, TAU);
      c.fill();
    }
  } else {
    c.fillStyle = "#fff3b8";
    starPath(c, 0, 0, 9.5, 4, 0.38);
    c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(0, 0, 2.4, 0, TAU);
    c.fill();
  }
}

/** Мягкий ореол огонька поверх темноты. */
function lightGlowSprite() {
  return sprite("beth-glow", 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,236,160,0.95)");
    g.addColorStop(0.3, "rgba(255,200,90,0.45)");
    g.addColorStop(1, "rgba(255,180,70,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
}

// ---------- улочки ----------

/** Утоптанный снег улиц: светло-серо-голубая полоса с тёмными кромками и редкими следами. Ширина = 2 * laneHalf. */
export function drawBethlehemStreets(ctx: CanvasRenderingContext2D, world: number, x0: number, x1: number, y0: number, y1: number) {
  const w = BETHLEHEM_LANE_HALF * 2;
  for (const f of BETHLEHEM_LANES) {
    const p = f * world - BETHLEHEM_LANE_HALF;
    // вертикальная и горизонтальная улицы
    if (p + w >= x0 && p <= x1) strip(ctx, p, 0, w, world, true, y0, y1);
    if (p + w >= y0 && p <= y1) strip(ctx, 0, p, world, w, false, x0, x1);
  }
}

function strip(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, vertical: boolean, a0: number, a1: number) {
  ctx.fillStyle = "rgba(150,170,205,0.5)";
  ctx.fillRect(x, y, w, h);
  // кромки (сугробы вдоль улицы)
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  const e = 14;
  if (vertical) {
    ctx.fillRect(x - e / 2, y, e, h);
    ctx.fillRect(x + w - e / 2, y, e, h);
  } else {
    ctx.fillRect(x, y - e / 2, w, e);
    ctx.fillRect(x, y + h - e / 2, w, e);
  }
  // следы: пунктир по середине
  ctx.fillStyle = "rgba(110,130,170,0.35)";
  const lo = Math.max(0, Math.floor(a0 / 60) * 60);
  const hi = Math.min(vertical ? h : w, a1);
  for (let t = lo; t < hi; t += 60) {
    const o = ((t / 60) | 0) % 2 === 0 ? -16 : 16;
    if (vertical) ctx.fillRect(x + w / 2 + o - 5, t, 10, 18);
    else ctx.fillRect(t, y + h / 2 + o - 5, 18, 10);
  }
}

// ---------- пещера с яслями ----------

/** Пещера: скальная арка, соломенный пол, ясли с младенцем-свёртком, вол и ягнята у входа. Спрайт 2R x 2R в центре мира. */
function caveSprite() {
  const S = 512;
  return sprite("beth-cave", S, S, (c) => {
    const h = S / 2;
    // земля вокруг: тёплое пятно света на снегу
    const warm = c.createRadialGradient(h, h, 0, h, h, h);
    warm.addColorStop(0, "rgba(255,214,130,0.55)");
    warm.addColorStop(0.7, "rgba(255,200,110,0.18)");
    warm.addColorStop(1, "rgba(255,200,110,0)");
    c.fillStyle = warm;
    c.fillRect(0, 0, S, S);
    // скала: тёмный купол
    c.fillStyle = "#4a4f63";
    c.beginPath();
    c.ellipse(h, h + 20, 190, 160, 0, Math.PI, TAU);
    c.lineTo(h + 190, h + 120);
    c.lineTo(h - 190, h + 120);
    c.closePath();
    c.fill();
    c.fillStyle = "#5e647c";
    c.beginPath();
    c.ellipse(h - 20, h - 10, 150, 110, -0.2, Math.PI, TAU);
    c.fill();
    // снежная шапка
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.ellipse(h, h - 120, 150, 40, 0, Math.PI, TAU);
    c.fill();
    // вход: тёплый свет внутри
    const inner = c.createRadialGradient(h, h + 40, 10, h, h + 40, 120);
    inner.addColorStop(0, "#fff1b8");
    inner.addColorStop(0.55, "#f0b45a");
    inner.addColorStop(1, "#8a4a22");
    c.fillStyle = inner;
    c.beginPath();
    c.ellipse(h, h + 50, 105, 100, 0, Math.PI, TAU);
    c.lineTo(h + 105, h + 120);
    c.lineTo(h - 105, h + 120);
    c.closePath();
    c.fill();
    // соломенный пол
    c.fillStyle = "#d8a84a";
    c.beginPath();
    c.ellipse(h, h + 118, 135, 30, 0, 0, TAU);
    c.fill();
    c.strokeStyle = "#a87a2a";
    c.lineWidth = 2;
    for (let i = -6; i <= 6; i++) {
      c.beginPath();
      c.moveTo(h + i * 18, h + 112);
      c.lineTo(h + i * 18 + 8, h + 128);
      c.stroke();
    }
    // ясли: деревянная колода-кормушка на крестовине, внутри сено и свёрток
    c.fillStyle = "#6b4423";
    c.beginPath();
    c.moveTo(h - 46, h + 96);
    c.lineTo(h + 46, h + 96);
    c.lineTo(h + 36, h + 128);
    c.lineTo(h - 36, h + 128);
    c.closePath();
    c.fill();
    c.strokeStyle = "#3f2812";
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = "#f3d27a";
    c.beginPath();
    c.ellipse(h, h + 96, 46, 10, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#fff7e4";
    c.beginPath();
    c.ellipse(h, h + 92, 28, 11, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#f4cfa8";
    c.beginPath();
    c.arc(h + 14, h + 88, 7, 0, TAU);
    c.fill();
    // нимб
    c.strokeStyle = "rgba(255,240,170,0.9)";
    c.lineWidth = 2.4;
    c.beginPath();
    c.ellipse(h + 14, h + 80, 11, 4, 0, 0, TAU);
    c.stroke();
    // ягнята у входа
    for (const [x, y, s] of [[-92, 140, 1], [88, 146, 0.9], [-50, 160, 0.75]] as const) {
      lamb(c, h + x, h + y, 18 * s);
    }
  });
}

function lamb(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.fillStyle = "rgba(40,40,70,0.3)";
  c.beginPath();
  c.ellipse(x, y + r * 0.9, r * 1.1, r * 0.35, 0, 0, TAU);
  c.fill();
  c.fillStyle = "#ffffff";
  for (const [dx, dy] of [[-0.55, 0], [0.55, 0], [0, -0.5], [0, 0.35], [-0.3, -0.2], [0.3, -0.2]]) {
    c.beginPath();
    c.arc(x + dx * r, y + dy * r, r * 0.62, 0, TAU);
    c.fill();
  }
  c.fillStyle = "#2b1a10";
  c.beginPath();
  c.ellipse(x + r * 0.85, y - r * 0.05, r * 0.42, r * 0.36, 0, 0, TAU);
  c.fill();
}

/** Звезда над яслями (спрайт 256): лучи-лучик вниз, ядро и сияние. */
function starSprite() {
  const S = 256;
  return sprite("beth-star", S, S, (c) => {
    const h = S / 2;
    const g = c.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, "rgba(255,246,190,0.95)");
    g.addColorStop(0.25, "rgba(255,222,120,0.5)");
    g.addColorStop(1, "rgba(255,200,90,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    c.fillStyle = "rgba(255,240,170,0.9)";
    starPath(c, h, h, h * 0.92, 4, 0.12);
    c.fill();
    c.fillStyle = "#fff6c8";
    starPath(c, h, h, h * 0.5, 8, 0.45);
    c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(h, h, h * 0.13, 0, TAU);
    c.fill();
  });
}

/** Земля: улицы и пещера (под едой и клетками). */
export function drawBethlehemGround(ctx: CanvasRenderingContext2D, world: number, x0: number, x1: number, y0: number, y1: number) {
  drawBethlehemStreets(ctx, world, x0, x1, y0, y1);
  const R = BETHLEHEM_CAVE_R;
  const cx = world / 2;
  const cy = world / 2;
  if (cx + R < x0 || cx - R > x1 || cy + R < y0 || cy - R > y1) return;
  ctx.drawImage(caveSprite(), cx - R, cy - R, R * 2, R * 2);
}

/** Поверх темноты (мировые координаты): Звезда над пещерой с лучом, мягкий свет пещеры и огоньки. */
export function drawBethlehemTop(ctx: CanvasRenderingContext2D, m: FlockModel, x0: number, x1: number, y0: number, y1: number, time: number, reduce: boolean) {
  const world = m.cfg.world;
  const cx = world / 2;
  const cy = world / 2;
  const R = BETHLEHEM_CAVE_R;
  // пещера слегка светится сквозь темноту
  if (cx + R >= x0 && cx - R <= x1 && cy + R >= y0 && cy - R <= y1) {
    ctx.globalAlpha = 0.55;
    ctx.drawImage(caveSprite(), cx - R, cy - R, R * 2, R * 2);
    ctx.globalAlpha = 1;
  }
  // Звезда: над пещерой, мерцает; луч вниз к яслям
  const sy = cy - R * 1.05;
  const pulse = reduce ? 1 : 1 + Math.sin(time * 2.2) * 0.06;
  const sz = R * 0.95 * pulse;
  if (cx + sz >= x0 && cx - sz <= x1 && sy + R >= y0 && sy - sz <= y1) {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#ffe9a0";
    ctx.beginPath();
    ctx.moveTo(cx - 14, sy);
    ctx.lineTo(cx + 14, sy);
    ctx.lineTo(cx + R * 0.5, cy + R * 0.4);
    ctx.lineTo(cx - R * 0.5, cy + R * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(starSprite(), cx - sz / 2, sy - sz / 2, sz, sz);
  }
  // огоньки: ореол поверх темноты (виден издалека, сами они лежат под ней)
  const sizeGlow = Math.max(2 * (m.cfg.foodRadius ?? 8.5), 12) * 2.1;
  for (const f of m.foods.values()) {
    if (f.x < x0 - sizeGlow || f.x > x1 + sizeGlow || f.y < y0 - sizeGlow || f.y > y1 + sizeGlow) continue;
    ctx.globalAlpha = reduce ? 0.8 : 0.55 + 0.35 * Math.sin(time * 2.6 + f.id) ** 2;
    ctx.drawImage(lightGlowSprite(), f.x - sizeGlow / 2, f.y - sizeGlow / 2, sizeGlow, sizeGlow);
  }
  ctx.globalAlpha = 1;
}

/** Мини-карта: улицы, пещера и Звезда. */
export function drawBethlehemMinimap(ctx: CanvasRenderingContext2D, size: number, world: number) {
  const k = size / world;
  ctx.fillStyle = "rgba(18,26,54,0.9)";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "rgba(150,170,205,0.55)";
  const w = BETHLEHEM_LANE_HALF * 2 * k;
  for (const f of BETHLEHEM_LANES) {
    ctx.fillRect(f * size - w / 2, 0, w, size);
    ctx.fillRect(0, f * size - w / 2, size, w);
  }
  ctx.fillStyle = "rgba(255,214,120,0.85)";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, BETHLEHEM_CAVE_R * 0.5 * k, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#fff6c8";
  starPath(ctx, size / 2, size / 2 - BETHLEHEM_CAVE_R * 0.7 * k, Math.max(3, size * 0.035), 4, 0.4);
  ctx.fill();
}
