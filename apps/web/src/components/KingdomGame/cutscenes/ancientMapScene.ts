/**
 * Бессловесная катсцена «Древняя карта» перед диалогом финала подглавы 30: корона поднимается над алтарём, из её основания выходит тонкий лист,
 * на нём проступают наши берега, за ними - пустыня, льды и морские пути. Только рисунок: состояние игры не читает и не меняет.
 */
import { clamp01, glow, mix, smooth, TAU } from "../tutorial/intro/cinematic/iso";
import { glyphPath } from "../kingdomAncient";
import { TERRITORIES } from "../kingdomMap";

/** Длина катсцены, секунды: после неё кадр замирает и ждёт кнопку. */
export const MAP_SCENE_S = 15;

const AMBER = "255,196,96";
const CYAN = "110,235,225";

/** Случайность, зависящая только от номера: кадр не «дрожит». */
const hash = (i: number) => {
  const v = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  return v - Math.floor(v);
};

export function drawAncientMapScene(c: CanvasRenderingContext2D, w: number, h: number, t: number, calm: number) {
  const u = Math.min(w / 720, h / 560);
  hall(c, w, h, u, t, calm);

  const rise = smooth(0.8, 4, t);
  const cx = w / 2;
  const crownY = mix(h * 0.56, h * 0.3, rise) + Math.sin(t * 1.6) * 5 * u * calm;
  const open = smooth(6, 8.2, t);
  // пока лист разворачивается, корона уходит вверх и уменьшается
  const y = mix(crownY, h * 0.11, open);
  const k = u * mix(1, 0.55, open);

  beam(c, cx, h, y, u, rise * (1 - open * 0.6), t);
  altar(c, cx, h * 0.66, u, 1 - open);

  // тонкий лист выходит из основания короны
  const slip = smooth(4.2, 6, t);
  if (slip > 0) {
    const sw = mix(44 * u, Math.min(w * 0.9, 620 * u), open);
    const sh = mix(12 * u, Math.min(h * 0.62, 380 * u), open);
    const sy = mix(y + 20 * k + slip * 52 * u, h * 0.54, open);
    sheet(c, cx, sy, sw, sh, u, t, slip);
  }
  crown(c, cx, y, k, t, smooth(3, 4.4, t));

  motes(c, w, h, u, t, calm);
  if (t < 1) {
    c.fillStyle = `rgba(3,10,12,${1 - smooth(0, 1, t)})`;
    c.fillRect(0, 0, w, h);
  }
}

/** Зал Стража: каменная кладка, колонны с рунами, пол. */
function hall(c: CanvasRenderingContext2D, w: number, h: number, u: number, t: number, calm: number) {
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#07151a");
  bg.addColorStop(0.62, "#12292d");
  bg.addColorStop(1, "#0a1416");
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "rgba(150,190,180,0.07)";
  c.lineWidth = 1;
  const bh = 34 * u;
  for (let row = 0, y = 0; y < h * 0.7; row++, y += bh) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    for (let x = (row % 2) * bh; x < w; x += bh * 2) {
      c.moveTo(x, y);
      c.lineTo(x, y + bh);
    }
    c.stroke();
  }
  c.fillStyle = "#16302f";
  c.fillRect(0, h * 0.7, w, h * 0.3);
  c.strokeStyle = "rgba(150,190,180,0.12)";
  for (let i = -8; i <= 8; i++) {
    c.beginPath();
    c.moveTo(w / 2 + i * 60 * u, h * 0.7);
    c.lineTo(w / 2 + i * 170 * u, h);
    c.stroke();
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const x = w / 2 + side * (250 + i * 130) * u;
      const cw = (46 - i * 8) * u;
      c.fillStyle = i ? "#1d3736" : "#2b4a47";
      c.fillRect(x - cw / 2, 0, cw, h * (0.74 - i * 0.03));
      c.fillStyle = "rgba(0,0,0,0.25)";
      c.fillRect(x + (side > 0 ? -cw / 2 : cw / 6), 0, cw / 3, h * (0.74 - i * 0.03));
      // руны загораются снизу вверх
      for (let r = 0; r < 4; r++) {
        const on = smooth(1 + r * 0.5 + i * 0.3, 2 + r * 0.5 + i * 0.3, t);
        c.save();
        c.translate(x, h * (0.6 - r * 0.13));
        c.strokeStyle = `rgba(${CYAN},${0.15 + on * (0.55 + 0.2 * Math.sin(t * 2 + r) * calm)})`;
        c.lineWidth = 1.6 * u;
        glyphPath(c, (r + i) % 5, 10 * u);
        c.stroke();
        c.restore();
      }
    }
  }
}

function altar(c: CanvasRenderingContext2D, x: number, y: number, u: number, alpha: number) {
  if (alpha <= 0) return;
  c.save();
  c.globalAlpha = alpha;
  for (const [hw, top, ht, col] of [[110, 52, 26, "#42605c"], [84, 20, 34, "#557570"], [96, 8, 14, "#c9b487"]] as const) {
    c.fillStyle = col;
    c.fillRect(x - hw * u, y + top * u, hw * 2 * u, ht * u);
    c.fillStyle = "rgba(255,255,255,0.14)";
    c.fillRect(x - hw * u, y + top * u, hw * 2 * u, 4 * u);
  }
  c.restore();
}

function beam(c: CanvasRenderingContext2D, x: number, h: number, y: number, u: number, k: number, t: number) {
  if (k <= 0) return;
  const g = c.createLinearGradient(0, h * 0.68, 0, 0);
  g.addColorStop(0, `rgba(${AMBER},${0.42 * k})`);
  g.addColorStop(1, `rgba(${CYAN},0)`);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - 60 * u, h * 0.68);
  c.lineTo(x + 60 * u, h * 0.68);
  c.lineTo(x + 24 * u, 0);
  c.lineTo(x - 24 * u, 0);
  c.closePath();
  c.fill();
  glow(c, x, y, 150 * u * (1 + 0.06 * Math.sin(t * 2.4)), AMBER, 0.38 * k);
}

function crown(c: CanvasRenderingContext2D, x: number, y: number, k: number, t: number, slot: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.beginPath();
  c.moveTo(-52, 22);
  c.lineTo(-60, -30);
  c.lineTo(-30, -6);
  c.lineTo(-15, -44);
  c.lineTo(0, -10);
  c.lineTo(15, -44);
  c.lineTo(30, -6);
  c.lineTo(60, -30);
  c.lineTo(52, 22);
  c.closePath();
  const g = c.createLinearGradient(-50, -40, 40, 30);
  g.addColorStop(0, "#fff0b0");
  g.addColorStop(0.5, "#e6b94a");
  g.addColorStop(1, "#9c7022");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "#5e4213";
  c.lineWidth = 2.5;
  c.stroke();
  // основание с тайником
  c.fillStyle = "#b98a2c";
  c.fillRect(-55, 16, 110, 16);
  c.strokeRect(-55, 16, 110, 16);
  if (slot > 0) {
    c.fillStyle = `rgba(255,248,214,${slot})`;
    c.fillRect(-24, 29, 48, 4);
  }
  const gems: [number, number, string][] = [[-60, -30, "#7fe6ff"], [-15, -44, "#ff8f78"], [15, -44, "#ff8f78"], [60, -30, "#7fe6ff"], [0, 2, "#8ff0b0"]];
  for (const [gx, gy, col] of gems) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(gx, gy, 6, 0, TAU);
    c.fill();
    c.stroke();
  }
  const spark = (t * 0.5) % 1;
  glow(c, -55 + spark * 110, 10, 16, "255,255,240", 0.6 * Math.sin(spark * Math.PI));
  c.restore();
}

/** Лист карты: координаты внутри - доли от половины ширины и высоты (-1..1). */
function sheet(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, u: number, t: number, alpha: number) {
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y);
  glow(c, 0, 0, w * 0.75, AMBER, 0.16);
  c.beginPath();
  const edge = 18;
  for (let i = 0; i <= edge * 4; i++) {
    const side = Math.floor(i / edge) % 4;
    const f = (i % edge) / edge;
    const j = (hash(i) - 0.5) * 5 * u;
    const px = side === 0 ? mix(-w / 2, w / 2, f) : side === 1 ? w / 2 + j : side === 2 ? mix(w / 2, -w / 2, f) : -w / 2 + j;
    const py = side === 0 ? -h / 2 + j : side === 1 ? mix(-h / 2, h / 2, f) : side === 2 ? h / 2 + j : mix(h / 2, -h / 2, f);
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.closePath();
  const g = c.createRadialGradient(0, 0, h * 0.1, 0, 0, w * 0.62);
  g.addColorStop(0, "#f1e0b4");
  g.addColorStop(1, "#b79a63");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "#7a5f34";
  c.lineWidth = 2 * u;
  c.stroke();
  c.clip();

  const P = (mx: number, my: number): [number, number] => [(mx * w) / 2, (my * h) / 2];
  const s = Math.min(w / 620, h / 380);
  homeCoast(c, P, s, smooth(8, 10.2, t));
  routes(c, P, s, smooth(10, 13.5, t), t);
  places(c, P, s, t);
  c.restore();
}

type Proj = (x: number, y: number) => [number, number];

/** Наши берега: настоящие очертания островов королевства, в левой части листа. Сначала линия, потом заливка. */
function homeCoast(c: CanvasRenderingContext2D, P: Proj, s: number, k: number) {
  if (k <= 0) return;
  const lands = TERRITORIES.filter((tr) => tr.chapter <= 29).map((tr) => tr.rect);
  const x0 = Math.min(...lands.map((r) => r.x0));
  const x1 = Math.max(...lands.map((r) => r.x1));
  const y0 = Math.min(...lands.map((r) => r.y0));
  const y1 = Math.max(...lands.map((r) => r.y1));
  const fit = (gx: number, gy: number) => P(-0.9 + ((gx - x0) / (x1 - x0)) * 0.95, -0.62 + ((gy - y0) / (y1 - y0)) * 1.35);
  lands.forEach((r, n) => {
    const own = clamp01(k * (lands.length + 2) - n);
    if (own <= 0) return;
    c.beginPath();
    const steps = 20;
    const upto = Math.ceil(steps * own);
    for (let i = 0; i <= upto; i++) {
      const a = (Math.min(i, steps) / steps) * TAU;
      // скруглённый прямоугольник с неровной кромкой
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const m = Math.pow(Math.abs(ca) ** 4 + Math.abs(sa) ** 4, -0.25) * (0.94 + hash(n * 31 + (i % steps)) * 0.14);
      const [px, py] = fit((r.x0 + r.x1) / 2 + ((ca * m * (r.x1 - r.x0)) / 2), (r.y0 + r.y1) / 2 + ((sa * m * (r.y1 - r.y0)) / 2));
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    if (own >= 1) {
      c.fillStyle = "rgba(112,140,84,0.4)";
      c.fill();
    }
    c.strokeStyle = "#5a4322";
    c.lineWidth = 1.8 * s;
    c.stroke();
  });
}

/** Дальние берега из диалога: пустыня, гавань среди льдов, город за водой. */
const FAR: readonly { at: [number, number]; kind: "desert" | "ice" | "harbor"; from: number }[] = [
  { at: [0.42, -0.52], kind: "desert", from: 11 },
  { at: [0.72, 0.02], kind: "ice", from: 11.9 },
  { at: [0.4, 0.52], kind: "harbor", from: 12.8 },
];

function routes(c: CanvasRenderingContext2D, P: Proj, s: number, k: number, t: number) {
  if (k <= 0) return;
  c.strokeStyle = "rgba(128,44,32,0.85)";
  c.lineWidth = 2.4 * s;
  c.setLineDash([7 * s, 6 * s]);
  c.lineDashOffset = -t * 9 * s;
  for (const f of FAR) {
    const [ax, ay] = P(-0.08, 0.05);
    const [bx, by] = P(f.at[0], f.at[1]);
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2 - 30 * s;
    c.beginPath();
    c.moveTo(ax, ay);
    const n = 24;
    for (let i = 1; i <= Math.round(n * k); i++) {
      const q = i / n;
      c.lineTo((1 - q) ** 2 * ax + 2 * (1 - q) * q * mx + q * q * bx, (1 - q) ** 2 * ay + 2 * (1 - q) * q * my + q * q * by);
    }
    c.stroke();
  }
  c.setLineDash([]);
  c.lineDashOffset = 0;
}

function places(c: CanvasRenderingContext2D, P: Proj, s: number, t: number) {
  for (const f of FAR) {
    const k = smooth(f.from, f.from + 0.7, t);
    if (k <= 0) continue;
    const [x, y] = P(f.at[0], f.at[1]);
    c.save();
    c.translate(x, y);
    const pop = s * (k + 0.15 * Math.sin(k * Math.PI));
    c.scale(pop, pop);
    glow(c, 0, 0, 52, AMBER, 0.35);
    c.strokeStyle = "#4a3418";
    c.lineWidth = 2;
    c.lineJoin = "round";
    const shape = (pts: [number, number][], fill: string) => {
      c.beginPath();
      pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.stroke();
    };
    if (f.kind === "desert") {
      shape([[-34, 16], [-12, -18], [10, 16]], "#d8a958");
      shape([[2, 16], [18, -6], [34, 16]], "#c4903f");
    } else if (f.kind === "ice") {
      shape([[-30, 16], [-16, -14], [-6, 2], [6, -26], [20, 4], [30, 16]], "#cfeaf2");
    } else {
      shape([[-26, 16], [-26, -6], [-18, -16], [-10, -6], [-10, 16]], "#cbb083");
      shape([[-4, 16], [-4, -20], [12, -20], [12, 16]], "#b7996a");
      shape([[16, 16], [16, -2], [30, -2], [30, 16]], "#cbb083");
    }
    // письмена у каждого берега свои
    c.translate(0, 30);
    c.strokeStyle = "#6b3424";
    for (let i = -1; i <= 1; i++) {
      c.save();
      c.translate(i * 15, 0);
      glyphPath(c, (FAR.indexOf(f) * 2 + i + 5) % 5, 5);
      c.stroke();
      c.restore();
    }
    c.restore();
  }
}

function motes(c: CanvasRenderingContext2D, w: number, h: number, u: number, t: number, calm: number) {
  for (let i = 0; i < 36; i++) {
    const ph = (t * calm * (0.03 + hash(i + 40) * 0.05) + hash(i)) % 1;
    const x = hash(i + 7) * w + Math.sin(t * 0.6 + i) * 12 * u * calm;
    const y = h * (1 - ph);
    c.fillStyle = `rgba(${i % 3 ? AMBER : CYAN},${0.65 * Math.sin(ph * Math.PI)})`;
    c.beginPath();
    c.arc(x, y, (1 + hash(i + 11) * 1.8) * u, 0, TAU);
    c.fill();
  }
}
