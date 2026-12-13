import { ISO_X, ISO_Y, WORLD, rng } from "./kingdomMap";

/**
 * Процедурні спрайти «Королівства»: деревʼя, пеньки, каміння, будинки, острів-земля. Усе малюється один раз у offscreen-canvas
 * (без картинок і сторонніх бібліотек), далі лише drawImage. Розміри в "екранних одиницях" (до зуму камери).
 */

export interface Sprite {
  cv: HTMLCanvasElement;
  /** Опорна точка (низ об'єкта) всередині спрайта. */
  ax: number;
  ay: number;
  /** Масштаб спрайта до екранних одиниць (спрайт малюється вдвічі більшим для різкості). */
  k: number;
}

const SS = 2; // supersampling

function make(w: number, h: number): { cv: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(w * SS);
  cv.height = Math.ceil(h * SS);
  const g = cv.getContext("2d")!;
  g.scale(SS, SS);
  return { cv, g };
}

function shadow(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a = 0.22) {
  g.fillStyle = `rgba(20,40,20,${a})`;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

function blob(g: CanvasRenderingContext2D, x: number, y: number, r: number, base: string, hi: string) {
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grd.addColorStop(0, hi);
  grd.addColorStop(1, base);
  g.fillStyle = grd;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

const GREENS: [string, string][] = [
  ["#3f8f4a", "#7ccb6a"],
  ["#2f7d52", "#69bd7e"],
  ["#4d9a3c", "#9bd86a"],
];

export function treeSprite(variant: number): Sprite {
  const W = 96;
  const H = 124;
  const { cv, g } = make(W, H);
  const [base, hi] = GREENS[variant % GREENS.length];
  shadow(g, 48, 112, 30, 11);
  // ствол
  const tr = g.createLinearGradient(40, 0, 56, 0);
  tr.addColorStop(0, "#7a5230");
  tr.addColorStop(1, "#5a3a20");
  g.fillStyle = tr;
  g.beginPath();
  g.roundRect(41, 80, 14, 32, 4);
  g.fill();
  // крона: три шари, нижні темніші
  blob(g, 48, 66, 30, base, hi);
  blob(g, 30, 74, 22, base, hi);
  blob(g, 66, 74, 22, base, hi);
  blob(g, 48, 46, 25, base, hi);
  blob(g, 40, 34, 17, base, hi);
  g.fillStyle = "rgba(255,255,255,0.16)";
  g.beginPath();
  g.ellipse(38, 30, 8, 5, -0.5, 0, Math.PI * 2);
  g.fill();
  // дрібні листочки
  g.fillStyle = "rgba(0,60,20,0.14)";
  for (const [x, y] of [[56, 62], [34, 70], [62, 82], [48, 78], [44, 52]]) {
    g.beginPath();
    g.arc(x, y, 3, 0, Math.PI * 2);
    g.fill();
  }
  return { cv, ax: 48, ay: 112, k: 1 / SS };
}

export function stumpSprite(): Sprite {
  const { cv, g } = make(60, 44);
  shadow(g, 30, 34, 20, 8, 0.18);
  g.fillStyle = "#6b4526";
  g.beginPath();
  g.roundRect(18, 18, 24, 16, 5);
  g.fill();
  g.fillStyle = "#d9b27c";
  g.beginPath();
  g.ellipse(30, 19, 12, 6, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#b88a54";
  g.lineWidth = 1;
  g.beginPath();
  g.ellipse(30, 19, 7, 3.4, 0, 0, Math.PI * 2);
  g.stroke();
  // росток: сигнал, що дерево відновиться
  g.fillStyle = "#7ccb6a";
  g.beginPath();
  g.ellipse(34, 12, 4, 2.4, -0.6, 0, Math.PI * 2);
  g.fill();
  return { cv, ax: 30, ay: 34, k: 1 / SS };
}

export function rockSprite(variant: number): Sprite {
  const { cv, g } = make(80, 64);
  shadow(g, 40, 54, 28, 9);
  const pts: [number, number][][] = [
    [[12, 50], [8, 34], [22, 16], [44, 10], [62, 22], [70, 40], [64, 52]],
    [[10, 50], [14, 30], [30, 14], [52, 14], [68, 30], [72, 48], [60, 54]],
  ];
  const p = pts[variant % pts.length];
  const grd = g.createLinearGradient(20, 10, 64, 54);
  grd.addColorStop(0, "#c7ccd4");
  grd.addColorStop(1, "#7d8590");
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(p[0][0], p[0][1]);
  for (const [x, y] of p.slice(1)) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(60,70,80,0.35)";
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = "rgba(255,255,255,0.35)";
  g.beginPath();
  g.moveTo(24, 22);
  g.lineTo(44, 14);
  g.lineTo(52, 22);
  g.lineTo(34, 30);
  g.closePath();
  g.fill();
  return { cv, ax: 40, ay: 54, k: 1 / SS };
}

interface HouseStyle {
  a: number;
  b: number;
  h: number;
  roofH: number;
  wallL: string;
  wallR: string;
  roofL: string;
  roofR: string;
}

/** Ізометричний будинок: основа - ромб (півширина a, піввисота b), дві стіни, двосхилий дах-піраміда. */
function house(style: HouseStyle, extra: (g: CanvasRenderingContext2D, cx: number, by: number, s: HouseStyle) => void): Sprite {
  const { a, b, h, roofH } = style;
  const W = a * 2 + 30;
  const H = h + roofH + b * 2 + 30;
  const { cv, g } = make(W, H);
  const cx = W / 2;
  const by = H - 14 - b; // центр основи
  shadow(g, cx, by + b * 0.55, a * 1.08, b * 1.05, 0.2);
  const L = [cx - a, by];
  const B = [cx, by + b];
  const R = [cx + a, by];
  const up = (p: number[], d: number) => [p[0], p[1] - d];
  // ліва стіна
  g.fillStyle = style.wallL;
  g.beginPath();
  g.moveTo(L[0], L[1]);
  g.lineTo(B[0], B[1]);
  g.lineTo(...(up(B, h) as [number, number]));
  g.lineTo(...(up(L, h) as [number, number]));
  g.closePath();
  g.fill();
  // права стіна
  g.fillStyle = style.wallR;
  g.beginPath();
  g.moveTo(B[0], B[1]);
  g.lineTo(R[0], R[1]);
  g.lineTo(...(up(R, h) as [number, number]));
  g.lineTo(...(up(B, h) as [number, number]));
  g.closePath();
  g.fill();
  extra(g, cx, by, style);
  // дах (виступає за стіни)
  const o = 8;
  const apex = [cx, by - h - roofH];
  const Lw = [L[0] - o, L[1] - h + 3];
  const Bw = [B[0], B[1] - h + o * 0.6];
  const Rw = [R[0] + o, R[1] - h + 3];
  g.fillStyle = style.roofL;
  g.beginPath();
  g.moveTo(Lw[0], Lw[1]);
  g.lineTo(Bw[0], Bw[1]);
  g.lineTo(apex[0], apex[1]);
  g.closePath();
  g.fill();
  g.fillStyle = style.roofR;
  g.beginPath();
  g.moveTo(Bw[0], Bw[1]);
  g.lineTo(Rw[0], Rw[1]);
  g.lineTo(apex[0], apex[1]);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(60,30,20,0.28)";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(Lw[0], Lw[1]);
  g.lineTo(Bw[0], Bw[1]);
  g.lineTo(Rw[0], Rw[1]);
  g.moveTo(Bw[0], Bw[1]);
  g.lineTo(apex[0], apex[1]);
  g.stroke();
  return { cv, ax: cx, ay: by + b * 0.55, k: 1 / SS };
}

export function houseSprite(): Sprite {
  return house(
    { a: 60, b: 30, h: 52, roofH: 46, wallL: "#f3e4c8", wallR: "#e2cba2", roofL: "#c8553d", roofR: "#a8412e" },
    (g, cx, by, s) => {
      // двері на правій стіні
      g.fillStyle = "#6b4526";
      g.beginPath();
      g.moveTo(cx + 18, by + s.b * 0.7 + 0);
      g.lineTo(cx + 34, by + s.b * 0.45);
      g.lineTo(cx + 34, by + s.b * 0.45 - 24);
      g.lineTo(cx + 18, by + s.b * 0.7 - 24);
      g.closePath();
      g.fill();
      // віконце на лівій стіні
      g.fillStyle = "#9fd4ee";
      g.beginPath();
      g.moveTo(cx - 40, by + 2);
      g.lineTo(cx - 22, by + 12);
      g.lineTo(cx - 22, by - 6);
      g.lineTo(cx - 40, by - 16);
      g.closePath();
      g.fill();
      g.strokeStyle = "#6b4526";
      g.lineWidth = 1.6;
      g.stroke();
    },
  );
}

export function storageSprite(): Sprite {
  return house(
    { a: 76, b: 38, h: 34, roofH: 34, wallL: "#d9b88a", wallR: "#c49c6c", roofL: "#7e8c9a", roofR: "#66747f" },
    (g, cx, by, s) => {
      // широкі ворота + дошки
      g.fillStyle = "#7a5230";
      g.beginPath();
      g.moveTo(cx + 14, by + s.b * 0.8);
      g.lineTo(cx + 54, by + s.b * 0.36);
      g.lineTo(cx + 54, by + s.b * 0.36 - 24);
      g.lineTo(cx + 14, by + s.b * 0.8 - 24);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(0,0,0,0.25)";
      g.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        g.beginPath();
        g.moveTo(cx + 14 + 40 * t, by + s.b * 0.8 - 44 * t * 0.5 * 0.9);
        g.lineTo(cx + 14 + 40 * t, by + s.b * 0.8 - 24 - 44 * t * 0.5 * 0.9);
        g.stroke();
      }
      // бочка біля стіни
      g.fillStyle = "#8a5a32";
      g.beginPath();
      g.ellipse(cx - 56, by + 20, 9, 12, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#4b3018";
      g.beginPath();
      g.ellipse(cx - 56, by + 14, 9, 4, 0, 0, Math.PI * 2);
      g.stroke();
    },
  );
}

/** Іконки ресурсів для рюкзака, чипів і підказок: код -> спрайт. */
export function resIcon(code: string): Sprite {
  const { cv, g } = make(20, 16);
  if (code === "s") {
    const grd = g.createLinearGradient(2, 2, 18, 14);
    grd.addColorStop(0, "#d2d7de");
    grd.addColorStop(1, "#808895");
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(3, 13);
    g.lineTo(2, 8);
    g.lineTo(7, 3);
    g.lineTo(14, 3);
    g.lineTo(18, 8);
    g.lineTo(17, 13);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(50,60,70,0.4)";
    g.stroke();
  } else if (code === "f") {
    g.fillStyle = "#e8b04a";
    g.beginPath();
    g.ellipse(10, 8, 7, 5, 0, 0, Math.PI * 2);
    g.fill();
  } else if (code === "i") {
    g.fillStyle = "#6c7a8c";
    g.beginPath();
    g.roundRect(2, 3, 16, 10, 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.3)";
    g.fillRect(4, 4, 12, 2);
  } else {
    // колода
    g.fillStyle = "#9a6a3c";
    g.beginPath();
    g.roundRect(1, 3, 18, 10, 4);
    g.fill();
    g.fillStyle = "#d9b27c";
    g.beginPath();
    g.ellipse(16, 8, 2.6, 4.6, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(60,30,10,0.45)";
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(3, 6);
    g.lineTo(12, 6);
    g.moveTo(3, 10);
    g.lineTo(11, 10);
    g.stroke();
  }
  return { cv, ax: 10, ay: 8, k: 1 / SS };
}

/**
 * Земля острова одним offscreen-полотном: «пливучий острів» (земляний бік), трава з клітинками й травинками, квіти, плями, площа
 * по центру. Малюється за seed, тому в обох гравців однакова (але лише декор: ігрових обʼєктів тут нема).
 */
export function groundSprite(seed: number): { cv: HTMLCanvasElement; ox: number; oy: number; k: number } {
  const GS = 0.7;
  const wPx = WORLD * 2 * ISO_X; // 2560
  const hPx = WORLD * 2 * ISO_Y; // 1280
  const thick = 46;
  const pad = 30;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((wPx + pad * 2) * GS);
  cv.height = Math.ceil((hPx + thick + pad * 2) * GS);
  const g = cv.getContext("2d")!;
  g.scale(GS, GS);
  g.translate(wPx / 2 + pad, pad); // iso sx=0 -> центр, sy=0 -> верх
  const P = (x: number, y: number): [number, number] => [(x - y) * ISO_X, (x + y) * ISO_Y];
  const diamond = (dy = 0) => {
    g.beginPath();
    const pts = [P(0, 0), P(WORLD, 0), P(WORLD, WORLD), P(0, WORLD)];
    g.moveTo(pts[0][0], pts[0][1] + dy);
    for (const p of pts.slice(1)) g.lineTo(p[0], p[1] + dy);
    g.closePath();
  };
  // земляний бік
  const earth = g.createLinearGradient(0, hPx / 2, 0, hPx + thick);
  earth.addColorStop(0, "#8b6a45");
  earth.addColorStop(1, "#5d452c");
  g.fillStyle = earth;
  g.beginPath();
  const bl = P(0, WORLD);
  const br = P(WORLD, WORLD);
  const rr = P(WORLD, 0);
  const ll = P(0, 0);
  g.moveTo(ll[0], ll[1]);
  g.lineTo(bl[0], bl[1]);
  g.lineTo(br[0], br[1]);
  g.lineTo(rr[0], rr[1]);
  g.lineTo(rr[0], rr[1] + thick);
  g.lineTo(br[0], br[1] + thick);
  g.lineTo(bl[0], bl[1] + thick);
  g.lineTo(ll[0], ll[1] + thick);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(0,0,0,0.18)"; // правий бік темніший
  g.beginPath();
  g.moveTo(br[0], br[1]);
  g.lineTo(rr[0], rr[1]);
  g.lineTo(rr[0], rr[1] + thick);
  g.lineTo(br[0], br[1] + thick);
  g.closePath();
  g.fill();
  // трава
  const grass = g.createLinearGradient(0, 0, 0, hPx);
  grass.addColorStop(0, "#8fd16a");
  grass.addColorStop(1, "#6bbd55");
  diamond();
  g.fillStyle = grass;
  g.fill();
  g.save();
  diamond();
  g.clip();
  // клітинки (дуже ніжні)
  const cell = 100;
  for (let ix = 0; ix < WORLD / cell; ix++) {
    for (let iy = 0; iy < WORLD / cell; iy++) {
      if ((ix + iy) % 2) continue;
      const a = P(ix * cell, iy * cell);
      const b = P((ix + 1) * cell, iy * cell);
      const c = P((ix + 1) * cell, (iy + 1) * cell);
      const d = P(ix * cell, (iy + 1) * cell);
      g.fillStyle = "rgba(255,255,255,0.05)";
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.lineTo(c[0], c[1]);
      g.lineTo(d[0], d[1]);
      g.closePath();
      g.fill();
    }
  }
  const r = rng(seed ^ 0x51ed270b);
  // великі м'які плями світла/тіні
  for (let i = 0; i < 26; i++) {
    const [x, y] = P(r() * WORLD, r() * WORLD);
    const rad = 90 + r() * 160;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.5;
    gr.addColorStop(0, dark ? "rgba(40,110,50,0.16)" : "rgba(220,255,160,0.18)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, y, rad, rad * 0.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  // стежка-площа в центрі
  const [px, py] = P(800, 820);
  const sq = g.createRadialGradient(px, py, 10, px, py, 230);
  sq.addColorStop(0, "rgba(231,205,150,0.95)");
  sq.addColorStop(0.7, "rgba(222,196,142,0.8)");
  sq.addColorStop(1, "rgba(222,196,142,0)");
  g.fillStyle = sq;
  g.beginPath();
  g.ellipse(px, py, 230, 115, 0, 0, Math.PI * 2);
  g.fill();
  // травинки й квіти
  for (let i = 0; i < 900; i++) {
    const [x, y] = P(r() * WORLD, r() * WORLD);
    g.strokeStyle = r() < 0.5 ? "rgba(40,120,40,0.35)" : "rgba(200,255,140,0.4)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 5, y - 5 - r() * 5);
    g.moveTo(x + 3, y);
    g.lineTo(x + 3 + (r() - 0.5) * 5, y - 4 - r() * 4);
    g.stroke();
  }
  const flowers = ["#fff3b0", "#ffd0e0", "#ffffff", "#ffc8a0"];
  for (let i = 0; i < 130; i++) {
    const [x, y] = P(r() * WORLD, r() * WORLD);
    g.fillStyle = flowers[Math.floor(r() * flowers.length)];
    g.beginPath();
    g.arc(x, y, 2.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e9a93a";
    g.beginPath();
    g.arc(x, y, 1, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // світла кромка
  diamond();
  g.strokeStyle = "rgba(255,255,255,0.4)";
  g.lineWidth = 3;
  g.stroke();
  // забор по периметру: чёткая граница, за которую овечки не заходят (ограничение на сервере и клиенте - PLAYER_BORDER)
  const IN = 26;
  const corners: [number, number][] = [[IN, IN], [WORLD - IN, IN], [WORLD - IN, WORLD - IN], [IN, WORLD - IN]];
  g.lineCap = "round";
  for (let e = 0; e < 4; e++) {
    const [ax, ay] = corners[e];
    const [bx, by] = corners[(e + 1) % 4];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.round(len / 50);
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) pts.push(P(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n));
    g.strokeStyle = "rgba(60,35,15,0.28)"; // тень от рейки
    g.lineWidth = 5;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y + 3) : g.moveTo(x, y + 3)));
    g.stroke();
    for (const h of [10, 20]) {
      g.strokeStyle = h === 20 ? "#c99a62" : "#b0824d";
      g.lineWidth = 4;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y - h) : g.moveTo(x, y - h)));
      g.stroke();
    }
    for (const [x, y] of pts) {
      g.strokeStyle = "#8a5d33";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x, y + 2);
      g.lineTo(x, y - 26);
      g.stroke();
      g.strokeStyle = "#d9b27c";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x - 0.5, y - 25);
      g.lineTo(x - 0.5, y - 26);
      g.stroke();
    }
  }
  // ox/oy - в пикселях самого полотна (после масштаба GS), иначе остров сдвигается относительно координат овечек
  return { cv, ox: (wPx / 2 + pad) * GS, oy: pad * GS, k: 1 / GS };
}
