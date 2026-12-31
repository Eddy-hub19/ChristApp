/**
 * Рождественская площадь: восьмиугольный деревянный настил вокруг большой ели, столбики с фонарями, дорожки от домов,
 * места для лестницы и подарков, а до установки ели - её пунктирный силуэт. Всё рисуется кодом; настил кэшируется.
 */
import { ISO_X, ISO_Y, SITES, SOLID_RADIUS } from "../kingdomMap";
import { PLAZA_R, TREE } from "./config";
import type { Env } from "./scene";
import { noise } from "./snow";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Дома и постройки, от которых к площади ведут дорожки (если уже стоят). */
const PATH_SITES = [1, 3, 12, 19, 20];

/** Углы настила в мировых координатах; 0 - у восточного края. */
export const CORNERS: readonly (readonly [number, number])[] = Array.from({ length: 8 }, (_, i) => {
  const a = ((i + 0.5) / 8) * TAU;
  return [TREE.x + Math.cos(a) * PLAZA_R, TREE.y + Math.sin(a) * PLAZA_R] as const;
});

/** Смещение на экране (единицы игры) для смещения в мире. */
const off = (x: number, y: number): [number, number] => [(x - TREE.x - (y - TREE.y)) * ISO_X, (x - TREE.x + (y - TREE.y)) * ISO_Y];

const trace = (g: C, pts: readonly (readonly [number, number])[]) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};
const blob = (g: C, x: number, y: number, rx: number, ry: number, fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
};

const HALF_W = Math.ceil(PLAZA_R * Math.SQRT2 * ISO_X) + 30;
const HALF_H = Math.ceil(PLAZA_R * Math.SQRT2 * ISO_Y) + 30;
const RES = 2;

function paintDeck(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = HALF_W * 2 * RES;
  cv.height = HALF_H * 2 * RES;
  const g = cv.getContext("2d")!;
  g.setTransform(RES, 0, 0, RES, HALF_W * RES, HALF_H * RES);
  const top = CORNERS.map(([x, y]) => off(x, y));
  const scaled = (k: number) => top.map(([x, y]) => [x * k, y * k] as const);

  // снежный вал вокруг и мягкая тень
  blob(g, 0, 8, HALF_W - 6, HALF_H - 6, "rgba(70,105,150,0.18)");
  trace(g, scaled(1.09));
  g.fillStyle = "#eaf4ff";
  g.fill();
  // толщина настила
  trace(g, top.map(([x, y]) => [x, y + 11] as const));
  g.fillStyle = "#6d4527";
  g.fill();
  for (let i = 0; i < 8; i++) {
    const [ax, ay] = top[i];
    const [bx, by] = top[(i + 1) % 8];
    g.fillStyle = bx > ax ? "#7d512f" : "#8d5d38";
    trace(g, [[ax, ay], [bx, by], [bx, by + 11], [ax, ay + 11]]);
    g.fill();
  }
  // доски вдоль мировой оси X
  trace(g, top);
  g.fillStyle = "#b8865a";
  g.fill();
  g.save();
  g.clip();
  for (let y = -PLAZA_R, i = 0; y < PLAZA_R; y += 18, i++) {
    const plank = [off(TREE.x - PLAZA_R, TREE.y + y), off(TREE.x + PLAZA_R, TREE.y + y), off(TREE.x + PLAZA_R, TREE.y + y + 18), off(TREE.x - PLAZA_R, TREE.y + y + 18)];
    trace(g, plank);
    g.fillStyle = `hsl(27, 40%, ${48 + noise(i) * 10}%)`;
    g.fill();
    g.strokeStyle = "rgba(80,45,20,0.55)";
    g.lineWidth = 1;
    g.stroke();
    // стыки и шляпки гвоздей
    for (let x = -PLAZA_R + noise(i + 40) * 60; x < PLAZA_R; x += 70 + noise(i + 80) * 30) {
      const [ax, ay] = off(TREE.x + x, TREE.y + y);
      const [bx, by] = off(TREE.x + x, TREE.y + y + 18);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
      blob(g, (ax + bx) / 2 + 3, (ay + by) / 2, 1.2, 1, "#4c2f18");
    }
  }
  g.restore();
  // внутреннее кольцо и «юбка» под ёлкой - сразу видно, куда она встанет
  g.lineWidth = 5;
  g.strokeStyle = "#8a5b34";
  trace(g, scaled(0.72));
  g.stroke();
  blob(g, 0, 2, 92, 45, "#a8342f");
  blob(g, 0, 0, 90, 43, "#c4463d");
  g.strokeStyle = "#f4ead8";
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(0, 0, 78, 37, 0, 0, TAU);
  g.stroke();
  blob(g, 0, 0, 56, 27, "#eef6ff");
  // место под лестницу
  const [lx, ly] = off(TREE.ladder[0], TREE.ladder[1]);
  trace(g, [[lx - 26, ly], [lx, ly - 13], [lx + 26, ly], [lx, ly + 13]]);
  g.fillStyle = "#8a5b34";
  g.fill();
  g.strokeStyle = "#f2d9a6";
  g.lineWidth = 1.5;
  g.stroke();
  // места для подарков на переднем краю
  g.setLineDash([4, 3]);
  g.strokeStyle = "#fff4d0";
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 39;
    const y = 46 - Math.abs(i - 2) * 8;
    trace(g, [[x - 15, y], [x, y - 8], [x + 15, y], [x, y + 8]]);
    g.stroke();
  }
  g.setLineDash([]);
  // снег по краям настила
  for (let i = 0; i < 8; i++) {
    const [ax, ay] = top[i];
    const [bx, by] = top[(i + 1) % 8];
    for (let k = 0; k <= 1; k += 0.07) {
      const n = noise(i * 31 + k * 100);
      blob(g, ax + (bx - ax) * k, ay + (by - ay) * k, 4 + n * 7, 2.4 + n * 3, "#ffffff");
    }
  }
  return cv;
}

export class Plaza {
  private deck: HTMLCanvasElement | null = null;

  free() {
    if (this.deck) this.deck.width = this.deck.height = 0;
    this.deck = null;
  }

  /** Всё плоское: дорожки, настил и гирлянды-ограждение на дальних сторонах. */
  ground(c: C, pt: (x: number, y: number) => { X: number; Y: number }, z: number, W: number, H: number, built: (site: number) => boolean) {
    const center = pt(TREE.x, TREE.y);
    this.paths(c, pt, z, W, H, built);
    if (center.X < -HALF_W * z || center.Y < -HALF_H * z || center.X > W + HALF_W * z || center.Y > H + HALF_H * z) return;
    this.deck ??= paintDeck();
    c.drawImage(this.deck, center.X - HALF_W * z, center.Y - HALF_H * z, HALF_W * 2 * z, HALF_H * 2 * z);
    // канат с хвоей по дальним сторонам; передние открыты для входа
    c.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      const [ax, ay] = CORNERS[i];
      const [bx, by] = CORNERS[(i + 1) % 8];
      if (ax + bx + ay + by >= 2 * (TREE.x + TREE.y)) continue;
      const a = pt(ax, ay);
      const b = pt(bx, by);
      for (const [color, width] of [["#2a6a47", 5], ["#d8473e", 1.6]] as const) {
        c.strokeStyle = color;
        c.lineWidth = width * z;
        c.beginPath();
        c.moveTo(a.X, a.Y - 24 * z);
        c.quadraticCurveTo((a.X + b.X) / 2, (a.Y + b.Y) / 2 - 8 * z, b.X, b.Y - 24 * z);
        c.stroke();
      }
    }
  }

  private paths(c: C, pt: (x: number, y: number) => { X: number; Y: number }, z: number, W: number, H: number, built: (site: number) => boolean) {
    c.lineCap = "round";
    for (const id of PATH_SITES) {
      const s = SITES[id];
      if (!s || !built(id)) continue;
      const dx = s.x - TREE.x;
      const dy = s.y - TREE.y;
      const d = Math.hypot(dx, dy);
      const stop = d - (SOLID_RADIUS[s.type] ?? 64);
      if (stop <= PLAZA_R) continue;
      const a = pt(TREE.x + (dx / d) * PLAZA_R, TREE.y + (dy / d) * PLAZA_R);
      const b = pt(TREE.x + (dx / d) * stop, TREE.y + (dy / d) * stop);
      if (Math.max(a.X, b.X) < 0 || Math.min(a.X, b.X) > W || Math.max(a.Y, b.Y) < 0 || Math.min(a.Y, b.Y) > H) continue;
      for (const [color, width, dash] of [["#f4faff", 34, 0], ["#c3b29c", 22, 0], ["#e3d8c4", 9, 14]] as const) {
        c.strokeStyle = color;
        c.lineWidth = width * z;
        c.setLineDash(dash ? [dash * z, dash * z] : []);
        c.beginPath();
        c.moveTo(a.X, a.Y);
        c.lineTo(b.X, b.Y);
        c.stroke();
      }
      c.setLineDash([]);
    }
  }
}

/** Столбик настила (сортируется по глубине); на каждом втором - фонарь. */
export function post(e: Env, X: number, Y: number, i: number) {
  const { c, z, now } = e;
  blob(c, X, Y + 1 * z, 9 * z, 4 * z, "rgba(40,70,110,0.25)");
  c.fillStyle = "#7a5030";
  c.fillRect(X - 4 * z, Y - 28 * z, 8 * z, 29 * z);
  c.fillStyle = "#a47248";
  c.fillRect(X - 4 * z, Y - 28 * z, 3 * z, 29 * z);
  c.fillStyle = "#c8423a";
  c.fillRect(X - 4.5 * z, Y - 21 * z, 9 * z, 3 * z);
  if (i % 2) {
    blob(c, X, Y - 29 * z, 6 * z, 3.4 * z, "#ffffff");
    return;
  }
  c.fillStyle = "#3d3026";
  c.fillRect(X - 7 * z, Y - 31 * z, 14 * z, 3 * z);
  c.fillStyle = "#ffd57e";
  c.fillRect(X - 5 * z, Y - 44 * z, 10 * z, 13 * z);
  c.strokeStyle = "#3d3026";
  c.lineWidth = 1.4 * z;
  c.strokeRect(X - 5 * z, Y - 44 * z, 10 * z, 13 * z);
  c.beginPath();
  c.moveTo(X, Y - 44 * z);
  c.lineTo(X, Y - 31 * z);
  c.stroke();
  c.fillStyle = "#3d3026";
  c.beginPath();
  c.moveTo(X - 8 * z, Y - 44 * z);
  c.lineTo(X, Y - 53 * z);
  c.lineTo(X + 8 * z, Y - 44 * z);
  c.closePath();
  c.fill();
  blob(c, X, Y - 52 * z, 4 * z, 2 * z, "#ffffff");
  if (e.night > 0.1) e.glow(X, Y - 37 * z, (32 + 3 * Math.sin(now / 380 + i)) * z, "255,196,110", 0.55 * e.night);
}
