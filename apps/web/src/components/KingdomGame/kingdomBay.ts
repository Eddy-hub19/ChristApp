import { BAY, ISO_X, ISO_Y, SITES, SHIPYARD_SITE, SHIPSTORE_SITE, TERRITORIES, bayCoast, rng } from "./kingdomMap";
import type { Layer, Sprite } from "./kingdomSprites";

/**
 * Бухта (глава 10): земля с естественным берегом, стапель, портовый декор, декор большого причала и силуэт будущего корабля.
 * Всё рисуется один раз в offscreen-полотна (как острова): в кадре только drawImage. Область ходьбы лежит внутри берега (см. `bayCoast`).
 */

const GS = 0.7;
const P = (x: number, y: number): [number, number] => [(x - y) * ISO_X, (x + y) * ISO_Y];
type G = CanvasRenderingContext2D;
type Pt = [number, number];

/** Спрайты деревьев, кустов и камней: передаёт `islandSprite`, чтобы не тянуть циклический импорт. */
export interface BayDeco {
  tree: (v: number) => Sprite;
  bush: (v: number) => Sprite;
  rock: (v: number) => Sprite;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
function mix(a: string, b: string, k: number): string {
  const f = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = (i: number) => Math.round(f(a, i) + (f(b, i) - f(a, i)) * k);
  return `#${[0, 1, 2].map((i) => c(i).toString(16).padStart(2, "0")).join("")}`;
}

/** Сглаженный контур: квадратичные кривые через середины рёбер, как плотная ломаная (бок земли строится по ней же). */
function smoothPts(pts: Pt[], steps = 6): Pt[] {
  const n = pts.length;
  const mid = (i: number): Pt => [(pts[i][0] + pts[(i + 1) % n][0]) / 2, (pts[i][1] + pts[(i + 1) % n][1]) / 2];
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = mid((i + n - 1) % n);
    const b = mid(i);
    const c = pts[i];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push([(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]);
    }
  }
  return out;
}

function pathOf(g: G, pts: Pt[], dy = 0) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1] + dy);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1] + dy);
  g.closePath();
}

function ellipseWorld(g: G, x: number, y: number, rx: number, ry: number, n = 40) {
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const [X, Y] = P(x + Math.cos(a) * rx, y + Math.sin(a) * ry);
    if (i) g.lineTo(X, Y);
    else g.moveTo(X, Y);
  }
  g.closePath();
}

function roadWorld(g: G, pts: Pt[], w: number, color: string) {
  g.lineCap = "round";
  g.lineJoin = "round";
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const [X, Y] = P(x, y);
    if (i) g.lineTo(X, Y);
    else g.moveTo(X, Y);
  });
  g.stroke();
}

function rectWorld(g: G, x0: number, y0: number, x1: number, y1: number, h = 0) {
  g.beginPath();
  for (const [i, [x, y]] of ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as Pt[]).entries()) {
    const [X, Y] = P(x, y);
    if (i) g.lineTo(X, Y - h);
    else g.moveTo(X, Y - h);
  }
  g.closePath();
}

/** Призма в мировых осях: видны южная (y1) и восточная (x1) грани и верх. */
function box(g: G, x0: number, y0: number, x1: number, y1: number, h: number, top: string, east: string, south: string) {
  const f = (a: Pt[], col: string) => {
    g.fillStyle = col;
    g.beginPath();
    a.forEach(([X, Y], i) => (i ? g.lineTo(X, Y) : g.moveTo(X, Y)));
    g.closePath();
    g.fill();
  };
  const up = ([X, Y]: Pt): Pt => [X, Y - h];
  f([P(x0, y1), P(x1, y1), up(P(x1, y1)), up(P(x0, y1))], south);
  f([P(x1, y0), P(x1, y1), up(P(x1, y1)), up(P(x1, y0))], east);
  f([up(P(x0, y0)), up(P(x1, y0)), up(P(x1, y1)), up(P(x0, y1))], top);
}

function post(g: G, x: number, y: number, h: number, w: number, col = "#6a4a2c", cap = "#9a7448") {
  const [X, Y] = P(x, y);
  g.fillStyle = "rgba(20,30,40,0.25)";
  g.beginPath();
  g.ellipse(X + 1.5, Y + 1, w * 0.9, w * 0.42, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = col;
  g.fillRect(X - w / 2, Y - h, w, h);
  g.fillStyle = "rgba(0,0,0,0.18)";
  g.fillRect(X, Y - h, w / 2, h);
  g.fillStyle = cap;
  g.beginPath();
  g.ellipse(X, Y - h, w / 2, w * 0.28, 0, 0, Math.PI * 2);
  g.fill();
}

function drawImg(g: G, s: Sprite, X: number, Y: number) {
  g.drawImage(s.cv, X - s.ax * s.k, Y - s.ay * s.k, s.cv.width * s.k, s.cv.height * s.k);
}

/** Тропы бухты: от моста к площади посадки, к верфи, складу и домику корабелов (мировые координаты). */
export const BAY_ROADS: readonly (readonly Pt[])[] = [
  [[160, 1790], [150, 1900], [60, 2020], [-60, 2130], [-120, 2260], [-130, 2400]],
  [[-130, 2400], [-230, 2330], [-330, 2300], [-470, 2270]],
  [[-110, 2290], [-120, 2200]],
  [[-470, 2270], [-560, 2180], [-640, 2130]],
  [[-130, 2400], [-130, 2470]],
];

/** Расстояние от точки до замкнутого многоугольника (мировые координаты) и признак «внутри». */
function polyInfo(poly: Pt[], x: number, y: number): { d: number; inside: boolean } {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j];
    const [bx, by] = poly[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
  }
  return { d: best, inside };
}

/** Рабочие места корабелов: верстак, козлы с пилой, канатная дорожка, штабель досок, крыльцо склада. */
function stationProps(g: G, items: { d: number; draw: () => void }[]) {
  const add = (x: number, y: number, draw: () => void) => items.push({ d: x + y, draw });
  // верстак у точки (-520, 2155)
  add(-545, 2140, () => {
    box(g, -566, 2130, -524, 2146, 12, "#c79c64", "#8a6a40", "#a07c4c");
    g.fillStyle = "#4b4f58";
    const [X, Y] = P(-544, 2134);
    g.fillRect(X - 6, Y - 17, 8, 3);
    g.fillStyle = "#8a8f99";
    g.fillRect(X + 4, Y - 16, 7, 1.6);
    g.fillStyle = "#6a4a2a";
    g.fillRect(X - 14, Y - 15.4, 5, 2.4);
    g.fillStyle = "#e6d3a2";
    const [X2, Y2] = P(-530, 2138);
    g.fillRect(X2 - 3, Y2 - 15, 7, 3);
  });
  // козлы с пилой (-360, 2175)
  add(-382, 2160, () => {
    for (const x of [-398, -366]) {
      const [X, Y] = P(x, 2166);
      g.strokeStyle = "#6a4a2c";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(X - 5, Y + 3);
      g.lineTo(X, Y - 12);
      g.lineTo(X + 5, Y + 3);
      g.stroke();
    }
    box(g, -402, 2161, -362, 2169, 12, "#d9b27a", "#a98250", "#c09a62");
    const [X, Y] = P(-380, 2162);
    g.strokeStyle = "#9aa0aa";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(X - 10, Y - 15);
    g.lineTo(X + 8, Y - 19);
    g.stroke();
    g.fillStyle = "#6a4a2a";
    g.fillRect(X + 8, Y - 22, 3, 7);
  });
  // канатная дорожка (-330, 2300): два столба и провисший трос, рядом бухта каната
  add(-326, 2340, () => {
    post(g, -326, 2342, 26, 4.2);
    const [X, Y] = P(-326, 2342);
    const [X2, Y2] = P(-326, 2262);
    post(g, -326, 2262, 26, 4.2);
    g.strokeStyle = "#cdb07a";
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(X, Y - 22);
    g.quadraticCurveTo((X + X2) / 2, (Y + Y2) / 2 - 12, X2, Y2 - 22);
    g.stroke();
    g.strokeStyle = "rgba(90,60,30,0.5)";
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(X, Y - 21);
    g.quadraticCurveTo((X + X2) / 2, (Y + Y2) / 2 - 11, X2, Y2 - 21);
    g.stroke();
  });
  // штабель досок и брёвен (-540, 2380)
  add(-566, 2398, () => {
    box(g, -590, 2386, -548, 2408, 8, "#d9b27a", "#a98250", "#bf9760");
    box(g, -586, 2390, -552, 2404, 16, "#cfa86e", "#9a7448", "#b58a52");
    g.strokeStyle = "rgba(90,60,30,0.4)";
    g.lineWidth = 0.8;
    for (let i = 1; i < 5; i++) {
      const [A, B] = [P(-586, 2404), P(-552, 2404)];
      g.beginPath();
      g.moveTo(A[0], A[1] - i * 3.2);
      g.lineTo(B[0], B[1] - i * 3.2);
      g.stroke();
    }
  });
  // ящики у склада
  add(-168, 2256, () => {
    box(g, -182, 2248, -162, 2266, 14, "#c39661", "#8f6a3e", "#a87d4a");
    box(g, -158, 2256, -142, 2270, 11, "#b98a54", "#86603a", "#9c7240");
    box(g, -178, 2250, -166, 2262, 24, "#cfa46c", "#9a7448", "#b58a52");
  });
  // свёрнутые паруса (по три цилиндра на стойке) возле склада
  add(-70, 2250, () => {
    box(g, -92, 2236, -48, 2246, 6, "#8a6a44", "#6a4a2c", "#7a5a38");
    for (let i = 0; i < 3; i++) {
      const [X, Y] = P(-84 + i * 14, 2241);
      g.fillStyle = i % 2 ? "#e9e2cc" : "#f1ead4";
      g.beginPath();
      g.ellipse(X, Y - 11 - (i % 2) * 2, 12, 4.6, -0.46, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(120,100,70,0.55)";
      g.lineWidth = 0.9;
      g.beginPath();
      g.ellipse(X, Y - 11 - (i % 2) * 2, 12, 4.6, -0.46, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = "#8a6a44";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(X - 3, Y - 14 - (i % 2) * 2);
      g.lineTo(X - 1, Y - 7 - (i % 2) * 2);
      g.moveTo(X + 6, Y - 11 - (i % 2) * 2);
      g.lineTo(X + 7, Y - 5 - (i % 2) * 2);
      g.stroke();
    }
  });
  // бочки со смолой и стойка с инструментами у стапеля
  add(-300, 2128, () => {
    for (const [x, y] of [[-318, 2124], [-298, 2136]]) {
      const [X, Y] = P(x, y);
      g.fillStyle = "#5b4a3a";
      g.fillRect(X - 7, Y - 16, 14, 16);
      g.fillStyle = "#3a2c20";
      g.beginPath();
      g.ellipse(X, Y - 16, 7, 3, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#2a2f38";
      g.lineWidth = 1.4;
      for (const dy of [4, 11]) {
        g.beginPath();
        g.moveTo(X - 7, Y - dy);
        g.lineTo(X + 7, Y - dy);
        g.stroke();
      }
    }
  });
  add(-262, 2150, () => {
    post(g, -270, 2150, 30, 3.4);
    post(g, -250, 2150, 30, 3.4);
    const [A, B] = [P(-270, 2150), P(-250, 2150)];
    g.strokeStyle = "#8a6a44";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(A[0], A[1] - 24);
    g.lineTo(B[0], B[1] - 24);
    g.stroke();
    g.strokeStyle = "#9aa0aa";
    g.lineWidth = 2;
    for (const t of [0.25, 0.5, 0.75]) {
      const x = A[0] + (B[0] - A[0]) * t;
      const y = A[1] + (B[1] - A[1]) * t - 24;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (t - 0.5) * 3, y + 11 + t * 3);
      g.stroke();
    }
  });
  // якорь на лафете
  add(-300, 2430, () => {
    const [X, Y] = P(-300, 2430);
    g.strokeStyle = "#3b3f48";
    g.lineWidth = 2.6;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(X, Y - 20);
    g.lineTo(X, Y - 2);
    g.moveTo(X - 6, Y - 15);
    g.lineTo(X + 6, Y - 15);
    g.moveTo(X - 9, Y - 6);
    g.quadraticCurveTo(X - 7, Y + 1, X, Y - 2);
    g.quadraticCurveTo(X + 7, Y + 1, X + 9, Y - 6);
    g.stroke();
    g.fillStyle = "#3b3f48";
    g.beginPath();
    g.arc(X, Y - 23, 2.4, 0, Math.PI * 2);
    g.fill();
    g.lineCap = "butt";
  });
}

/** Стапель: настоящая верфь-«люлька»: поперечные лежни, два деревянных спусковых полоза на опорах, кильблоки, боковые упоры, сваи в воде и ворот. */
function slipway(g: G, items: { d: number; draw: () => void }[]) {
  const S = BAY.slip;
  const cx = S.x;
  const yEnd = S.y1 + 40;
  // ложе: утрамбованный гравий и поперечные лежни (на земле, под всем остальным)
  rectWorld(g, cx - S.half - 14, S.y0 - 20, cx + S.half + 14, S.y1 - 6);
  g.fillStyle = "rgba(150,124,88,0.30)";
  g.fill();
  for (let y = S.y0; y < yEnd - 12; y += 38) box(g, cx - S.half - 4, y, cx + S.half + 4, y + 9, 2.6, "#957250", "#654a30", "#775a3a");
  // сваи под концом полозов: уходят в воду
  for (let y = S.y1 - 10; y <= yEnd - 2; y += 22) {
    for (const dx of [-46, 46]) post(g, cx + dx, y, 14, 5, "#4f3a26", "#7a5c3c");
  }
  // полозья: брусья с подмазкой
  for (const dx of [-40, 40]) {
    box(g, cx + dx - 9, S.y0 - 8, cx + dx + 9, yEnd, 8, "#b08658", "#6e4f30", "#85633c");
    const [A, B] = [P(cx + dx - 2, S.y0 - 8), P(cx + dx - 2, yEnd)];
    g.strokeStyle = "rgba(255,238,190,0.5)";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(A[0], A[1] - 8);
    g.lineTo(B[0], B[1] - 8);
    g.stroke();
    // железные накладки
    g.strokeStyle = "#3a3d44";
    g.lineWidth = 1.5;
    for (let y = S.y0 + 20; y < yEnd - 10; y += 52) {
      const [a, b] = [P(cx + dx - 9, y), P(cx + dx + 9, y)];
      g.beginPath();
      g.moveTo(a[0], a[1] - 8);
      g.lineTo(b[0], b[1] - 8);
      g.stroke();
    }
  }
  // кильблоки и боковые упоры - предметы с глубиной
  for (let y = S.y0 + 26; y < S.y1 - 20; y += 34) {
    items.push({
      d: cx + y,
      draw: () => {
        box(g, cx - 10, y, cx + 10, y + 12, 13, "#d2ac70", "#8f6a3e", "#a98250");
      },
    });
  }
  for (let y = S.y0 + 46; y < S.y1 - 30; y += 84) {
    for (const side of [-1, 1]) {
      items.push({
        d: cx + side * 60 + y,
        draw: () => {
          const base = P(cx + side * 62, y);
          const top = P(cx + side * 34, y);
          g.strokeStyle = "#5b3f26";
          g.lineWidth = 5.2;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(base[0], base[1]);
          g.lineTo(top[0], top[1] - 24);
          g.stroke();
          g.strokeStyle = "#a07a4c";
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(base[0] - 1, base[1] - 1);
          g.lineTo(top[0] - 1, top[1] - 25);
          g.stroke();
          g.lineCap = "butt";
          post(g, cx + side * 62, y, 7, 6, "#4f3a26", "#7a5c3c");
        },
      });
    }
  }
  // ворот (кабестан) у головы стапеля с тросом вниз по оси
  items.push({
    d: cx + S.y0 - 30,
    draw: () => {
      const [X, Y] = P(cx, S.y0 - 30);
      g.fillStyle = "rgba(20,30,40,0.25)";
      g.beginPath();
      g.ellipse(X + 2, Y + 1, 13, 5.4, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#6a4a2c";
      g.fillRect(X - 7, Y - 22, 14, 22);
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(X, Y - 22, 7, 22);
      g.strokeStyle = "#3a3d44";
      g.lineWidth = 1.5;
      for (const dy of [5, 16]) {
        g.beginPath();
        g.ellipse(X, Y - dy, 7, 2.6, 0, 0, Math.PI);
        g.stroke();
      }
      g.fillStyle = "#8a6a44";
      g.beginPath();
      g.ellipse(X, Y - 22, 7, 3, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#5b3f26";
      g.lineWidth = 2.6;
      g.lineCap = "round";
      for (const a of [0.4, 2.54]) {
        g.beginPath();
        g.moveTo(X, Y - 22);
        g.lineTo(X + Math.cos(a) * 20, Y - 22 + Math.sin(a) * 9);
        g.stroke();
      }
      g.lineCap = "butt";
      g.strokeStyle = "#cdb07a";
      g.lineWidth = 1.8;
      const [T0, T1] = [P(cx, S.y0 - 14), P(cx, S.y0 + 150)];
      g.beginPath();
      g.moveTo(X + 4, Y - 6);
      g.lineTo(T0[0], T0[1] - 9);
      g.lineTo(T1[0], T1[1] - 9);
      g.stroke();
    },
  });
}

/** Земля бухты. Тяжёлый рисунок один раз: берег, земляной бок со слоями, трава, песок, площадь, стапель, портовый декор, деревья, камыш. */
export function baySprite(seed: number, deco: BayDeco): Layer {
  const poly = bayCoast();
  const pts = smoothPts(poly.map(([x, y]) => P(x, y)));
  const R = TERRITORIES[BAY.territory].rect;
  const thick = 46;
  const pad = 70;
  const sxs = pts.map((p) => p[0]);
  const sys = pts.map((p) => p[1]);
  const minSx = Math.min(...sxs) - pad;
  const maxSx = Math.max(...sxs) + pad;
  const minSy = Math.min(...sys) - pad - 40;
  const maxSy = Math.max(...sys, P(R.x1, R.y1)[1], P(BAY.slip.x, BAY.slip.y1 + 70)[1]) + thick + pad;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((maxSx - minSx) * GS);
  cv.height = Math.ceil((maxSy - minSy) * GS);
  const g = cv.getContext("2d")!;
  g.scale(GS, GS);
  g.translate(-minSx, -minSy);
  const r = rng(seed ^ 0x0ba7c0de);
  const n = pts.length;
  g.lineJoin = "round";

  // ---- мелководье у берега (три мягкие полосы наружу) ----
  for (const [w, col] of [[78, "rgba(86,196,206,0.20)"], [48, "rgba(120,216,216,0.30)"], [22, "rgba(190,240,236,0.42)"]] as [number, string][]) {
    pathOf(g, pts);
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  }

  // ---- земляной бок: по передним рёбрам контура, со слоями почвы, камешками, корнями и травяной кромкой ----
  let area = 0;
  for (let i = 0; i < n; i++) area += pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1];
  const orient = Math.sign(area) || 1;
  const front = pts.map((a, i) => {
    const b = pts[(i + 1) % n];
    return -(b[0] - a[0]) * orient > 0.5;
  });
  const runs: Pt[][] = [];
  let start = front.findIndex((f) => !f);
  if (start < 0) start = 0;
  let cur: Pt[] = [];
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    if (front[i]) {
      if (!cur.length) cur.push(pts[i]);
      cur.push(pts[(i + 1) % n]);
    } else if (cur.length) {
      runs.push(cur);
      cur = [];
    }
  }
  if (cur.length) runs.push(cur);
  const TOP = "#8b6a45";
  const BOT = "#5d452c";
  for (const run of runs) {
    // вода у основания
    for (const [w, col] of [[9, "rgba(96,200,200,0.30)"], [4, "rgba(176,238,228,0.55)"]] as [number, string][]) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = "round";
      g.beginPath();
      run.forEach(([x, y], i) => (i ? g.lineTo(x, y + thick + 3) : g.moveTo(x, y + thick + 3)));
      g.stroke();
    }
    // грани: цвет по наклону ребра (левая светлее, правая темнее)
    for (let i = 0; i + 1 < run.length; i++) {
      const [a, b] = [run[i], run[i + 1]];
      const [l, rr] = a[0] < b[0] ? [a, b] : [b, a];
      const sl = (rr[1] - l[1]) / Math.max(0.5, rr[0] - l[0]);
      const d = clamp(0.5 - sl, 0, 1);
      const topC = mix(mix(TOP, "#ffffff", 0.1), "#000000", 0.17 * d);
      const botC = mix(mix(BOT, "#ffffff", 0.08), "#000000", 0.17 * d);
      const y0 = Math.min(a[1], b[1]);
      const grad = g.createLinearGradient(0, y0, 0, Math.max(a[1], b[1]) + thick);
      grad.addColorStop(0, topC);
      grad.addColorStop(1, botC);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0] + (b[0] >= a[0] ? 0.8 : -0.8), b[1]);
      g.lineTo(b[0] + (b[0] >= a[0] ? 0.8 : -0.8), b[1] + thick);
      g.lineTo(a[0], a[1] + thick);
      g.closePath();
      g.fill();
    }
    const at = (i: number, t: number, d: number): Pt => {
      const [a, b] = [run[i], run[Math.min(run.length - 1, i + 1)]];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + d * thick];
    };
    // слои почвы: две мягкие волнистые полосы вдоль всего участка
    for (const [d0, col, w] of [[0.4, "rgba(40,22,8,0.12)", 5], [0.68, "rgba(255,225,170,0.08)", 4]] as [number, string, number][]) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      const ph = r() * 6;
      run.forEach((p, i) => {
        const y = p[1] + (d0 + Math.sin(p[0] * 0.05 + ph) * 0.04) * thick;
        if (i) g.lineTo(p[0], y);
        else g.moveTo(p[0], y);
      });
      g.stroke();
    }
    // камешки и корни
    for (let i = 0; i + 1 < run.length; i++) {
      if (r() < 0.16) {
        const [x, y] = at(i, r(), 0.3 + r() * 0.55);
        const rx = 3 + r() * 2.6;
        g.fillStyle = r() < 0.5 ? "rgba(168,150,128,0.9)" : "rgba(122,106,90,0.9)";
        g.beginPath();
        g.ellipse(x, y, rx, rx * 0.62, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.28)";
        g.beginPath();
        g.ellipse(x - rx * 0.25, y - rx * 0.2, rx * 0.45, rx * 0.24, 0, 0, Math.PI * 2);
        g.fill();
      }
      if (r() < 0.05) {
        const [x, y] = at(i, r(), 0.1);
        const dx = (r() - 0.5) * 10;
        const h = 10 + r() * 9;
        g.strokeStyle = "rgba(70,44,22,0.75)";
        g.lineWidth = 1.7;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + dx * 0.2, y + h * 0.5, x + dx, y + h);
        g.moveTo(x + dx * 0.45, y + h * 0.55);
        g.lineTo(x + dx * 0.45 + (r() - 0.5) * 9, y + h * 0.9);
        g.stroke();
      }
    }
    // травяная кромка сверху грани: зелёный слой с зубцами травы
    g.fillStyle = "#6fb04c";
    g.beginPath();
    g.moveTo(run[0][0], run[0][1]);
    for (const p of run) g.lineTo(p[0], p[1]);
    for (let i = run.length - 1; i >= 0; i--) g.lineTo(run[i][0], run[i][1] + 5.5 * (0.7 + 0.5 * Math.abs(Math.sin(i * 1.7 + seed))));
    g.closePath();
    g.fill();
    // чёткая вертикаль на концах участков: без «клиньев»
    g.strokeStyle = "rgba(30,16,4,0.22)";
    g.lineWidth = 1.2;
    g.beginPath();
    for (const p of [run[0], run[run.length - 1]]) {
      g.moveTo(p[0], p[1]);
      g.lineTo(p[0], p[1] + thick);
    }
    g.stroke();
  }

  // ---- верх: трава ----
  const grass = g.createLinearGradient(0, minSy, 0, maxSy - thick);
  grass.addColorStop(0, "#93d46f");
  grass.addColorStop(1, "#62b45a");
  pathOf(g, pts);
  g.fillStyle = grass;
  g.fill();

  g.save();
  pathOf(g, pts);
  g.clip();
  const cell = 100;
  for (let ix = 0; ix < Math.ceil((R.x1 - R.x0) / cell); ix++) {
    for (let iy = 0; iy < Math.ceil((R.y1 - R.y0) / cell); iy++) {
      if ((ix + iy) % 2) continue;
      rectWorld(g, R.x0 + ix * cell, R.y0 + iy * cell, R.x0 + (ix + 1) * cell, R.y0 + (iy + 1) * cell);
      g.fillStyle = "rgba(255,255,255,0.05)";
      g.fill();
    }
  }
  for (let i = 0; i < 34; i++) {
    const [x, y] = P(R.x0 + r() * (R.x1 - R.x0), R.y0 + r() * (R.y1 - R.y0));
    const rad = 90 + r() * 150;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, r() < 0.5 ? "rgba(40,120,70,0.16)" : "rgba(226,255,170,0.18)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, y, rad, rad * 0.5, 0, 0, Math.PI * 2);
    g.fill();
  }

  // ---- песок: плавный переход трава - песок - мокрый песок - вода (ширина слоёв растёт к берегу) ----
  const beach: [number, string][] = [
    [170, "rgba(208,222,132,0.10)"],
    [138, "rgba(218,220,140,0.16)"],
    [110, "rgba(226,218,146,0.26)"],
    [86, "rgba(230,214,150,0.42)"],
    [62, "rgba(232,216,160,0.62)"],
    [42, "#ecd9a6"],
    [24, "#e0c88e"],
    [12, "#c9ae78"],
  ];
  for (const [w, col] of beach) {
    pathOf(g, pts);
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  }
  // мокрая полоса у воды
  pathOf(g, pts);
  g.lineWidth = 7;
  g.strokeStyle = "rgba(120,98,66,0.38)";
  g.stroke();
  // песчинки, ракушки и водоросли у кромки
  for (let i = 0; i < n; i += 1) {
    if (r() > 0.55) continue;
    const [x, y] = pts[i];
    const k = r() * 30;
    // сдвиг внутрь: к центру территории
    const [cx0, cy0] = P((R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2);
    const dx = cx0 - x;
    const dy = cy0 - y;
    const len = Math.hypot(dx, dy) || 1;
    const px = x + (dx / len) * k;
    const py = y + (dy / len) * k * 0.6;
    g.fillStyle = r() < 0.5 ? "rgba(150,122,80,0.35)" : "rgba(255,248,220,0.45)";
    g.beginPath();
    g.arc(px, py, 0.9 + r() * 1.1, 0, Math.PI * 2);
    g.fill();
    if (r() < 0.07) {
      g.fillStyle = "#f4e8d8";
      g.beginPath();
      g.ellipse(px, py, 3, 2, 0.4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(160,120,90,0.7)";
      g.lineWidth = 0.7;
      g.beginPath();
      g.ellipse(px, py, 3, 2, 0.4, 0, Math.PI * 2);
      g.stroke();
    }
  }

  // ---- утоптанная земля: площадки верфи и склада, дороги ----
  const yard = SITES[SHIPYARD_SITE];
  const store = SITES[SHIPSTORE_SITE];
  const dirt = (x: number, y: number, rx: number, ry: number, a = 0.9) => {
    const [px, py] = P(x, y);
    const gr = g.createRadialGradient(px, py, 8, px, py, Math.max(rx, ry) * ISO_X * 1.6);
    gr.addColorStop(0, `rgba(205,176,128,${a})`);
    gr.addColorStop(0.65, `rgba(198,168,120,${a * 0.75})`);
    gr.addColorStop(1, "rgba(198,168,120,0)");
    g.save();
    ellipseWorld(g, x, y, rx, ry);
    g.clip();
    g.fillStyle = gr;
    g.fillRect(px - 800, py - 800, 1600, 1600);
    g.restore();
  };
  dirt(yard.x + 70, yard.y + 20, 330, 250);
  dirt(store.x, store.y + 40, 190, 150);
  for (const road of BAY_ROADS) {
    roadWorld(g, road as Pt[], 46, "rgba(150,118,76,0.5)");
    roadWorld(g, road as Pt[], 34, "rgba(214,188,140,0.95)");
    roadWorld(g, road as Pt[], 12, "rgba(232,210,166,0.7)");
  }

  // ---- площадь посадки с компасом ----
  const m = BAY.muster;
  ellipseWorld(g, m.x, m.y, m.r * 0.98, m.r * 0.98, 64);
  const sg = g.createRadialGradient(...P(m.x, m.y), 6, ...P(m.x, m.y), m.r * ISO_X * 1.4);
  sg.addColorStop(0, "#cfc8b6");
  sg.addColorStop(1, "#a9a290");
  g.fillStyle = sg;
  g.fill();
  g.save();
  ellipseWorld(g, m.x, m.y, m.r * 0.98, m.r * 0.98, 64);
  g.clip();
  g.strokeStyle = "rgba(70,66,56,0.28)";
  g.lineWidth = 1.2;
  for (let k = 1; k <= 5; k++) {
    ellipseWorld(g, m.x, m.y, (m.r * k) / 5.4, (m.r * k) / 5.4, 56);
    g.stroke();
  }
  for (let a = 0; a < 16; a++) {
    const t = (a / 16) * Math.PI * 2;
    g.beginPath();
    g.moveTo(...P(m.x + Math.cos(t) * m.r * 0.2, m.y + Math.sin(t) * m.r * 0.2));
    g.lineTo(...P(m.x + Math.cos(t) * m.r, m.y + Math.sin(t) * m.r));
    g.stroke();
  }
  for (let i = 0; i < 70; i++) {
    const t = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * m.r;
    const [x, y] = P(m.x + Math.cos(t) * d, m.y + Math.sin(t) * d);
    g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.16)" : "rgba(60,56,48,0.12)";
    g.beginPath();
    g.ellipse(x, y, 4 + r() * 5, 2 + r() * 2.4, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  ellipseWorld(g, m.x, m.y, m.r * 0.98, m.r * 0.98, 64);
  g.lineWidth = 4;
  g.strokeStyle = "rgba(255,248,226,0.55)";
  g.stroke();
  const [cx0, cy0] = P(m.x, m.y);
  g.fillStyle = "rgba(60,84,110,0.5)";
  for (let k = 0; k < 4; k++) {
    const t = (k * Math.PI) / 2;
    const tip = P(m.x + Math.cos(t) * 46, m.y + Math.sin(t) * 46);
    const l = P(m.x + Math.cos(t + 0.35) * 12, m.y + Math.sin(t + 0.35) * 12);
    const rr = P(m.x + Math.cos(t - 0.35) * 12, m.y + Math.sin(t - 0.35) * 12);
    g.beginPath();
    g.moveTo(...tip);
    g.lineTo(...l);
    g.lineTo(cx0, cy0);
    g.lineTo(...rr);
    g.closePath();
    g.fill();
  }

  // ---- травинки и цветы ----
  for (let i = 0; i < 520; i++) {
    const [x, y] = P(R.x0 + r() * (R.x1 - R.x0), R.y0 + r() * (R.y1 - R.y0));
    g.strokeStyle = r() < 0.5 ? "rgba(40,120,50,0.4)" : "rgba(210,250,150,0.42)";
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 5, y - 5 - r() * 5);
    g.moveTo(x + 3, y);
    g.lineTo(x + 3 + (r() - 0.5) * 5, y - 4 - r() * 4);
    g.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const [x, y] = P(R.x0 + r() * (R.x1 - R.x0), R.y0 + r() * (R.y1 - R.y0));
    g.fillStyle = ["#fff3b0", "#ffd0e0", "#ffffff", "#bfe0ff"][Math.floor(r() * 4)];
    g.beginPath();
    g.arc(x, y, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // кромка суши
  pathOf(g, pts);
  g.lineWidth = 2.2;
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.stroke();
  // статичная пена: пунктир по задним участкам берега и у основания земляного бока по передним
  g.save();
  g.setLineDash([16, 13]);
  g.lineWidth = 2.2;
  g.strokeStyle = "rgba(232,250,246,0.55)";
  g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const [a, b] = [pts[i], pts[(i + 1) % n]];
    const dy = front[i] ? thick + 4 : -2;
    if (i % 1 === 0) {
      if (i === 0 || front[i] !== front[i - 1]) {
        g.stroke();
        g.beginPath();
        g.moveTo(a[0], a[1] + dy);
      }
      g.lineTo(b[0], b[1] + dy);
    }
  }
  g.stroke();
  g.restore();

  // ---- предметы по глубине: стапель, верфь-декор, деревья, кусты, камни ----
  const items: { d: number; draw: () => void }[] = [];
  slipway(g, items);
  stationProps(g, items);

  const exclude = (x: number, y: number) => {
    if (x > 20 && x < 290 && y < 2010) return true; // мост и подход
    if (Math.hypot(x - BAY.muster.x, y - BAY.muster.y) < BAY.muster.r + 20) return true;
    if (Math.abs(x - BAY.pier.x) < 90 && y > 2400) return true;
    if (Math.abs(x - BAY.slip.x) < BAY.slip.half + 80 && y > BAY.slip.y1 - 120) return true;
    return false;
  };
  const place = (x: number, y: number, minD: number) => {
    const info = polyInfo(poly, x, y);
    return info.inside && info.d >= minD && !exclude(x, y);
  };
  const clusters: Pt[] = [];
  for (const x of [-640, -330, 296]) clusters.push([x, R.y0 + 88]);
  for (const y of [2020, 2440]) clusters.push([R.x1 - 90, y]);
  for (const y of [1880, 2330]) clusters.push([R.x0 + 90, y]);
  for (const x of [-690, 60, 250]) clusters.push([x, R.y1 - 92]);
  for (const [cx, cy] of clusters) {
    const count = 1 + Math.floor(r() * 2);
    for (let k = 0; k < count; k++) {
      const x = cx + (r() - 0.5) * 70;
      const y = cy + (r() - 0.5) * 40;
      if (!place(x, y, 24)) continue;
      const v = Math.floor(r() * 3);
      items.push({ d: x + y, draw: () => drawImg(g, deco.tree(v), ...P(x, y)) });
    }
    const bushes = 1 + Math.floor(r() * 2);
    for (let k = 0; k < bushes; k++) {
      const x = cx + (r() - 0.5) * 90;
      const y = cy + (r() - 0.5) * 50;
      if (!place(x, y, 16)) continue;
      const v = Math.floor(r() * 3);
      items.push({ d: x + y, draw: () => drawImg(g, deco.bush(v), ...P(x, y)) });
    }
  }
  // камни у воды
  for (let i = 0; i < 9; i++) {
    const [wx, wy] = poly[Math.floor(r() * poly.length)];
    const info = (x: number, y: number) => polyInfo(poly, x, y);
    // шаг внутрь суши
    const cxm = (R.x0 + R.x1) / 2;
    const cym = (R.y0 + R.y1) / 2;
    const L = Math.hypot(cxm - wx, cym - wy) || 1;
    const x = wx + ((cxm - wx) / L) * (10 + r() * 24);
    const y = wy + ((cym - wy) / L) * (10 + r() * 24);
    if (!info(x, y).inside || exclude(x, y)) continue;
    const v = Math.floor(r() * 2);
    items.push({ d: x + y, draw: () => drawImg(g, deco.rock(v), ...P(x, y)) });
  }
  items.sort((a, b) => a.d - b.d);
  for (const it of items) it.draw();

  // ---- камыш и камни в воде у берега ----
  for (let i = 0; i < n; i += 1) {
    if (r() > 0.075) continue;
    const [sx, sy] = pts[i];
    const wx = (sx / ISO_X + sy / ISO_Y) / 2;
    const wy = (sy / ISO_Y - sx / ISO_X) / 2;
    if (Math.abs(wx - BAY.pier.x) < 90 && wy > R.y1 - 150) continue;
    if (Math.abs(wx - BAY.slip.x) < BAY.slip.half + 40 && wy > R.y1 - 120) continue;
    const y = sy + (front[i] ? thick + 2 : -1);
    const x = sx;
    if (r() < 0.62) {
      for (let k = 0; k < 6; k++) {
        const bx = x + (k - 2.5) * 3.2 + (r() - 0.5) * 3;
        const h = 12 + r() * 12;
        g.strokeStyle = r() < 0.5 ? "#6d8f42" : "#86a64c";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(bx, y + 2);
        g.quadraticCurveTo(bx + (r() - 0.5) * 6, y - h * 0.6, bx + (r() - 0.5) * 9, y - h);
        g.stroke();
        if (k % 2 === 0) {
          g.fillStyle = "#7a5230";
          g.beginPath();
          g.ellipse(bx + (r() - 0.5) * 2, y - h, 1.5, 3.4, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    } else {
      const rr = 3.6 + r() * 4.4;
      g.fillStyle = "rgba(30,50,60,0.25)";
      g.beginPath();
      g.ellipse(x + 1, y + 3, rr * 1.2, rr * 0.5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = r() < 0.5 ? "#a09a8e" : "#7f7b72";
      g.beginPath();
      g.ellipse(x, y, rr, rr * 0.68, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.3)";
      g.beginPath();
      g.ellipse(x - rr * 0.3, y - rr * 0.25, rr * 0.45, rr * 0.22, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  return { cv, sx0: minSx, sy0: minSy, k: 1 / GS };
}

/* ------------------------------------------------------------------ большой причал: декор */

/** Фонарные столбы на большом причале (мировые координаты основания, высота света): ночью рендер вешает на них свечение. */
export const BAY_PIER_LAMPS: readonly { x: number; y: number; h: number }[] = (() => {
  const out: { x: number; y: number; h: number }[] = [];
  for (const y of [2500, 2630, 2770]) for (const side of [-1, 1]) out.push({ x: BAY.pier.x + side * 36, y, h: 40 });
  return out;
})();

function layerFor(minX: number, minY: number, maxX: number, maxY: number, up: number, down: number, draw: (g: G) => void, scale = GS): Layer {
  const corners = [P(minX, minY), P(maxX, minY), P(maxX, maxY), P(minX, maxY)];
  const sx0 = Math.min(...corners.map((c) => c[0])) - 20;
  const sx1 = Math.max(...corners.map((c) => c[0])) + 20;
  const sy0 = Math.min(...corners.map((c) => c[1])) - up;
  const sy1 = Math.max(...corners.map((c) => c[1])) + down;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((sx1 - sx0) * scale);
  cv.height = Math.ceil((sy1 - sy0) * scale);
  const g = cv.getContext("2d")!;
  g.scale(scale, scale);
  g.translate(-sx0, -sy0);
  draw(g);
  return { cv, sx0, sy0, k: 1 / scale };
}

/** Швартовые тумбы, канаты, грузы и фонари на настиле большого причала. Бортики настила (|dx| 33..40) вне проходимой полосы (walkHalf 30). */
export function bayPierDecor(seed: number): Layer {
  const { x, y0, y1 } = BAY.pier;
  const r = rng(seed ^ 0x51d37a);
  return layerFor(x - 60, y0, x + 60, y1 + 10, 90, 30, (g) => {
    const items: { d: number; draw: () => void }[] = [];
    // швартовые тумбы по обоим бортам
    for (let y = 2490; y < y1 - 10; y += 66) {
      for (const side of [-1, 1]) {
        const px = x + side * 34;
        items.push({
          d: px + y,
          draw: () => {
            const [X, Y] = P(px, y);
            g.fillStyle = "rgba(20,30,40,0.3)";
            g.beginPath();
            g.ellipse(X + 1.5, Y + 1, 6, 2.6, 0, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = "#3d3a38";
            g.fillRect(X - 3.4, Y - 11, 6.8, 11);
            g.fillStyle = "rgba(255,255,255,0.12)";
            g.fillRect(X - 3.4, Y - 11, 2.2, 11);
            g.fillStyle = "#58534f";
            g.beginPath();
            g.ellipse(X, Y - 11, 6, 2.8, 0, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = "#6e6862";
            g.beginPath();
            g.ellipse(X, Y - 11.6, 3.4, 1.4, 0, 0, Math.PI * 2);
            g.fill();
          },
        });
      }
    }
    // провисшие швартовы между тумбами (на каждом втором пролёте)
    for (const side of [-1, 1]) {
      for (let y = 2490; y < y1 - 80; y += 132) {
        const [a, b] = [P(x + side * 34, y), P(x + side * 34, y + 66)];
        items.push({
          d: x + side * 34 + y + 33,
          draw: () => {
            g.strokeStyle = "#cdb07a";
            g.lineWidth = 1.7;
            g.beginPath();
            g.moveTo(a[0], a[1] - 9);
            g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1, b[0], b[1] - 9);
            g.stroke();
            g.strokeStyle = "rgba(90,60,30,0.5)";
            g.lineWidth = 0.7;
            g.beginPath();
            g.moveTo(a[0], a[1] - 8.2);
            g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0], b[1] - 8.2);
            g.stroke();
          },
        });
      }
    }
    // бухты каната и грузы: ящики, бочки, мешки (только вдоль бортов)
    const cargo: [number, number, string][] = [
      [-34, 2560, "crate"], [-35, 2575, "crate2"], [34, 2600, "barrel"], [36, 2615, "barrel"], [-34, 2690, "sacks"], [35, 2705, "coil"], [-36, 2745, "barrel"], [35, 2755, "crate"], [-34, 2600, "coil"],
    ];
    for (const [dx, y, kind] of cargo) {
      const px = x + dx;
      items.push({
        d: px + y,
        draw: () => {
          const [X, Y] = P(px, y);
          if (kind === "crate" || kind === "crate2") {
            box(g, px - 8, y - 6, px + 8, y + 6, kind === "crate" ? 13 : 9, "#cf9f68", "#8f6a3e", "#a87d4a");
            g.strokeStyle = "rgba(60,36,16,0.5)";
            g.lineWidth = 0.9;
            g.strokeRect(X - 6, Y - 12, 12, 7);
          } else if (kind === "barrel") {
            g.fillStyle = "#8a6038";
            g.fillRect(X - 6, Y - 14, 12, 14);
            g.fillStyle = "rgba(0,0,0,0.2)";
            g.fillRect(X, Y - 14, 6, 14);
            g.fillStyle = "#a47448";
            g.beginPath();
            g.ellipse(X, Y - 14, 6, 2.7, 0, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = "#2f3239";
            g.lineWidth = 1.3;
            for (const d of [4, 10]) {
              g.beginPath();
              g.moveTo(X - 6, Y - d);
              g.lineTo(X + 6, Y - d);
              g.stroke();
            }
          } else if (kind === "sacks") {
            for (const [ox, oy, c] of [[-6, 0, "#d9c79a"], [5, 2, "#cdb98a"], [-1, -6, "#e0cfa2"]] as [number, number, string][]) {
              g.fillStyle = c;
              g.beginPath();
              g.ellipse(X + ox, Y + oy - 5, 6.4, 5.2, 0, 0, Math.PI * 2);
              g.fill();
              g.strokeStyle = "rgba(100,80,40,0.4)";
              g.lineWidth = 0.8;
              g.stroke();
            }
          } else {
            g.strokeStyle = "#c9aa72";
            g.lineWidth = 1.8;
            for (let i = 0; i < 4; i++) {
              g.beginPath();
              g.ellipse(X, Y - 2 - i * 2, 8.5, 3.8, 0, 0, Math.PI * 2);
              g.stroke();
            }
            g.strokeStyle = "rgba(60,40,20,0.35)";
            g.lineWidth = 0.8;
            g.beginPath();
            g.ellipse(X, Y - 1, 8.5, 3.8, 0, 0, Math.PI);
            g.stroke();
          }
        },
      });
    }
    // фонарные столбы
    for (const lamp of BAY_PIER_LAMPS) {
      items.push({
        d: lamp.x + lamp.y,
        draw: () => {
          post(g, lamp.x, lamp.y, lamp.h, 3.4, "#4b3626", "#6a4a2c");
          const [X, Y] = P(lamp.x, lamp.y);
          const side = lamp.x < x ? 1 : -1;
          g.strokeStyle = "#3a2c1c";
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(X, Y - lamp.h + 1);
          g.lineTo(X + side * 7, Y - lamp.h + 1);
          g.stroke();
          g.fillStyle = "#3a2c1c";
          g.fillRect(X + side * 7 - 3.4, Y - lamp.h + 1, 6.8, 1.6);
          g.fillStyle = "#ffd979";
          g.fillRect(X + side * 7 - 2.4, Y - lamp.h + 2.6, 4.8, 6);
          g.fillStyle = "#3a2c1c";
          g.fillRect(X + side * 7 - 3.4, Y - lamp.h + 8.6, 6.8, 1.4);
          void r;
        },
      });
    }
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.draw();
  });
}

/* ------------------------------------------------------------------ силуэт будущего корабля (оценка масштаба) */

/** Размеры будущего большого корабля у причала (мировые единицы): длина вдоль причала, полуширина, борт над водой. */
export const SHIP_GHOST = { cx: BAY.pier.x - 122, y0: 2630, len: 340, half: 58, side: 34 } as const;

/** Полупрозрачный силуэт: корпус, палуба, надстройка, мачты со свёрнутыми парусами. Рисуется только по запросу (оценка масштаба до P3). */
export function shipGhostLayer(): Layer {
  const { cx, y0, len, half, side } = SHIP_GHOST;
  return layerFor(cx - half - 10, y0 - 10, cx + half + 10, y0 + len + 30, 190, 40, (g) => {
    const b = (s: number) => half * (s < 0.22 ? 0.86 + 0.14 * (s / 0.22) : Math.pow(Math.max(0, 1 - Math.pow((s - 0.22) / 0.78, 2.2)), 0.55));
    const h = (s: number) => side + 9 * s;
    const N = 28;
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      left.push([cx - b(s), y0 + s * len]);
      right.push([cx + b(s), y0 + s * len]);
    }
    const loop = [...left, ...right.slice().reverse()];
    g.globalAlpha = 0.78;
    // тень на воде
    g.fillStyle = "rgba(10,40,70,0.28)";
    g.beginPath();
    loop.forEach(([x, y], i) => {
      const [X, Y] = P(x + 8, y + 8);
      if (i) g.lineTo(X, Y);
      else g.moveTo(X, Y);
    });
    g.closePath();
    g.fill();
    // борта: видимы грани с нормалью, смотрящей вниз по экрану (восточный борт и нос)
    const wl = (p: Pt, s: number): [Pt, Pt] => [P(p[0], p[1]), (() => { const [X, Y] = P(p[0], p[1]); return [X, Y - h(s)] as Pt; })()];
    const hullSide = (a: Pt, sa: number, bb: Pt, sb: number, col: string) => {
      const [a0, a1] = wl(a, sa);
      const [b0, b1] = wl(bb, sb);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(...a0);
      g.lineTo(...b0);
      g.lineTo(...b1);
      g.lineTo(...a1);
      g.closePath();
      g.fill();
    };
    for (let i = 0; i < N; i++) {
      const s0 = i / N;
      const s1 = (i + 1) / N;
      hullSide(right[i], s0, right[i + 1], s1, i % 2 ? "#7b5836" : "#85613c");
      // левый борт виден у носа, где он поворачивает на юг
      const dx = left[i + 1][0] - left[i][0];
      const dy = left[i + 1][1] - left[i][1];
      if (dy - dx > 0 && dx > 0.5) hullSide(left[i], s0, left[i + 1], s1, "#946c44");
    }
    // ватерлиния
    g.strokeStyle = "rgba(240,252,255,0.7)";
    g.lineWidth = 2.4;
    g.beginPath();
    right.forEach(([x, y], i) => {
      const [X, Y] = P(x, y);
      if (i) g.lineTo(X, Y);
      else g.moveTo(X, Y);
    });
    g.stroke();
    // палуба
    g.fillStyle = "#d3ac74";
    g.beginPath();
    loop.forEach(([x, y], i) => {
      const s = clamp((y - y0) / len, 0, 1);
      const [X, Y] = P(x, y);
      if (i) g.lineTo(X, Y - h(s));
      else g.moveTo(X, Y - h(s));
    });
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(110,76,40,0.5)";
    g.lineWidth = 0.9;
    for (let k = -4; k <= 4; k++) {
      g.beginPath();
      for (let i = 0; i <= N; i++) {
        const s = i / N;
        const [X, Y] = P(cx + (k / 4.6) * b(s), y0 + s * len);
        if (i) g.lineTo(X, Y - h(s));
        else g.moveTo(X, Y - h(s));
      }
      g.stroke();
    }
    // планширь
    g.strokeStyle = "#4b3322";
    g.lineWidth = 3;
    g.beginPath();
    loop.forEach(([x, y], i) => {
      const s = clamp((y - y0) / len, 0, 1);
      const [X, Y] = P(x, y);
      if (i) g.lineTo(X, Y - h(s));
      else g.moveTo(X, Y - h(s));
    });
    g.closePath();
    g.stroke();
    // кормовая надстройка
    const hs = h(0.1);
    const upX = (x: number, y: number, z: number): Pt => {
      const [X, Y] = P(x, y);
      return [X, Y - hs - z];
    };
    const [bx0, by0, bx1, by1, bh] = [cx - 36, y0 + 16, cx + 36, y0 + 82, 30];
    const poly = (pts: Pt[], col: string) => {
      g.fillStyle = col;
      g.beginPath();
      pts.forEach(([X, Y], i) => (i ? g.lineTo(X, Y) : g.moveTo(X, Y)));
      g.closePath();
      g.fill();
    };
    poly([upX(bx0, by1, 0), upX(bx1, by1, 0), upX(bx1, by1, bh), upX(bx0, by1, bh)], "#a98250");
    poly([upX(bx1, by0, 0), upX(bx1, by1, 0), upX(bx1, by1, bh), upX(bx1, by0, bh)], "#876338");
    poly([upX(bx0, by0, bh), upX(bx1, by0, bh), upX(bx1, by1, bh), upX(bx0, by1, bh)], "#c99a62");
    // мачты и свёрнутые паруса
    for (const [s, mh, yard] of [[0.36, 150, 84], [0.64, 128, 72]] as [number, number, number][]) {
      const my = y0 + s * len;
      const [X, Y] = P(cx, my);
      const base = Y - h(s);
      g.strokeStyle = "#4b3322";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(X, base);
      g.lineTo(X, base - mh);
      g.stroke();
      // рея вдоль оси x и свёрнутый парус
      const [a, c] = [P(cx - yard / 2, my), P(cx + yard / 2, my)];
      g.strokeStyle = "#5b3f26";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(a[0], a[1] - h(s) - mh * 0.78);
      g.lineTo(c[0], c[1] - h(s) - mh * 0.78);
      g.stroke();
      g.fillStyle = "#efe7cf";
      g.beginPath();
      g.ellipse((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - h(s) - mh * 0.78 + 4, yard * 0.42, 4.2, -0.46, 0, Math.PI * 2);
      g.fill();
      // ванты к бортам
      g.strokeStyle = "rgba(60,40,20,0.55)";
      g.lineWidth = 0.9;
      for (const sd of [-1, 1]) {
        const e = P(cx + sd * b(s) * 0.9, my);
        g.beginPath();
        g.moveTo(X, base - mh * 0.8);
        g.lineTo(e[0], e[1] - h(s));
        g.stroke();
      }
    }
    // бушприт и якорь
    const [bs0, bs1] = [P(cx, y0 + len - 6), P(cx, y0 + len + 34)];
    g.strokeStyle = "#4b3322";
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(bs0[0], bs0[1] - h(1) + 2);
    g.lineTo(bs1[0], bs1[1] - h(1) - 10);
    g.stroke();
    g.globalAlpha = 1;
  });
}
