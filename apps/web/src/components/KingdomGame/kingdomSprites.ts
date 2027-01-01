import { baySprite } from "./kingdomBay";
import { BAY, ANCIENT, HEN, MOUNTAIN, LANDING, landingGeom, openLandings, BOAT_BERTHS, CLUES, FOREST, FOREST_TRAIL, FORT, FOX_BERTHS, FOX_PIER, PIER, type Pier, ISO_X, ISO_Y, SECRET, SITES, SPAWN, TERRITORIES, rng, type Rect } from "./kingdomMap";
import { hipRoof } from "./kingdomBuild";
import { mountainGround } from "./kingdomMountain";
import { hensGround } from "./kingdomHens";
import { ancientGround } from "./kingdomAncient";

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
  /** Запас места над крышей под башни и флаги (px). */
  extraTop?: number;
  /** Своя крыша вместо плоской пирамиды (рисует и тени от карниза). */
  roof?: (g: CanvasRenderingContext2D, cx: number, by: number, s: HouseStyle) => void;
}

/** Ізометричний будинок: основа - ромб (півширина a, піввисота b), дві стіни, двосхилий дах-піраміда. */
type Hook = (g: CanvasRenderingContext2D, cx: number, by: number, s: HouseStyle) => void;
function house(style: HouseStyle, extra: Hook, over?: Hook): Sprite {
  const { a, b, h, roofH } = style;
  const W = a * 2 + 30;
  const H = h + roofH + b * 2 + 30 + (style.extraTop ?? 0);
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
  if (style.roof) style.roof(g, cx, by, style);
  else {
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
  }
  over?.(g, cx, by, style);
  return { cv, ax: cx, ay: by + b * 0.55, k: 1 / SS };
}

/** Окна домика долины относительно опорной точки спрайта (четыре угла): для тёплого света ночью. */
export const CABIN_WINDOWS: readonly (readonly (readonly [number, number])[])[] = (() => {
  const a = 78, b = 39;
  const wall = (side: -1 | 1, t: number, up: number): [number, number] =>
    side < 0 ? [-a + t * a, t * b - up - b * 0.55] : [t * a, b - t * b - up - b * 0.55];
  return ([[-1, 0.14, 0.36], [-1, 0.64, 0.86], [1, 0.6, 0.84]] as const).map(([side, from, to]) => [wall(side, from, 16), wall(side, to, 16), wall(side, to, 36), wall(side, from, 36)]);
})();
/** Верх трубы: отсюда поднимается дым. */
export const CABIN_CHIMNEY = [40, -116] as const;

/** Бревенчатый домик долины тем же построителем, что и дома королевства, под снежной крышей. */
export function cabinSprite(): Sprite {
  const path = (g: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  const stroke = (g: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], color: string, width: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = "round";
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const blob = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  return house(
    { a: 78, b: 39, h: 48, roofH: 50, wallL: "#b57d4d", wallR: "#915f39", roofL: "#f4f9ff", roofR: "#cfe0f4", extraTop: 12 },
    (g, cx, by, s) => {
      const ay = by + s.b * 0.55;
      // венцы брёвен и торцы на углах
      for (let up = 8; up < s.h; up += 10) {
        stroke(g, [[cx - s.a, by - up], [cx, by + s.b - up]], "rgba(70,40,18,0.45)", 1.8);
        stroke(g, [[cx, by + s.b - up], [cx + s.a, by - up]], "rgba(50,28,12,0.5)", 1.8);
        stroke(g, [[cx - s.a, by - up - 2], [cx, by + s.b - up - 2]], "rgba(255,220,170,0.25)", 1);
        for (const [x, y] of [[cx - s.a, by - up + 3], [cx, by + s.b - up + 3], [cx + s.a, by - up + 3]]) {
          blob(g, x, y, 3.4, 4, "#d2a06a");
          blob(g, x, y, 1.4, 1.8, "#8a5a32");
        }
      }
      // дверь на правой стене
      const door = (t: number, up: number): [number, number] => [cx + t * s.a, by + s.b - t * s.b - up];
      path(g, [door(0.18, 0), door(0.42, 0), door(0.42, 34), door(0.18, 34)], "#5b3a22");
      stroke(g, [door(0.18, 0), door(0.18, 34), door(0.42, 34), door(0.42, 0)], "#e0b98a", 2.4);
      stroke(g, [door(0.3, 2), door(0.3, 32)], "rgba(30,16,6,0.5)", 1.2);
      blob(g, ...door(0.37, 16), 1.8, 1.8, "#f3c64f");
      // рождественский венок на двери
      g.strokeStyle = "#2f7a47";
      g.lineWidth = 3.4;
      g.beginPath();
      g.arc(...door(0.3, 25), 5, 0, Math.PI * 2);
      g.stroke();
      blob(g, ...door(0.3, 20), 2.4, 2, "#d5342f");
      // окна: рама, стекло, переплёт и снег на подоконнике
      for (const win of CABIN_WINDOWS) {
        const pts = win.map(([x, y]) => [cx + x, ay + y] as const);
        stroke(g, [...pts, pts[0]], "#f2d9ae", 4.4);
        path(g, pts, "#9fc6e4");
        const mid = (i: number, j: number) => [(pts[i][0] + pts[j][0]) / 2, (pts[i][1] + pts[j][1]) / 2] as const;
        stroke(g, [mid(0, 1), mid(3, 2)], "#6b4326", 1.6);
        stroke(g, [mid(0, 3), mid(1, 2)], "#6b4326", 1.6);
        stroke(g, [pts[0], pts[1]], "#f7fbff", 3.6);
      }
      // сугробы у стен
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        blob(g, cx - s.a + t * s.a, by + t * s.b + 2, 11 + (i % 3) * 3, 4.6, "#f2f8ff");
        blob(g, cx + t * s.a + (t < 0.5 ? 12 : 0), by + s.b - t * s.b + 2, 9 + (i % 2) * 4, 4, "#e4effb");
      }
    },
    (g, cx, by, s) => {
      const ay = by + s.b * 0.55;
      // труба из камня со снежной шапкой
      const [chx, chy] = [cx + CABIN_CHIMNEY[0], ay + CABIN_CHIMNEY[1]];
      path(g, [[chx - 9, chy], [chx, chy + 5], [chx, chy + 38], [chx - 9, chy + 33]], "#a19a92");
      path(g, [[chx, chy + 5], [chx + 9, chy], [chx + 9, chy + 30], [chx, chy + 38]], "#807a73");
      for (let i = 1; i < 4; i++) stroke(g, [[chx - 9, chy + i * 8], [chx, chy + 5 + i * 8], [chx + 9, chy + i * 8]], "rgba(60,54,48,0.5)", 1);
      blob(g, chx, chy + 1, 11, 5, "#ffffff");
      // толстая снежная кромка крыши и сосульки по карнизу
      const eave: [number, number][] = [[cx - s.a - 8, by - s.h + 3], [cx, by + s.b - s.h + 4.8], [cx + s.a + 8, by - s.h + 3]];
      for (let side = 0; side < 2; side++) {
        const [from, to] = [eave[side], eave[side + 1]];
        for (let i = 1; i < 11; i++) {
          const t = i / 11;
          const x = from[0] + (to[0] - from[0]) * t;
          const y = from[1] + (to[1] - from[1]) * t;
          const len = 5 + ((i * 7 + side * 3) % 5) * 2.4;
          path(g, [[x - 2.2, y], [x + 2.2, y], [x, y + len]], "rgba(210,238,255,0.95)");
        }
      }
      stroke(g, eave, "#c6daf2", 8);
      stroke(g, eave.map(([x, y]) => [x, y - 2] as const), "#ffffff", 6);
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
    // сноп пшеницы: три колоса с зёрнами
    g.strokeStyle = "#a9791f";
    g.lineWidth = 1.2;
    g.lineCap = "round";
    for (const [tip, lean] of [[5, -0.35], [10, 0], [15, 0.35]] as const) {
      g.beginPath();
      g.moveTo(10, 15);
      g.lineTo(tip, 5);
      g.stroke();
      g.fillStyle = "#f0c14b";
      for (const [dx, dy, a] of [[0, -2.5, 0], [-1.6, 0, -0.6], [1.6, 0, 0.6], [-1.6, 2.6, -0.6], [1.6, 2.6, 0.6]] as const) {
        g.beginPath();
        g.ellipse(tip + dx, 5 + dy, 1.1, 2, a + lean, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = "#c2452f";
    g.fillRect(7.5, 11.5, 5, 1.6);
  } else if (code === "i") {
    g.fillStyle = "#6c7a8c";
    g.beginPath();
    g.roundRect(2, 3, 16, 10, 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.3)";
    g.fillRect(4, 4, 12, 2);
  } else if (code === "a" || code === "p") {
    // яблоко / груша
    g.fillStyle = code === "a" ? "#d9363e" : "#c8d35a";
    g.beginPath();
    if (code === "a") g.arc(10, 9, 6, 0, Math.PI * 2);
    else {
      g.arc(10, 11, 5.4, 0, Math.PI * 2);
      g.arc(10, 6, 3.4, 0, Math.PI * 2);
    }
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.45)";
    g.fillRect(7, 7, 2, 2);
    g.fillStyle = "#3f8f4a";
    g.beginPath();
    g.ellipse(12.5, 3.2, 3, 1.6, -0.5, 0, Math.PI * 2);
    g.fill();
  } else if (code === "b") {
    g.fillStyle = "#3b5fd6";
    for (const [x, y] of [[7, 10], [13, 10], [10, 6]]) {
      g.beginPath();
      g.arc(x, y, 3.8, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(255,255,255,0.5)";
    g.fillRect(6, 8.5, 1.4, 1.4);
  } else if (code === "h") {
    g.strokeStyle = "#d9a93a";
    g.lineWidth = 1.6;
    for (const x of [6, 10, 14]) {
      g.beginPath();
      g.moveTo(x, 14);
      g.lineTo(x, 3);
      g.stroke();
    }
  } else if (code === "r") {
    g.fillStyle = "#c58a3a";
    g.beginPath();
    g.ellipse(10, 8.5, 8, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e7b36b";
    g.beginPath();
    g.ellipse(10, 7.5, 6.4, 3.6, 0, 0, Math.PI * 2);
    g.fill();
    // надрезы на корочке: сразу видно, что это буханка хлеба
    g.strokeStyle = "#a86a22";
    g.lineWidth = 1.2;
    g.lineCap = "round";
    for (const x of [6.5, 10, 13.5]) {
      g.beginPath();
      g.moveTo(x - 1.2, 9);
      g.lineTo(x + 1.2, 5.6);
      g.stroke();
    }
  } else if (code === "W") {
    for (const [x, y, r, color] of [[7, 10, 4.6, "#8b857c"], [13, 10, 4.6, "#a7a096"], [10, 6, 4.4, "#bdb7ac"]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  } else if (code === "c") {
    g.fillStyle = "#6fd6f0";
    g.beginPath();
    g.moveTo(10, 1.5);
    g.lineTo(16, 7);
    g.lineTo(10, 14.5);
    g.lineTo(4, 7);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.beginPath();
    g.moveTo(10, 1.5);
    g.lineTo(13, 7);
    g.lineTo(10, 7);
    g.closePath();
    g.fill();
  } else if (code === "q") {
    // ведро с водой
    g.fillStyle = "#8a8f99";
    g.beginPath();
    g.moveTo(4, 5);
    g.lineTo(16, 5);
    g.lineTo(14.5, 14);
    g.lineTo(5.5, 14);
    g.closePath();
    g.fill();
    g.fillStyle = "#4fb6ee";
    g.beginPath();
    g.ellipse(10, 5.2, 6, 1.8, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#5c616b";
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(10, 5, 5.4, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.35)";
    g.fillRect(6, 7, 1.6, 5);
  } else if (code === "k" || code === "o" || code === "g") {
    // рыба: карась, окунь, золотая
    g.fillStyle = code === "g" ? "#f5b82e" : code === "o" ? "#7aa6c9" : "#b9b3a0";
    g.beginPath();
    g.ellipse(9, 8, 6.5, 4, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(14.5, 8);
    g.lineTo(19, 4.5);
    g.lineTo(19, 11.5);
    g.closePath();
    g.fill();
    g.fillStyle = "#222";
    g.beginPath();
    g.arc(5.5, 7, 0.9, 0, Math.PI * 2);
    g.fill();
  } else if (code === "u") {
    // гриб
    g.fillStyle = "#f1e6d0";
    g.fillRect(8, 8, 4, 6);
    g.fillStyle = "#c4573a";
    g.beginPath();
    g.ellipse(10, 8, 7, 5, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = "#fff";
    for (const [x, y] of [[7, 6], [11, 5], [13.5, 7]]) {
      g.beginPath();
      g.arc(x, y, 0.9, 0, Math.PI * 2);
      g.fill();
    }
  } else if (code === "e") {
    // семена: мешочек
    g.fillStyle = "#b99363";
    g.beginPath();
    g.ellipse(10, 9.5, 6, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#8a6a3d";
    g.fillRect(7, 3, 6, 3);
    g.fillStyle = "#5ea04a";
    for (const [x, y] of [[8, 10], [12, 9], [10, 12]]) {
      g.beginPath();
      g.ellipse(x, y, 1.4, 0.8, 0.6, 0, Math.PI * 2);
      g.fill();
    }
  } else if (code === "v") {
    // морковь
    g.fillStyle = "#ee8a2a";
    g.beginPath();
    g.moveTo(3, 6);
    g.lineTo(15, 4);
    g.lineTo(18, 9);
    g.closePath();
    g.moveTo(3, 6);
    g.lineTo(15, 12);
    g.lineTo(15, 4);
    g.fill();
    g.fillStyle = "#4aa03c";
    g.beginPath();
    g.ellipse(3.5, 6.5, 3, 1.5, -0.4, 0, Math.PI * 2);
    g.fill();
  } else if (code === "t") {
    // картофель
    g.fillStyle = "#c9a35e";
    g.beginPath();
    g.ellipse(10, 8.5, 7, 5, 0.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#8a6a35";
    for (const [x, y] of [[7, 7], [12, 10], [10, 6]]) g.fillRect(x, y, 1.2, 1.2);
  } else if (code === "d") {
    // помидор
    g.fillStyle = "#df3b33";
    g.beginPath();
    g.arc(10, 9, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#4aa03c";
    g.beginPath();
    g.ellipse(10, 4, 3, 1.2, 0, 0, Math.PI * 2);
    g.fill();
  } else if (code === "l") {
    // шерсть: клубок
    g.fillStyle = "#f4f1ea";
    for (const [x, y] of [[7, 9], [13, 9], [10, 6], [10, 11]]) {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "rgba(120,110,100,0.4)";
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(10, 8.5, 4, 0.3, 2.4);
    g.stroke();
  } else if (code === "H") {
    // лечебная трава: зелёный пучок с мелкими белыми цветками
    g.strokeStyle = "#3f8a37";
    g.lineWidth = 1.4;
    for (const [x, a] of [[6, -0.5], [10, 0], [14, 0.5]] as const) {
      g.beginPath();
      g.moveTo(10, 14);
      g.quadraticCurveTo(10 + (x - 10) * 0.5, 9, x + a * 2, 4);
      g.stroke();
    }
    g.fillStyle = "#5fb04a";
    for (const [x, y, r] of [[5, 6, -0.6], [15, 6, 0.6], [8, 9, -0.4], [12, 9, 0.4], [10, 5, 0]] as const) {
      g.beginPath();
      g.ellipse(x, y, 3, 1.5, r + Math.PI / 2, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#ffffff";
    for (const [x, y] of [[6, 3], [10, 2], [14, 3.4]]) {
      g.beginPath();
      g.arc(x, y, 1.5, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#f2d04a";
    g.fillRect(9.5, 1.5, 1, 1);
  } else if (code === "Y") {
    // бинт: свёрнутый рулон со свободным краем
    g.fillStyle = "#f5efe2";
    g.beginPath();
    g.roundRect(2, 4, 14, 9, 4);
    g.fill();
    g.strokeStyle = "rgba(140,120,90,0.55)";
    g.lineWidth = 0.8;
    g.stroke();
    g.beginPath();
    g.ellipse(14.5, 8.5, 2.2, 4.4, 0, 0, Math.PI * 2);
    g.fillStyle = "#fffaf0";
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(5, 7);
    g.lineTo(12, 7);
    g.moveTo(5, 10);
    g.lineTo(12, 10);
    g.stroke();
    g.fillStyle = "#d9544a";
    g.fillRect(8, 4.2, 2.2, 8.6);
  } else if (code === "D") {
    // лечебный отвар: янтарная склянка с зелёной жидкостью и пробкой
    g.fillStyle = "#b98a4a";
    g.fillRect(8, 1, 4, 3);
    g.fillStyle = "rgba(210,235,225,0.9)";
    g.beginPath();
    g.moveTo(8, 3);
    g.lineTo(12, 3);
    g.lineTo(12, 6);
    g.lineTo(16, 12);
    g.quadraticCurveTo(16.5, 15, 13.5, 15);
    g.lineTo(6.5, 15);
    g.quadraticCurveTo(3.5, 15, 4, 12);
    g.lineTo(8, 6);
    g.closePath();
    g.fill();
    g.fillStyle = "#4fae55";
    g.beginPath();
    g.moveTo(6.2, 10);
    g.lineTo(13.8, 10);
    g.lineTo(15.2, 12.2);
    g.quadraticCurveTo(15.4, 14, 13.4, 14);
    g.lineTo(6.6, 14);
    g.quadraticCurveTo(4.6, 14, 4.8, 12.2);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.7)";
    g.fillRect(7.5, 7, 1.2, 3);
  } else if (code === "K") {
    // аптечка: белый ящик с красным крестом и ручкой
    g.strokeStyle = "#6a6f78";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(7, 4);
    g.lineTo(7, 2.5);
    g.lineTo(13, 2.5);
    g.lineTo(13, 4);
    g.stroke();
    g.fillStyle = "#f6f6f2";
    g.beginPath();
    g.roundRect(2, 4, 16, 11, 2);
    g.fill();
    g.strokeStyle = "#9aa0a8";
    g.lineWidth = 0.9;
    g.stroke();
    g.fillStyle = "#d8352f";
    g.fillRect(9, 6, 2, 7);
    g.fillRect(6.5, 8.5, 7, 2);
  } else if (code === "G") {
    // золотая руда: серый камень с самородками
    const grd = g.createLinearGradient(2, 2, 18, 14);
    grd.addColorStop(0, "#9aa0aa");
    grd.addColorStop(1, "#5f6670");
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(3, 13);
    g.lineTo(2, 8);
    g.lineTo(6, 3);
    g.lineTo(14, 3);
    g.lineTo(18, 8);
    g.lineTo(17, 13);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(30,36,44,0.45)";
    g.stroke();
    g.fillStyle = "#f2c94c";
    for (const [x, y, r] of [[7, 7, 1.9], [12, 5.5, 1.5], [13.5, 10, 2], [8.5, 11, 1.3]] as [number, number, number][]) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(255,255,255,0.7)";
    g.fillRect(6.4, 6.2, 1, 1);
    g.fillRect(13, 9.2, 1, 1);
  } else if (code === "B") {
    // золотой слиток
    const grd = g.createLinearGradient(2, 3, 2, 14);
    grd.addColorStop(0, "#ffe27a");
    grd.addColorStop(1, "#d9a526");
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(1.5, 13);
    g.lineTo(5, 4);
    g.lineTo(15, 4);
    g.lineTo(18.5, 13);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(120,80,10,0.7)";
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.fillRect(6.5, 5.4, 6, 1.6);
    g.fillStyle = "rgba(150,100,10,0.35)";
    g.fillRect(4, 11, 12, 1.6);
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

/** Ягодный куст: зелёный холмик с ягодами (еда). */
export function bushSprite(variant: number): Sprite {
  const { cv, g } = make(70, 56);
  shadow(g, 35, 46, 26, 8);
  const berry = ["#f2c230", "#f7d24c", "#e9b320"][variant % 3];
  for (const [x, y, r] of [[22, 34, 15], [48, 34, 15], [35, 26, 18]] as [number, number, number][]) blob(g, x, y, r, "#3f8f4a", "#7ccb6a");
  g.fillStyle = berry;
  for (const [x, y] of [[26, 30], [40, 22], [48, 34], [32, 38], [20, 38], [44, 28]]) {
    g.beginPath();
    g.arc(x, y, 3.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.fillRect(x - 1.2, y - 1.6, 1.4, 1.4);
    g.fillStyle = berry;
  }
  return { cv, ax: 35, ay: 46, k: 1 / SS };
}

export function bushStubSprite(): Sprite {
  const { cv, g } = make(50, 36);
  shadow(g, 25, 28, 16, 5, 0.16);
  g.strokeStyle = "#7a5a34";
  g.lineWidth = 2;
  for (const [x, y] of [[18, 22], [25, 18], [32, 22]]) {
    g.beginPath();
    g.moveTo(25, 28);
    g.lineTo(x, y);
    g.stroke();
  }
  return { cv, ax: 25, ay: 28, k: 1 / SS };
}

/** Железная руда: тёмная порода с рыжими/голубыми прожилками. */
export function oreSprite(variant: number): Sprite {
  const { cv, g } = make(80, 64);
  shadow(g, 40, 54, 28, 9);
  const p: [number, number][][] = [
    [[12, 50], [10, 32], [24, 16], [44, 12], [62, 22], [70, 40], [62, 52]],
    [[10, 50], [16, 28], [32, 14], [54, 16], [68, 30], [72, 48], [58, 54]],
  ];
  const q = p[variant % 2];
  const grd = g.createLinearGradient(20, 10, 64, 54);
  grd.addColorStop(0, "#6b727d");
  grd.addColorStop(1, "#383d46");
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(q[0][0], q[0][1]);
  for (const [x, y] of q.slice(1)) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(20,25,30,0.5)";
  g.lineWidth = 1.5;
  g.stroke();
  for (const [x, y, c] of [[30, 28, "#e8a24c"], [46, 22, "#7fc6f0"], [50, 38, "#e8a24c"], [26, 42, "#7fc6f0"]] as [number, number, string][]) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x, y - 6);
    g.lineTo(x + 5, y);
    g.lineTo(x, y + 6);
    g.lineTo(x - 5, y);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.5)";
    g.fillRect(x - 1, y - 3, 2, 2);
  }
  return { cv, ax: 40, ay: 54, k: 1 / SS };
}

const wood = (g: CanvasRenderingContext2D, x: number, y: number, n: number) => {
  // штабель брёвен
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    g.fillStyle = "#9a6a3c";
    g.beginPath();
    g.roundRect(x + col * 11 - (row % 2) * 5, y - row * 8, 18, 8, 4);
    g.fill();
    g.fillStyle = "#d9b27c";
    g.beginPath();
    g.ellipse(x + col * 11 - (row % 2) * 5 + 16, y - row * 8 + 4, 2.4, 3.8, 0, 0, Math.PI * 2);
    g.fill();
  }
};

export function sawmillSprite(): Sprite {
  return house(
    { a: 72, b: 36, h: 32, roofH: 30, wallL: "#c8a06a", wallR: "#b08850", roofL: "#6f8c5a", roofR: "#587547" },
    (g, cx, by, s) => {
      // открытый проём и циркулярная пила на правой стене
      g.fillStyle = "#4b3018";
      g.beginPath();
      g.moveTo(cx + 12, by + s.b * 0.85);
      g.lineTo(cx + 46, by + s.b * 0.45);
      g.lineTo(cx + 46, by + s.b * 0.45 - 22);
      g.lineTo(cx + 12, by + s.b * 0.85 - 22);
      g.closePath();
      g.fill();
      g.fillStyle = "#c9d0d8";
      g.beginPath();
      g.arc(cx + 56, by + 2, 13, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#7d8590";
      g.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.beginPath();
        g.moveTo(cx + 56 + Math.cos(a) * 5, by + 2 + Math.sin(a) * 5);
        g.lineTo(cx + 56 + Math.cos(a) * 13, by + 2 + Math.sin(a) * 13);
        g.stroke();
      }
      wood(g, cx - 78, by + 30, 6);
    },
  );
}

export function farmSprite(): Sprite {
  return house(
    { a: 66, b: 33, h: 42, roofH: 42, wallL: "#d7584a", wallR: "#b8453a", roofL: "#8c6a44", roofR: "#755634" },
    (g, cx, by, s) => {
      // двустворчатые ворота сарая и белый крест
      g.fillStyle = "#f4e9d6";
      g.beginPath();
      g.moveTo(cx + 10, by + s.b * 0.8);
      g.lineTo(cx + 42, by + s.b * 0.42);
      g.lineTo(cx + 42, by + s.b * 0.42 - 26);
      g.lineTo(cx + 10, by + s.b * 0.8 - 26);
      g.closePath();
      g.fill();
      g.strokeStyle = "#b8453a";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx + 10, by + s.b * 0.8);
      g.lineTo(cx + 42, by + s.b * 0.42 - 26);
      g.moveTo(cx + 42, by + s.b * 0.42);
      g.lineTo(cx + 10, by + s.b * 0.8 - 26);
      g.stroke();
      // тюки сена
      for (const [x, y] of [[-70, 26], [-56, 30]]) {
        g.fillStyle = "#e6c15a";
        g.beginPath();
        g.roundRect(cx + x, by + y, 20, 14, 4);
        g.fill();
        g.strokeStyle = "#b8923a";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(cx + x + 7, by + y);
        g.lineTo(cx + x + 7, by + y + 14);
        g.moveTo(cx + x + 14, by + y);
        g.lineTo(cx + x + 14, by + y + 14);
        g.stroke();
      }
    },
  );
}

export function bakerySprite(): Sprite {
  return house(
    { a: 62, b: 31, h: 40, roofH: 34, wallL: "#f6e7cf", wallR: "#e5cfa6", roofL: "#d9843a", roofR: "#b86b2b" },
    (g, cx, by, s) => {
      // арочное окно-прилавок и вывеска-булка
      g.fillStyle = "#f6c76a";
      g.beginPath();
      g.moveTo(cx + 12, by + s.b * 0.78);
      g.lineTo(cx + 40, by + s.b * 0.46);
      g.lineTo(cx + 40, by + s.b * 0.46 - 22);
      g.lineTo(cx + 12, by + s.b * 0.78 - 22);
      g.closePath();
      g.fill();
      g.fillStyle = "#c58a3a";
      g.beginPath();
      g.ellipse(cx - 28, by - 2, 12, 8, -0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#e7b36b";
      g.beginPath();
      g.ellipse(cx - 28, by - 4, 10, 6, -0.4, 0, Math.PI * 2);
      g.fill();
    },
    (g, cx, by, s) => {
      // труба
      g.fillStyle = "#8a6a55";
      g.fillRect(cx + 18, by - s.h - s.roofH * 0.9 - 8, 12, 22);
      g.fillStyle = "#6b5040";
      g.fillRect(cx + 16, by - s.h - s.roofH * 0.9 - 11, 16, 5);
    },
  );
}

export function towerSprite(): Sprite {
  return house(
    { a: 34, b: 17, h: 92, roofH: 38, wallL: "#d3d6dc", wallR: "#b4b8c0", roofL: "#4f7fb8", roofR: "#3d6a9e" },
    (g, cx, by, s) => {
      // бойница и каменная кладка
      g.fillStyle = "#3a3f47";
      g.fillRect(cx + 10, by - 56, 6, 16);
      g.strokeStyle = "rgba(0,0,0,0.14)";
      g.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        g.beginPath();
        g.moveTo(cx - 34, by - i * 15 + 4);
        g.lineTo(cx, by + s.b - i * 15 + 4);
        g.lineTo(cx + 34, by - i * 15 + 4);
        g.stroke();
      }
    },
    (g, cx, by, s) => {
      // флажок на шпиле
      const ty = by - s.h - s.roofH;
      g.strokeStyle = "#5a3a20";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, ty);
      g.lineTo(cx, ty - 22);
      g.stroke();
      g.fillStyle = "#e5534b";
      g.beginPath();
      g.moveTo(cx, ty - 22);
      g.lineTo(cx + 16, ty - 17);
      g.lineTo(cx, ty - 12);
      g.closePath();
      g.fill();
    },
  );
}

export function castleSprite(): Sprite {
  return house(
    { a: 100, b: 50, h: 62, roofH: 58, wallL: "#e4e0d6", wallR: "#c9c4b6", roofL: "#4a74b0", roofR: "#3b5f94" },
    (g, cx, by, s) => {
      // ворота-арка и бойницы
      g.fillStyle = "#6b4526";
      g.beginPath();
      g.moveTo(cx + 18, by + s.b * 0.86);
      g.lineTo(cx + 62, by + s.b * 0.42);
      g.lineTo(cx + 62, by + s.b * 0.42 - 34);
      g.lineTo(cx + 18, by + s.b * 0.86 - 34);
      g.closePath();
      g.fill();
      g.strokeStyle = "#3a2410";
      g.lineWidth = 1.4;
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        g.beginPath();
        g.moveTo(cx + 18 + 44 * t, by + s.b * 0.86 - 44 * t * 0.5 * 1.0);
        g.lineTo(cx + 18 + 44 * t, by + s.b * 0.86 - 34 - 44 * t * 0.5 * 1.0);
        g.stroke();
      }
      g.fillStyle = "#3a3f47";
      for (const x of [-60, -36, -12]) g.fillRect(cx + x, by - 32 + (x + 60) * 0.3, 6, 14);
      // боковые башенки
      for (const sx of [-1, 1]) {
        const tx = cx + sx * (s.a + 6);
        g.fillStyle = sx < 0 ? "#e4e0d6" : "#c9c4b6";
        g.fillRect(tx - 14, by - 74, 28, 74);
        g.fillStyle = "#4a74b0";
        g.beginPath();
        g.moveTo(tx - 18, by - 74);
        g.lineTo(tx, by - 112);
        g.lineTo(tx + 18, by - 74);
        g.closePath();
        g.fill();
      }
    },
    (g, cx, by, s) => {
      const ty = by - s.h - s.roofH;
      g.strokeStyle = "#5a3a20";
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(cx, ty);
      g.lineTo(cx, ty - 30);
      g.stroke();
      g.fillStyle = "#e0112b";
      g.beginPath();
      g.moveTo(cx, ty - 30);
      g.lineTo(cx + 22, ty - 23);
      g.lineTo(cx, ty - 16);
      g.closePath();
      g.fill();
    },
  );
}

/** Плодовое дерево: обычная крона с плодами (`fruit`) или без (урожай ждёт метки роста). Дерево не пропадает. */
export function fruitTreeSprite(kind: "apple" | "pear", variant: number, fruit: boolean): Sprite {
  const sp = treeSprite(variant);
  if (!fruit) return sp;
  // контекст спрайта уже масштабирован на SS (make)
  const g = sp.cv.getContext("2d")!;
  g.save();
  const col = kind === "apple" ? ["#d9363e", "#ff8a80"] : ["#c9d44f", "#f2f7a3"];
  const spots: [number, number][] = [[34, 60], [52, 52], [64, 66], [44, 74], [58, 82], [30, 78], [48, 40], [70, 76]];
  for (const [x, y] of spots) {
    blob(g, x, y, 4.6, col[0], col[1]);
    g.fillStyle = "rgba(60,30,10,0.55)";
    g.fillRect(x - 0.5, y - 6, 1, 2.4);
  }
  g.restore();
  return sp;
}

/** Ягодный куст острова фруктов: с ягодами или голый (после сбора). */
export function berryBushSprite(variant: number, fruit: boolean): Sprite {
  const { cv, g } = make(70, 56);
  shadow(g, 35, 46, 26, 8);
  for (const [x, y, r] of [[22, 34, 15], [48, 34, 15], [35, 26, 18]] as [number, number, number][]) blob(g, x, y, r, "#2f7d4a", "#6fc47a");
  if (fruit) {
    const berry = ["#6b3fc4", "#2f5fd0", "#c43f8a"][variant % 3];
    g.fillStyle = berry;
    for (const [x, y] of [[26, 30], [40, 22], [48, 34], [32, 38], [20, 38], [44, 28], [36, 32], [52, 40]]) {
      g.beginPath();
      g.arc(x, y, 3.6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.55)";
      g.fillRect(x - 1.2, y - 1.6, 1.4, 1.4);
      g.fillStyle = berry;
    }
  }
  return { cv, ax: 35, ay: 46, k: 1 / SS };
}

/** Рынок: домик-лавка с полосатым навесом и прилавком. */
export function marketSprite(): Sprite {
  return house(
    { a: 66, b: 33, h: 36, roofH: 26, wallL: "#f1dcb4", wallR: "#dcc08c", roofL: "#e0b13c", roofR: "#c4952a" },
    (g, cx, by, s) => {
      // прилавок с товарами на правой стене
      g.fillStyle = "#8a5a32";
      g.beginPath();
      g.moveTo(cx + 8, by + s.b * 0.85);
      g.lineTo(cx + 52, by + s.b * 0.34);
      g.lineTo(cx + 52, by + s.b * 0.34 - 14);
      g.lineTo(cx + 8, by + s.b * 0.85 - 14);
      g.closePath();
      g.fill();
      const goods = ["#d9363e", "#e8b04a", "#7a45c8", "#6fa84a"];
      goods.forEach((c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(cx + 16 + i * 10, by + s.b * 0.78 - i * 5.6 - 17, 4.2, 0, Math.PI * 2);
        g.fill();
      });
      // монета-вывеска на левой стене
      g.fillStyle = "#f2c84a";
      g.beginPath();
      g.arc(cx - 32, by - 4, 11, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#a87818";
      g.lineWidth = 1.6;
      g.stroke();
      g.fillStyle = "#a87818";
      g.fillRect(cx - 33, by - 10, 2.4, 12);
    },
    (g, cx, by, s) => {
      // полосы навеса на крыше
      g.fillStyle = "rgba(255,255,255,0.7)";
      for (const t of [0.25, 0.5, 0.75]) {
        g.beginPath();
        g.moveTo(cx - s.a * (1 - t) - 4, by - s.h + 3 - (s.roofH * t * 0.2));
        g.lineTo(cx, by - s.h - s.roofH + t * 4);
        g.lineTo(cx + 3, by - s.h - s.roofH + t * 4 + 3);
        g.lineTo(cx - s.a * (1 - t) + 2, by - s.h + 3 - (s.roofH * t * 0.2) + 3);
        g.closePath();
        g.fill();
      }
    },
  );
}


/** Казарма: приземистое каменное здание с красной крышей, щит со скрещенными мечами на стене и флагом. */
export function barracksSprite(): Sprite {
  return house(
    { a: 64, b: 32, h: 44, roofH: 30, wallL: "#c9ccd4", wallR: "#a9adb8", roofL: "#b8403a", roofR: "#97322e" },
    (g, cx, by, s) => {
      // щит с мечами на правой стене
      const sx = cx + 30;
      const sy = by + s.b * 0.55 - 20;
      g.fillStyle = "#3d6aa8";
      g.beginPath();
      g.moveTo(sx - 11, sy - 12);
      g.lineTo(sx + 11, sy - 18);
      g.lineTo(sx + 11, sy + 2);
      g.quadraticCurveTo(sx, sy + 16, sx - 11, sy + 8);
      g.closePath();
      g.fill();
      g.strokeStyle = "#f2c84a";
      g.lineWidth = 1.6;
      g.stroke();
      g.strokeStyle = "#e8eef6";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(sx - 7, sy - 8);
      g.lineTo(sx + 7, sy + 4);
      g.moveTo(sx + 7, sy - 12);
      g.lineTo(sx - 7, sy + 2);
      g.stroke();
      // ворота на левой стене
      g.fillStyle = "#5a3a20";
      g.beginPath();
      g.moveTo(cx - 44, by + 8);
      g.lineTo(cx - 22, by + 19);
      g.lineTo(cx - 22, by - 8);
      g.lineTo(cx - 44, by - 19);
      g.closePath();
      g.fill();
    },
    (g, cx, by, s) => {
      const ty = by - s.h - s.roofH;
      g.strokeStyle = "#5a3a20";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, ty);
      g.lineTo(cx, ty - 20);
      g.stroke();
      g.fillStyle = "#3d6aa8";
      g.beginPath();
      g.moveTo(cx, ty - 20);
      g.lineTo(cx + 15, ty - 15);
      g.lineTo(cx, ty - 10);
      g.closePath();
      g.fill();
    },
  );
}

/** Логово волков: тёмная пещера в скале с костями у входа. Опорная точка - центр основания. */
export function lairSprite(): Sprite {
  const W = 190;
  const H = 150;
  const { cv, g } = make(W, H);
  const cx = W / 2;
  const by = H - 26;
  shadow(g, cx, by + 6, 80, 22, 0.3);
  const rockG = g.createLinearGradient(0, by - 100, 0, by + 10);
  rockG.addColorStop(0, "#6f6a7a");
  rockG.addColorStop(1, "#3d3a48");
  g.fillStyle = rockG;
  g.beginPath();
  g.moveTo(cx - 84, by + 4);
  g.bezierCurveTo(cx - 90, by - 50, cx - 50, by - 104, cx, by - 100);
  g.bezierCurveTo(cx + 54, by - 102, cx + 92, by - 50, cx + 84, by + 4);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(0,0,0,0.3)";
  g.lineWidth = 2;
  g.stroke();
  // пасть пещеры
  g.fillStyle = "#14121c";
  g.beginPath();
  g.moveTo(cx - 36, by + 2);
  g.bezierCurveTo(cx - 40, by - 46, cx - 18, by - 62, cx, by - 62);
  g.bezierCurveTo(cx + 18, by - 62, cx + 40, by - 46, cx + 36, by + 2);
  g.closePath();
  g.fill();
  // глаза во тьме
  g.fillStyle = "#e5534b";
  for (const dx of [-9, 9]) {
    g.beginPath();
    g.ellipse(cx + dx, by - 26, 3.2, 2, 0, 0, Math.PI * 2);
    g.fill();
  }
  // клыки-сталактиты
  g.fillStyle = "#d8d4c8";
  for (let i = -3; i <= 3; i++) {
    g.beginPath();
    g.moveTo(cx + i * 10 - 4, by - 58 + Math.abs(i) * 2);
    g.lineTo(cx + i * 10, by - 44 + Math.abs(i));
    g.lineTo(cx + i * 10 + 4, by - 58 + Math.abs(i) * 2);
    g.closePath();
    g.fill();
  }
  // кости у входа
  g.strokeStyle = "#e9e4d4";
  g.lineWidth = 3;
  g.lineCap = "round";
  for (const [x, y, l] of [[-58, 10, 14], [52, 14, 12], [-30, 18, 10]] as number[][]) {
    g.beginPath();
    g.moveTo(cx + x - l / 2, by + y);
    g.lineTo(cx + x + l / 2, by + y - 4);
    g.stroke();
  }
  return { cv, ax: cx, ay: by, k: 1 / SS };
}

/* ---------------------------------------------------------------- острова ---- */

export interface Layer {
  cv: HTMLCanvasElement;
  /** Isо-координаты левого верхнего угла полотна и масштаб (пиксель полотна -> iso-единицы). */
  sx0: number;
  sy0: number;
  k: number;
}

/** Зимнее оформление острова: снег на земле и свой забор поверх него. */
export interface IslandWinter {
  ground: (L: Layer) => void;
  fence: (g: CanvasRenderingContext2D, runs: [number, number][][]) => void;
}

const GS = 0.7;
const FENCE_IN = 26;
const P = (x: number, y: number): [number, number] => [(x - y) * ISO_X, (x + y) * ISO_Y];

/** Проёмы забора острова: где к нему подходят мосты (с обеих сторон моста). Интервалы вдоль края в мировых координатах. */
export function fenceGaps(terr: number, homePier = false, river = false): { edge: "n" | "s" | "e" | "w"; a: number; b: number }[] {
  const out: { edge: "n" | "s" | "e" | "w"; a: number; b: number }[] = [];
  for (const t of TERRITORIES) {
    if (!t.bridge) continue;
    const r = t.bridge.rect;
    if (t.bridge.axis === "x") {
      if (t.id === terr) out.push({ edge: "w", a: r.y0 - 12, b: r.y1 + 12 });
      if (t.bridge.from === terr) out.push({ edge: "e", a: r.y0 - 12, b: r.y1 + 12 });
    } else {
      if (t.id === terr) out.push({ edge: "n", a: r.x0 - 12, b: r.x1 + 12 });
      if (t.bridge.from === terr) out.push({ edge: "s", a: r.x0 - 12, b: r.x1 + 12 });
    }
  }
  // секретные врата встроены в восточную границу острова логова: секции забора вынимаются
  if (terr === SECRET.gate.territory) out.push({ edge: "e", a: SECRET.gate.y - SECRET.fenceGap, b: SECRET.gate.y + SECRET.fenceGap });
  const pier = terr === FOX_PIER.territory ? FOX_PIER : terr === PIER.territory && homePier ? PIER : null;
  if (pier) out.push({ edge: pier.direction === 1 ? "s" : "n", a: pier.x - pier.half - 10, b: pier.x + pier.half + 10 });
  if (river) {
    // проёмы под мини-причалы разлившейся реки
    for (const l of openLandings(99)) if (l.territory === terr) out.push({ edge: l.edge, a: landingGeom(l).gap[0], b: landingGeom(l).gap[1] });
  }
  return out;
}

/** Участки забора вдоль стороны без проёмов: для каждого - расстояния столбиков от начала стороны. */
function fencePosts(len: number, gaps: [number, number][]): number[][] {
  const cuts: [number, number][] = [];
  let cur = 0;
  for (const [a, b] of [...gaps].sort((x, y) => x[0] - y[0])) {
    if (a > cur) cuts.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (cur < len) cuts.push([cur, len]);
  return cuts.map(([a, b]) => {
    const n = Math.max(1, Math.round((b - a) / 50));
    return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  });
}

/** Летний забор по участку из изо-точек столбиков. */
function fenceRun(g: CanvasRenderingContext2D, pp: [number, number][]) {
  g.lineCap = "round";
  g.strokeStyle = "rgba(60,35,15,0.28)";
  g.lineWidth = 5;
  g.beginPath();
  pp.forEach(([x, y], i) => (i ? g.lineTo(x, y + 3) : g.moveTo(x, y + 3)));
  g.stroke();
  for (const h of [10, 20]) {
    g.strokeStyle = h === 20 ? "#c99a62" : "#b0824d";
    g.lineWidth = 4;
    g.beginPath();
    pp.forEach(([x, y], i) => (i ? g.lineTo(x, y - h) : g.moveTo(x, y - h)));
    g.stroke();
  }
  for (const [x, y] of pp) {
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

/** Смешивание двух #rrggbb (k = 0 - a, 1 - b). */
function mixHex(a: string, b: string, k: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k);
  return "#" + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

/**
 * Основание острова: две видимые боковые грани (юго-западная светлее юго-восточной), тонкая травяная кромка сверху,
 * слои почвы, камешки и редкие корни, бирюзовая полоска воды у подножия. Всё рисуется один раз в кэш спрайта острова.
 * Грани - параллелограммы по рёбрам ромба `ll`-`bb` и `bb`-`rr`; на углах они сходятся без щелей (перекрытие в 1 px под общей вертикальной кромкой).
 */
function earthPolished(g: CanvasRenderingContext2D, c: { ll: [number, number]; bb: [number, number]; rr: [number, number] }, th: number, seed: number, top: string, bot: string) {
  const { ll, bb, rr } = c;
  const r = rng(seed ^ 0x2ac3d1);
  const faces: { a: [number, number]; b: [number, number]; light: number }[] = [
    { a: ll, b: bb, light: 1 },
    { a: bb, b: rr, light: 0 },
  ];
  // вода у основания: бирюзовая полоска под нижней кромкой (две линии, без размытия)
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const [w, col] of [[9, "rgba(96,200,200,0.30)"], [4, "rgba(176,238,228,0.55)"]] as [number, string][]) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(ll[0], ll[1] + th + 3);
    g.lineTo(bb[0], bb[1] + th + 3);
    g.lineTo(rr[0], rr[1] + th + 3);
    g.stroke();
  }
  for (const f of faces) {
    const { a, b, light } = f;
    // цвета грани: светлая юго-западная и более тёмная юго-восточная
    const k0 = light ? 0.0 : 0.17, k1 = light ? 0.0 : 0.17;
    const topC = mixHex(light ? mixHex(top, "#ffffff", 0.1) : top, "#000000", k0);
    const botC = mixHex(light ? mixHex(bot, "#ffffff", 0.08) : bot, "#000000", k1);
    const grad = g.createLinearGradient(0, Math.min(a[1], b[1]), 0, Math.max(a[1], b[1]) + th);
    grad.addColorStop(0, topC);
    grad.addColorStop(1, botC);
    const ext = light ? 1 : 0; // светлая грань заходит на 1 px под соседнюю: шва нет
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0] + ext, b[1]);
    g.lineTo(b[0] + ext, b[1] + th);
    g.lineTo(a[0], a[1] + th);
    g.closePath();
    g.fill();
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = (t: number, d: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + d * th];
    // слои почвы: две мягкие волнистые полосы
    for (const [d0, col] of [[0.42, "rgba(40,22,8,0.10)"], [0.7, "rgba(255,225,170,0.07)"]] as [number, string][]) {
      g.strokeStyle = col;
      g.lineWidth = d0 < 0.5 ? 5 : 4;
      g.beginPath();
      const ph = r() * 6;
      const n = Math.max(6, Math.round(len / 26));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const [x, y] = at(t, d0 + Math.sin(t * len * 0.045 + ph) * 0.035);
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    // камешки
    const stones = Math.max(3, Math.round(len / 70));
    for (let i = 0; i < stones; i++) {
      const [x, y] = at(0.05 + r() * 0.9, 0.3 + r() * 0.55);
      const rx = 3.2 + r() * 2.6;
      g.fillStyle = r() < 0.5 ? "rgba(168,150,128,0.9)" : "rgba(122,106,90,0.9)";
      g.beginPath();
      g.ellipse(x, y, rx, rx * 0.62, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.28)";
      g.beginPath();
      g.ellipse(x - rx * 0.25, y - rx * 0.2, rx * 0.45, rx * 0.24, 0, 0, Math.PI * 2);
      g.fill();
    }
    // корни: редкие тонкие корешки, спускающиеся от травяной кромки
    const roots = Math.max(1, Math.round(len / 220));
    g.lineCap = "round";
    for (let i = 0; i < roots; i++) {
      const [x, y] = at(0.08 + r() * 0.84, 0.1);
      const dx = (r() - 0.5) * 10, h = 10 + r() * 9;
      g.strokeStyle = "rgba(70,44,22,0.75)";
      g.lineWidth = 1.7;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + dx * 0.2, y + h * 0.5, x + dx, y + h);
      g.moveTo(x + dx * 0.45, y + h * 0.55);
      g.lineTo(x + dx * 0.45 + (r() - 0.5) * 9, y + h * 0.9);
      g.stroke();
    }
    // травяная кромка по верху грани: тонкий зелёный слой с мелкими «сосульками» травы
    const lip = 6;
    g.fillStyle = light ? "#6fb04c" : "#5c9a41";
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    const n = Math.max(8, Math.round(len / 14));
    for (let i = n; i >= 0; i--) {
      const t = i / n;
      const [x, y] = at(t, 0);
      g.lineTo(x, y + lip * (0.7 + 0.5 * Math.abs(Math.sin(i * 1.7 + seed))));
    }
    g.closePath();
    g.fill();
  }
  // углы: общая вертикальная кромка под ближним углом и тонкие линии света/тени на крайних углах
  g.lineWidth = 1.4;
  g.strokeStyle = "rgba(255,236,200,0.18)";
  g.beginPath();
  g.moveTo(bb[0], bb[1] + 1);
  g.lineTo(bb[0], bb[1] + th);
  g.stroke();
  g.strokeStyle = "rgba(30,16,4,0.22)";
  g.beginPath();
  g.moveTo(ll[0] + 0.5, ll[1]);
  g.lineTo(ll[0] + 0.5, ll[1] + th);
  g.moveTo(rr[0] - 0.5, rr[1]);
  g.lineTo(rr[0] - 0.5, rr[1] + th);
  g.stroke();
}

/**
 * Остров территории одним offscreen-полотном: земляной бок, трава с клеточками, пятна, площадки под здания, травинки и цветы, забор по
 * краю с проёмами под мосты. Для территории 0 - площадь у точки появления. Декор зависит от seed и номера острова.
 */
export function islandSprite(terr: number, seed: number, homePier = false, river = false, polish = true, winter?: IslandWinter): Layer {
  if (terr === BAY.territory) {
    const bay = baySprite(seed, { tree: treeSprite, bush: bushSprite, rock: rockSprite });
    winter?.ground(bay);
    return bay;
  }
  const R = TERRITORIES[terr].rect;
  const thick = 46;
  const pad = 30;
  const padTop = 44;
  const corners = [P(R.x0, R.y0), P(R.x1, R.y0), P(R.x1, R.y1), P(R.x0, R.y1)];
  const minSx = Math.min(...corners.map((c) => c[0])) - pad;
  const maxSx = Math.max(...corners.map((c) => c[0])) + pad;
  const minSy = Math.min(...corners.map((c) => c[1])) - padTop;
  const maxSy = Math.max(...corners.map((c) => c[1])) + thick + pad + (polish ? 10 : 0);
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((maxSx - minSx) * GS);
  cv.height = Math.ceil((maxSy - minSy) * GS);
  const g = cv.getContext("2d")!;
  g.scale(GS, GS);
  g.translate(-minSx, -minSy);
  const diamond = (dy = 0) => {
    g.beginPath();
    const pts = [P(R.x0, R.y0), P(R.x1, R.y0), P(R.x1, R.y1), P(R.x0, R.y1)];
    g.moveTo(pts[0][0], pts[0][1] + dy);
    for (const p of pts.slice(1)) g.lineTo(p[0], p[1] + dy);
    g.closePath();
  };
  // земляной бок
  const ll = P(R.x0, R.y1);
  const bb = P(R.x1, R.y1);
  const rr = P(R.x1, R.y0);
  const tl = P(R.x0, R.y0);
  const earth = g.createLinearGradient(0, ll[1], 0, bb[1] + thick);
  const forest = terr === FOREST.territory;
  const fort = terr === FORT.territory;
  const mountain = terr === MOUNTAIN.territory;
  const hen = terr === HEN.territory;
  const ancient = terr === ANCIENT.territory;
  const earthTop = ancient ? "#9a8a64" : hen ? "#a8814f" : fort ? "#7b7782" : mountain ? "#85786a" : forest ? "#6e5538" : "#8b6a45";
  const earthBot = ancient ? "#5f5538" : hen ? "#6e5230" : fort ? "#4b4853" : mountain ? "#53483d" : forest ? "#4a3822" : "#5d452c";
  earth.addColorStop(0, earthTop);
  earth.addColorStop(1, earthBot);
  if (polish) {
    earthPolished(g, { ll, bb, rr }, thick, seed ^ (terr * 0x9e37), earthTop, earthBot);
  } else {
    g.fillStyle = earth;
    // силуэт выдавленного основания: левый угол, низ, правый угол. Раньше последней точкой шла tl+thick: у левого угла срезался клин, и стенка не доходила до кромки травы
    g.beginPath();
    g.moveTo(tl[0], tl[1]);
    g.lineTo(ll[0], ll[1]);
    g.lineTo(ll[0], ll[1] + thick);
    g.lineTo(bb[0], bb[1] + thick);
    g.lineTo(rr[0], rr[1] + thick);
    g.lineTo(rr[0], rr[1]);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.beginPath();
    g.moveTo(bb[0], bb[1]);
    g.lineTo(rr[0], rr[1]);
    g.lineTo(rr[0], rr[1] + thick);
    g.lineTo(bb[0], bb[1] + thick);
    g.closePath();
    g.fill();
  }
  // трава
  const dark = terr >= 5 && !forest && !fort && !mountain && !hen && !ancient;
  const grass = g.createLinearGradient(0, tl[1], 0, bb[1]);
  grass.addColorStop(0, ancient ? "#8aa88a" : hen ? "#cfc46a" : fort ? "#9a97a2" : mountain ? "#93a37f" : forest ? "#4a7d46" : dark ? "#566a58" : "#8fd16a");
  grass.addColorStop(1, ancient ? "#648a74" : hen ? "#a9a850" : fort ? "#797682" : mountain ? "#6f8363" : forest ? "#2f5a37" : dark ? "#3f4d48" : "#6bbd55");
  diamond();
  g.fillStyle = grass;
  g.fill();
  g.save();
  diamond();
  g.clip();
  const cell = 100;
  for (let ix = 0; ix < Math.ceil((R.x1 - R.x0) / cell); ix++) {
    for (let iy = 0; iy < Math.ceil((R.y1 - R.y0) / cell); iy++) {
      if ((ix + iy) % 2) continue;
      const x = R.x0 + ix * cell;
      const y = R.y0 + iy * cell;
      const a = P(x, y);
      const b = P(x + cell, y);
      const c = P(x + cell, y + cell);
      const d = P(x, y + cell);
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
  const r = rng(seed ^ 0x51ed270b ^ (terr * 0x9e37));
  const w = R.x1 - R.x0;
  const h = R.y1 - R.y0;
  const rx = () => R.x0 + r() * w;
  const ry = () => R.y0 + r() * h;
  const blobs = Math.round((26 * w * h) / (1600 * 1600)) + 6;
  for (let i = 0; i < blobs; i++) {
    const [x, y] = P(rx(), ry());
    const rad = 90 + r() * 160;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, r() < 0.5 ? (dark ? "rgba(30,24,50,0.30)" : forest ? "rgba(10,40,20,0.34)" : fort ? "rgba(40,36,60,0.14)" : "rgba(40,110,50,0.16)") : dark ? "rgba(120,100,160,0.14)" : forest ? "rgba(120,160,70,0.14)" : fort ? "rgba(255,255,255,0.1)" : "rgba(220,255,160,0.18)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, y, rad, rad * 0.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  // площадка-«площадь» (начальный остров) и земляные пятна под будущие здания
  const dirt = (wx: number, wy: number, rad: number) => {
    const [px, py] = P(wx, wy);
    const sq = g.createRadialGradient(px, py, 6, px, py, rad);
    sq.addColorStop(0, "rgba(231,205,150,0.95)");
    sq.addColorStop(0.7, "rgba(222,196,142,0.75)");
    sq.addColorStop(1, "rgba(222,196,142,0)");
    g.fillStyle = sq;
    g.beginPath();
    g.ellipse(px, py, rad, rad / 2, 0, 0, Math.PI * 2);
    g.fill();
  };
  if (terr === 0) dirt(SPAWN.x, SPAWN.y, 230);
  // земляные пятна под здания рисуются динамически (kingdomRender.siteDirt): только под открытыми участками
  const tufts = fort ? 0 : Math.round(((forest ? 1400 : 900) * w * h) / (1600 * 1600)) + 80;
  for (let i = 0; i < tufts; i++) {
    const [x, y] = P(rx(), ry());
    g.strokeStyle = r() < 0.5 ? (dark ? "rgba(30,50,40,0.5)" : "rgba(40,120,40,0.35)") : dark ? "rgba(150,170,150,0.3)" : "rgba(200,255,140,0.4)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 5, y - 5 - r() * 5);
    g.moveTo(x + 3, y);
    g.lineTo(x + 3 + (r() - 0.5) * 5, y - 4 - r() * 4);
    g.stroke();
  }
  const flowers = dark ? ["#b08ad8", "#d0a0e8", "#8a6ac0", "#c8b0e8"] : ["#fff3b0", "#ffd0e0", "#ffffff", "#ffc8a0"];
  const nf = fort ? 0 : Math.round(((forest ? 40 : 130) * w * h) / (1600 * 1600)) + (forest ? 6 : 20);
  for (let i = 0; i < nf; i++) {
    const [x, y] = P(rx(), ry());
    g.fillStyle = flowers[Math.floor(r() * flowers.length)];
    g.beginPath();
    g.arc(x, y, 2.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e9a93a";
    g.beginPath();
    g.arc(x, y, 1, 0, Math.PI * 2);
    g.fill();
  }
  if (forest) forestDecor(g, r);
  if (mountain) mountainGround(g, r);
  if (hen) hensGround(g, r);
  if (ancient) ancientGround(g, r);
  if (fort) fortDecor(g);
  g.restore();
  diamond();
  g.strokeStyle = fort ? "rgba(60,56,70,0.6)" : "rgba(255,255,255,0.4)";
  g.lineWidth = 3;
  g.stroke();
  const layer: Layer = { cv, sx0: minSx, sy0: minSy, k: 1 / GS };
  // снег ложится на землю до забора, чтобы не закрашивать дерево
  winter?.ground(layer);
  // забор по периметру (чёткая граница, за неё не выйти) с проёмами под мосты
  if (fort) return layer;
  const gaps = fenceGaps(terr, homePier, river);
  const IN = FENCE_IN;
  const gapsOf = (edge: string) => gaps.filter((x) => x.edge === edge);
  const runs: [number, number][][] = [];
  const edge = (e: "n" | "e" | "s" | "w", from: [number, number], to: [number, number], base: number) => {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const cut = gapsOf(e).map((x) => [x.a - base, x.b - base] as [number, number]);
    for (const posts of fencePosts(len, cut)) runs.push(posts.map((t) => [from[0] + ((to[0] - from[0]) * t) / len, from[1] + ((to[1] - from[1]) * t) / len]));
  };
  edge("n", [R.x0 + IN, R.y0 + IN], [R.x1 - IN, R.y0 + IN], R.x0 + IN);
  edge("w", [R.x0 + IN, R.y0 + IN], [R.x0 + IN, R.y1 - IN], R.y0 + IN);
  edge("e", [R.x1 - IN, R.y0 + IN], [R.x1 - IN, R.y1 - IN], R.y0 + IN);
  edge("s", [R.x0 + IN, R.y1 - IN], [R.x1 - IN, R.y1 - IN], R.x0 + IN);
  if (winter) winter.fence(g, runs);
  else for (const run of runs) fenceRun(g, run.map(([x, y]) => P(x, y)));
  return layer;
}

/** Лесная земля главы 23: тропа к пещере, подстилка из листьев, папоротники, следы медведя у мест из `CLUES`. */
function forestDecor(g: CanvasRenderingContext2D, r: () => number) {
  // подстилка
  for (let i = 0; i < 160; i++) {
    const R = TERRITORIES[FOREST.territory].rect;
    const [x, y] = P(R.x0 + r() * (R.x1 - R.x0), R.y0 + r() * (R.y1 - R.y0));
    g.fillStyle = ["rgba(150,110,50,0.35)", "rgba(190,140,60,0.3)", "rgba(80,50,25,0.3)", "rgba(40,80,40,0.35)"][Math.floor(r() * 4)];
    g.beginPath();
    g.ellipse(x, y, 4 + r() * 6, 2 + r() * 3, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // папоротники
  for (let i = 0; i < 70; i++) {
    const R = TERRITORIES[FOREST.territory].rect;
    const [x, y] = P(R.x0 + 40 + r() * (R.x1 - R.x0 - 80), R.y0 + 40 + r() * (R.y1 - R.y0 - 80));
    g.strokeStyle = r() < 0.5 ? "rgba(60,130,60,0.7)" : "rgba(90,150,70,0.7)";
    g.lineWidth = 1.6;
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + k * 3, y - 6, x + k * 6, y - 4 - (3 - Math.abs(k)) * 2);
      g.stroke();
    }
  }
  // тропа
  const pts = FOREST_TRAIL.map(([x, y]) => P(x, y));
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const [w, col] of [[36, "rgba(96,70,40,0.6)"], [28, "rgba(150,112,70,0.85)"], [16, "rgba(176,138,90,0.8)"]] as [number, string][]) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
  // следы медведя: пары лап вдоль тропы к пещере, крупнее ближе к пещере
  const paw = (wx: number, wy: number, a: number, k: number) => {
    const [x, y] = P(wx, wy);
    g.save();
    g.translate(x, y);
    g.scale(1, 0.5);
    g.rotate(a);
    g.fillStyle = "rgba(48,32,20,0.78)";
    g.beginPath();
    g.ellipse(0, 0, 7 * k, 6 * k, 0, 0, Math.PI * 2);
    g.fill();
    for (let t = -1.5; t <= 1.5; t++) {
      g.beginPath();
      g.ellipse(9 * k, t * 4 * k, 2.4 * k, 2.2 * k, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(235,220,190,0.8)";
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(11 * k, t * 4 * k);
      g.lineTo(14 * k, t * 4.4 * k);
      g.stroke();
    }
    g.restore();
  };
  let acc = 0;
  for (let i = 0; i + 1 < FOREST_TRAIL.length; i++) {
    const [ax, ay] = FOREST_TRAIL[i];
    const [bx, by] = FOREST_TRAIL[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    for (let d = 20; d < len; d += 34) {
      acc++;
      const side = acc % 2 ? 1 : -1;
      const wx = ax + ux * d - uy * side * 9;
      const wy = ay + uy * d + ux * side * 9;
      // дальше по тропе - больше следов (медведь ближе)
      const near = Math.min(1, acc / 16);
      paw(wx, wy, Math.atan2((ux + uy) * ISO_Y * 2, (ux - uy) * ISO_X), 0.6 + near * 0.45);
    }
  }
  // отпечатки в местах улик: большая свежая лапа в стороне от тропы
  for (const cl of CLUES) {
    if (cl.chapter !== 23 || cl.id === 18) continue;
    paw(cl.x + 26, cl.y + 6, 0.2, 1.5);
    paw(cl.x + 54, cl.y - 8, 0.1, 1.5);
  }
}

/** Двор крепости: каменные плиты, красная дорожка от входа к трону, тёмные полосы под стенами. */
function fortDecor(g: CanvasRenderingContext2D) {
  const R = TERRITORIES[FORT.territory].rect;
  // плиты 50x50
  for (let x = R.x0; x < R.x1; x += 50) {
    for (let y = R.y0; y < R.y1; y += 50) {
      const [a0, a1] = P(x, y);
      const [b0, b1] = P(x + 50, y);
      const [c0, c1] = P(x + 50, y + 50);
      const [d0, d1] = P(x, y + 50);
      const k = (((x / 50) * 7 + (y / 50) * 13) % 5) / 5;
      g.fillStyle = `rgba(${k > 0.5 ? "255,255,255" : "30,26,40"},${0.03 + k * 0.05})`;
      g.beginPath();
      g.moveTo(a0, a1);
      g.lineTo(b0, b1);
      g.lineTo(c0, c1);
      g.lineTo(d0, d1);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(40,36,52,0.22)";
      g.lineWidth = 1;
      g.stroke();
    }
  }
  // полосы под стенами
  const band = (x0: number, y0: number, x1: number, y1: number) => {
    const [a0, a1] = P(x0, y0);
    const [b0, b1] = P(x1, y0);
    const [c0, c1] = P(x1, y1);
    const [d0, d1] = P(x0, y1);
    g.fillStyle = "rgba(30,26,40,0.28)";
    g.beginPath();
    g.moveTo(a0, a1);
    g.lineTo(b0, b1);
    g.lineTo(c0, c1);
    g.lineTo(d0, d1);
    g.closePath();
    g.fill();
  };
  band(R.x0, R.y0, R.x1, R.y0 + 40);
  band(R.x0, R.y1 - 40, R.x1, R.y1);
  band(R.x0, R.y0, R.x0 + 40, R.y1);
  band(R.x1 - 40, R.y0, R.x1, R.y1);
  band(R.x0, FORT.gate.y - 20, R.x1, FORT.gate.y + 20);
  // красная дорожка: от моста через двор к воротам и дальше к трону
  const path: [number, number][] = [[1500, 4220], [1500, 4330], [1550, 4420], [1550, 4520], [1550, 4660], [1550, 4740]];
  g.lineCap = "butt";
  g.lineJoin = "round";
  for (const [w, col] of [[30, "#d8b04a"], [24, "#8f1d1d"], [14, "#a82424"]] as [number, string][]) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    path.forEach(([x, y], i) => {
      const [px, py] = P(x, y);
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    });
    g.stroke();
  }
  // тёмный круг арены в главном дворе
  const [ax, ay] = P(FORT.arena.x, FORT.arena.y);
  const ar = g.createRadialGradient(ax, ay, 10, ax, ay, 190);
  ar.addColorStop(0, "rgba(60,30,40,0.35)");
  ar.addColorStop(1, "rgba(60,30,40,0)");
  g.fillStyle = ar;
  g.beginPath();
  g.ellipse(ax, ay, 190, 95, 0, 0, Math.PI * 2);
  g.fill();
}

/** Деревянный мост между островами. */
export function bridgeSprite(terr: number): Layer {
  const t = TERRITORIES[terr];
  const r: Rect = t.bridge!.rect;
  const corners = [P(r.x0, r.y0), P(r.x1, r.y0), P(r.x1, r.y1), P(r.x0, r.y1)];
  const pad = 20;
  const minSx = Math.min(...corners.map((c) => c[0])) - pad;
  const maxSx = Math.max(...corners.map((c) => c[0])) + pad;
  const minSy = Math.min(...corners.map((c) => c[1])) - pad - 20;
  const maxSy = Math.max(...corners.map((c) => c[1])) + pad + 20;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((maxSx - minSx) * GS);
  cv.height = Math.ceil((maxSy - minSy) * GS);
  const g = cv.getContext("2d")!;
  g.scale(GS, GS);
  g.translate(-minSx, -minSy);
  const quad = (dy: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(corners[0][0], corners[0][1] + dy);
    for (const c of corners.slice(1)) g.lineTo(c[0], c[1] + dy);
    g.closePath();
    g.fill();
  };
  quad(14, "#5d452c"); // боковая плоскость настила
  quad(0, "#c99a62");
  // доски поперёк движения
  g.strokeStyle = "rgba(90,58,30,0.55)";
  g.lineWidth = 1.5;
  const along = t.bridge!.axis === "x" ? r.x1 - r.x0 : r.y1 - r.y0;
  const n = Math.round(along / 18);
  for (let i = 1; i < n; i++) {
    const f = i / n;
    const a = t.bridge!.axis === "x" ? P(r.x0 + along * f, r.y0) : P(r.x0, r.y0 + along * f);
    const b = t.bridge!.axis === "x" ? P(r.x0 + along * f, r.y1) : P(r.x1, r.y0 + along * f);
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
  // перила по обеим длинным сторонам
  const rail = (a: [number, number], b: [number, number]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const m = Math.max(2, Math.round(len / 40));
    for (let i = 0; i <= m; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / m;
      const y = a[1] + ((b[1] - a[1]) * i) / m;
      g.strokeStyle = "#8a5d33";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y - 14);
      g.stroke();
    }
    g.strokeStyle = "#b0824d";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(a[0], a[1] - 14);
    g.lineTo(b[0], b[1] - 14);
    g.stroke();
  };
  if (t.bridge!.axis === "x") {
    rail(P(r.x0, r.y0), P(r.x1, r.y0));
    rail(P(r.x0, r.y1), P(r.x1, r.y1));
  } else {
    rail(P(r.x0, r.y0), P(r.x0, r.y1));
    rail(P(r.x1, r.y0), P(r.x1, r.y1));
  }
  return { cv, sx0: minSx, sy0: minSy, k: 1 / GS };
}

/** Колодец: каменное кольцо, вода внутри, две стойки с воротом и маленькой крышей. */
export function wellSprite(): Sprite {
  const { cv, g } = make(96, 100);
  const cx = 48;
  const by = 78;
  shadow(g, cx, by + 2, 34, 12);
  // стойки и крыша
  g.fillStyle = "#6b4526";
  g.fillRect(cx - 24, by - 54, 5, 46);
  g.fillRect(cx + 19, by - 54, 5, 46);
  // кольцо: боковая стенка и верхний эллипс
  const wall = g.createLinearGradient(cx - 28, 0, cx + 28, 0);
  wall.addColorStop(0, "#d7d3c7");
  wall.addColorStop(1, "#9d9a90");
  g.fillStyle = wall;
  g.beginPath();
  g.ellipse(cx, by, 28, 13, 0, 0, Math.PI);
  g.lineTo(cx - 28, by - 22);
  g.lineTo(cx + 28, by - 22);
  g.closePath();
  g.fill();
  g.fillStyle = "#e8e4d8";
  g.beginPath();
  g.ellipse(cx, by - 22, 28, 13, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3b86c4";
  g.beginPath();
  g.ellipse(cx, by - 22, 21, 9, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.45)";
  g.beginPath();
  g.ellipse(cx - 6, by - 24, 8, 2.5, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(60,60,60,0.35)";
  g.lineWidth = 1.2;
  g.beginPath();
  g.ellipse(cx, by - 22, 28, 13, 0, 0, Math.PI * 2);
  g.stroke();
  // ворот и ведро
  g.strokeStyle = "#5a3a20";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx - 22, by - 46);
  g.lineTo(cx + 22, by - 46);
  g.stroke();
  g.strokeStyle = "#444";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(cx + 6, by - 46);
  g.lineTo(cx + 6, by - 30);
  g.stroke();
  g.fillStyle = "#8a6a3c";
  g.fillRect(cx + 2, by - 30, 8, 7);
  // крыша
  g.fillStyle = "#b8403a";
  g.beginPath();
  g.moveTo(cx - 32, by - 52);
  g.lineTo(cx, by - 74);
  g.lineTo(cx + 32, by - 52);
  g.closePath();
  g.fill();
  g.fillStyle = "#97322e";
  g.beginPath();
  g.moveTo(cx, by - 74);
  g.lineTo(cx + 32, by - 52);
  g.lineTo(cx, by - 48);
  g.closePath();
  g.fill();
  return { cv, ax: cx, ay: by, k: 1 / SS };
}

/** Стойка с инструментами у площадки строительства домашнего причала. */
export function dockSprite(): Sprite {
  const { cv, g } = make(108, 84);
  const x = 54, y = 63;
  shadow(g, x, y + 4, 34, 11, 0.2);
  g.fillStyle = "#5b3627";
  g.fillRect(x - 26, y - 37, 5, 37);
  g.fillRect(x + 21, y - 29, 5, 36);
  g.beginPath();
  g.moveTo(x - 29, y - 37);
  g.lineTo(x + 29, y - 28);
  g.lineTo(x + 29, y - 13);
  g.lineTo(x - 29, y - 22);
  g.closePath();
  g.fill();
  g.strokeStyle = "#c28f5a";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x - 27, y - 35);
  g.lineTo(x + 27, y - 27);
  g.stroke();
  g.strokeStyle = "#dfc796";
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.ellipse(x + 12 + i * 1.5, y - 17, 7, 10, -0.3, 0, Math.PI * 2);
    g.stroke();
  }
  return { cv, ax: x, ay: y, k: 1 / SS };
}

export function pierSprite(pier: { x: number; y0: number; y1: number; half: number; shore: number; direction: number }, berthList?: readonly { x: number; y: number }[]): Layer {
  const { x, y0, y1, half, shore, direction } = pier;
  const left = x - half, right = x + half;
  const [, sy0] = P(left, y0);
  const [, sy1] = P(right, y1);
  const minX = P(left, y1)[0] - 24;
  const minY = sy0 - 42;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(P(right, y0)[0] - minX + 24);
  cv.height = Math.ceil(sy1 - minY + 44);
  const g = cv.getContext("2d")!;
  g.translate(-minX, -minY);
  const pt = (wx: number, wy: number, h = 0): [number, number] => {
    const [X, Y] = P(wx, wy);
    return [X, Y - h];
  };
  const face = (fill: string, pts: [number, number][]) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]);
    g.closePath();
    g.fill();
  };
  const stroke = (color: string, width: number, a: [number, number], b: [number, number]) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
  };
  const post = (wx: number, wy: number, w: number, top: number, base: number) => {
    face("#633d30", [pt(wx - w, wy + w, top), pt(wx + w, wy + w, top), pt(wx + w, wy + w, base), pt(wx - w, wy + w, base)]);
    face("#412b26", [pt(wx + w, wy + w, top), pt(wx + w, wy - w, top), pt(wx + w, wy - w, base), pt(wx + w, wy + w, base)]);
    face("#bd905d", [pt(wx - w, wy + w, top), pt(wx + w, wy + w, top), pt(wx + w, wy - w, top), pt(wx - w, wy - w, top)]);
    stroke("#94633f", 1, pt(wx - w * 0.6, wy + w, top - 3), pt(wx - w * 0.6, wy + w, base + 2));
  };
  const tip = direction === 1 ? y1 : y0;
  const supportCount = Math.ceil(Math.abs(tip - shore) / 58);
  for (let i = 1; i <= supportCount; i++) {
    const wy = shore + (tip - shore - direction * 11) * i / supportCount;
    stroke("#51342a", 6, pt(left + 5, wy, -13), pt(right - 5, wy, -13));
    for (const wx of [left + 5, right - 5]) post(wx, wy, 4.2, 0, -26);
  }
  face("#65402e", [pt(left, y1), pt(right, y1), pt(right, y1, -8), pt(left, y1, -8)]);
  face("#4d332b", [pt(right, y0), pt(right, y1), pt(right, y1, -8), pt(right, y0, -8)]);
  const colors = ["#b88351", "#c9965e", "#aa784e", "#c18e5d", "#b38056"];
  const count = Math.ceil((y1 - y0) / 12);
  const step = (y1 - y0) / count;
  for (let i = 0; i < count; i++) {
    const y = y0 + i * step, end = y + step;
    const a = pt(left, y), b = pt(right, y), c = pt(right, end), d = pt(left, end);
    face(colors[(i * 7 + (direction === 1 ? 0 : 3)) % colors.length], [a, b, c, d]);
    stroke("#714c36", 1.1, d, c);
    stroke("#dfb482", 1.15, pt(left + 1, y + 1.7), pt(right - 1, y + 1.7));
    const split = left + 8 + (i * 17) % 29;
    stroke("#996a48", 0.9, pt(split, y + 6), pt(Math.min(right - 5, split + 12), y + 6));
    for (const wx of [left + 4, right - 4]) {
      const [X, Y] = pt(wx, y + step * 0.55);
      g.fillStyle = "#644938";
      g.fillRect(X - 0.8, Y - 0.8, 1.6, 1.6);
    }
  }
  const berths = berthList ?? (direction === 1 ? BOAT_BERTHS : FOX_BERTHS);
  for (const berth of berths) {
    const wx = x + Math.sign(berth.x - x) * (half - 5);
    post(wx, berth.y, 4.6, 15, -1);
    stroke("#d3b383", 2.8, pt(wx - 5.5, berth.y + 1, 7), pt(wx + 5.5, berth.y + 1, 7));
  }
  return { cv, sx0: minX, sy0: minY, k: 1 };
}

/** Огород: небольшой сарай с инструментами и табличкой (грядки рисуются отдельно). */
export function gardenSprite(): Sprite {
  const { cv, g } = make(90, 90);
  const cx = 45;
  const by = 70;
  shadow(g, cx, by + 2, 30, 10);
  g.fillStyle = "#a9794a";
  g.fillRect(cx - 22, by - 30, 44, 30);
  g.fillStyle = "#8a5d36";
  g.fillRect(cx - 22, by - 30, 6, 30);
  g.fillStyle = "#4a2f18";
  g.fillRect(cx - 6, by - 20, 12, 20);
  g.fillStyle = "#c8553a";
  g.beginPath();
  g.moveTo(cx - 28, by - 28);
  g.lineTo(cx, by - 50);
  g.lineTo(cx + 28, by - 28);
  g.closePath();
  g.fill();
  g.fillStyle = "#a43f2b";
  g.beginPath();
  g.moveTo(cx, by - 50);
  g.lineTo(cx + 28, by - 28);
  g.lineTo(cx, by - 24);
  g.closePath();
  g.fill();
  // грабли у стены и табличка с ростком
  g.strokeStyle = "#6b4526";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(cx + 30, by);
  g.lineTo(cx + 30, by - 26);
  g.stroke();
  g.fillStyle = "#e8d6a8";
  g.fillRect(cx + 22, by - 36, 16, 11);
  g.fillStyle = "#4f9a3a";
  g.fillRect(cx + 29, by - 33, 2, 6);
  g.beginPath();
  g.ellipse(cx + 26, by - 31, 3, 1.6, -0.5, 0, Math.PI * 2);
  g.ellipse(cx + 34, by - 31, 3, 1.6, 0.5, 0, Math.PI * 2);
  g.fill();
  return { cv, ax: cx, ay: by, k: 1 / SS };
}

/** Оружейная: каменный цоколь, деревянные стены с железными полосами, щит со скрещёнными мечами над входом, стойка с оружием, фонари и тёплые окна. */
export function armorySprite(): Sprite {
  return house(
    {
      a: 62, b: 31, h: 42, roofH: 28, wallL: "#a9794b", wallR: "#8b5d37", roofL: "#56627a", roofR: "#434e63",
      // крыша в стиле новых зданий: ряды сланцевой черепицы, толстый свес, тень карниза
      roof: (g, cx, by, st) => hipRoof(g, { cx, by, a: st.a, b: st.b, h: st.h }, st.roofH, { light: "#6f7e9a", dark: "#4b5870", trim: "#2c3444", courses: 5, over: 8 }),
    },
    (g, cx, by, s) => {
      const { a, b, h } = s;
      // точка на левой (L->B) и правой (B->R) стене: u 0..1 вдоль стены, z высота
      const PL = (u: number, z: number): [number, number] => [cx - a + a * u, by + b * u - z];
      const PR = (u: number, z: number): [number, number] => [cx + a * u, by + b - b * u - z];
      const quad = (f: (u: number, z: number) => [number, number], u0: number, u1: number, z0: number, z1: number) => {
        g.beginPath();
        g.moveTo(...f(u0, z0));
        g.lineTo(...f(u1, z0));
        g.lineTo(...f(u1, z1));
        g.lineTo(...f(u0, z1));
        g.closePath();
      };
      // доски: тонкие горизонтальные линии
      g.strokeStyle = "rgba(60,35,15,0.28)";
      g.lineWidth = 1;
      for (const f of [PL, PR]) {
        for (let z = 11; z < h - 4; z += 7) {
          g.beginPath();
          g.moveTo(...f(0, z));
          g.lineTo(...f(1, z));
          g.stroke();
        }
      }
      // железные вертикальные полосы-укрепления
      g.fillStyle = "#4a4f59";
      for (const u of [0.04, 0.5, 0.96]) {
        quad(PL, u - 0.025, u + 0.025, 9, h);
        g.fill();
      }
      for (const u of [0.04, 0.5, 0.96]) {
        quad(PR, u - 0.025, u + 0.025, 9, h);
        g.fill();
      }
      // каменный цоколь
      for (const [f, base] of [[PL, "#8d9199"], [PR, "#767a83"]] as const) {
        g.fillStyle = base;
        quad(f, 0, 1, 0, 10);
        g.fill();
        g.strokeStyle = "rgba(30,32,38,0.35)";
        g.lineWidth = 1;
        for (let i = 1; i < 8; i++) {
          g.beginPath();
          g.moveTo(...f(i / 8, 0));
          g.lineTo(...f(i / 8, 10));
          g.stroke();
        }
        g.beginPath();
        g.moveTo(...f(0, 5));
        g.lineTo(...f(1, 5));
        g.stroke();
      }
      // вход на левой стене: арка с железной окантовкой
      g.fillStyle = "#3a2412";
      quad(PL, 0.3, 0.5, 10, 31);
      g.fill();
      g.strokeStyle = "#4a4f59";
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = "rgba(255,200,110,0.35)";
      quad(PL, 0.34, 0.46, 10, 26);
      g.fill();
      // щит и скрещённые мечи над входом
      const [sx, sy] = PL(0.4, 36);
      g.strokeStyle = "#e8eef6";
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(sx - 12, sy - 6);
      g.lineTo(sx + 12, sy + 6);
      g.moveTo(sx + 12, sy - 6);
      g.lineTo(sx - 12, sy + 6);
      g.stroke();
      g.strokeStyle = "#caa04a";
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(sx - 5, sy - 1);
      g.lineTo(sx - 9, sy - 3);
      g.moveTo(sx + 5, sy - 1);
      g.lineTo(sx + 9, sy - 3);
      g.stroke();
      g.fillStyle = "#3d6aa8";
      g.beginPath();
      g.moveTo(sx - 8, sy - 7);
      g.lineTo(sx + 8, sy - 7);
      g.lineTo(sx + 8, sy + 2);
      g.quadraticCurveTo(sx, sy + 12, sx - 8, sy + 2);
      g.closePath();
      g.fill();
      g.strokeStyle = "#f2c84a";
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = "#f2c84a";
      g.fillRect(sx - 1, sy - 6, 2, 10);
      // тёплое окно на правой стене
      g.fillStyle = "#6b4526";
      quad(PR, 0.26, 0.46, 19, 33);
      g.fill();
      g.fillStyle = "#ffd979";
      quad(PR, 0.29, 0.43, 21, 31);
      g.fill();
      g.strokeStyle = "#4a4f59";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(...PR(0.36, 21));
      g.lineTo(...PR(0.36, 31));
      g.moveTo(...PR(0.29, 26));
      g.lineTo(...PR(0.43, 26));
      g.stroke();
      // стойка с оружием у правой стены: рама, копья, лук и щит
      const base = PR(0.7, 0);
      const bx = base[0] + 6;
      const byy = base[1] + 11;
      g.strokeStyle = "#5a3a1f";
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(bx - 17, byy);
      g.lineTo(bx - 17, byy - 24);
      g.moveTo(bx + 17, byy - 3);
      g.lineTo(bx + 17, byy - 27);
      g.moveTo(bx - 17, byy - 20);
      g.lineTo(bx + 17, byy - 23);
      g.stroke();
      g.lineWidth = 1.8;
      g.strokeStyle = "#8b5d37";
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(bx - 10 + i * 6, byy - 1 - i * 0.5);
        g.lineTo(bx - 8 + i * 6, byy - 30);
        g.stroke();
        g.fillStyle = "#cfd6df";
        g.beginPath();
        g.moveTo(bx - 8 + i * 6, byy - 34);
        g.lineTo(bx - 10.5 + i * 6, byy - 29);
        g.lineTo(bx - 5.5 + i * 6, byy - 29);
        g.closePath();
        g.fill();
      }
      g.fillStyle = "#b8403a";
      g.beginPath();
      g.arc(bx + 12, byy - 9, 6, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#f2c84a";
      g.lineWidth = 1.2;
      g.stroke();
      // лук, прислонённый к раме
      g.strokeStyle = "#7a4a22";
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(bx - 14, byy - 10, 9, -Math.PI * 0.45, Math.PI * 0.45);
      g.stroke();
      // тёплые фонари на углах
      for (const [px, py] of [PL(0.04, 34), PR(0.96, 34)]) {
        g.strokeStyle = "#3a3f47";
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(px, py - 4);
        g.lineTo(px, py);
        g.stroke();
        const grd = g.createRadialGradient(px, py + 5, 1, px, py + 5, 11);
        grd.addColorStop(0, "rgba(255,220,130,0.85)");
        grd.addColorStop(1, "rgba(255,200,90,0)");
        g.fillStyle = grd;
        g.beginPath();
        g.arc(px, py + 5, 11, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#ffd36b";
        g.fillRect(px - 2.5, py + 1, 5, 7);
        g.strokeStyle = "#3a3f47";
        g.lineWidth = 1;
        g.strokeRect(px - 2.5, py + 1, 5, 7);
      }
    },
    (g, cx, by, s) => {
      // флюгер-скрещённые мечи на коньке
      const ty = by - s.h - s.roofH;
      g.strokeStyle = "#cfd6df";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx - 7, ty - 4);
      g.lineTo(cx + 7, ty - 18);
      g.moveTo(cx + 7, ty - 4);
      g.lineTo(cx - 7, ty - 18);
      g.stroke();
    },
  );
}

/** Аптекарская лавка: каменный цоколь, деревянные стены, зелёная крыша, вывеска с крестом, пучки сушёных трав, полки с бутылочками, цветы у входа и тёплые окна. */
export function apothecarySprite(): Sprite {
  return house(
    { a: 58, b: 29, h: 42, roofH: 30, wallL: "#b58455", wallR: "#966a42", roofL: "#5fa24c", roofR: "#478a3a" },
    (g, cx, by, s) => {
      const { a, b, h } = s;
      const PL = (u: number, z: number): [number, number] => [cx - a + a * u, by + b * u - z];
      const PR = (u: number, z: number): [number, number] => [cx + a * u, by + b - b * u - z];
      const quad = (f: (u: number, z: number) => [number, number], u0: number, u1: number, z0: number, z1: number) => {
        g.beginPath();
        g.moveTo(...f(u0, z0));
        g.lineTo(...f(u1, z0));
        g.lineTo(...f(u1, z1));
        g.lineTo(...f(u0, z1));
        g.closePath();
      };
      // доски
      g.strokeStyle = "rgba(60,35,15,0.26)";
      g.lineWidth = 1;
      for (const f of [PL, PR]) {
        for (let z = 12; z < h - 3; z += 7) {
          g.beginPath();
          g.moveTo(...f(0, z));
          g.lineTo(...f(1, z));
          g.stroke();
        }
      }
      // каменный цоколь
      for (const [f, base] of [[PL, "#9a9da4"], [PR, "#7f838b"]] as const) {
        g.fillStyle = base;
        quad(f, 0, 1, 0, 9);
        g.fill();
        g.strokeStyle = "rgba(30,32,38,0.33)";
        for (let i = 1; i < 8; i++) {
          g.beginPath();
          g.moveTo(...f(i / 8, 0));
          g.lineTo(...f(i / 8, 9));
          g.stroke();
        }
        g.beginPath();
        g.moveTo(...f(0, 4.5));
        g.lineTo(...f(1, 4.5));
        g.stroke();
      }
      // вход на левой стене: дверь с тёплым оконцем
      g.fillStyle = "#4a2d17";
      quad(PL, 0.3, 0.5, 9, 30);
      g.fill();
      g.strokeStyle = "#2f1c0e";
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = "#ffd979";
      quad(PL, 0.35, 0.45, 20, 27);
      g.fill();
      g.fillStyle = "#d8b24a";
      const [kx, ky] = PL(0.46, 17);
      g.beginPath();
      g.arc(kx, ky, 1.1, 0, Math.PI * 2);
      g.fill();
      // цветы у входа
      for (const [u, dx, c1] of [[0.22, -6, "#e86a8a"], [0.27, -10, "#f2d04a"], [0.55, 5, "#ffffff"], [0.6, 9, "#e86a8a"], [0.66, 3, "#b58ae0"]] as const) {
        const [fx, fy] = PL(u, 0);
        g.strokeStyle = "#3f8a37";
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(fx + dx * 0.5, fy + 9);
        g.lineTo(fx + dx * 0.5, fy + 2);
        g.stroke();
        g.fillStyle = "#4fa23f";
        g.beginPath();
        g.ellipse(fx + dx * 0.5 - 2.4, fy + 6, 2.4, 1.1, -0.5, 0, Math.PI * 2);
        g.ellipse(fx + dx * 0.5 + 2.4, fy + 5, 2.4, 1.1, 0.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = c1;
        g.beginPath();
        g.arc(fx + dx * 0.5, fy + 1.6, 2.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#f2d04a";
        g.beginPath();
        g.arc(fx + dx * 0.5, fy + 1.6, 0.8, 0, Math.PI * 2);
        g.fill();
      }
      // окно с полками на правой стене: рама, две полки, бутылочки
      g.fillStyle = "#5a3a1f";
      quad(PR, 0.2, 0.62, 15, 35);
      g.fill();
      g.fillStyle = "#ffe29a";
      quad(PR, 0.23, 0.59, 17, 33);
      g.fill();
      g.strokeStyle = "#6b4526";
      g.lineWidth = 1.6;
      for (const z of [22.5, 28]) {
        g.beginPath();
        g.moveTo(...PR(0.23, z));
        g.lineTo(...PR(0.59, z));
        g.stroke();
      }
      const bottles = ["#5fb04a", "#c8553d", "#4a8ed0", "#e0b840", "#8a5ac8", "#5fb04a", "#e0b840"];
      for (let i = 0; i < bottles.length; i++) {
        const u = 0.255 + (i % 4) * 0.085;
        const z0 = i < 4 ? 28 : 22.5;
        if (i >= 4 && i > 6) continue;
        const [bx, byy] = PR(i < 4 ? u : 0.27 + (i - 4) * 0.1, z0);
        g.fillStyle = bottles[i];
        g.beginPath();
        g.roundRect(bx - 1.9, byy - 5.2, 3.8, 5.2, 1);
        g.fill();
        g.fillRect(bx - 0.8, byy - 7.2, 1.6, 2.2);
        g.fillStyle = "rgba(255,255,255,0.55)";
        g.fillRect(bx - 1.2, byy - 4.4, 0.8, 2.4);
      }
      g.strokeStyle = "#6b4526";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(...PR(0.41, 17));
      g.lineTo(...PR(0.41, 33));
      g.stroke();
      // пучки сушёных трав под карнизом на правой стене
      for (const u of [0.72, 0.82, 0.92]) {
        const [hx, hy] = PR(u, h - 4);
        g.strokeStyle = "#5a3a1f";
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(hx, hy);
        g.lineTo(hx, hy + 4);
        g.stroke();
        g.fillStyle = u === 0.82 ? "#9aa24a" : "#6f9a45";
        g.beginPath();
        g.moveTo(hx - 3.2, hy + 4);
        g.lineTo(hx + 3.2, hy + 4);
        g.lineTo(hx + 1, hy + 14);
        g.lineTo(hx - 1, hy + 14);
        g.closePath();
        g.fill();
        g.fillStyle = "#c9a56a";
        g.fillRect(hx - 3.4, hy + 4, 6.8, 1.6);
        g.fillStyle = "rgba(255,255,255,0.8)";
        g.beginPath();
        g.arc(hx - 1.4, hy + 9, 0.8, 0, Math.PI * 2);
        g.arc(hx + 1.2, hy + 11.5, 0.8, 0, Math.PI * 2);
        g.fill();
      }
      // вывеска над входом: подвешенная доска с зелёным медицинским крестом
      const [sx, sy] = PL(0.4, 38);
      g.strokeStyle = "#4a2d17";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(sx - 9, sy - 5);
      g.lineTo(sx - 9, sy);
      g.moveTo(sx + 9, sy - 5);
      g.lineTo(sx + 9, sy);
      g.stroke();
      g.fillStyle = "#f4ead0";
      g.beginPath();
      g.roundRect(sx - 12, sy, 24, 14, 2);
      g.fill();
      g.strokeStyle = "#5a3a1f";
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = "#3f9a4a";
      g.fillRect(sx - 1.8, sy + 2.2, 3.6, 9.6);
      g.fillRect(sx - 4.8, sy + 5.2, 9.6, 3.6);
    },
    (g, cx, by, s) => {
      // черепица: тёмные полосы параллельно карнизу на обеих скатах
      g.strokeStyle = "rgba(20,60,20,0.28)";
      g.lineWidth = 1;
      const top = by - s.h - s.roofH;
      const Lw = [cx - s.a - 8, by - s.h + 3];
      const Bw = [cx, by + s.b - s.h + 4.8];
      const Rw = [cx + s.a + 8, by - s.h + 3];
      const lerp = (p: number[], q: number[], t: number): [number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const apex = [cx, top];
      for (const t of [0.25, 0.5, 0.75]) {
        g.beginPath();
        g.moveTo(...lerp(Lw, apex, t));
        g.lineTo(...lerp(Bw, apex, t));
        g.lineTo(...lerp(Rw, apex, t));
        g.stroke();
      }
      // на коньке маленький крест-флюгер
      g.strokeStyle = "#5a3a1f";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(cx, top);
      g.lineTo(cx, top - 9);
      g.stroke();
      g.fillStyle = "#e8f6e4";
      g.fillRect(cx - 1.2, top - 15, 2.4, 8);
      g.fillRect(cx - 4, top - 12.2, 8, 2.4);
    },
  );
}

/** Мини-причал разлива: настил от края острова в воду, столбики, швартовая тумба и фонарь. */
export function landingSprite(id: number): Layer {
  const l = openLandings(99).find((q) => q.id === id)!;
  const { deck, dir } = landingGeom(l);
  const half = LANDING.half;
  const along = dir[0] !== 0;
  // u - вдоль причала от острова, v - поперёк
  const u0 = along ? (dir[0] > 0 ? deck.x0 : deck.x1) : dir[1] > 0 ? deck.y0 : deck.y1;
  const W = (u: number, v: number): [number, number] => {
    const uu = u0 + (along ? dir[0] : dir[1]) * u;
    return along ? [uu, l.at + v] : [l.at + v, uu];
  };
  const len = LANDING.len + 12;
  const corners = [W(0, -half), W(len, -half), W(0, half), W(len, half)].map(([x, y]) => P(x, y));
  const minX = Math.min(...corners.map((c) => c[0])) - 24;
  const minY = Math.min(...corners.map((c) => c[1])) - 70;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(Math.max(...corners.map((c) => c[0])) - minX + 24);
  cv.height = Math.ceil(Math.max(...corners.map((c) => c[1])) - minY + 40);
  const g = cv.getContext("2d")!;
  g.translate(-minX, -minY);
  const pt = (u: number, v: number, h = 0): [number, number] => {
    const [x, y] = W(u, v);
    const [X, Y] = P(x, y);
    return [X, Y - h];
  };
  const face = (fill: string, pts: [number, number][]) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]);
    g.closePath();
    g.fill();
  };
  const line = (color: string, w: number, a: [number, number], b: [number, number]) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
  };
  // боковая стенка настила (видимая сторона) и опоры
  const side = dir[0] > 0 || dir[1] > 0 ? half : -half;
  const flip = dir[0] > 0 || dir[1] < 0 ? 1 : -1;
  void flip;
  for (const v of [-half + 5, half - 5]) {
    for (let u = 20; u < len; u += 28) line("#51342a", 5, pt(u, v, -2), pt(u, v, -26));
  }
  face("#65402e", [pt(0, side), pt(len, side), pt(len, side, -8), pt(0, side, -8)]);
  face("#4d332b", [pt(len, -half), pt(len, half), pt(len, half, -8), pt(len, -half, -8)]);
  const colors = ["#b88351", "#c9965e", "#aa784e", "#c18e5d", "#b38056"];
  const n = Math.ceil(len / 12);
  const step = len / n;
  for (let i = 0; i < n; i++) {
    const a = i * step, b = a + step;
    face(colors[(i * 7 + id) % colors.length], [pt(a, -half), pt(b, -half), pt(b, half), pt(a, half)]);
    line("#714c36", 1.1, pt(b, -half), pt(b, half));
    line("#dfb482", 1.1, pt(a + 1.5, -half + 1), pt(a + 1.5, half - 1));
  }
  // швартовые столбики на конце и фонарь на дальнем углу
  for (const v of [-half + 4, half - 4]) {
    const u = len - 5;
    face("#633d30", [pt(u - 3, v + 3, 14), pt(u + 3, v + 3, 14), pt(u + 3, v + 3, 0), pt(u - 3, v + 3, 0)]);
    face("#bd905d", [pt(u - 3, v + 3, 14), pt(u + 3, v + 3, 14), pt(u + 3, v - 3, 14), pt(u - 3, v - 3, 14)]);
  }
  line("#d3b383", 2.4, pt(len - 5, -half + 4, 8), pt(len - 5, half - 4, 8));
  line("#53382c", 2, pt(len - 14, half - 4, 0), pt(len - 14, half - 4, 30));
  g.fillStyle = "#cda35f";
  const [lx, ly] = pt(len - 14, half - 4, 32);
  g.fillRect(lx - 3, ly - 4, 6, 8);
  g.fillStyle = "#71503c";
  g.fillRect(lx - 4.5, ly - 5.5, 9, 2);
  return { cv, sx0: minX, sy0: minY, k: 1 };
}

/**
 * Великая ратуша (глава 26): каменный цоколь, широкие стены с деревянным каркасом, большая деревянная крыша, центральная башня с часами,
 * флаги, большие двустворчатые двери, окна и фонари у входа. Часы (стрелки) и полотнища флагов рисуются живыми поверх спрайта: `drawTownhallLive`.
 * Все размеры - в px спрайта относительно центра основания (cx, by); якорь спрайта - (cx, by + 0.55 b).
 */
export const TH = { a: 108, b: 54, h: 62, roofH: 48, extraTop: 70, o: 8, ta: 24, tb: 12, th: 64, towerBase: 22, clockZ: 36, clockR: 10, spire: 38, pole: 26 } as const;
/** Центр основания башни и вершина шпиля относительно (cx, by). */
const TH_T0 = { x: 0, y: -TH.h - TH.roofH + TH.towerBase } as const;
const TH_TOP = { x: 0, y: TH_T0.y - TH.th - TH.spire } as const;

/** Точка стены ратуши в координатах относительно якоря спрайта (для живых деталей и света): левая (u вдоль стены, z высота), правая. */
export function townhallWall(side: "L" | "R", u: number, z: number): [number, number] {
  const { a, b } = TH;
  return side === "L" ? [-a + a * u, b * u - z - 0.55 * b] : [a * u, b - b * u - z - 0.55 * b];
}
/** Окна, фонари у входа и дверь: [dx, dy, радиус, сила] относительно якоря спрайта (ночное свечение). */
export function townhallLights(): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const u of [0.17, 0.83]) out.push([...townhallWall("L", u, 36), 34, 0.5]);
  for (const u of [0.19, 0.47, 0.75]) out.push([...townhallWall("R", u, 35), 34, 0.5]);
  out.push([...townhallWall("L", 0.5, 22), 58, 0.62]);
  for (const u of [0.27, 0.73]) {
    const [x, y] = townhallWall("L", u, 27);
    out.push([x - 12, y + 6, 40, 0.72]);
  }
  const t = [TH_T0.x - TH.ta / 2, TH_T0.y + TH.tb / 2 - TH.clockZ - 0.55 * TH.b];
  out.push([t[0], t[1], 26, 0.42], [-t[0], t[1], 26, 0.42]);
  return out;
}

export function townhallSprite(): Sprite {
  const { a, b, h, roofH, o, ta, tb, th, spire, pole } = TH;
  return house(
    { a, b, h, roofH, extraTop: TH.extraTop, wallL: "#e9dcbd", wallR: "#d2c19b", roofL: "#8d5b35", roofR: "#6f4528" },
    (g, cx, by) => {
      const PL = (u: number, z: number): [number, number] => [cx - a + a * u, by + b * u - z];
      const PR = (u: number, z: number): [number, number] => [cx + a * u, by + b - b * u - z];
      const quad = (f: (u: number, z: number) => [number, number], u0: number, u1: number, z0: number, z1: number) => {
        g.beginPath();
        g.moveTo(...f(u0, z0));
        g.lineTo(...f(u1, z0));
        g.lineTo(...f(u1, z1));
        g.lineTo(...f(u0, z1));
        g.closePath();
      };
      // деревянный каркас: вертикальные стойки и два пояса
      g.strokeStyle = "#6b4526";
      g.lineWidth = 2.4;
      for (const f of [PL, PR]) {
        for (const u of [0.02, 0.25, 0.5, 0.75, 0.98]) {
          g.beginPath();
          g.moveTo(...f(u, 14));
          g.lineTo(...f(u, h));
          g.stroke();
        }
        for (const z of [h - 3, 49]) {
          g.beginPath();
          g.moveTo(...f(0, z));
          g.lineTo(...f(1, z));
          g.stroke();
        }
      }
      // каменный цоколь: блоки в три ряда
      for (const [f, base, joint] of [[PL, "#a3a6ad", "rgba(30,32,38,0.34)"], [PR, "#868a92", "rgba(24,26,32,0.38)"]] as const) {
        g.fillStyle = base;
        quad(f, 0, 1, 0, 14);
        g.fill();
        g.strokeStyle = joint;
        g.lineWidth = 1;
        for (const z of [4.7, 9.4]) {
          g.beginPath();
          g.moveTo(...f(0, z));
          g.lineTo(...f(1, z));
          g.stroke();
        }
        for (let r = 0; r < 3; r++) {
          for (let i = 0; i < 10; i++) {
            const u = (i + (r % 2 ? 0.5 : 0)) / 10;
            if (u <= 0 || u >= 1) continue;
            g.beginPath();
            g.moveTo(...f(u, r * 4.7));
            g.lineTo(...f(u, r * 4.7 + 4.7));
            g.stroke();
          }
        }
        g.strokeStyle = "rgba(255,255,255,0.28)";
        g.beginPath();
        g.moveTo(...f(0, 14));
        g.lineTo(...f(1, 14));
        g.stroke();
      }
      // ступени перед большими дверями
      g.fillStyle = "#b9bcc3";
      g.beginPath();
      g.moveTo(...PL(0.3, 0));
      g.lineTo(...PL(0.7, 0));
      g.lineTo(PL(0.7, 0)[0] - 11, PL(0.7, 0)[1] + 5.5);
      g.lineTo(PL(0.3, 0)[0] - 11, PL(0.3, 0)[1] + 5.5);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(40,42,50,0.4)";
      g.lineWidth = 1;
      g.stroke();
      // большие двустворчатые двери с каменной аркой
      g.fillStyle = "#a9acb3";
      quad(PL, 0.32, 0.68, 10, 45);
      g.fill();
      g.fillStyle = "#583419";
      quad(PL, 0.35, 0.65, 10, 41);
      g.fill();
      g.strokeStyle = "#2f1c0e";
      g.lineWidth = 1.5;
      g.stroke();
      g.beginPath();
      g.moveTo(...PL(0.5, 10));
      g.lineTo(...PL(0.5, 41));
      g.stroke();
      g.strokeStyle = "rgba(255,200,120,0.34)";
      g.lineWidth = 1;
      for (const u of [0.41, 0.59]) {
        g.beginPath();
        g.moveTo(...PL(u, 12));
        g.lineTo(...PL(u, 39));
        g.stroke();
      }
      g.fillStyle = "#e0b84a";
      for (const u of [0.47, 0.53]) {
        const [kx, ky] = PL(u, 25);
        g.beginPath();
        g.arc(kx, ky, 1.5, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 4; i++) {
        for (const u of [0.38, 0.62]) {
          const [sx, sy] = PL(u, 15 + i * 6.5);
          g.beginPath();
          g.arc(sx, sy, 0.9, 0, Math.PI * 2);
          g.fill();
        }
      }
      // фонари у входа: столбики с тёплыми лампами
      for (const u of [0.27, 0.73]) {
        const [bx, bz] = PL(u, 0);
        const px = bx - 12;
        const py = bz + 6;
        g.strokeStyle = "#2f2a26";
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px, py - 28);
        g.stroke();
        g.fillStyle = "#2f2a26";
        g.fillRect(px - 4, py - 38, 8, 2.4);
        g.fillStyle = "#ffd36a";
        g.beginPath();
        g.roundRect(px - 3.2, py - 36, 6.4, 8.4, 1.4);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.6)";
        g.fillRect(px - 1.6, py - 35, 1.4, 5);
        g.fillStyle = "#2f2a26";
        g.beginPath();
        g.moveTo(px - 4.4, py - 36);
        g.lineTo(px, py - 41);
        g.lineTo(px + 4.4, py - 36);
        g.closePath();
        g.fill();
      }
      // окна: рама, переплёт, ставни
      const win = (f: (u: number, z: number) => [number, number], u0: number, u1: number, z0: number, z1: number) => {
        g.fillStyle = "#5a3a1f";
        quad(f, u0 - 0.012, u1 + 0.012, z0 - 1.5, z1 + 1.5);
        g.fill();
        g.fillStyle = "#a9d6ee";
        quad(f, u0, u1, z0, z1);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.35)";
        quad(f, u0, (u0 + u1) / 2, (z0 + z1) / 2, z1);
        g.fill();
        g.strokeStyle = "#5a3a1f";
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(...f((u0 + u1) / 2, z0));
        g.lineTo(...f((u0 + u1) / 2, z1));
        g.moveTo(...f(u0, (z0 + z1) / 2));
        g.lineTo(...f(u1, (z0 + z1) / 2));
        g.stroke();
        g.fillStyle = "#3f6fb5";
        quad(f, u0 - 0.04, u0 - 0.012, z0 - 1.5, z1 + 1.5);
        g.fill();
        quad(f, u1 + 0.012, u1 + 0.04, z0 - 1.5, z1 + 1.5);
        g.fill();
      };
      for (const [u0, u1] of [[0.1, 0.23], [0.77, 0.9]]) win(PL, u0, u1, 29, 44);
      for (const [u0, u1] of [[0.12, 0.26], [0.4, 0.54], [0.68, 0.82]]) win(PR, u0, u1, 28, 43);
      // цветочные ящики под окнами правой стены
      for (const [u0, u1] of [[0.12, 0.26], [0.4, 0.54], [0.68, 0.82]]) {
        g.fillStyle = "#6b4526";
        quad(PR, u0 - 0.01, u1 + 0.01, 24, 28);
        g.fill();
        for (let i = 0; i < 4; i++) {
          const [fx, fy] = PR(u0 + ((u1 - u0) * (i + 0.5)) / 4, 28.5);
          g.fillStyle = i % 2 ? "#e86a8a" : "#f2d04a";
          g.beginPath();
          g.arc(fx, fy, 1.7, 0, Math.PI * 2);
          g.fill();
        }
      }
    },
    (g, cx, by) => {
      // большая деревянная крыша: ряды дранки по обоим скатам
      const apex: [number, number] = [cx, by - h - roofH];
      const Lw: [number, number] = [cx - a - o, by - h + 3];
      const Bw: [number, number] = [cx, by + b - h + o * 0.6];
      const Rw: [number, number] = [cx + a + o, by - h + 3];
      const lerp = (p: [number, number], q: [number, number], t: number): [number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      for (const [e0, e1, c0] of [[Lw, Bw, "rgba(40,20,8,0.34)"], [Bw, Rw, "rgba(30,14,4,0.38)"]] as const) {
        g.strokeStyle = c0;
        g.lineWidth = 1.2;
        for (let i = 1; i <= 9; i++) {
          const t = i / 10;
          g.beginPath();
          g.moveTo(...lerp(e0, apex, t));
          g.lineTo(...lerp(e1, apex, t));
          g.stroke();
        }
        g.strokeStyle = "rgba(255,225,170,0.16)";
        for (let i = 1; i <= 9; i += 2) {
          const t = (i + 0.5) / 10;
          g.beginPath();
          g.moveTo(...lerp(e0, apex, t));
          g.lineTo(...lerp(e1, apex, t));
          g.stroke();
        }
      }
      // свесы: тёмная кромка
      g.strokeStyle = "#4a2c16";
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(...Lw);
      g.lineTo(...Bw);
      g.lineTo(...Rw);
      g.stroke();
      // центральная башня: каменный объём, выходящий из крыши
      const T0: [number, number] = [cx + TH_T0.x, by + TH_T0.y];
      const TL: [number, number] = [T0[0] - ta, T0[1]];
      const TB: [number, number] = [T0[0], T0[1] + tb];
      const TR: [number, number] = [T0[0] + ta, T0[1]];
      const up = (q: [number, number], d: number): [number, number] => [q[0], q[1] - d];
      g.fillStyle = "#cfc8b8";
      g.beginPath();
      g.moveTo(...TL);
      g.lineTo(...TB);
      g.lineTo(...up(TB, th));
      g.lineTo(...up(TL, th));
      g.closePath();
      g.fill();
      g.fillStyle = "#a9a291";
      g.beginPath();
      g.moveTo(...TB);
      g.lineTo(...TR);
      g.lineTo(...up(TR, th));
      g.lineTo(...up(TB, th));
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(60,56,48,0.28)";
      g.lineWidth = 1;
      for (let z = 8; z < th; z += 8) {
        g.beginPath();
        g.moveTo(TL[0], TL[1] - z);
        g.lineTo(TB[0], TB[1] - z);
        g.lineTo(TR[0], TR[1] - z);
        g.stroke();
      }
      // циферблаты на обеих видимых гранях (стрелки - живые)
      for (const side of [-1, 1] as const) {
        const fx = T0[0] + (side * ta) / 2;
        const fy = T0[1] + tb / 2 - TH.clockZ;
        g.save();
        g.translate(fx, fy);
        g.transform(1, side < 0 ? 0.5 : -0.5, 0, 1, 0, 0);
        g.fillStyle = "#4a3520";
        g.beginPath();
        g.arc(0, 0, TH.clockR + 2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#f6efd8";
        g.beginPath();
        g.arc(0, 0, TH.clockR, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#c79a3a";
        g.lineWidth = 1.2;
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          g.beginPath();
          g.moveTo(Math.cos(ang) * (TH.clockR - 3), Math.sin(ang) * (TH.clockR - 3));
          g.lineTo(Math.cos(ang) * (TH.clockR - 0.8), Math.sin(ang) * (TH.clockR - 0.8));
          g.stroke();
        }
        g.restore();
      }
      // колокольный проём под крышей башни (тёмная арка на обеих гранях)
      for (const side of [-1, 1] as const) {
        const fx = T0[0] + (side * ta) / 2;
        const fy = T0[1] + tb / 2 - th + 14;
        g.save();
        g.translate(fx, fy);
        g.transform(1, side < 0 ? 0.5 : -0.5, 0, 1, 0, 0);
        g.fillStyle = "#3b3128";
        g.beginPath();
        g.moveTo(-5.5, 9);
        g.lineTo(-5.5, 0);
        g.arc(0, 0, 5.5, Math.PI, 0);
        g.lineTo(5.5, 9);
        g.closePath();
        g.fill();
        g.restore();
      }
      // шпиль башни: синяя четырёхскатная крыша и флагшток
      const S0 = up(T0, th);
      const sL: [number, number] = [S0[0] - ta - 4, S0[1] + 1];
      const sB: [number, number] = [S0[0], S0[1] + tb + 4];
      const sR: [number, number] = [S0[0] + ta + 4, S0[1] + 1];
      const sA: [number, number] = [S0[0], S0[1] - spire];
      g.fillStyle = "#3f6fb5";
      g.beginPath();
      g.moveTo(...sL);
      g.lineTo(...sB);
      g.lineTo(...sA);
      g.closePath();
      g.fill();
      g.fillStyle = "#2f548c";
      g.beginPath();
      g.moveTo(...sB);
      g.lineTo(...sR);
      g.lineTo(...sA);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(10,25,60,0.35)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(...sB);
      g.lineTo(...sA);
      g.stroke();
      g.strokeStyle = "#e0b84a";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(...sA);
      g.lineTo(sA[0], sA[1] - pole);
      g.stroke();
      g.fillStyle = "#e0b84a";
      g.beginPath();
      g.arc(sA[0], sA[1] - pole, 2, 0, Math.PI * 2);
      g.fill();
      // древки малых флагов на коньках свесов
      for (const q of [Lw, Rw]) {
        g.strokeStyle = "#e0b84a";
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(q[0], q[1] + 1);
        g.lineTo(q[0], q[1] - 24);
        g.stroke();
      }
    },
  );
}

/**
 * Живые детали ратуши поверх спрайта: стрелки часов на обеих гранях башни по игровому времени королевства `hour` (0..24) и колышущиеся флаги.
 * (X, Y) - экранная точка якоря спрайта, `z` - полный масштаб (зум * pop).
 */
export function drawTownhallLive(c: CanvasRenderingContext2D, X: number, Y: number, z: number, now: number, hour: number) {
  const P = (x: number, y: number): [number, number] => [X + x * z, Y + (y - 0.55 * TH.b) * z];
  const h12 = (hour % 12) / 12;
  const mn = hour % 1;
  for (const side of [-1, 1] as const) {
    const [fx, fy] = P(TH_T0.x + (side * TH.ta) / 2, TH_T0.y + TH.tb / 2 - TH.clockZ);
    c.save();
    c.translate(fx, fy);
    c.transform(1, side < 0 ? 0.5 : -0.5, 0, 1, 0, 0);
    c.lineCap = "round";
    const r = TH.clockR * z;
    for (const [ang, len, w, col] of [[h12 * Math.PI * 2 - Math.PI / 2, 0.52, 1.8, "#2c2118"], [mn * Math.PI * 2 - Math.PI / 2, 0.8, 1.2, "#2c2118"]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w * z;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(ang) * r * len, Math.sin(ang) * r * len);
      c.stroke();
    }
    c.fillStyle = "#c79a3a";
    c.beginPath();
    c.arc(0, 0, 1.3 * z, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  const flag = (px: number, py: number, dir: 1 | -1, w: number, hgt: number, seed: number) => {
    const [x0, y0] = P(px, py);
    const n = 8;
    const top: [number, number][] = [];
    const bot: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const wave = Math.sin(now / 170 + t * 3.4 + seed) * 2.6 * t * z;
      const sag = t * 0.12 * hgt * z;
      top.push([x0 + dir * t * w * z, y0 + wave + sag]);
      bot.push([x0 + dir * t * w * z, y0 + hgt * z * (1 - t * 0.18) + wave + sag]);
    }
    const shape = () => {
      c.beginPath();
      c.moveTo(...top[0]);
      for (const q of top) c.lineTo(...q);
      for (let i = bot.length - 1; i >= 0; i--) c.lineTo(...bot[i]);
      c.closePath();
    };
    c.fillStyle = "#3f6fb5";
    shape();
    c.fill();
    // золотая кайма и герб-солнце у древка
    c.strokeStyle = "#e0b84a";
    c.lineWidth = 1.3 * z;
    shape();
    c.stroke();
    const mi = Math.floor(n * 0.32);
    c.fillStyle = "#f6efd8";
    c.beginPath();
    c.arc((top[mi][0] + bot[mi][0]) / 2, (top[mi][1] + bot[mi][1]) / 2, hgt * 0.22 * z, 0, Math.PI * 2);
    c.fill();
  };
  flag(TH_TOP.x + 1, TH_TOP.y - TH.pole + 1, 1, 34, 19, 0);
  flag(-TH.a - TH.o, -TH.h + 3 - 24, -1, 22, 12, 1.7);
  flag(TH.a + TH.o, -TH.h + 3 - 24, 1, 22, 12, 3.1);
}

/** Домик помощника: маленькая бревенчатая избушка с соломенной крышей, поленницей и вывеской-рюкзаком. */
export function helperHouseSprite(): Sprite {
  const { cv, g } = make(128, 120);
  const cx = 60;
  const by = 100;
  shadow(g, cx + 4, by, 52, 15);
  const poly = (fill: string, points: [number, number][]) => {
    g.fillStyle = fill;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  // стены из брёвен
  poly("#b9824a", [[cx - 36, by - 12], [cx + 8, by + 4], [cx + 8, by - 34], [cx - 36, by - 50]]);
  poly("#8f5f33", [[cx + 8, by + 4], [cx + 38, by - 12], [cx + 38, by - 50], [cx + 8, by - 34]]);
  g.strokeStyle = "rgba(70,40,18,0.55)";
  g.lineWidth = 1.4;
  for (let i = 1; i < 5; i++) {
    g.beginPath();
    g.moveTo(cx - 36, by - 12 - i * 7.6);
    g.lineTo(cx + 8, by + 4 - i * 7.6);
    g.lineTo(cx + 38, by - 12 - i * 7.6);
    g.stroke();
  }
  // дверь и окно
  poly("#4d2f19", [[cx - 22, by - 7], [cx - 8, by - 2], [cx - 8, by - 26], [cx - 22, by - 31]]);
  poly("#ffd77a", [[cx + 17, by - 20], [cx + 29, by - 26], [cx + 29, by - 39], [cx + 17, by - 33]]);
  // соломенная крыша
  poly("#dcb04c", [[cx - 44, by - 46], [cx + 10, by - 28], [cx - 8, by - 76], [cx - 40, by - 84]]);
  poly("#b98d31", [[cx + 10, by - 28], [cx + 46, by - 48], [cx + 26, by - 92], [cx - 8, by - 76]]);
  poly("#eac463", [[cx - 40, by - 84], [cx - 8, by - 76], [cx + 26, by - 92], [cx - 6, by - 100]]);
  g.strokeStyle = "rgba(120,84,24,0.6)";
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(cx - 38 + i * 8, by - 82 + i * 2);
    g.lineTo(cx - 40 + i * 9.6, by - 45 + i * 3.2);
    g.stroke();
  }
  // поленница
  for (const [x, y] of [[48, -8], [58, -13], [53, -19]] as const) {
    g.fillStyle = "#7a4f2a";
    g.beginPath();
    g.ellipse(cx + x - 6, by + y, 6, 5.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e5c08a";
    g.beginPath();
    g.ellipse(cx + x - 6, by + y, 3.4, 3, 0, 0, Math.PI * 2);
    g.fill();
  }
  // вывеска: рюкзак
  g.fillStyle = "#f3e3bb";
  g.fillRect(cx - 36, by - 40, 12, 13);
  g.fillStyle = "#2f7d4f";
  g.fillRect(cx - 34, by - 37, 8, 8);
  g.fillRect(cx - 32.5, by - 39, 5, 3);
  return { cv, ax: cx, ay: by - 6, k: 1 / SS };
}
