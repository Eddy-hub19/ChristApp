/**
 * Глава 27: горный остров с заброшенной шахтой. Земля острова (тропы, рельсы, настил, лужи, щебень) рисуется в спрайте острова
 * (`mountainGround`), крупные предметы - «кусочки» с глубиной, как лес и крепость: ели, скалы, вход в шахту с деревянной рамой, вагонетки,
 * навес, сломанный подъёмник, фонари, золотые жилы. Всё детерминировано, без случайных чисел в кадре.
 */
import { ISO_X, ISO_Y, MINE_ENTRANCE, MOUNTAIN, GOLD_SPOTS, TERRITORIES, LANDINGS, landingGeom, rng } from "./kingdomMap";
import { ell, flame, glow, post, prism, WOOD, type Piece } from "./kingdomFort";

type XY = readonly [number, number];
const P2 = (x: number, y: number): [number, number] => [(x - y) * ISO_X, (x + y) * ISO_Y];

/** Горные тропы (мировые координаты): основная от причала ко входу и ответвления к жилам, навесу и подъёмнику. */
export const MOUNTAIN_TRAIL: readonly XY[] = [[2820, 2330], [2815, 2262], [2795, 2192], [2800, 2112], [2830, 2040], [2815, 1962], [2808, 1892], [2810, 1860]];
export const MOUNTAIN_BRANCHES: readonly (readonly XY[])[] = [
  [[2830, 2040], [2900, 2032], [2958, 2060], [2992, 2004], [3020, 1990]],
  [[2815, 1962], [2760, 1940], [2700, 1905]],
  [[2808, 1892], [2872, 1896], [2938, 1892]],
  [[2800, 2112], [2742, 2100], [2652, 2044], [2612, 2004]],
  [[2795, 2192], [2870, 2176], [2952, 2150]],
  [[2742, 2100], [2700, 2132]],
];
/** Рельсы заброшенной узкоколейки: от входа к обрыву колеи. */
export const MINE_RAIL: readonly XY[] = [[2810, 1866], [2796, 1924], [2752, 1972], [2704, 2022], [2648, 2062]];
/** Настил-мостки на сыром участке тропы у причала. */
const BOARDWALK: readonly [XY, XY] = [[2815, 2268], [2796, 2190]];
export const MOUNTAIN_LANTERNS: readonly XY[] = [[2764, 1872], [2858, 1872], [2788, 2108], [2842, 2252], [2790, 2302], [2852, 2302], [2938, 2040], [2672, 1912]];
const SHED: XY = [2968, 2072];
const LIFT: XY = [2648, 1880];
const GOLD_PIECE_CH = MOUNTAIN.chapter;

function segDist(x: number, y: number, a: XY, b: XY): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
}
function nearLine(x: number, y: number, line: readonly XY[], r: number): boolean {
  for (let i = 0; i + 1 < line.length; i++) if (segDist(x, y, line[i], line[i + 1]) < r) return true;
  return false;
}

// ---------------------------------------------------------------------------------------------- земля острова

/** Лужи у входа в шахту: x, y, радиусы. */
export const ENTRANCE_PUDDLES = [[2778, 1888, 20, 9], [2846, 1900, 14, 6], [2810, 1912, 12, 5]] as const;

/** Земля горного острова: щебень, пятна камня, лужи, тропы с галькой, рельсы со шпалами, настил, следы колёс. Вызывается из `islandSprite` внутри обрезки по острову. */
export function mountainGround(g: CanvasRenderingContext2D, r: () => number) {
  const R = TERRITORIES[MOUNTAIN.territory].rect;
  const pt = (x: number, y: number) => P2(x, y);
  // каменистые пятна и щебень
  for (let i = 0; i < 70; i++) {
    const [x, y] = pt(R.x0 + 40 + r() * (R.x1 - R.x0 - 80), R.y0 + 40 + r() * (R.y1 - R.y0 - 80));
    g.fillStyle = ["rgba(120,118,112,0.34)", "rgba(90,88,84,0.3)", "rgba(150,146,138,0.28)"][Math.floor(r() * 3)];
    g.beginPath();
    g.ellipse(x, y, 10 + r() * 22, 4 + r() * 9, r() * 0.5, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 220; i++) {
    const [x, y] = pt(R.x0 + 30 + r() * (R.x1 - R.x0 - 60), R.y0 + 30 + r() * (R.y1 - R.y0 - 60));
    g.fillStyle = r() < 0.5 ? "rgba(88,86,82,0.55)" : "rgba(168,164,154,0.5)";
    g.beginPath();
    g.ellipse(x, y, 1.6 + r() * 2.2, 1 + r() * 1.2, 0, 0, Math.PI * 2);
    g.fill();
  }
  // низкая горная трава и мох
  for (let i = 0; i < 90; i++) {
    const [x, y] = pt(R.x0 + 40 + r() * (R.x1 - R.x0 - 80), R.y0 + 40 + r() * (R.y1 - R.y0 - 80));
    g.strokeStyle = r() < 0.5 ? "rgba(60,96,58,0.5)" : "rgba(140,170,110,0.45)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 4, y - 4 - r() * 4);
    g.moveTo(x + 3, y);
    g.lineTo(x + 3 + (r() - 0.5) * 4, y - 3 - r() * 3);
    g.stroke();
  }
  // лужи у входа (капает с породы)
  for (const [wx, wy, rx, ry] of ENTRANCE_PUDDLES) {
    const [x, y] = pt(wx, wy);
    g.fillStyle = "rgba(40,52,64,0.55)";
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(150,190,220,0.42)";
    g.beginPath();
    g.ellipse(x - rx * 0.2, y - ry * 0.25, rx * 0.62, ry * 0.45, 0, 0, Math.PI * 2);
    g.fill();
  }
  // тропы: тёмная кромка, утоптанная земля, светлая середина и галька
  g.lineCap = "round";
  g.lineJoin = "round";
  const stroke = (line: readonly XY[], widths: [number, string][]) => {
    const pts = line.map(([x, y]) => pt(x, y));
    for (const [w, col] of widths) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  };
  for (const br of MOUNTAIN_BRANCHES) stroke(br, [[24, "rgba(84,72,58,0.5)"], [17, "rgba(150,132,108,0.82)"], [9, "rgba(184,166,138,0.7)"]]);
  stroke(MOUNTAIN_TRAIL, [[36, "rgba(84,72,58,0.55)"], [28, "rgba(150,132,108,0.88)"], [16, "rgba(188,170,142,0.78)"]]);
  // галька на тропах
  const all: readonly (readonly XY[])[] = [MOUNTAIN_TRAIL, ...MOUNTAIN_BRANCHES];
  for (const line of all) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      for (let d = 6; d < len; d += 13) {
        const t = d / len;
        const [x, y] = pt(ax + (bx - ax) * t + (r() - 0.5) * 18, ay + (by - ay) * t + (r() - 0.5) * 18);
        g.fillStyle = r() < 0.5 ? "rgba(110,100,86,0.6)" : "rgba(214,200,172,0.6)";
        g.beginPath();
        g.ellipse(x, y, 1.6 + r() * 1.6, 1 + r(), 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // колея от вагонеток по тропе к входу
  for (const off of [-9, 9]) {
    const line = MOUNTAIN_TRAIL.slice(3).map(([x, y]) => [x + off, y] as XY);
    stroke(line, [[2.2, "rgba(60,50,40,0.35)"]]);
  }
  // настил-мостки у причала: поперечные доски и боковые лаги
  {
    const [a, b] = BOARDWALK;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len;
    const uy = (b[1] - a[1]) / len;
    const nx = -uy;
    const ny = ux;
    for (const s of [-1, 1]) {
      const [x0, y0] = pt(a[0] + nx * 17 * s, a[1] + ny * 17 * s);
      const [x1, y1] = pt(b[0] + nx * 17 * s, b[1] + ny * 17 * s);
      g.strokeStyle = "#5a3a1f";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
    for (let d = 0; d < len; d += 7) {
      const cx = a[0] + ux * d;
      const cy = a[1] + uy * d;
      const [x0, y0] = pt(cx + nx * 17, cy + ny * 17);
      const [x1, y1] = pt(cx - nx * 17, cy - ny * 17);
      g.strokeStyle = ((d / 7) | 0) % 2 ? "#a47a47" : "#b98a52";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
      g.strokeStyle = "rgba(50,30,12,0.4)";
      g.lineWidth = 0.8;
      g.stroke();
    }
  }
  // рельсы: шпалы и две стальные нити
  {
    const line = MINE_RAIL;
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const ux = (bx - ax) / len;
      const uy = (by - ay) / len;
      const nx = -uy;
      const ny = ux;
      for (let d = 0; d < len; d += 15) {
        const cx = ax + ux * d;
        const cy = ay + uy * d;
        const [x0, y0] = pt(cx + nx * 11, cy + ny * 11);
        const [x1, y1] = pt(cx - nx * 11, cy - ny * 11);
        g.strokeStyle = "#5e3f23";
        g.lineWidth = 3.6;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      for (const s of [-1, 1]) {
        const [x0, y0] = pt(ax + nx * 6.5 * s, ay + ny * 6.5 * s);
        const [x1, y1] = pt(bx + nx * 6.5 * s, by + ny * 6.5 * s);
        g.strokeStyle = "#7d8088";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.strokeStyle = "rgba(220,225,232,0.55)";
        g.lineWidth = 0.7;
        g.stroke();
      }
    }
    // сломанный упор в конце колеи
    const [ex, ey] = pt(MINE_RAIL[MINE_RAIL.length - 1][0] - 4, MINE_RAIL[MINE_RAIL.length - 1][1] - 3);
    g.fillStyle = "#4e3520";
    g.fillRect(ex - 9, ey - 3, 18, 4);
  }
  // жилы на поверхности: тёмное пятно породы и золотая россыпь под каждой
  for (const s of GOLD_SPOTS) {
    if (s.area !== "surface") continue;
    const [x, y] = pt(s.x, s.y);
    g.fillStyle = "rgba(70,64,56,0.4)";
    g.beginPath();
    g.ellipse(x, y + 3, 34, 15, 0, 0, Math.PI * 2);
    g.fill();
    for (let k = 0; k < 7; k++) {
      g.fillStyle = k % 2 ? "rgba(240,200,80,0.75)" : "rgba(200,160,50,0.65)";
      g.beginPath();
      g.arc(x + (r() - 0.5) * 50, y + (r() - 0.4) * 20, 1 + r() * 1.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  // причал: вытоптанная земля и доски у подхода к настилу
  for (const l of LANDINGS) {
    if (l.territory !== MOUNTAIN.territory) continue;
    const tip = landingGeom(l).tip;
    const [x, y] = pt(tip.x, tip.y - 90);
    g.fillStyle = "rgba(150,132,108,0.6)";
    g.beginPath();
    g.ellipse(x, y, 44, 20, 0, 0, Math.PI * 2);
    g.fill();
  }
}

// ---------------------------------------------------------------------------------------------- предметы

const mk = (x: number, y: number, margin: number, draw: Piece["draw"], dd = 0): Piece => ({ d: x + y + dd, x, y, ch: GOLD_PIECE_CH, terr: MOUNTAIN.territory, margin, draw });

function spruce(x: number, y: number, s: number, seed: number): Piece {
  return mk(x, y, 70 * s + 20, ({ c, P, z, now }) => {
    const p = P(x, y);
    ell(c, p.X + 5 * z, p.Y + 2 * z, 17 * s * z, 6 * s * z, "rgba(10,25,15,0.28)");
    c.fillStyle = "#5a3d25";
    c.fillRect(p.X - 2.4 * s * z, p.Y - 15 * s * z, 4.8 * s * z, 15 * s * z);
    const wind = Math.sin(now / 1700 + seed * 1.9);
    for (let i = 0; i < 4; i++) {
      const w = (25 - i * 5.2) * s * z;
      const yb = p.Y - (9 + i * 15) * s * z;
      const top = yb - 24 * s * z;
      const sway = wind * (i + 1) * 0.55 * z;
      const tx = p.X + sway;
      c.fillStyle = i % 2 ? "#2d5a3c" : "#27503a";
      c.beginPath();
      c.moveTo(p.X - w, yb);
      c.lineTo(tx, top);
      c.lineTo(p.X, yb + 3 * s * z);
      c.closePath();
      c.fill();
      c.fillStyle = i % 2 ? "#3b7a4c" : "#347246";
      c.beginPath();
      c.moveTo(p.X + w, yb);
      c.lineTo(tx, top);
      c.lineTo(p.X, yb + 3 * s * z);
      c.closePath();
      c.fill();
      c.fillStyle = "rgba(210,235,225,0.22)";
      c.beginPath();
      c.moveTo(tx, top);
      c.lineTo(tx + 6 * s * z, top + 9 * s * z);
      c.lineTo(tx - 5 * s * z, top + 8 * s * z);
      c.closePath();
      c.fill();
    }
  });
}

function boulder(x: number, y: number, s: number, seed: number): Piece {
  return mk(x, y, 50 * s, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X + 3 * z, p.Y + 2 * z, 20 * s * z, 7 * s * z, "rgba(10,20,15,0.26)");
    const tone = ["#8a8780", "#7d7a74", "#928f88"][seed % 3];
    c.fillStyle = tone;
    c.beginPath();
    c.moveTo(p.X - 18 * s * z, p.Y);
    c.lineTo(p.X - 20 * s * z, p.Y - 10 * s * z);
    c.lineTo(p.X - 8 * s * z, p.Y - 24 * s * z);
    c.lineTo(p.X + 8 * s * z, p.Y - 23 * s * z);
    c.lineTo(p.X + 20 * s * z, p.Y - 11 * s * z);
    c.lineTo(p.X + 17 * s * z, p.Y);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(0,0,0,0.2)";
    c.beginPath();
    c.moveTo(p.X + 2 * s * z, p.Y - 23 * s * z);
    c.lineTo(p.X + 20 * s * z, p.Y - 11 * s * z);
    c.lineTo(p.X + 17 * s * z, p.Y);
    c.lineTo(p.X + 2 * s * z, p.Y);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.18)";
    c.beginPath();
    c.moveTo(p.X - 17 * s * z, p.Y - 9 * s * z);
    c.lineTo(p.X - 8 * s * z, p.Y - 22 * s * z);
    c.lineTo(p.X + 3 * s * z, p.Y - 21 * s * z);
    c.lineTo(p.X - 6 * s * z, p.Y - 12 * s * z);
    c.closePath();
    c.fill();
    if (seed % 4 === 0) {
      c.fillStyle = "#4f7e46";
      c.beginPath();
      c.ellipse(p.X - 4 * s * z, p.Y - 23 * s * z, 9 * s * z, 2.6 * s * z, 0, 0, Math.PI * 2);
      c.fill();
    }
  });
}

/** Фонарь на столбе: днём погашен (тёмное стекло), ночью горит и даёт тёплый свет. */
function lantern(x: number, y: number, seed: number): Piece {
  return mk(x, y, 120, (e) => {
    const { c, P, z, now, night } = e;
    const p = P(x, y);
    ell(c, p.X, p.Y + 1 * z, 6 * z, 2.6 * z, "rgba(20,20,20,0.25)");
    post(c, P, z, x, y, 0, 30, 1.7);
    // кронштейн и подвешенный фонарь
    c.strokeStyle = "#2f2a26";
    c.lineWidth = 1.6 * z;
    c.beginPath();
    c.moveTo(p.X, p.Y - 29 * z);
    c.lineTo(p.X + 7 * z, p.Y - 29 * z);
    c.lineTo(p.X + 7 * z, p.Y - 26 * z);
    c.stroke();
    const lx = p.X + 7 * z;
    const ly = p.Y - 17 * z;
    const lit = night > 0.15;
    c.fillStyle = "#2f2a26";
    c.fillRect(lx - 3.6 * z, ly - 9 * z, 7.2 * z, 2 * z);
    c.fillRect(lx - 3.6 * z, ly + 1 * z, 7.2 * z, 2 * z);
    c.fillStyle = lit ? "#ffd979" : "#7f8c92";
    c.fillRect(lx - 2.8 * z, ly - 7 * z, 5.6 * z, 8 * z);
    if (lit) flame(c, lx, ly + 0.5 * z, z * 0.55, now, seed, 0.6);
    else {
      c.fillStyle = "rgba(255,255,255,0.35)";
      c.fillRect(lx - 2 * z, ly - 6 * z, 1.2 * z, 5 * z);
    }
    c.strokeStyle = "#2f2a26";
    c.lineWidth = 0.9 * z;
    c.strokeRect(lx - 2.8 * z, ly - 7 * z, 5.6 * z, 8 * z);
    if (lit) glow(e, lx, ly - 2 * z, 110, 1);
  });
}

function crate(x: number, y: number, s = 11): Piece {
  return mk(x, y, 40, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y + 2 * z, 15 * z, 5.5 * z, "rgba(20,15,10,0.22)");
    prism(c, P, z, x - s, y - s, x + s, y + s, 0, s * 1.4, WOOD, 1);
  });
}

function barrel(x: number, y: number): Piece {
  return mk(x, y, 40, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y + 2 * z, 13 * z, 5 * z, "rgba(20,15,10,0.22)");
    c.fillStyle = "#8a5d33";
    c.beginPath();
    c.moveTo(p.X - 9 * z, p.Y);
    c.quadraticCurveTo(p.X - 12 * z, p.Y - 12 * z, p.X - 9 * z, p.Y - 24 * z);
    c.lineTo(p.X + 9 * z, p.Y - 24 * z);
    c.quadraticCurveTo(p.X + 12 * z, p.Y - 12 * z, p.X + 9 * z, p.Y);
    c.closePath();
    c.fill();
    c.fillStyle = "#a8743f";
    c.beginPath();
    c.ellipse(p.X, p.Y - 24 * z, 9 * z, 3.6 * z, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#3a3d44";
    c.lineWidth = 1.8 * z;
    for (const dy of [6, 18]) {
      c.beginPath();
      c.moveTo(p.X - 10.4 * z, p.Y - dy * z);
      c.quadraticCurveTo(p.X, p.Y - (dy - 3) * z, p.X + 10.4 * z, p.Y - dy * z);
      c.stroke();
    }
  });
}

/** Вагонетка: ржавый короб на колёсах; `tilt` - опрокинутая набок, `load` - с породой. */
function cart(x: number, y: number, opts: { tilt?: boolean; load?: boolean }): Piece {
  return mk(x, y, 70, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X + 3 * z, p.Y + 2 * z, 26 * z, 8 * z, "rgba(15,15,10,0.28)");
    const rust = { l: "#8a5a3c", r: "#6e4630", t: "#a06a45", line: "rgba(30,15,8,0.4)" };
    if (opts.tilt) {
      // набок: короб ниже, колёса торчат вбок, рядом высыпавшаяся порода
      prism(c, P, z, x - 18, y - 9, x + 18, y + 9, 2, 12, rust, 1);
      for (const [wx, wy] of [[-14, 12], [12, 12]] as const) {
        const q = P(x + wx, y + wy);
        c.fillStyle = "#33363c";
        c.beginPath();
        c.ellipse(q.X, q.Y - 4 * z, 5.5 * z, 7 * z, 0.3, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "#6a6e76";
        c.lineWidth = 1.2 * z;
        c.stroke();
      }
      for (const [dx, dy, r, col] of [[28, 10, 5, "#7d7a74"], [36, 6, 4, "#8a8780"], [24, 16, 3.4, "#6e6b66"]] as const) {
        const q = P(x + dx, y + dy);
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(q.X, q.Y - r * 0.5 * z, r * z, r * 0.7 * z, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#f0c54a";
      const q = P(x + 30, y + 9);
      c.beginPath();
      c.arc(q.X, q.Y - 5 * z, 1.4 * z, 0, Math.PI * 2);
      c.fill();
      return;
    }
    // колёса
    for (const [wx, wy] of [[-12, 8], [12, 8], [-12, -8], [12, -8]] as const) {
      const q = P(x + wx, y + wy);
      c.fillStyle = "#33363c";
      c.beginPath();
      c.ellipse(q.X, q.Y - 3 * z, 4 * z, 4.6 * z, 0, 0, Math.PI * 2);
      c.fill();
    }
    prism(c, P, z, x - 17, y - 11, x + 17, y + 11, 5, 17, rust, 2);
    // железные обручи и заклёпки
    c.strokeStyle = "#3a3d44";
    c.lineWidth = 1.6 * z;
    const a = P(x - 17, y + 11);
    const b = P(x + 17, y + 11);
    for (const hz of [9, 18]) {
      c.beginPath();
      c.moveTo(a.X, a.Y - hz * z);
      c.lineTo(b.X, b.Y - hz * z);
      c.stroke();
    }
    if (opts.load) {
      for (const [dx, dy, r, col] of [[-8, 0, 7, "#7d7a74"], [4, -3, 8, "#8a8780"], [10, 4, 6, "#6e6b66"]] as const) {
        const q = P(x + dx, y + dy);
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(q.X, q.Y - 24 * z, r * z, r * 0.62 * z, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#f0c54a";
      for (const [dx, dy] of [[-8, 0], [6, -3], [11, 4]] as const) {
        const q = P(x + dx, y + dy);
        c.beginPath();
        c.arc(q.X, q.Y - 25 * z, 1.4 * z, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
}

/** Навес для инструментов: четыре столба, скошенная кровля из досок, под ним ящики и верстак. */
function shed(): Piece {
  const [x, y] = SHED;
  return mk(x, y, 110, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y + 6 * z, 52 * z, 18 * z, "rgba(15,20,10,0.26)");
    const hw = 34;
    const hd = 22;
    // дальние столбы, верстак, затем передние столбы и кровля
    for (const [px, py] of [[-hw, -hd], [hw, -hd]] as const) post(c, P, z, x + px, y + py, 0, 52, 3, WOOD);
    prism(c, P, z, x - 20, y - 6, x + 22, y + 6, 14, 5, { l: "#a9794a", r: "#86592f", t: "#c99a62", line: "rgba(40,24,10,0.35)" });
    for (const [px, py] of [[-18, 0], [18, 0]] as const) post(c, P, z, x + px, y + py, 0, 14, 2, WOOD);
    // инструмент на верстаке: кирка и молоток
    const t = P(x - 4, y);
    c.strokeStyle = "#6b4526";
    c.lineWidth = 1.8 * z;
    c.beginPath();
    c.moveTo(t.X - 8 * z, t.Y - 22 * z);
    c.lineTo(t.X + 8 * z, t.Y - 22 * z);
    c.stroke();
    c.strokeStyle = "#7d8088";
    c.lineWidth = 2 * z;
    c.beginPath();
    c.arc(t.X - 8 * z, t.Y - 22 * z, 4 * z, Math.PI * 1.05, Math.PI * 1.95);
    c.stroke();
    for (const [px, py] of [[-hw, hd], [hw, hd]] as const) post(c, P, z, x + px, y + py, 0, 46, 3, WOOD);
    // кровля: две скошенные плоскости из досок (часть досок выпала)
    const a = P(x - hw - 8, y - hd - 8);
    const b = P(x + hw + 8, y - hd - 8);
    const d = P(x + hw + 8, y + hd + 8);
    const e = P(x - hw - 8, y + hd + 8);
    const hi = 54 * z;
    const lo = 46 * z;
    c.fillStyle = "#7a5230";
    c.beginPath();
    c.moveTo(a.X, a.Y - hi);
    c.lineTo(b.X, b.Y - hi);
    c.lineTo(d.X, d.Y - lo);
    c.lineTo(e.X, e.Y - lo);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(40,24,10,0.55)";
    c.lineWidth = 1.2 * z;
    for (let i = 1; i < 7; i++) {
      const k = i / 7;
      c.beginPath();
      c.moveTo(a.X + (e.X - a.X) * k, a.Y - hi + (e.Y - lo - (a.Y - hi)) * k);
      c.lineTo(b.X + (d.X - b.X) * k, b.Y - hi + (d.Y - lo - (b.Y - hi)) * k);
      c.stroke();
    }
    // дыра в кровле и свисающая доска
    c.fillStyle = "rgba(30,20,10,0.55)";
    c.beginPath();
    c.moveTo((a.X + b.X) / 2 - 10 * z, (a.Y + b.Y) / 2 - hi + 8 * z);
    c.lineTo((a.X + b.X) / 2 + 6 * z, (a.Y + b.Y) / 2 - hi + 6 * z);
    c.lineTo((d.X + e.X) / 2 + 2 * z, (d.Y + e.Y) / 2 - lo - 4 * z);
    c.lineTo((d.X + e.X) / 2 - 16 * z, (d.Y + e.Y) / 2 - lo - 2 * z);
    c.closePath();
    c.fill();
  });
}

/** Сломанный подъёмник: деревянная А-рама с блоком, оборванный канат, ведро и упавшая балка. */
function lift(): Piece {
  const [x, y] = LIFT;
  return mk(x, y, 130, ({ c, P, z, now }) => {
    const p = P(x, y);
    ell(c, p.X + 6 * z, p.Y + 4 * z, 44 * z, 14 * z, "rgba(15,20,10,0.26)");
    // две опоры наклонно к вершине, перекладины
    const top = { X: p.X, Y: p.Y - 92 * z };
    for (const dx of [-30, 30]) {
      c.strokeStyle = "#6b4526";
      c.lineWidth = 6 * z;
      c.beginPath();
      c.moveTo(p.X + dx * z, p.Y + 2 * z);
      c.lineTo(top.X + dx * 0.12 * z, top.Y);
      c.stroke();
      c.strokeStyle = "#8a5d33";
      c.lineWidth = 2.2 * z;
      c.stroke();
    }
    c.strokeStyle = "#6b4526";
    c.lineWidth = 4 * z;
    for (const [hy, w] of [[34, 20], [62, 12]] as const) {
      c.beginPath();
      c.moveTo(p.X - w * z, p.Y - hy * z);
      c.lineTo(p.X + w * z, p.Y - hy * z);
      c.stroke();
    }
    // подпорка-раскос и сломанная верхняя балка
    c.beginPath();
    c.moveTo(p.X - 30 * z, p.Y);
    c.lineTo(p.X + 10 * z, p.Y - 62 * z);
    c.stroke();
    c.strokeStyle = "#5a3a1f";
    c.lineWidth = 5 * z;
    c.beginPath();
    c.moveTo(top.X - 24 * z, top.Y + 4 * z);
    c.lineTo(top.X + 6 * z, top.Y - 2 * z);
    c.stroke();
    c.beginPath();
    c.moveTo(top.X + 6 * z, top.Y - 2 * z);
    c.lineTo(top.X + 22 * z, top.Y + 14 * z);
    c.stroke();
    // блок и обрывок каната с ведром (чуть покачивается)
    const sw = Math.sin(now / 1300) * 1.5 * z;
    c.fillStyle = "#3a3d44";
    c.beginPath();
    c.arc(top.X - 4 * z, top.Y + 2 * z, 6 * z, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#7d8088";
    c.beginPath();
    c.arc(top.X - 4 * z, top.Y + 2 * z, 2.2 * z, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#a89468";
    c.lineWidth = 1.5 * z;
    c.beginPath();
    c.moveTo(top.X - 9 * z, top.Y + 4 * z);
    c.quadraticCurveTo(top.X - 9 * z + sw, top.Y + 30 * z, top.X - 9 * z + sw, top.Y + 46 * z);
    c.stroke();
    c.fillStyle = "#6a4a2a";
    c.beginPath();
    c.moveTo(top.X - 17 * z + sw, top.Y + 46 * z);
    c.lineTo(top.X - 1 * z + sw, top.Y + 46 * z);
    c.lineTo(top.X - 3 * z + sw, top.Y + 60 * z);
    c.lineTo(top.X - 15 * z + sw, top.Y + 60 * z);
    c.closePath();
    c.fill();
    c.strokeStyle = "#3a3d44";
    c.lineWidth = 1.4 * z;
    c.stroke();
    // упавшая балка на земле
    const f1 = P(x + 22, y + 14);
    const f2 = P(x + 56, y + 6);
    c.strokeStyle = "#5a3a1f";
    c.lineWidth = 5 * z;
    c.beginPath();
    c.moveTo(f1.X, f1.Y);
    c.lineTo(f2.X, f2.Y - 2 * z);
    c.stroke();
  });
}

/** Указатель на развилке: деревянная стрелка с киркой. */
function sign(x: number, y: number, dir: 1 | -1): Piece {
  return mk(x, y, 60, ({ c, P, z }) => {
    const p = P(x, y);
    ell(c, p.X, p.Y + 1 * z, 7 * z, 3 * z, "rgba(20,20,20,0.22)");
    post(c, P, z, x, y, 0, 36, 2);
    c.fillStyle = "#b0824d";
    c.beginPath();
    c.moveTo(p.X - 14 * dir * z, p.Y - 33 * z);
    c.lineTo(p.X + 10 * dir * z, p.Y - 33 * z);
    c.lineTo(p.X + 17 * dir * z, p.Y - 28 * z);
    c.lineTo(p.X + 10 * dir * z, p.Y - 23 * z);
    c.lineTo(p.X - 14 * dir * z, p.Y - 23 * z);
    c.closePath();
    c.fill();
    c.strokeStyle = "#5a3a1f";
    c.lineWidth = 1.2 * z;
    c.stroke();
    c.strokeStyle = "#3a3d44";
    c.lineWidth = 1.5 * z;
    c.beginPath();
    c.moveTo(p.X - 8 * z, p.Y - 25 * z);
    c.lineTo(p.X + 6 * z, p.Y - 31 * z);
    c.stroke();
    c.beginPath();
    c.arc(p.X + 1 * z, p.Y - 33 * z, 5 * z, Math.PI * 1.2, Math.PI * 1.85);
    c.stroke();
  });
}

/** Столбики перил настила-мостков. */
function railPost(x: number, y: number): Piece {
  return mk(x, y, 30, ({ c, P, z }) => {
    post(c, P, z, x, y, 0, 15, 1.8);
  });
}

/** Поверхностная золотая жила: скальный выход с золотыми прожилками. Запас - в точках над жилой; без кирки показан перечёркнутый значок. */
function vein(i: number): Piece {
  const s = GOLD_SPOTS[i];
  return mk(s.x, s.y, 80, ({ c, P, z, now, world }) => {
    const p = P(s.x, s.y);
    const left = world.goldLeft(i);
    const full = Math.max(0, Math.min(1, left / s.cap));
    const sh = world.shake.get(1000 + i);
    const wob = sh && sh > now ? Math.sin((sh - now) * 0.07) * 2 * z : 0;
    ell(c, p.X + 4 * z, p.Y + 3 * z, 30 * z, 10 * z, "rgba(15,15,10,0.3)");
    const lumps: [number, number, number, number, string][] = [
      [-14, 0, 19, 16, "#7b7770"],
      [12, 1, 18, 19, "#6c6862"],
      [-2, -10, 17, 15, "#8a867e"],
    ];
    for (const [dx, dy, rx, ry, col] of lumps) {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(p.X + dx * z + wob, p.Y + dy * z, rx * z, ry * z, 0, Math.PI, 0);
      c.lineTo(p.X + (dx + rx) * z + wob, p.Y + 3 * z);
      c.lineTo(p.X + (dx - rx) * z + wob, p.Y + 3 * z);
      c.closePath();
      c.fill();
    }
    c.fillStyle = "rgba(255,255,255,0.14)";
    c.beginPath();
    c.ellipse(p.X - 6 * z + wob, p.Y - 22 * z, 10 * z, 3 * z, -0.2, 0, Math.PI * 2);
    c.fill();
    // золотые прожилки: чем больше запас, тем их больше и ярче
    const veins: [number, number, number][] = [[-20, -4, 7], [-8, -12, 9], [4, -4, 6], [14, -9, 8], [20, 0, 5], [-2, -20, 6]];
    const shown = Math.ceil(veins.length * (left > 0 ? 0.35 + 0.65 * full : 0));
    for (let k = 0; k < shown; k++) {
      const [vx, vy, len] = veins[k];
      const glint = 0.55 + 0.45 * Math.sin(now / 420 + i * 2.1 + k * 1.3);
      c.strokeStyle = `rgba(${240 - (1 - full) * 40},${200 - (1 - full) * 30},70,${0.7 + 0.3 * glint})`;
      c.lineWidth = 2.6 * z;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(p.X + vx * z + wob, p.Y + vy * z);
      c.lineTo(p.X + (vx + len) * z + wob, p.Y + (vy - len * 0.5) * z);
      c.stroke();
      if (glint > 0.92 && left > 0) {
        c.fillStyle = "rgba(255,255,230,0.95)";
        const gx = p.X + (vx + len * 0.5) * z + wob;
        const gy = p.Y + (vy - len * 0.25) * z;
        c.beginPath();
        c.moveTo(gx, gy - 3.4 * z);
        c.lineTo(gx + 1 * z, gy - 1 * z);
        c.lineTo(gx + 3.4 * z, gy);
        c.lineTo(gx + 1 * z, gy + 1 * z);
        c.lineTo(gx, gy + 3.4 * z);
        c.lineTo(gx - 1 * z, gy + 1 * z);
        c.lineTo(gx - 3.4 * z, gy);
        c.lineTo(gx - 1 * z, gy - 1 * z);
        c.closePath();
        c.fill();
      }
    }
    if (left <= 0) {
      // выработана: трещины и пыль
      c.strokeStyle = "rgba(30,28,26,0.55)";
      c.lineWidth = 1.2 * z;
      c.beginPath();
      c.moveTo(p.X - 14 * z, p.Y - 16 * z);
      c.lineTo(p.X - 6 * z, p.Y - 6 * z);
      c.lineTo(p.X - 10 * z, p.Y + 1 * z);
      c.moveTo(p.X + 8 * z, p.Y - 18 * z);
      c.lineTo(p.X + 12 * z, p.Y - 8 * z);
      c.stroke();
    }
    // запас: точки над жилой
    const me = world.me;
    const near = me ? Math.hypot(me.x - s.x, me.y - s.y) < 150 : false;
    if (near) {
      for (let k = 0; k < s.cap; k++) {
        c.fillStyle = k < left ? "#f2c94c" : "rgba(40,36,30,0.6)";
        c.beginPath();
        c.arc(p.X + (k - (s.cap - 1) / 2) * 7 * z, p.Y - 36 * z, 2.4 * z, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "rgba(60,40,10,0.7)";
        c.lineWidth = 0.8 * z;
        c.stroke();
      }
      // нужна кирка: перечёркнутый значок над жилой
      if (left > 0 && world.tools[2] < 1) {
        const hx = p.X;
        const hy = p.Y - 50 * z;
        c.fillStyle = "rgba(20,20,24,0.65)";
        c.beginPath();
        c.arc(hx, hy, 10 * z, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "#e8e4d8";
        c.lineWidth = 1.8 * z;
        c.beginPath();
        c.moveTo(hx - 5 * z, hy + 5 * z);
        c.lineTo(hx + 5 * z, hy - 5 * z);
        c.stroke();
        c.beginPath();
        c.arc(hx + 1 * z, hy - 1 * z, 5.2 * z, Math.PI * 1.15, Math.PI * 1.85);
        c.stroke();
        c.strokeStyle = "#e5534b";
        c.lineWidth = 2 * z;
        c.beginPath();
        c.moveTo(hx - 7 * z, hy - 7 * z);
        c.lineTo(hx + 7 * z, hy + 7 * z);
        c.stroke();
      }
    }
  });
}

/**
 * Вход в шахту: скальный массив, деревянная рама с подпорками и балкой, тёмный проём с рельсами. Закрыт (`!world.mineOpen`) - заколочен
 * досками и завален камнями; открыт - тёмный зев, из которого тянет холодным паром. Рядом пылинки в лучах света и туман.
 */
function mine(): Piece {
  const x = MINE_ENTRANCE.x;
  const y = MINE_ENTRANCE.y;
  return mk(
    x,
    y,
    260,
    (e) => {
      const { c, P, z, now, world, night } = e;
      const p = P(x, y);
      const open = world.mineOpen;
      ell(c, p.X + 8 * z, p.Y + 8 * z, 150 * z, 36 * z, "rgba(10,16,10,0.32)");
      // скальный массив
      const rocks: [number, number, number, number, string][] = [
        [-104, -2, 46, 36, "#6a665f"],
        [104, -2, 46, 38, "#5f5b55"],
        [-70, -30, 60, 48, "#77736c"],
        [70, -32, 58, 46, "#68645e"],
        [-30, -56, 60, 40, "#7f7b74"],
        [34, -58, 58, 40, "#716d66"],
        [0, -84, 62, 38, "#8a867f"],
        [-122, -34, 30, 28, "#625e58"],
        [124, -36, 30, 28, "#5a5650"],
      ];
      for (const [dx, dy, rx, ry, col] of rocks) {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(p.X + dx * z, p.Y + dy * z, rx * z, ry * z, 0, Math.PI, 0);
        c.lineTo(p.X + (dx + rx) * z, p.Y + 4 * z);
        c.lineTo(p.X + (dx - rx) * z, p.Y + 4 * z);
        c.closePath();
        c.fill();
      }
      c.fillStyle = "rgba(255,255,255,0.1)";
      c.beginPath();
      c.ellipse(p.X - 20 * z, p.Y - 96 * z, 42 * z, 9 * z, -0.12, 0, Math.PI * 2);
      c.fill();
      // золотые прожилки в скале
      c.strokeStyle = "rgba(240,200,80,0.8)";
      c.lineWidth = 2.2 * z;
      c.lineCap = "round";
      for (const [ax, ay, bx, by] of [[-96, -40, -78, -54], [-84, -22, -70, -30], [86, -44, 104, -58], [76, -62, 92, -70], [-52, -72, -38, -84]] as const) {
        c.beginPath();
        c.moveTo(p.X + ax * z, p.Y + ay * z);
        c.lineTo(p.X + bx * z, p.Y + by * z);
        c.stroke();
      }
      // зев: тёмный проём
      const g = c.createRadialGradient(p.X, p.Y - 24 * z, 3 * z, p.X, p.Y - 22 * z, 46 * z);
      g.addColorStop(0, "#030303");
      g.addColorStop(0.7, "#0d0a09");
      g.addColorStop(1, open ? "#231d19" : "#2c2520");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(p.X - 31 * z, p.Y + 2 * z);
      c.lineTo(p.X - 31 * z, p.Y - 46 * z);
      c.quadraticCurveTo(p.X, p.Y - 58 * z, p.X + 31 * z, p.Y - 46 * z);
      c.lineTo(p.X + 31 * z, p.Y + 2 * z);
      c.closePath();
      c.fill();
      if (open) {
        // рельсы уходят вглубь, в глубине тёплый отсвет лампы
        const deep = c.createRadialGradient(p.X, p.Y - 34 * z, 1, p.X, p.Y - 34 * z, 16 * z);
        deep.addColorStop(0, "rgba(255,190,100,0.25)");
        deep.addColorStop(1, "rgba(255,190,100,0)");
        c.fillStyle = deep;
        c.fillRect(p.X - 18 * z, p.Y - 52 * z, 36 * z, 36 * z);
        c.strokeStyle = "rgba(125,128,136,0.8)";
        c.lineWidth = 1.6 * z;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(p.X + s * 14 * z, p.Y + 2 * z);
          c.lineTo(p.X + s * 4 * z, p.Y - 30 * z);
          c.stroke();
        }
        c.strokeStyle = "rgba(94,63,35,0.8)";
        c.lineWidth = 2.4 * z;
        for (const [k, w] of [[0.15, 13], [0.45, 9], [0.75, 6]] as const) {
          c.beginPath();
          c.moveTo(p.X - w * z, p.Y + 2 * z - 32 * z * k);
          c.lineTo(p.X + w * z, p.Y + 2 * z - 32 * z * k);
          c.stroke();
        }
      }
      // деревянная рама: стойки, балка, раскосы, подпорки
      for (const dx of [-34, 34]) {
        prism(c, P, z, x + dx - 4, y - 4, x + dx + 4, y + 4, 0, 52, WOOD, 3);
      }
      prism(c, P, z, x - 44, y - 4, x + 44, y + 4, 50, 8, WOOD, 0);
      c.strokeStyle = "#6b4526";
      c.lineWidth = 4 * z;
      c.lineCap = "butt";
      const a = P(x - 34, y + 4);
      const b = P(x + 34, y + 4);
      c.beginPath();
      c.moveTo(a.X, a.Y - 38 * z);
      c.lineTo(a.X + 12 * z, a.Y - 50 * z);
      c.moveTo(b.X, b.Y - 38 * z);
      c.lineTo(b.X - 12 * z, b.Y - 50 * z);
      c.stroke();
      // боковые подпорки (скошенные)
      for (const dx of [-1, 1]) {
        const s0 = P(x + dx * 62, y + 6);
        c.strokeStyle = "#5a3a1f";
        c.lineWidth = 5 * z;
        c.beginPath();
        c.moveTo(s0.X, s0.Y);
        c.lineTo(s0.X - dx * 18 * z, s0.Y - 44 * z);
        c.stroke();
        c.strokeStyle = "#8a5d33";
        c.lineWidth = 1.6 * z;
        c.stroke();
      }
      if (!open) {
        // заколочено по краям: доски накрест и камни у порога
        c.lineCap = "butt";
        for (const [y0, y1, sk] of [[-8, -24, 0], [-26, -10, 1], [-34, -36, 2]] as const) {
          c.strokeStyle = sk === 2 ? "#a47a47" : "#8a5d33";
          c.lineWidth = 6.5 * z;
          // доски по краям: в середине остаётся лаз, в шахту можно войти
          for (const [x0, x1] of [[-36, -13], [13, 36]] as const) {
            const f0 = (x0 + 36) / 72;
            const f1 = (x1 + 36) / 72;
            c.strokeStyle = sk === 2 ? "#a47a47" : "#8a5d33";
            c.lineWidth = 6.5 * z;
            c.beginPath();
            c.moveTo(p.X + x0 * z, p.Y + (y0 + (y1 - y0) * f0) * z);
            c.lineTo(p.X + x1 * z, p.Y + (y0 + (y1 - y0) * f1) * z);
            c.stroke();
            c.strokeStyle = "rgba(40,24,10,0.55)";
            c.lineWidth = 0.9 * z;
            c.stroke();
          }
        }
        c.fillStyle = "#3a3d44";
        for (const [nx, ny] of [[-30, -10], [-8, -17], [20, -21], [30, -22], [-24, -28], [6, -31]] as const) {
          c.beginPath();
          c.arc(p.X + nx * z, p.Y + ny * z, 1.3 * z, 0, Math.PI * 2);
          c.fill();
        }
        for (const [rx, ry, rr, col] of [[-28, 6, 10, "#7d7a74"], [-40, 11, 7, "#6e6b66"], [26, 8, 11, "#8a8780"], [38, 11, 7, "#6e6b66"]] as const) {
          c.fillStyle = col;
          c.beginPath();
          c.ellipse(p.X + rx * z, p.Y + ry * z, rr * z, rr * 0.62 * z, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
      // подвесные фонари на стойках (ночью горят)
      for (const dx of [-34, 34]) {
        const q = P(x + dx, y + 6);
        const lx = q.X + (dx < 0 ? -9 : 9) * z;
        const ly = q.Y - 40 * z;
        c.strokeStyle = "#2f2a26";
        c.lineWidth = 1.4 * z;
        c.beginPath();
        c.moveTo(q.X, q.Y - 46 * z);
        c.lineTo(lx, q.Y - 46 * z);
        c.lineTo(lx, ly - 7 * z);
        c.stroke();
        const lit = night > 0.15 && open;
        c.fillStyle = "#2f2a26";
        c.fillRect(lx - 3.4 * z, ly - 7 * z, 6.8 * z, 1.8 * z);
        c.fillRect(lx - 3.4 * z, ly + 3 * z, 6.8 * z, 1.8 * z);
        c.fillStyle = lit ? "#ffd979" : "#7f8c92";
        c.fillRect(lx - 2.6 * z, ly - 5.4 * z, 5.2 * z, 8.4 * z);
        if (lit) {
          flame(c, lx, ly + 2 * z, z * 0.5, now, dx, 0.55);
          glow(e, lx, ly - 2 * z, 130, 1.1);
        }
      }
      // пар и туман у входа: медленные клубы, поднимающиеся из проёма (при открытой шахте гуще)
      const puffs = open ? 6 : 2;
      for (let k = 0; k < puffs; k++) {
        const ph = (now / 7000 + k / puffs) % 1;
        const px = p.X + (Math.sin(ph * 6 + k * 2.2) * 22 + (k - puffs / 2) * 8) * z;
        const py = p.Y - (10 + ph * 70) * z;
        const rr = (10 + ph * 22) * z;
        c.fillStyle = `rgba(224,232,240,${(1 - ph) * (open ? 0.22 : 0.09)})`;
        c.beginPath();
        c.ellipse(px, py, rr, rr * 0.6, 0, 0, Math.PI * 2);
        c.fill();
      }
      // низкий туман у земли
      for (let k = 0; k < 3; k++) {
        const fx = p.X + Math.sin(now / 5200 + k * 2.1) * 34 * z + (k - 1) * 50 * z;
        const fy = p.Y + (10 + k * 5) * z;
        c.fillStyle = `rgba(214,224,232,${open ? 0.13 : 0.07})`;
        c.beginPath();
        c.ellipse(fx, fy, 58 * z, 11 * z, 0, 0, Math.PI * 2);
        c.fill();
      }
      // пылинки в свете (днём)
      if (night < 0.5) {
        for (let k = 0; k < 12; k++) {
          const ph = (now / 9000 + k * 0.083) % 1;
          const mx = p.X + (Math.sin(k * 12.9 + now / 3100) * 70 + (k - 6) * 6) * z;
          const my = p.Y - (6 + ph * 60) * z + Math.sin(now / 1100 + k) * 3 * z;
          c.fillStyle = `rgba(255,244,210,${0.55 * Math.sin(ph * Math.PI) * (1 - night)})`;
          c.fillRect(mx, my, 1.4 * z, 1.4 * z);
        }
      }
    },
    24,
  );
}

let cache: Piece[] | null = null;

/** Все кусочки горного острова (отсортированы по глубине). Рендер добавляет видимые в общий список вместе с кусочками крепости и леса. */
export function mountainPieces(): Piece[] {
  if (cache) return cache;
  const out: Piece[] = [];
  const R = TERRITORIES[MOUNTAIN.territory].rect;
  out.push(mine(), lift(), shed());
  for (let i = 0; i < GOLD_SPOTS.length; i++) if (GOLD_SPOTS[i].area === "surface") out.push(vein(i));
  for (const [x, y] of MOUNTAIN_LANTERNS) out.push(lantern(x, y, x * 0.01 + y * 0.003));
  out.push(cart(2776, 1946, { load: true }), cart(2708, 2018, { tilt: true }), cart(2986, 2096, {}));
  out.push(crate(2938, 2088), crate(2960, 2108, 9), crate(3002, 2062, 10), barrel(2992, 2096), barrel(3008, 2086), crate(2630, 1900, 10), barrel(2840, 1866));
  out.push(sign(2778, 2214, 1), sign(2846, 2036, -1), sign(2788, 1960, 1));
  // перила настила
  const [a, b] = BOARDWALK;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / len;
  const uy = (b[1] - a[1]) / len;
  for (let d = 0; d <= len; d += 26) for (const s of [-1, 1]) out.push(railPost(a[0] + ux * d - uy * 17 * s, a[1] + uy * d + ux * 17 * s));
  // крупные камни (вручную у входа и на склонах) и ёлки (по сетке с детерминированным разбросом)
  const boulders: [number, number, number][] = [
    [2720, 1830, 1.2], [2905, 1826, 1.15], [2640, 1960, 1], [3050, 1900, 1.1], [2600, 2090, 1.2], [3040, 2110, 1], [2690, 2200, 0.9], [2925, 2230, 1.1],
    [2590, 1830, 1.3], [3060, 1820, 1.2], [2750, 2270, 0.8], [2880, 2255, 0.9], [3010, 2230, 1.2], [2580, 2240, 1], [2660, 1790, 1], [2960, 1800, 1.1],
  ];
  boulders.forEach(([x, y, s], i) => out.push(boulder(x, y, s, i)));
  const r = rng(0x5a17c0de);
  const placed: XY[] = [];
  const obstacles: XY[] = [...GOLD_SPOTS.map((s) => [s.x, s.y] as XY), [MINE_ENTRANCE.x, MINE_ENTRANCE.y], SHED, LIFT, ...MOUNTAIN_LANTERNS, ...boulders.map(([x, y]) => [x, y] as XY)];
  let guard = 0;
  while (placed.length < 44 && guard++ < 2500) {
    const x = Math.round(R.x0 + 56 + r() * (R.x1 - R.x0 - 112));
    const y = Math.round(R.y0 + 56 + r() * (R.y1 - R.y0 - 112));
    // у края ёлки гуще: чем дальше от центра, тем охотнее принимаем точку
    const edge = Math.max(Math.abs(x - (R.x0 + R.x1) / 2), Math.abs(y - (R.y0 + R.y1) / 2)) / 300;
    if (r() > 0.25 + edge * 0.9) continue;
    if (nearLine(x, y, MOUNTAIN_TRAIL, 46) || MOUNTAIN_BRANCHES.some((br) => nearLine(x, y, br, 36)) || nearLine(x, y, MINE_RAIL, 40)) continue;
    if (Math.hypot(x - MINE_ENTRANCE.x, y - MINE_ENTRANCE.y) < 150) continue;
    if (obstacles.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < 56)) continue;
    if (placed.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < 50)) continue;
    placed.push([x, y]);
    out.push(spruce(x, y, 0.8 + r() * 0.55, placed.length));
  }
  out.sort((p, q) => p.d - q.d);
  cache = out;
  return out;
}

/** Общие предметы (вагонетка, ящик, бочка, жила, фонарь, камень) для интерьера шахты: те же рисунки, что на горном острове. */
export const mineProps = { lantern, crate, barrel, cart, vein, boulder };
