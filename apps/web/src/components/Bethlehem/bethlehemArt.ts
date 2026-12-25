/**
 * «Вифлеем»: процедурная 2.5D-графика на Canvas 2D (изометрия 2:1). Всё рисуется кодом: хлев, ясли, святое семейство,
 * овечки, небо со звездой и подарки-объекты. Статические слои кэшируются в offscreen, живое (звёзды, свечи, дыхание) рисуется поверх.
 * Мировые координаты: x - вправо-вниз, y - влево-вниз, z - вверх. Экран: sx = ox + (x - y) * S, sy = oy + (x + y) * S / 2 - z * S.
 */

export type G = CanvasRenderingContext2D;
export type Pt = [number, number];

export const ITEM_KINDS = ["gold", "frankincense", "myrrh", "gift", "candle", "lantern", "flowers", "wreath", "star", "basket", "lamb", "heart", "cross", "bible", "dove", "fish", "bell", "bread", "angel", "harp"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return (s >>> 0) / 4294967296;
  };
}

/** Цвета с подсветкой: `mix` смешивает два #rrggbb, `lit` светлит/темнит. */
function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgb(r: number, g: number, b: number) {
  return `rgb(${Math.round(clamp(r, 0, 255))},${Math.round(clamp(g, 0, 255))},${Math.round(clamp(b, 0, 255))})`;
}
export function mix(a: string, b: string, k: number) {
  const A = hex(a), B = hex(b);
  return rgb(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
}
function toHex(c: string) {
  const m = c.match(/\d+/g)!.map(Number);
  return "#" + m.slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("");
}
export const lit = (c: string, k: number) => toHex(k >= 0 ? mix(c, "#fff3d6", k) : mix(c, "#070b1c", -k));

/** Грани: верх светлее, левая (+y) средняя, правая (+x) тёмная; общий тёплый свет слева сверху от звезды и фонарей. */
export interface Tone { top: string; l: string; r: string }
export function tone(c: string): Tone {
  return { top: lit(c, 0.22), l: lit(c, -0.12), r: lit(c, -0.34) };
}

export interface Cam { S: number; ox: number; oy: number }
export const P = (c: Cam, x: number, y: number, z = 0): Pt => [c.ox + (x - y) * c.S, c.oy + (x + y) * 0.5 * c.S - z * c.S];

export function poly(g: G, pts: Pt[], fill: string | CanvasGradient, stroke?: string, lw = 1) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  }
}

export function vgrad(g: G, y0: number, y1: number, stops: [number, string][]) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}

/** Параллелепипед: x,y,z - ближний к началу угол основания; w,d,h - размеры. */
export function box(g: G, c: Cam, x: number, y: number, z: number, w: number, d: number, h: number, t: Tone, edge = "rgba(10,14,30,0.35)") {
  const a = P(c, x, y + d, z), b = P(c, x + w, y + d, z), cc = P(c, x + w, y, z);
  const a2 = P(c, x, y + d, z + h), b2 = P(c, x + w, y + d, z + h), c2 = P(c, x + w, y, z + h), d2 = P(c, x, y, z + h);
  poly(g, [a, b, b2, a2], t.l, edge, 0.8);
  poly(g, [b, cc, c2, b2], t.r, edge, 0.8);
  poly(g, [a2, b2, c2, d2], t.top, edge, 0.8);
}

/** Вертикальный цилиндр с мягкой боковой тенью. */
export function cyl(g: G, c: Cam, x: number, y: number, z: number, r: number, h: number, col: string, topCol?: string) {
  const [sx, sy] = P(c, x, y, z);
  const rx = r * c.S * 1.41, ry = r * c.S * 0.7, hh = h * c.S;
  const grad = g.createLinearGradient(sx - rx, 0, sx + rx, 0);
  grad.addColorStop(0, lit(col, 0.2));
  grad.addColorStop(0.45, col);
  grad.addColorStop(1, lit(col, -0.4));
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(sx, sy, rx, ry, 0, 0, Math.PI);
  g.lineTo(sx - rx, sy - hh);
  g.ellipse(sx, sy - hh, rx, ry, 0, Math.PI, 0, true);
  g.closePath();
  g.fill();
  g.fillStyle = topCol ?? lit(col, 0.3);
  g.beginPath();
  g.ellipse(sx, sy - hh, rx, ry, 0, 0, TAU);
  g.fill();
}

export function shadow(g: G, sx: number, sy: number, rx: number, ry: number, a = 0.4) {
  const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rx);
  gr.addColorStop(0, `rgba(4,7,20,${a})`);
  gr.addColorStop(1, "rgba(4,7,20,0)");
  g.save();
  g.translate(sx, sy);
  g.scale(1, ry / rx);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, rx, 0, TAU);
  g.fill();
  g.restore();
}

export function glow(g: G, x: number, y: number, r: number, col: string, a: number) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${col},${a})`);
  gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

export function sphere(g: G, x: number, y: number, rx: number, ry: number, col: string, hl = 0.35) {
  const gr = g.createRadialGradient(x - rx * 0.35, y - ry * 0.4, rx * 0.1, x, y, Math.max(rx, ry) * 1.1);
  gr.addColorStop(0, lit(col, hl));
  gr.addColorStop(0.55, col);
  gr.addColorStop(1, lit(col, -0.45));
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
}

// ───────────────────────── небо ─────────────────────────

export function drawSky(g: G, W: number, H: number) {
  g.fillStyle = vgrad(g, 0, H * 0.7, [[0, "#050a1f"], [0.35, "#0c1a4a"], [0.7, "#1b3478"], [1, "#3b4f8f"]]);
  g.fillRect(0, 0, W, H);
  // тёплая дымка у горизонта вокруг сцены
  glow(g, W * 0.5, H * 0.62, W * 0.55, "255,170,80", 0.16);
  // звёзды
  const r = rng(77);
  for (let i = 0; i < 190; i++) {
    const x = r() * W, y = r() * H * 0.62, s = r();
    g.fillStyle = `rgba(${s > 0.8 ? "255,230,180" : "214,226,255"},${0.25 + s * 0.6})`;
    g.beginPath();
    g.arc(x, y, 0.4 + s * 1.1, 0, TAU);
    g.fill();
  }
  // млечный след
  g.save();
  g.translate(W * 0.2, H * 0.14);
  g.rotate(0.4);
  const mw = g.createLinearGradient(0, -40, 0, 40);
  mw.addColorStop(0, "rgba(160,180,255,0)");
  mw.addColorStop(0.5, "rgba(160,180,255,0.07)");
  mw.addColorStop(1, "rgba(160,180,255,0)");
  g.fillStyle = mw;
  g.fillRect(-W * 0.3, -40, W * 0.9, 80);
  g.restore();
}

/** Вифлеемская звезда: восьмилучевая, с лучом света к хлеву. `k` - мерцание 0..1. */
export function drawStar(g: G, x: number, y: number, R: number, k: number, beamTo?: Pt) {
  if (beamTo) {
    const bg = g.createLinearGradient(x, y, beamTo[0], beamTo[1]);
    bg.addColorStop(0, "rgba(255,226,150,0.5)");
    bg.addColorStop(1, "rgba(255,226,150,0)");
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(x - R * 0.12, y);
    g.lineTo(x + R * 0.12, y);
    g.lineTo(beamTo[0] + R * 1.4, beamTo[1]);
    g.lineTo(beamTo[0] - R * 1.4, beamTo[1]);
    g.closePath();
    g.fill();
  }
  glow(g, x, y, R * 5, "255,214,130", 0.34 + 0.08 * k);
  glow(g, x, y, R * 2, "255,244,214", 0.55);
  g.save();
  g.translate(x, y);
  for (let i = 0; i < 8; i++) {
    const long = i % 2 === 0;
    const a = (i * TAU) / 8 - Math.PI / 2;
    const len = R * (long ? 3.3 + 0.25 * k : 1.6);
    const w = R * (long ? 0.34 : 0.26);
    g.fillStyle = long ? "rgba(255,240,196,0.96)" : "rgba(255,226,160,0.85)";
    g.beginPath();
    g.moveTo(Math.cos(a) * len, Math.sin(a) * len);
    g.lineTo(Math.cos(a + Math.PI / 2) * w, Math.sin(a + Math.PI / 2) * w);
    g.lineTo(0, 0);
    g.lineTo(Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w);
    g.closePath();
    g.fill();
  }
  g.fillStyle = "#fffbe8";
  g.beginPath();
  g.arc(0, 0, R * 0.55, 0, TAU);
  g.fill();
  g.restore();
}

/** Дальние холмы с ночным Вифлеемом (hy - линия горизонта в px). */
export function drawFar(g: G, W: number, H: number, hy = H * 0.64, u = 1) {
  const ridge = (base: number, amp: number, seed: number, col: [string, string]) => {
    const r = rng(seed);
    const ph = [r() * 6, r() * 6, r() * 6];
    g.fillStyle = vgrad(g, base - amp * 2, base + 220 * u, [[0, col[0]], [1, col[1]]]);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) {
      const y = base - amp * (0.55 * Math.sin(x / (W * 0.16) + ph[0]) + 0.3 * Math.sin(x / (W * 0.07) + ph[1]) + 0.15 * Math.sin(x / (W * 0.03) + ph[2]));
      g.lineTo(x, y);
    }
    g.lineTo(W, H);
    g.closePath();
    g.fill();
  };
  const A = 46 * u;
  ridge(hy - A * 1.35, A * 0.9, 5, ["#34478f", "#1e2b66"]);
  // Вифлеем: плотный городок на дальнем холме, плоские крыши, купол, башня, тёплые окна
  const r = rng(12);
  const cx0 = W * 0.3, cw = W * 0.62;
  const houses: { x: number; y: number; w: number; h: number }[] = [];
  for (let i = 0; i < 44; i++) {
    const t = r();
    const x = cx0 + t * cw;
    const crest = 0.5 + 0.5 * Math.sin(t * 3.1 + 0.4);
    houses.push({ x, y: hy - A * 1.1 + (1 - crest) * A * 0.35 + r() * A * 0.3, w: (9 + r() * 15) * u, h: (8 + r() * 12) * u });
  }
  houses.sort((p, q) => p.y - q.y);
  for (const h of houses) {
    g.fillStyle = "#1c2a66";
    g.fillRect(h.x, h.y - h.h, h.w, h.h);
    g.fillStyle = "#26357a";
    g.fillRect(h.x, h.y - h.h, h.w * 0.45, h.h);
    g.fillStyle = "#2c3c86";
    g.fillRect(h.x - 1, h.y - h.h - 2 * u, h.w + 2, 2.4 * u);
    if (r() > 0.4) {
      g.fillStyle = "rgba(255,200,115,0.9)";
      g.fillRect(h.x + h.w * 0.58, h.y - h.h * 0.7, 2.6 * u, 3.4 * u);
      if (r() > 0.6) g.fillRect(h.x + h.w * 0.2, h.y - h.h * 0.45, 2.2 * u, 3 * u);
    }
  }
  // купол и башня
  const dx = cx0 + cw * 0.46, dy = hy - A * 0.95;
  g.fillStyle = "#222f72";
  g.fillRect(dx - 11 * u, dy - 16 * u, 22 * u, 16 * u);
  g.beginPath(); g.ellipse(dx, dy - 16 * u, 11 * u, 9 * u, 0, Math.PI, 0); g.fill();
  g.fillRect(dx + 20 * u, dy - 40 * u, 7 * u, 40 * u);
  g.fillStyle = "rgba(255,200,115,0.9)";
  g.fillRect(dx + 22 * u, dy - 32 * u, 2.6 * u, 4 * u);
  ridge(hy, A * 0.7, 9, ["#26367e", "#14204e"]);
  ridge(hy + A * 0.55, A * 0.5, 17, ["#1d2b66", "#101a42"]);
  // кипарисы и оливы на склонах
  const r2 = rng(31);
  for (let i = 0; i < 18; i++) {
    const x = r2() * W, y = hy + 2 * u + r2() * 14 * u, h = (24 + r2() * 26) * u;
    g.fillStyle = "#0f1a40";
    g.beginPath();
    g.moveTo(x, y - h);
    g.quadraticCurveTo(x + 7 * u, y - h * 0.45, x + 5 * u, y);
    g.lineTo(x - 5 * u, y);
    g.quadraticCurveTo(x - 7 * u, y - h * 0.45, x, y - h);
    g.fill();
  }
}

/** Деревянный фонарь со стеклом и живым огоньком; (x, y) - центр верха. */
export function drawLanternBody(g: G, x: number, y: number, s: number, t: number, ph: number, hang: boolean) {
  const fl = 0.9 + 0.1 * Math.sin(t / 130 + ph) * Math.sin(t / 310 + ph * 2);
  glow(g, x, y + 14 * s, 54 * s, "255,190,100", 0.34 * fl);
  g.fillStyle = "#3a2412";
  g.beginPath();
  g.moveTo(x - 10 * s, y);
  g.lineTo(x + 10 * s, y);
  g.lineTo(x + 7 * s, y - 6 * s);
  g.lineTo(x - 7 * s, y - 6 * s);
  g.closePath();
  g.fill();
  const bodyG = g.createLinearGradient(x - 9 * s, 0, x + 9 * s, 0);
  bodyG.addColorStop(0, "#ffd98a");
  bodyG.addColorStop(0.5, "#ffb958");
  bodyG.addColorStop(1, "#c9772a");
  g.fillStyle = bodyG;
  g.fillRect(x - 8 * s, y, 16 * s, 24 * s);
  g.fillStyle = `rgba(255,248,214,${0.85 * fl})`;
  g.beginPath();
  g.ellipse(x, y + 12 * s, 3 * s, 6 * s * fl, 0, 0, TAU);
  g.fill();
  g.strokeStyle = "#3a2412";
  g.lineWidth = 1.6 * s;
  g.strokeRect(x - 8 * s, y, 16 * s, 24 * s);
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 24 * s); g.stroke();
  g.fillStyle = "#3a2412";
  g.fillRect(x - 10 * s, y + 24 * s, 20 * s, 3.4 * s);
  if (hang) {
    g.beginPath();
    g.arc(x, y - 7 * s, 3 * s, Math.PI, 0);
    g.stroke();
  }
}


/** Овечка: шерсть - кластер кругов с объёмом, тёмная мордочка и ушки, ножки. `k` - масштаб, `ph` - фаза анимации. */
export function drawLambAt(g: G, x: number, y: number, s: number, t: number, ph: number, flip = 1) {
  const bob = Math.sin(t / 700 + ph) * 0.6 * s;
  shadow(g, x, y + 2 * s, 20 * s, 7 * s, 0.45);
  g.fillStyle = "#2a2230";
  for (const dx of [-8, -3, 5, 10]) g.fillRect(x + dx * s * flip - 1.2 * s, y - 8 * s, 2.4 * s, 9 * s);
  // шерсть
  const puffs: [number, number, number][] = [[-9, -16, 8], [0, -19, 9], [9, -16, 8], [-4, -12, 9], [5, -12, 9], [-12, -11, 6], [12, -11, 6], [0, -9, 8]];
  for (const [dx, dy, r] of puffs) sphere(g, x + dx * s * flip, y + dy * s + bob, r * s, r * s * 0.92, "#f4eee2", 0.35);
  // мордочка
  const hx = x + 14 * s * flip, hy = y - 14 * s + bob;
  sphere(g, hx, hy, 5.4 * s, 6 * s, "#3a2f3a", 0.25);
  g.fillStyle = "#2a2230";
  g.beginPath(); g.ellipse(hx - 4 * s * flip, hy - 5 * s, 2.6 * s, 1.6 * s, -0.5 * flip, 0, TAU); g.fill();
  g.fillStyle = "#fff6e2";
  g.fillRect(hx + 1.2 * s * flip, hy - 2.4 * s, 1.5 * s, 1.5 * s);
}

// ───────────────────────── подарки (каталог) ─────────────────────────

/** Все предметы рисуются в точке контакта с землёй (x, y) в масштабе s (при s=1 около 44 px высотой), одним и тем же светом и тенью. */
export function drawItem(g: G, kind: ItemKind, x: number, y: number, s: number, t = 0, ph = 0, shadowA = 0.45) {
  const c: Cam = { S: s, ox: x, oy: y };
  shadow(g, x, y + 1.5 * s, 22 * s, 8.5 * s, shadowA);
  switch (kind) {
    case "gold": {
      box(g, c, -16, -11, 0, 32, 22, 14, tone("#7a4a28"));
      // крышка-бочка и золото
      const [lx, ly] = P(c, 0, 0, 14);
      g.fillStyle = vgrad(g, ly - 8 * s, ly + 4 * s, [[0, "#9a5f2f"], [1, "#6a3f1e"]]);
      g.beginPath(); g.ellipse(lx, ly - 2 * s, 23 * s, 9.5 * s, 0, Math.PI, TAU); g.lineTo(lx + 23 * s, ly + 3 * s); g.lineTo(lx - 23 * s, ly + 3 * s); g.fill();
      // монеты
      for (let i = 0; i < 9; i++) {
        const mx = lx + (i - 4) * 4.2 * s, my = ly - 7 * s - Math.abs(i - 4) * -0.5 * s - (i % 2) * 2 * s;
        sphere(g, mx, my, 4.4 * s, 2.6 * s, "#f6c845", 0.5);
      }
      for (const dx of [-12, 12]) { g.fillStyle = "#3a2412"; g.fillRect(lx + dx * s - 1.5 * s, ly - 6 * s, 3 * s, 12 * s); }
      sphere(g, lx, ly + 2 * s, 2.6 * s, 2.6 * s, "#e6b53a", 0.4);
      break;
    }
    case "frankincense":
    case "myrrh": {
      const col = kind === "frankincense" ? "#d6b45c" : "#7c3f4a";
      const [bx, by] = P(c, 0, 0, 0);
      const body = g.createLinearGradient(bx - 13 * s, 0, bx + 13 * s, 0);
      body.addColorStop(0, lit(col, 0.35));
      body.addColorStop(0.5, col);
      body.addColorStop(1, lit(col, -0.45));
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(bx - 7 * s, by - 2 * s);
      g.quadraticCurveTo(bx - 17 * s, by - 16 * s, bx - 6 * s, by - 28 * s);
      g.lineTo(bx - 4 * s, by - 34 * s);
      g.lineTo(bx + 4 * s, by - 34 * s);
      g.lineTo(bx + 6 * s, by - 28 * s);
      g.quadraticCurveTo(bx + 17 * s, by - 16 * s, bx + 7 * s, by - 2 * s);
      g.quadraticCurveTo(bx, by + 3 * s, bx - 7 * s, by - 2 * s);
      g.fill();
      g.strokeStyle = "rgba(255,245,210,0.55)";
      g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(bx, by - 16 * s, 11 * s, 3 * s, 0, 0.1, Math.PI - 0.1); g.stroke();
      // крышка
      sphere(g, bx, by - 38 * s, 6.4 * s, 4.6 * s, "#d9a93a", 0.5);
      g.fillStyle = "#b8862a";
      g.fillRect(bx - 5 * s, by - 35 * s, 10 * s, 3 * s);
      // дымок или капля
      if (kind === "frankincense") {
        g.strokeStyle = `rgba(240,236,226,${0.28 + 0.1 * Math.sin(t / 500 + ph)})`;
        g.lineWidth = 2 * s;
        g.beginPath();
        g.moveTo(bx, by - 44 * s);
        g.bezierCurveTo(bx - 7 * s, by - 52 * s, bx + 7 * s, by - 58 * s, bx, by - 66 * s + Math.sin(t / 600 + ph) * 2 * s);
        g.stroke();
      } else {
        g.fillStyle = "rgba(255,230,190,0.55)";
        g.fillRect(bx - 1.5 * s, by - 24 * s, 3 * s, 10 * s);
      }
      break;
    }
    case "gift": {
      box(g, c, -15, -15, 0, 30, 30, 22, tone("#a8323a"));
      // лента
      const rb = tone("#f0cf7a");
      box(g, c, -3, -15, 0, 6, 30, 22.6, rb, "rgba(0,0,0,0)");
      box(g, c, -15, -3, 0, 30, 6, 22.6, rb, "rgba(0,0,0,0)");
      // бант
      const [tx, ty] = P(c, 0, 0, 22);
      for (const sd of [-1, 1]) {
        g.fillStyle = sd < 0 ? "#f0cf7a" : "#d9b24e";
        g.beginPath();
        g.ellipse(tx + sd * 6.5 * s, ty - 4 * s, 6.5 * s, 4.2 * s, sd * -0.55, 0, TAU);
        g.fill();
        g.strokeStyle = "rgba(90,60,10,0.5)";
        g.lineWidth = 1;
        g.stroke();
      }
      sphere(g, tx, ty - 3 * s, 3.2 * s, 3 * s, "#e6c45e", 0.4);
      break;
    }
    case "candle": {
      const [bx, by] = P(c, 0, 0, 0);
      // блюдце
      g.fillStyle = "#6a4a2a";
      g.beginPath(); g.ellipse(bx, by - 1 * s, 15 * s, 6 * s, 0, 0, TAU); g.fill();
      g.fillStyle = "#c79a4a";
      g.beginPath(); g.ellipse(bx, by - 2.6 * s, 13.5 * s, 5 * s, 0, 0, TAU); g.fill();
      // три свечи
      const cand: [number, number, number][] = [[-6, 18, 0], [5, 26, 1.4], [0, 14, 3.1]];
      for (const [dx, h, p2] of cand.sort((a, b) => a[2] - b[2])) {
        const px = bx + dx * s, py = by - 4 * s;
        const wg = g.createLinearGradient(px - 4 * s, 0, px + 4 * s, 0);
        wg.addColorStop(0, "#fff6dc");
        wg.addColorStop(1, "#d8c8a4");
        g.fillStyle = wg;
        g.fillRect(px - 3.6 * s, py - h * s, 7.2 * s, h * s);
        g.beginPath(); g.ellipse(px, py - h * s, 3.6 * s, 1.5 * s, 0, 0, TAU); g.fill();
        const fl = 0.9 + 0.1 * Math.sin(t / 120 + p2 + ph);
        glow(g, px, py - (h + 6) * s, 26 * s, "255,190,100", 0.34 * fl);
        g.fillStyle = "#ffd66a";
        g.beginPath(); g.ellipse(px, py - (h + 4) * s, 2.2 * s, 4.6 * s * fl, 0, 0, TAU); g.fill();
        g.fillStyle = "#fffbe8";
        g.beginPath(); g.ellipse(px, py - (h + 3) * s, 1 * s, 2.4 * s, 0, 0, TAU); g.fill();
      }
      break;
    }
    case "lantern": {
      const [bx, by] = P(c, 0, 0, 0);
      box(g, c, -9, -9, 0, 18, 18, 3.5, tone("#4a2c14"));
      // стойки и стекло
      const lx = bx, ly = by - 34 * s;
      glow(g, lx, ly + 12 * s, 46 * s, "255,188,98", 0.38 + 0.04 * Math.sin(t / 140 + ph));
      g.fillStyle = "rgba(255,200,120,0.92)";
      g.fillRect(lx - 7.5 * s, ly, 15 * s, 27.5 * s);
      g.fillStyle = "rgba(255,248,214,0.8)";
      g.beginPath(); g.ellipse(lx, ly + 15 * s, 2.8 * s, 6 * s * (0.92 + 0.08 * Math.sin(t / 130 + ph)), 0, 0, TAU); g.fill();
      g.strokeStyle = "#3a2412";
      g.lineWidth = 2 * s;
      g.strokeRect(lx - 7.5 * s, ly, 15 * s, 27.5 * s);
      g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx, ly + 27.5 * s); g.moveTo(lx - 7.5 * s, ly + 14 * s); g.lineTo(lx + 7.5 * s, ly + 14 * s); g.stroke();
      g.fillStyle = "#3a2412";
      g.beginPath(); g.moveTo(lx - 10 * s, ly); g.lineTo(lx + 10 * s, ly); g.lineTo(lx + 5 * s, ly - 8 * s); g.lineTo(lx - 5 * s, ly - 8 * s); g.fill();
      g.beginPath(); g.arc(lx, ly - 9 * s, 4 * s, Math.PI, 0); g.lineWidth = 1.6 * s; g.stroke();
      break;
    }
    case "flowers": {
      const [bx, by] = P(c, 0, 0, 0);
      // горшочек-ваза
      cyl(g, c, 0, 0, 0, 8, 14, "#9a6a46");
      // стебли и цветы
      const r = rng(99);
      const fl: [number, number, number, string][] = [[-10, 40, 7, "#f0f4ff"], [0, 48, 8, "#ffd75e"], [10, 41, 7, "#ff9fb4"], [-4, 34, 6, "#d6c2ff"], [6, 33, 6, "#ffffff"]];
      for (const [dx, h, rr, col] of fl) {
        g.strokeStyle = "#3f8a4a";
        g.lineWidth = 1.8 * s;
        g.beginPath(); g.moveTo(bx, by - 13 * s); g.quadraticCurveTo(bx + dx * 0.4 * s, by - h * 0.6 * s, bx + dx * s, by - h * s); g.stroke();
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6 + r();
          g.fillStyle = col;
          g.beginPath();
          g.ellipse(bx + dx * s + Math.cos(a) * rr * 0.55 * s, by - h * s + Math.sin(a) * rr * 0.4 * s, rr * 0.45 * s, rr * 0.3 * s, a, 0, TAU);
          g.fill();
        }
        sphere(g, bx + dx * s, by - h * s, 2.2 * s, 2 * s, "#f2b53c", 0.4);
      }
      for (const dx of [-9, 9]) {
        g.fillStyle = "#3f8a4a";
        g.beginPath(); g.ellipse(bx + dx * s, by - 18 * s, 6 * s, 2.4 * s, dx > 0 ? -0.6 : 0.6, 0, TAU); g.fill();
      }
      break;
    }
    case "wreath": {
      const [bx, by] = P(c, 0, 0, 0);
      // венок стоит на подставке, развёрнут к зрителю
      g.fillStyle = "#5a3a1e";
      g.fillRect(bx - 2 * s, by - 8 * s, 4 * s, 8 * s);
      g.fillStyle = "#6a4626";
      g.beginPath(); g.ellipse(bx, by - 1 * s, 12 * s, 4.4 * s, 0, 0, TAU); g.fill();
      const cy = by - 28 * s;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU;
        const px = bx + Math.cos(a) * 17 * s, py = cy + Math.sin(a) * 17 * s;
        g.fillStyle = i % 2 ? "#2f7a46" : "#3f9658";
        g.beginPath(); g.ellipse(px, py, 6.2 * s, 3.2 * s, a + Math.PI / 2, 0, TAU); g.fill();
      }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.3;
        sphere(g, bx + Math.cos(a) * 17 * s, cy + Math.sin(a) * 17 * s, 2.5 * s, 2.5 * s, "#c9302c", 0.45);
      }
      // бант
      g.fillStyle = "#c9302c";
      g.beginPath(); g.ellipse(bx - 5 * s, cy + 17 * s, 5.4 * s, 3.2 * s, -0.5, 0, TAU); g.ellipse(bx + 5 * s, cy + 17 * s, 5.4 * s, 3.2 * s, 0.5, 0, TAU); g.fill();
      sphere(g, bx, cy + 17 * s, 2.6 * s, 2.6 * s, "#e04a44", 0.4);
      break;
    }
    case "star": {
      const [bx, by] = P(c, 0, 0, 0);
      g.fillStyle = "#4a2c14";
      g.fillRect(bx - 1.6 * s, by - 18 * s, 3.2 * s, 18 * s);
      g.fillStyle = "#6a4626";
      g.beginPath(); g.ellipse(bx, by - 1 * s, 10 * s, 3.6 * s, 0, 0, TAU); g.fill();
      const cx = bx, cy = by - 36 * s;
      glow(g, cx, cy, 40 * s, "255,214,120", 0.3 + 0.05 * Math.sin(t / 400 + ph));
      const pts = (rr: number, r2: number, rot: number) => {
        const a: Pt[] = [];
        for (let i = 0; i < 10; i++) { const rad = i % 2 ? r2 : rr; const an = rot + (i * TAU) / 10 - Math.PI / 2; a.push([cx + Math.cos(an) * rad, cy + Math.sin(an) * rad]); }
        return a;
      };
      // толщина: сдвинутая тёмная копия, затем лицевая грань
      poly(g, pts(17 * s, 7.4 * s, 0).map(([a, b]) => [a + 2.6 * s, b + 2.6 * s] as Pt), "#b8862a");
      const sg = g.createLinearGradient(cx - 14 * s, cy - 14 * s, cx + 14 * s, cy + 14 * s);
      sg.addColorStop(0, "#fff1b0");
      sg.addColorStop(1, "#f2b83a");
      poly(g, pts(17 * s, 7.4 * s, 0), sg, "rgba(120,80,10,0.5)", 1);
      break;
    }
    case "basket": {
      const [bx, by] = P(c, 0, 0, 0);
      // дужка
      g.strokeStyle = "#8a5a2a";
      g.lineWidth = 3 * s;
      g.beginPath(); g.moveTo(bx - 15 * s, by - 18 * s); g.bezierCurveTo(bx - 14 * s, by - 46 * s, bx + 14 * s, by - 46 * s, bx + 15 * s, by - 18 * s); g.stroke();
      // корпус
      const bg2 = g.createLinearGradient(bx - 18 * s, 0, bx + 18 * s, 0);
      bg2.addColorStop(0, "#d9a863");
      bg2.addColorStop(0.5, "#b57f3f");
      bg2.addColorStop(1, "#6a4624");
      g.fillStyle = bg2;
      g.beginPath();
      g.moveTo(bx - 19 * s, by - 20 * s);
      g.lineTo(bx + 19 * s, by - 20 * s);
      g.lineTo(bx + 14 * s, by - 2 * s);
      g.quadraticCurveTo(bx, by + 4 * s, bx - 14 * s, by - 2 * s);
      g.closePath();
      g.fill();
      // плетение
      g.strokeStyle = "rgba(60,34,12,0.5)";
      g.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) { const yy = by - 6 * s - i * 4.2 * s; g.beginPath(); g.moveTo(bx - 17 * s, yy); g.lineTo(bx + 17 * s, yy); g.stroke(); }
      for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(bx + i * 4.2 * s, by - 20 * s); g.lineTo(bx + i * 3.2 * s, by - 3 * s); g.stroke(); }
      g.fillStyle = "#e6b774";
      g.beginPath(); g.ellipse(bx, by - 20 * s, 19 * s, 4.6 * s, 0, 0, TAU); g.fill();
      // хлеб и яблоки внутри
      sphere(g, bx - 7 * s, by - 23 * s, 6 * s, 4.6 * s, "#b86a2e", 0.4);
      sphere(g, bx + 6 * s, by - 24 * s, 5.2 * s, 5 * s, "#c9402c", 0.45);
      sphere(g, bx + 13 * s, by - 22 * s, 4 * s, 3.8 * s, "#d9a93a", 0.4);
      break;
    }
    case "lamb": {
      drawLambAt(g, x, y, s * 0.95, t, ph, 1);
      break;
    }
    case "heart": {
      const [bx, by] = P(c, 0, 0, 0);
      g.fillStyle = "#5a3a1e";
      g.fillRect(bx - 1.6 * s, by - 16 * s, 3.2 * s, 16 * s);
      g.fillStyle = "#6a4626";
      g.beginPath(); g.ellipse(bx, by - 1 * s, 10 * s, 3.6 * s, 0, 0, TAU); g.fill();
      const cx = bx, cy = by - 32 * s;
      const hp = (ox: number, oy: number, k: number): void => {
        g.beginPath();
        g.moveTo(cx + ox, cy + oy + 14 * s * k);
        g.bezierCurveTo(cx + ox - 22 * s * k, cy + oy - 2 * s * k, cx + ox - 12 * s * k, cy + oy - 20 * s * k, cx + ox, cy + oy - 8 * s * k);
        g.bezierCurveTo(cx + ox + 12 * s * k, cy + oy - 20 * s * k, cx + ox + 22 * s * k, cy + oy - 2 * s * k, cx + ox, cy + oy + 14 * s * k);
        g.closePath();
      };
      hp(2.4 * s, 2.4 * s, 1);
      g.fillStyle = "#7a1d2a";
      g.fill();
      hp(0, 0, 1);
      const hg = g.createLinearGradient(cx - 14 * s, cy - 14 * s, cx + 14 * s, cy + 14 * s);
      hg.addColorStop(0, "#f06a78");
      hg.addColorStop(1, "#b52840");
      g.fillStyle = hg;
      g.fill();
      g.strokeStyle = "rgba(255,230,210,0.5)";
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = "rgba(255,255,255,0.35)";
      g.beginPath(); g.ellipse(cx - 6 * s, cy - 7 * s, 3.6 * s, 2 * s, -0.7, 0, TAU); g.fill();
      break;
    }
    case "cross": {
      box(g, c, -11, -11, 0, 22, 22, 5, tone("#7d7a84"));
      const [bx, by] = P(c, 0, 0, 5);
      glow(g, bx, by - 28 * s, 34 * s, "255,220,140", 0.3 + 0.05 * Math.sin(t / 500 + ph));
      const wg = g.createLinearGradient(bx - 14 * s, 0, bx + 14 * s, 0);
      wg.addColorStop(0, "#c99a5a");
      wg.addColorStop(1, "#7a5028");
      g.fillStyle = wg;
      g.fillRect(bx - 3.5 * s, by - 46 * s, 7 * s, 46 * s);
      g.fillRect(bx - 14 * s, by - 35 * s, 28 * s, 7 * s);
      sphere(g, bx, by - 31.5 * s, 2.6 * s, 2.6 * s, "#f2c14a", 0.5);
      break;
    }
    case "bible": {
      box(g, c, -12, -12, 0, 24, 24, 10, tone("#6a4626"));
      const [bx, by] = P(c, 0, 0, 10);
      // раскрытая книга
      for (const sd of [-1, 1]) {
        poly(g, [[bx, by - 4 * s], [bx + sd * 20 * s, by - 10 * s], [bx + sd * 20 * s, by - 26 * s], [bx, by - 20 * s]], "#7a2430");
        poly(g, [[bx, by - 7 * s], [bx + sd * 18 * s, by - 12 * s], [bx + sd * 18 * s, by - 27 * s], [bx, by - 22 * s]], sd < 0 ? "#fdf6e0" : "#e9dfc2");
        g.strokeStyle = "rgba(90,70,40,0.55)";
        g.lineWidth = s;
        for (let i = 0; i < 3; i++) {
          g.beginPath(); g.moveTo(bx + sd * 3 * s, by - (19 - i * 4) * s); g.lineTo(bx + sd * 15 * s, by - (23 - i * 4) * s); g.stroke();
        }
      }
      g.fillStyle = "#c9302c";
      g.fillRect(bx - 1 * s, by - 9 * s, 2 * s, 10 * s);
      break;
    }
    case "dove": {
      const [bx, by] = P(c, 0, 0, 0);
      g.fillStyle = "#6a4626";
      g.beginPath(); g.ellipse(bx, by - 1 * s, 10 * s, 3.6 * s, 0, 0, TAU); g.fill();
      g.fillRect(bx - 1.6 * s, by - 18 * s, 3.2 * s, 17 * s);
      const cy = by - 27 * s + Math.sin(t / 700 + ph) * 1.2 * s;
      const flap = Math.sin(t / 260 + ph) * 3 * s;
      poly(g, [[bx - 2 * s, cy - 2 * s], [bx - 12 * s, cy - 20 * s - flap], [bx + 7 * s, cy - 4 * s]], "#dfe6f4");
      sphere(g, bx, cy, 12 * s, 8 * s, "#f6f7fb", 0.3);
      poly(g, [[bx - 9 * s, cy], [bx - 21 * s, cy - 6 * s], [bx - 20 * s, cy + 5 * s]], "#e8ecf6");
      sphere(g, bx + 10 * s, cy - 6 * s, 6 * s, 5.6 * s, "#ffffff", 0.2);
      poly(g, [[bx + 15 * s, cy - 7 * s], [bx + 21 * s, cy - 5 * s], [bx + 15 * s, cy - 3.6 * s]], "#f2b53c");
      g.fillStyle = "#1c2038";
      g.fillRect(bx + 11 * s, cy - 8 * s, 1.8 * s, 1.8 * s);
      // масличная веточка
      g.strokeStyle = "#4f8a4a";
      g.lineWidth = 1.4 * s;
      g.beginPath(); g.moveTo(bx + 18 * s, cy - 4 * s); g.lineTo(bx + 22 * s, cy + 6 * s); g.stroke();
      for (const [dx, dy] of [[21, 0], [18, 5], [24, 5]]) { g.fillStyle = "#6aa85a"; g.beginPath(); g.ellipse(bx + dx * s, cy + dy * s, 3 * s, 1.5 * s, 0.7, 0, TAU); g.fill(); }
      break;
    }
    case "fish": {
      box(g, c, -13, -13, 0, 26, 26, 5, tone("#7d7a84"));
      const [bx, by] = P(c, 0, 0, 5);
      const cy = by - 20 * s;
      glow(g, bx, cy, 30 * s, "150,200,255", 0.24);
      g.strokeStyle = "#f2c14a";
      g.lineWidth = 3.4 * s;
      g.lineCap = "round";
      g.beginPath(); g.moveTo(bx + 18 * s, cy + 10 * s); g.quadraticCurveTo(bx, cy - 16 * s, bx - 19 * s, cy); g.quadraticCurveTo(bx, cy + 16 * s, bx + 18 * s, cy - 10 * s); g.stroke();
      sphere(g, bx - 10 * s, cy - 1 * s, 1.8 * s, 1.8 * s, "#f2c14a", 0.4);
      break;
    }
    case "bell": {
      const [bx, by] = P(c, 0, 0, 0);
      const wood = "#6a4626";
      g.fillStyle = wood;
      for (const dx of [-17, 14]) g.fillRect(bx + dx * s, by - 42 * s, 3.4 * s, 42 * s);
      g.fillRect(bx - 19 * s, by - 46 * s, 38 * s, 5 * s);
      g.save();
      g.translate(bx, by - 41 * s);
      g.rotate(Math.sin(t / 600 + ph) * 0.12);
      const bg = g.createLinearGradient(-12 * s, 0, 12 * s, 0);
      bg.addColorStop(0, "#ffe08a");
      bg.addColorStop(0.5, "#e2a93a");
      bg.addColorStop(1, "#8a5e1a");
      g.fillStyle = bg;
      g.beginPath();
      g.moveTo(-13 * s, 24 * s);
      g.quadraticCurveTo(-8 * s, 20 * s, -8 * s, 9 * s);
      g.quadraticCurveTo(-7 * s, 1 * s, 0, 1 * s);
      g.quadraticCurveTo(7 * s, 1 * s, 8 * s, 9 * s);
      g.quadraticCurveTo(8 * s, 20 * s, 13 * s, 24 * s);
      g.closePath();
      g.fill();
      sphere(g, 0, 27 * s, 3 * s, 3 * s, "#b8862a", 0.4);
      g.restore();
      break;
    }
    case "bread": {
      box(g, c, -16, -13, 0, 32, 26, 6, tone("#8a5a34"));
      const [bx, by] = P(c, 0, 0, 6);
      // хлеб и чаша
      sphere(g, bx - 9 * s, by - 6 * s, 12 * s, 8 * s, "#c98a46", 0.4);
      g.strokeStyle = "rgba(90,50,20,0.7)";
      g.lineWidth = 1.4 * s;
      for (const dx of [-15, -9, -3]) { g.beginPath(); g.moveTo(bx + (dx + 2) * s, by - 12 * s); g.lineTo(bx + (dx - 1) * s, by - 5 * s); g.stroke(); }
      const cx = bx + 11 * s;
      const cg = g.createLinearGradient(cx - 9 * s, 0, cx + 9 * s, 0);
      cg.addColorStop(0, "#ffe08a");
      cg.addColorStop(1, "#9a6a1e");
      g.fillStyle = cg;
      g.beginPath(); g.ellipse(cx, by - 2 * s, 7 * s, 2.6 * s, 0, 0, TAU); g.fill();
      g.fillRect(cx - 1.6 * s, by - 13 * s, 3.2 * s, 11 * s);
      g.beginPath(); g.moveTo(cx - 9 * s, by - 26 * s); g.quadraticCurveTo(cx - 8 * s, by - 12 * s, cx, by - 12 * s); g.quadraticCurveTo(cx + 8 * s, by - 12 * s, cx + 9 * s, by - 26 * s); g.closePath(); g.fill();
      g.fillStyle = "#7a1d2a";
      g.beginPath(); g.ellipse(cx, by - 26 * s, 9 * s, 3 * s, 0, 0, TAU); g.fill();
      break;
    }
    case "angel": {
      const [bx, by] = P(c, 0, 0, 0);
      const bob = Math.sin(t / 800 + ph) * 1.4 * s;
      glow(g, bx, by - 30 * s, 36 * s, "255,230,160", 0.32);
      // крылья
      for (const sd of [-1, 1]) {
        g.fillStyle = sd < 0 ? "#f4f6ff" : "#dbe2f6";
        g.beginPath();
        g.moveTo(bx + sd * 4 * s, by - 28 * s + bob);
        g.quadraticCurveTo(bx + sd * 22 * s, by - 48 * s + bob, bx + sd * 23 * s, by - 24 * s + bob);
        g.quadraticCurveTo(bx + sd * 16 * s, by - 18 * s + bob, bx + sd * 5 * s, by - 18 * s + bob);
        g.fill();
      }
      poly(g, [[bx, by - 34 * s + bob], [bx + 12 * s, by - 3 * s + bob], [bx - 12 * s, by - 3 * s + bob]], "#fff3d6", "rgba(160,120,60,0.45)", 1);
      sphere(g, bx, by - 37 * s + bob, 6.4 * s, 6.4 * s, "#f1c9a0", 0.35);
      g.strokeStyle = "#ffe08a";
      g.lineWidth = 1.8 * s;
      g.beginPath(); g.ellipse(bx, by - 47 * s + bob, 7 * s, 2.4 * s, 0, 0, TAU); g.stroke();
      break;
    }
    case "harp": {
      box(g, c, -12, -10, 0, 24, 20, 5, tone("#5a3a1e"));
      const [bx, by] = P(c, 0, 0, 5);
      g.strokeStyle = "#f6e7b4";
      g.lineWidth = 0.9 * s;
      for (let i = 0; i < 6; i++) { const x = bx + (-8 + i * 4) * s; g.beginPath(); g.moveTo(x, by - (36 - i * 2) * s); g.lineTo(x, by - (4 + i * 2) * s); g.stroke(); }
      g.strokeStyle = "#d9a93a";
      g.lineWidth = 4 * s;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(bx - 13 * s, by - 2 * s);
      g.lineTo(bx - 12 * s, by - 40 * s);
      g.quadraticCurveTo(bx - 2 * s, by - 28 * s, bx + 15 * s, by - 34 * s);
      g.quadraticCurveTo(bx + 14 * s, by - 12 * s, bx - 13 * s, by - 2 * s);
      g.stroke();
      break;
    }
  }
}

/** Контурная иконка вкладки: восьмилучевая Вифлеемская звезда (виewBox 24, stroke 2, как остальные иконки). */
export const STAR_ICON_PATH = "M12 2.5l1.7 6.3 5.8-2.9-2.9 5.8 6.3 1.7-6.3 1.7 2.9 5.8-5.8-2.9L12 21.5l-1.7-6.3-5.8 2.9 2.9-5.8L1 11.9l6.3-1.7-2.9-5.8 5.8 2.9z";
export const STAR_ICON_SVG = (stroke: string) =>
  `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${STAR_ICON_PATH}" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

