/**
 * Карта «Кристальні болота» (командний режим «Замки»): трясовина з туманом, моховиті острови з кристалами, дощані мости-«проходи»,
 * мінікарта. Геометрія (острови, мости) - та сама, що в серверної (flock.terraces.ts, welcome → CastleCfg.terraces); усе поза островами
 * й мостами - трясовина, де клітина сповільнюється й тоне. Малюється кешованими спрайтами (без shadowBlur на кадрі); палітра не
 * залежить від теми застосунку.
 */
import type { CastleCfg, TerracesCfg } from "./flockCastles";

const TAU = Math.PI * 2;

function rng(seed: number) {
  let s = (Math.floor(seed) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function canvas(w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  return cv;
}

// ---------- трясовина ----------
let mudCv: HTMLCanvasElement | null = null;
let padCv: HTMLCanvasElement | null = null;
let fogCv: HTMLCanvasElement | null = null;
const crystalCache = new Map<string, HTMLCanvasElement>();
const islandCache = new Map<string, { cv: HTMLCanvasElement; ox: number; oy: number; k: number }>();
const bridgeCache = new Map<string, HTMLCanvasElement>();

function mudGradient() {
  if (mudCv) return mudCv;
  mudCv = canvas(8, 512);
  const c = mudCv.getContext("2d");
  if (c) {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#2d6a5f");
    g.addColorStop(0.5, "#276058");
    g.addColorStop(1, "#235650");
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 512);
  }
  return mudCv;
}

/** Латаття з квіткою: плаває в трясовині. */
function padSprite() {
  if (padCv) return padCv;
  padCv = canvas(80, 64);
  const c = padCv.getContext("2d");
  if (c) {
    c.translate(40, 34);
    c.fillStyle = "rgba(8,30,28,0.3)";
    c.beginPath();
    c.ellipse(3, 6, 30, 17, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#4f9a52";
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 26, 0.35, TAU - 0.2);
    c.closePath();
    c.fill();
    c.strokeStyle = "#2f6e3a";
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = "#e9a6ff";
    c.beginPath();
    c.arc(-4, -4, 6.5, 0, TAU);
    c.fill();
    c.fillStyle = "#ffe48a";
    c.beginPath();
    c.arc(-4, -4, 2.4, 0, TAU);
    c.fill();
  }
  return padCv;
}

/** М'яка пляма туману (напівпрозорий радіальний градієнт). */
function fogSprite() {
  if (fogCv) return fogCv;
  fogCv = canvas(320, 160);
  const c = fogCv.getContext("2d");
  if (c) {
    // центр у (160, 160) до стиснення по y вдвічі = (160, 80) на полотні: градієнт згасає до країв, без різкої межі
    const g = c.createRadialGradient(160, 160, 6, 160, 160, 150);
    g.addColorStop(0, "rgba(210,235,225,0.55)");
    g.addColorStop(0.6, "rgba(210,235,225,0.22)");
    g.addColorStop(1, "rgba(210,235,225,0)");
    c.fillStyle = g;
    c.save();
    c.scale(1, 0.5);
    c.fillRect(0, 0, 320, 320);
    c.restore();
  }
  return fogCv;
}

/** Трясовина на всю видиму область: болотний колір, бурі плями мулу, бульбашки, що піднімаються, латаття й дрейфуючий туман. */
function drawMud(ctx: CanvasRenderingContext2D, world: number, x0: number, x1: number, y0: number, y1: number, time: number) {
  const lo = Math.max(-1200, x0);
  const hi = Math.min(world + 1200, x1);
  const top = Math.max(-1200, y0);
  const bot = Math.min(world + 1200, y1);
  ctx.drawImage(mudGradient(), lo, top, hi - lo, bot - top);
  // бурі плями мулу: показують, що це багнюка, а не чиста вода
  const r = rng(17);
  for (let i = 0; i < 90; i++) {
    const x = r() * (world + 1200) - 600;
    const y = r() * (world + 1200) - 600;
    const w = 140 + r() * 220;
    const h = 60 + r() * 100;
    if (x + w < x0 || x - w > x1 || y + h < y0 || y - h > y1) continue;
    ctx.fillStyle = `rgba(${96 + Math.floor(r() * 24)},${74 + Math.floor(r() * 16)},${42 + Math.floor(r() * 14)},${0.18 + r() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, r() * 3, 0, TAU);
    ctx.fill();
  }
  // бульбашки
  const br = rng(29);
  ctx.strokeStyle = "rgba(190,230,210,0.55)";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 70; i++) {
    const x = br() * (world + 800) - 400;
    const y = br() * (world + 800) - 400;
    const ph = br() * TAU;
    if (x < x0 - 30 || x > x1 + 30 || y < y0 - 30 || y > y1 + 30) continue;
    const t = (time * 0.35 + ph) % 1;
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.8;
    ctx.beginPath();
    ctx.arc(x, y - t * 26, 5 + br() * 6 + t * 3, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const pad = padSprite();
  const lr = rng(41);
  for (let i = 0; i < 46; i++) {
    const x = lr() * (world + 800) - 400;
    const y = lr() * (world + 800) - 400;
    const s = 0.8 + lr() * 0.7;
    const ph = lr() * TAU;
    if (x + 90 < x0 || x - 90 > x1 || y + 90 < y0 || y - 90 > y1) continue;
    ctx.drawImage(pad, x - 40 * s, y - 34 * s + Math.sin(time * 1.1 + ph) * 3, 80 * s, 64 * s);
  }
}

/** Туман над болотом: повільно дрейфує, малюється поверх островів (але під клітинами). */
function drawFog(ctx: CanvasRenderingContext2D, world: number, x0: number, x1: number, y0: number, y1: number, time: number) {
  const spr = fogSprite();
  const r = rng(53);
  for (let i = 0; i < 16; i++) {
    const bx = r() * (world + 600) - 300;
    const by = r() * (world + 600) - 300;
    const sp = 14 + r() * 18;
    const s = 2.4 + r() * 2;
    const x = ((bx + time * sp) % (world + 900)) - 450;
    const w = 320 * s;
    const h = 160 * s;
    if (x + w / 2 < x0 || x - w / 2 > x1 || by + h / 2 < y0 || by - h / 2 > y1) continue;
    ctx.globalAlpha = 0.55;
    ctx.drawImage(spr, x - w / 2, by - h / 2, w, h);
  }
  ctx.globalAlpha = 1;
}

/** Острів: мул і тінь, бура кромка з очеретом, моховита трава з квітами й камінням; контур - ті самі кола, що у серверної геометрії. */
function islandSprite(g: TerracesCfg, idx: number, seed: number) {
  const key = `${seed}|${idx}`;
  const hit = islandCache.get(key);
  if (hit) return hit;
  const circles = g.islands[idx];
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const [cx, cy, r] of circles) {
    x0 = Math.min(x0, cx - r - 90);
    y0 = Math.min(y0, cy - r - 90);
    x1 = Math.max(x1, cx + r + 90);
    y1 = Math.max(y1, cy + r + 110);
  }
  const k = 0.7;
  const cv = canvas((x1 - x0) * k, (y1 - y0) * k);
  const c = cv.getContext("2d");
  if (c) {
    c.scale(k, k);
    c.translate(-x0, -y0);
    const fillUnion = (fill: string | CanvasGradient, dy: number, grow = 0) => {
      c.fillStyle = fill;
      for (const [cx, cy, r] of circles) {
        c.beginPath();
        c.arc(cx, cy + dy, r + grow, 0, TAU);
        c.fill();
      }
    };
    fillUnion("rgba(8,30,28,0.34)", 30, 34); // тінь у багнюці
    fillUnion("rgba(96,76,44,0.55)", 6, 62); // широка мулиста кромка (тут вже топко)
    fillUnion("rgba(120,96,56,0.7)", 4, 36);
    fillUnion("#5d6b36", 12, 8); // торф'яний край
    fillUnion("#6f8b3e", 0, 0);
    const gg = c.createRadialGradient(circles[0][0], circles[0][1], 10, circles[0][0], circles[0][1], circles[0][2] * 1.3);
    gg.addColorStop(0, "#8fb84f");
    gg.addColorStop(1, "#6b9440");
    fillUnion(gg, 0, -10);
    const r2 = rng(idx * 91 + seed);
    for (let i = 0; i < 230; i++) {
      const [cx, cy, rad] = circles[Math.floor(r2() * circles.length)];
      const a = r2() * TAU;
      const d = Math.sqrt(r2()) * (rad - 28);
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      const m = i % 5;
      if (m === 0) {
        c.fillStyle = "rgba(60,110,50,0.5)"; // мох
        c.beginPath();
        c.ellipse(x, y, 16 + r2() * 16, 8 + r2() * 6, r2() * 3, 0, TAU);
        c.fill();
      } else if (m === 1) {
        c.fillStyle = "rgba(96,76,44,0.4)"; // калюжки мулу
        c.beginPath();
        c.ellipse(x, y, 10 + r2() * 12, 6 + r2() * 5, r2() * 3, 0, TAU);
        c.fill();
      } else if (m === 2) {
        c.fillStyle = ["#f5f0ff", "#e9a6ff", "#ffe98a"][i % 3] ?? "#fff";
        c.beginPath();
        c.arc(x, y, 3.2, 0, TAU);
        c.fill();
      } else if (m === 3) {
        c.fillStyle = "#7d7a6a"; // камінець
        c.beginPath();
        c.ellipse(x, y, 6 + r2() * 6, 4 + r2() * 4, r2() * 3, 0, TAU);
        c.fill();
      }
    }
    // очерет і рогіз по кромці
    for (let i = 0; i < 70; i++) {
      const [cx, cy, rad] = circles[Math.floor(r2() * circles.length)];
      const a = r2() * TAU;
      const d = rad + 8 + r2() * 28;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      if (circles.some(([ox, oy, or]) => Math.hypot(x - ox, y - oy) < or - 6)) continue;
      const h = 34 + r2() * 30;
      c.strokeStyle = "#4b7a3a";
      c.lineWidth = 3;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + (r2() - 0.5) * 14, y - h * 0.6, x + (r2() - 0.5) * 18, y - h);
      c.stroke();
      if (i % 3 === 0) {
        c.fillStyle = "#7a4a2a";
        c.beginPath();
        c.ellipse(x + 2, y - h + 6, 4, 11, 0, 0, TAU);
        c.fill();
      }
    }
  }
  const out = { cv, ox: x0, oy: y0, k };
  islandCache.set(key, out);
  return out;
}

/** Дощаний міст-прохід: дошки з мохом, поручні-колоди й тінь на багнюці. */
function bridgeSprite(len: number, bw: number) {
  const key = `${Math.round(len)}|${Math.round(bw)}`;
  let cv = bridgeCache.get(key);
  if (cv) return cv;
  const k = 0.8;
  cv = canvas((len + 60) * k, (bw + 60) * k);
  const c = cv.getContext("2d");
  if (c) {
    c.scale(k, k);
    c.translate(30, 30);
    c.fillStyle = "rgba(8,30,28,0.38)";
    c.fillRect(10, 22, len, bw);
    const n = Math.max(6, Math.round(len / 34));
    for (let i = 0; i < n; i++) {
      const x = (i / n) * len;
      c.fillStyle = i % 2 ? "#8b6a3e" : "#9d7a49";
      c.fillRect(x, 0, len / n + 1, bw);
      c.strokeStyle = "#5b4326";
      c.lineWidth = 2;
      c.strokeRect(x, 0, len / n + 1, bw);
      if (i % 3 === 1) {
        c.fillStyle = "rgba(70,120,55,0.45)";
        c.beginPath();
        c.ellipse(x + len / n / 2, bw * 0.75, len / n / 2.4, 9, 0, 0, TAU);
        c.fill();
      }
    }
    for (const y of [-8, bw + 8]) {
      c.fillStyle = "#5b4326";
      c.fillRect(0, y - 7, len, 14);
      c.strokeStyle = "#3a2915";
      c.lineWidth = 1.6;
      c.strokeRect(0, y - 7, len, 14);
      const posts = Math.max(3, Math.round(len / 120));
      for (let i = 0; i <= posts; i++) {
        c.fillStyle = "#4a351d";
        c.beginPath();
        c.arc((i / posts) * len, y, 9, 0, TAU);
        c.fill();
      }
    }
  }
  bridgeCache.set(key, cv);
  return cv;
}

/** Кристал-кластер (три призми зі світінням): `hue` - фіолетовий або блакитний. */
function crystalSprite(kind: "violet" | "blue") {
  let cv = crystalCache.get(kind);
  if (cv) return cv;
  cv = canvas(160, 190);
  const c = cv.getContext("2d");
  if (c) {
    const pal = kind === "violet" ? { glow: "rgba(167,139,250,0.55)", a: "#b9a2ff", b: "#7c4dff", c2: "#5a2fd0" } : { glow: "rgba(110,190,255,0.55)", a: "#9fd8ff", b: "#4aa3ff", c2: "#2a6fd0" };
    const g = c.createRadialGradient(80, 120, 8, 80, 120, 80);
    g.addColorStop(0, pal.glow);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 20, 160, 170);
    const prism = (x: number, base: number, w: number, h: number) => {
      c.fillStyle = pal.b;
      c.beginPath();
      c.moveTo(x - w / 2, base);
      c.lineTo(x - w / 2 + w * 0.12, base - h * 0.78);
      c.lineTo(x, base - h);
      c.lineTo(x + w / 2 - w * 0.12, base - h * 0.78);
      c.lineTo(x + w / 2, base);
      c.closePath();
      c.fill();
      c.fillStyle = pal.a;
      c.beginPath();
      c.moveTo(x - w / 2, base);
      c.lineTo(x - w / 2 + w * 0.12, base - h * 0.78);
      c.lineTo(x, base - h);
      c.lineTo(x - w * 0.05, base);
      c.closePath();
      c.fill();
      c.fillStyle = pal.c2;
      c.beginPath();
      c.moveTo(x + w * 0.18, base);
      c.lineTo(x + w * 0.1, base - h * 0.85);
      c.lineTo(x + w / 2 - w * 0.12, base - h * 0.78);
      c.lineTo(x + w / 2, base);
      c.closePath();
      c.fill();
    };
    prism(52, 160, 44, 96);
    prism(108, 164, 46, 120);
    prism(80, 168, 54, 150);
  }
  crystalCache.set(kind, cv);
  return cv;
}

/** Кристали на островах: на кожному, крім замкових, і на центральному (за геометрією, без seed); замкові острови мають свої. */
export function swampCrystals(g: TerracesCfg): { x: number; y: number; s: number; kind: "violet" | "blue" }[] {
  const out: { x: number; y: number; s: number; kind: "violet" | "blue" }[] = [];
  const half = (g.islands.length - 1) / 2;
  const mirror = half + 1;
  for (let i = 1; i < half; i++) {
    for (const idx of [i, mirror + i]) {
      const [cx, cy, r] = g.islands[idx][0];
      out.push({ x: cx, y: cy - r * 0.12, s: 150 + (i % 3) * 22, kind: i % 2 ? "violet" : "blue" });
    }
  }
  const [cx, cy] = g.islands[half][0];
  out.push({ x: cx, y: cy - 20, s: 230, kind: "violet" });
  return out;
}

/** Трясовина, острови, мости, кристали й туман (під замками, кущами й клітинами). */
export function drawSwampWorld(ctx: CanvasRenderingContext2D, cfg: CastleCfg, x0: number, x1: number, y0: number, y1: number, time: number) {
  const g = cfg.terraces;
  if (!g) return;
  drawMud(ctx, cfg.world, x0, x1, y0, y1, time);
  for (let i = 0; i < g.islands.length; i++) {
    const sp = islandSprite(g, i, cfg.seed);
    const w = sp.cv.width / sp.k;
    const h = sp.cv.height / sp.k;
    if (sp.ox + w < x0 || sp.ox > x1 || sp.oy + h < y0 || sp.oy > y1) continue;
    ctx.drawImage(sp.cv, sp.ox, sp.oy, w, h);
  }
  for (const b of g.bridges) {
    const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
    const ang = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
    const cx = (b.x1 + b.x2) / 2;
    const cy = (b.y1 + b.y2) / 2;
    if (cx + len < x0 || cx - len > x1 || cy + len < y0 || cy - len > y1) continue;
    ctx.save();
    ctx.translate(b.x1, b.y1);
    ctx.rotate(ang);
    ctx.drawImage(bridgeSprite(len, g.bw), -30, -g.bw / 2 - 30, len + 60, g.bw + 60);
    ctx.restore();
  }
  for (const m of swampCrystals(g)) {
    if (m.x + m.s < x0 || m.x - m.s > x1 || m.y + m.s < y0 || m.y - m.s > y1) continue;
    const spr = crystalSprite(m.kind);
    const h = (m.s * spr.height) / spr.width;
    ctx.globalAlpha = 0.93 + 0.07 * Math.sin(time * 2 + m.x);
    ctx.drawImage(spr, m.x - m.s / 2, m.y - h * 0.8, m.s, h);
  }
  ctx.globalAlpha = 1;
  drawFog(ctx, cfg.world, x0, x1, y0, y1, time);
}

/** Мінікарта: трясовина темним, острови зеленим, мости коричневим, кристали фіолетовими крапками. */
export function drawSwampMinimap(ctx: CanvasRenderingContext2D, cfg: CastleCfg, size: number) {
  const g = cfg.terraces;
  if (!g) return;
  const k = size / cfg.world;
  ctx.fillStyle = "#2a6359";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#a07a46";
  ctx.lineWidth = Math.max(2, g.bw * k);
  ctx.lineCap = "butt";
  for (const b of g.bridges) {
    ctx.beginPath();
    ctx.moveTo(b.x1 * k, b.y1 * k);
    ctx.lineTo(b.x2 * k, b.y2 * k);
    ctx.stroke();
  }
  ctx.fillStyle = "#7da646";
  for (const isl of g.islands) {
    for (const [x, y, r] of isl) {
      ctx.beginPath();
      ctx.arc(x * k, y * k, r * k, 0, TAU);
      ctx.fill();
    }
  }
  for (const m of swampCrystals(g)) {
    ctx.fillStyle = m.kind === "violet" ? "#a78bfa" : "#6ec1ff";
    ctx.beginPath();
    ctx.arc(m.x * k, m.y * k, Math.max(2, 26 * k), 0, TAU);
    ctx.fill();
  }
}

export function resetSwampCache() {
  islandCache.clear();
  bridgeCache.clear();
  crystalCache.clear();
  mudCv = padCv = fogCv = null;
}
