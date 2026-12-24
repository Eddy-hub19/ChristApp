import { ISO_X, ISO_Y, SHIP } from "./kingdomMap";
import type { ShipView } from "./kingdomWorld";
import type { Sprite } from "./kingdomSprites";

/**
 * Корабль экспедиции (глава 10): двухмачтовое судно с объёмным корпусом. Модель собирается из граней в локальных координатах
 * (v - поперёк, east; u - вдоль оси, к носу +y; z - вверх, в пикселях спрайта) и рисуется один раз в два offscreen-полотна:
 * `base` (корпус, палуба, каюта - под персонажами) и `rig` (мачты, паруса, такелаж, ближний борт - над ними).
 * Восемь этапов постройки дают восемь разных спрайтов; кэш держит только показываемый и предыдущий (для плавной смены).
 * Грани сортируются малярным алгоритмом по глубине x + y + 0.8 z (направление взгляда изометрии), невидимые отбрасываются.
 */

type V3 = [number, number, number];
type G = CanvasRenderingContext2D;
const LEN = SHIP.len;
const HB = SHIP.beam / 2;
/** Высота килевых блоков стапеля, на которых стоит киль. */
const KZ = 13;
/** Осадка: на этой высоте над килем проходит ватерлиния. */
export const WL = 18;
const SH0 = 62;
/** Высота фальшборта над палубой. */
const RAIL = 14;
/** Якорь: кат-балка у носа по восточному борту. */
const ANCHOR_U = LEN - 74;
const anchorHawseZ = () => deckU(ANCHOR_U) - 6;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const sm = (t: number) => t * t * (3 - 2 * t);

// ───── форма корпуса ─────
/** Высота планширя по длине (t = u / длина): подъём к носу и к корме. */
export const sheer = (t: number) => SH0 + 26 * Math.pow(clamp((t - 0.68) / 0.32, 0, 1), 2.1) + 18 * Math.pow(clamp((0.26 - t) / 0.26, 0, 1), 2);
export const deckZ = (t: number) => sheer(t) - RAIL;
/** Доля полуширины по длине: полная корма, полный мидель, острый нос. */
const plan = (t: number) => (t < 0.4 ? 0.8 + 0.2 * (1 - Math.pow((0.4 - t) / 0.4, 2)) : Math.pow(Math.max(0, 1 - Math.pow((t - 0.4) / 0.6, 1.9)), 0.66));
/** Нижняя кромка корпуса: подъём к корме и к носу. */
const keelZ = (t: number) => (t < 0.1 ? Math.pow((0.1 - t) / 0.1, 2) * 12 : t > 0.84 ? Math.pow((t - 0.84) / 0.16, 1.6) * 40 : 0);
const prof = (h: number) => 0.16 + 0.84 * (1 - Math.pow(1 - h, 1.8));
const sec = (t: number, h: number): { w: number; z: number } => {
  const zb = keelZ(t);
  return { w: plan(t) * HB * prof(h), z: zb + h * (sheer(t) - zb) };
};
/** Полуширина корпуса на высоте z (для ватерлинии и палубы). */
const widthAt = (t: number, z: number) => {
  const zb = keelZ(t);
  const h = clamp((z - zb) / (sheer(t) - zb), 0, 1);
  return z < zb ? 0 : plan(t) * HB * prof(h);
};
export const deckU = (u: number) => deckZ(clamp(u / LEN, 0, 1));
/** Полуширина проходимой палубы на расстоянии u от кормы: до фальшборта остаётся запас под ограждение и груз. */
export const deckHalf = (u: number) => Math.max(0, widthAt(clamp(u / LEN, 0, 1), deckU(u)) - DECK_MARGIN);
const DECK_MARGIN = 22;
/** Положение мачт вдоль корпуса и их высота над палубой. */
const MASTS = [
  { u: 0.4 * LEN, h: 214, course: [56, 130], top: [136, 196], hw: 62, tw: 46 },
  { u: 0.69 * LEN, h: 190, course: [56, 118], top: [124, 172], hw: 58, tw: 42 },
] as const;
export const MAST_TOP: { v: number; u: number; z: number } = { v: 0, u: MASTS[0].u, z: deckU(MASTS[0].u) + MASTS[0].h };
/** Фонари: нос (2), корма (2), мачта. Локальные координаты (z над килем). */
export const LANTERNS: readonly V3[] = (() => {
  const bw = (u: number) => widthAt(u / LEN, deckU(u)) - 2;
  const out: V3[] = [];
  for (const s of [-1, 1]) {
    out.push([s * bw(LEN - 52), LEN - 52, deckU(LEN - 52) + 17]);
    out.push([s * bw(34), 34, deckU(34) + 19]);
  }
  out.push([0, MASTS[0].u + 4, deckU(MASTS[0].u) + 150]);
  return out;
})();
/** Места на палубе, где можно стоять (проверка вместимости): локальные (v, u). */
export const DECK_SPOTS: readonly [number, number][] = [
  [-36, 152], [36, 156], [-38, 212], [38, 216], [-34, 262], [34, 268], [-24, 340], [24, 346],
];
/** Трап: пролёт в ограждении восточного борта и места, где ограждения нет (проходы). */
const GAP_E: readonly [number, number] = [SHIP.deck.ramp.u - 22, SHIP.deck.ramp.u + 22];
const GAP_W: readonly [number, number] = [214, 250];

// ───── цвета ─────
const C = {
  antifoul: "#5a3a30",
  plankA: "#c8995c",
  plankB: "#b98a50",
  wale: "#e3c077",
  band: "#2f5f9f",
  cap: "#e0c07c",
  inner: "#80593a",
  deckA: "#d2a96a",
  deckB: "#c29b5e",
  timber: "#b88a52",
  dark: "#6b4a2d",
  cabin: "#ead9b2",
  cabinTrim: "#9a6e3e",
  roof: "#8a4034",
  sail: "#f1e6c8",
  rope: "#d8c08c",
  iron: "#3b3f48",
  gold: "#e6bd54",
  glass: "#ffd98a",
};

const hex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
function shade(hex: string, s: number): string {
  const f = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${hex2(f(0) * s)}${hex2(f(1) * s)}${hex2(f(2) * s)}`;
}

// ───── проекция и малярный алгоритм ─────
const proj = (p: V3): [number, number] => [(p[0] - p[1]) * ISO_X, (p[0] + p[1]) * ISO_Y - p[2]];
/** Свет: сверху и чуть с юга (юг светлее востока, как у строений бухты). */
const LIGHT: V3 = (() => {
  const l: V3 = [-0.25, 0.5, 0.82];
  const n = Math.hypot(...l);
  return [l[0] / n, l[1] / n, l[2] / n];
})();
const VIEW: V3 = [1, 1, 0.8];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

interface Prim {
  key: number;
  draw: (g: G) => void;
}
interface Scene {
  base: Prim[];
  rig: Prim[];
  /** Ограждение восточного борта: отдельный слой, рисуется полосами по длине, чтобы персонажи на палубе и на причале ложились между его секциями. */
  rail: Prim[];
  /** Линии такелажа поверх оснастки (без сортировки). */
  lines: ((g: G) => void)[];
  /** Под корпусом: тень, пена, подпорки. */
  under: ((g: G) => void)[];
  zoff: number;
}
type Layer = "base" | "rig" | "rail";

const at = (sc: Scene, v: number, u: number, z: number): V3 => [v, u, z + sc.zoff];

interface QOpt {
  seam?: string | null;
  lw?: number;
  /** Не отбрасывать невидимые грани (плоские листы: паруса). */
  both?: boolean;
  /** Не менять цвет по свету. */
  flat?: boolean;
}
/** Многоугольник из граней: `hint` - куда смотрит наружу (нормаль выправляется под него), невидимые грани отбрасываются. */
function quad(sc: Scene, layer: Layer, pts: V3[], col: string, hint: V3, o: QOpt = {}) {
  let n = norm(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0])));
  if (dot(n, hint) < 0) n = [-n[0], -n[1], -n[2]];
  const facing = dot(n, VIEW);
  if (facing <= 0.02 && !o.both) return;
  if (facing <= 0.02) n = [-n[0], -n[1], -n[2]];
  const lit = o.flat ? 1 : 0.6 + 0.52 * Math.max(0, dot(n, LIGHT));
  const fill = shade(col, lit);
  const seam = o.seam === undefined ? "rgba(38,24,12,0.30)" : o.seam;
  const lw = o.lw ?? 0.7;
  let key = 0;
  for (const p of pts) key += p[0] + p[1] + 0.8 * p[2];
  key /= pts.length;
  const sp = pts.map(proj);
  sc[layer].push({
    key,
    draw: (g) => {
      g.beginPath();
      g.moveTo(sp[0][0], sp[0][1]);
      for (let i = 1; i < sp.length; i++) g.lineTo(sp[i][0], sp[i][1]);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = seam ?? fill;
      g.lineWidth = lw;
      g.lineJoin = "round";
      g.stroke();
    },
  });
}

/** Ящик с осями вдоль v, u, z: видимы верх, восточная и южная грани. */
function box(sc: Scene, layer: Layer, v0: number, u0: number, z0: number, v1: number, u1: number, z1: number, col: string, o: QOpt = {}) {
  quad(sc, layer, [at(sc, v0, u0, z1), at(sc, v1, u0, z1), at(sc, v1, u1, z1), at(sc, v0, u1, z1)], col, [0, 0, 1], o);
  quad(sc, layer, [at(sc, v1, u0, z0), at(sc, v1, u1, z0), at(sc, v1, u1, z1), at(sc, v1, u0, z1)], col, [1, 0, 0], o);
  quad(sc, layer, [at(sc, v0, u1, z0), at(sc, v1, u1, z0), at(sc, v1, u1, z1), at(sc, v0, u1, z1)], col, [0, 1, 0], o);
}

/** Брус вдоль ломаной в плоскости (u, z) на оси v: толщина `th` в плоскости, ширина `wd` поперёк. */
function beam(sc: Scene, layer: Layer, path: [number, number][], v: number, wd: number, th: number, col: string, o: QOpt = {}) {
  for (let i = 0; i + 1 < path.length; i++) {
    const [u0, z0] = path[i];
    const [u1, z1] = path[i + 1];
    const du = u1 - u0;
    const dz = z1 - z0;
    const l = Math.hypot(du, dz) || 1;
    const nu = (-dz / l) * (th / 2);
    const nz = (du / l) * (th / 2);
    const P = (vv: number, s: 0 | 1, side: 1 | -1) => at(sc, vv, (s ? u1 : u0) + nu * side, (s ? z1 : z0) + nz * side);
    const hw = wd / 2;
    quad(sc, layer, [P(v + hw, 0, 1), P(v + hw, 1, 1), P(v + hw, 1, -1), P(v + hw, 0, -1)], col, [1, 0, 0], o);
    quad(sc, layer, [P(v - hw, 0, 1), P(v + hw, 0, 1), P(v + hw, 1, 1), P(v - hw, 1, 1)], col, [nu, 0, nz], o);
    quad(sc, layer, [P(v - hw, 0, -1), P(v + hw, 0, -1), P(v + hw, 1, -1), P(v - hw, 1, -1)], col, [-nu, 0, -nz], o);
    quad(sc, layer, [P(v - hw, 1, -1), P(v + hw, 1, -1), P(v + hw, 1, 1), P(v - hw, 1, 1)], col, [du, 0, dz], o);
  }
}

/** Вертикальная цилиндрическая мачта: полоса с боковой светотенью (две половины). */
function mast(sc: Scene, layer: Layer, v: number, u: number, z0: number, z1: number, r0: number, r1: number) {
  const a = at(sc, v, u, z0);
  const b = at(sc, v, u, z1);
  const [ax, ay] = proj(a);
  const [bx, by] = proj(b);
  sc[layer].push({
    key: v + u + 0.8 * z0 + 2,
    draw: (g) => {
      const side = (k: number, col: string) => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(ax + r0 * k, ay);
        g.lineTo(bx + r1 * k, by);
        g.lineTo(bx, by);
        g.lineTo(ax, ay);
        g.closePath();
        g.fill();
      };
      side(-1, "#b88c56");
      side(1, "#7e5632");
      g.fillStyle = "#c9a066";
      g.beginPath();
      g.ellipse(bx, by, r1, r1 * 0.45, 0, 0, Math.PI * 2);
      g.fill();
    },
  });
}

/** Тонкая линия (канат) в 3D: рисуется поверх. */
function rope(sc: Scene, pts: V3[], col = "#3d2f22", lw = 1, alpha = 1) {
  const sp = pts.map((p) => proj([p[0], p[1], p[2] + sc.zoff]));
  sc.lines.push((g) => {
    g.globalAlpha = alpha;
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(sp[0][0], sp[0][1]);
    for (let i = 1; i < sp.length; i++) g.lineTo(sp[i][0], sp[i][1]);
    g.stroke();
    g.globalAlpha = 1;
  });
}

// ───── части корабля ─────
const N_U = 44;
const RINGS = [0, 0.14, 0.3, 0.46, 0.62, 0.78, 1];
const STRAKE = [C.antifoul, C.antifoul, C.plankA, C.plankB, C.wale, C.band];

function keelAndPosts(sc: Scene) {
  const col = "#d7b074";
  // киль: брус по нижней кромке
  const path: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const u = 14 + ((LEN - 14 - 40) * i) / 16;
    path.push([u, keelZ(u / LEN) + 5]);
  }
  beam(sc, "base", path, 0, 13, 10, col);
  // форштевень: изгиб вверх и вперёд
  const stem: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    stem.push([LEN - 46 + 46 * Math.pow(s, 1.3), keelZ((LEN - 46) / LEN) + 5 + (sheer(1) + 6 - keelZ((LEN - 46) / LEN) - 5) * Math.pow(s, 1.7)]);
  }
  beam(sc, "base", stem, 0, 12, 11, col);
  // ахтерштевень: почти прямой, с наклоном назад
  beam(sc, "base", [[16, keelZ(0.04) + 4], [-2, sheer(0) + 2]], 0, 12, 10, col);
}

function ribs(sc: Scene, withBeams: boolean) {
  const col = "#caa066";
  for (let k = 0; k < 15; k++) {
    const t = 0.07 + k * 0.0635;
    const u = t * LEN;
    for (const s of [-1, 1]) {
      let prev: { w: number; z: number } | null = null;
      for (const h of [0, 0.14, 0.3, 0.46, 0.62, 0.78, 0.92, 1]) {
        const cur = sec(t, h);
        if (prev) {
          const wo = (x: { w: number }) => s * x.w;
          const wi = (x: { w: number }) => s * (x.w - 5);
          const hint: V3 = [s, 0, 0];
          const A = [at(sc, wo(prev), u - 2.6, prev.z), at(sc, wo(cur), u - 2.6, cur.z), at(sc, wo(cur), u + 2.6, cur.z), at(sc, wo(prev), u + 2.6, prev.z)];
          quad(sc, "base", A, col, hint);
          const B = [at(sc, wi(prev), u - 2.6, prev.z), at(sc, wi(cur), u - 2.6, cur.z), at(sc, wi(cur), u + 2.6, cur.z), at(sc, wi(prev), u + 2.6, prev.z)];
          quad(sc, "base", B, shade(col, 0.82), [-s, 0, 0]);
          // лицевая грань (к носу)
          quad(sc, "base", [at(sc, wi(prev), u + 2.6, prev.z), at(sc, wo(prev), u + 2.6, prev.z), at(sc, wo(cur), u + 2.6, cur.z), at(sc, wi(cur), u + 2.6, cur.z)], col, [0, 1, 0]);
        }
        prev = cur;
      }
    }
    // днищевой пайол: поперечина между шпангоутами у киля
    const low = sec(t, 0.06);
    box(sc, "base", -low.w, u - 3, low.z + 3, low.w, u + 3, low.z + 8, col);
    if (withBeams) {
      // бимсы: поперечные балки под будущую палубу
      const top = sec(t, 1);
      const dz = deckZ(t) - 4;
      if (k % 2 === 0) box(sc, "base", -top.w + 3, u - 3.5, dz, top.w - 3, u + 3.5, dz + 6, "#c39a60");
    }
  }
  // кильсон вдоль оси
  const ks: [number, number][] = [];
  for (let i = 0; i <= 14; i++) ks.push([28 + ((LEN - 120) * i) / 14, keelZ((28 + ((LEN - 120) * i) / 14) / LEN) + 12]);
  beam(sc, "base", ks, 0, 9, 7, "#bf9459");
}

function planking(sc: Scene, withInner: boolean) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < N_U; i++) {
      const t0 = i / N_U;
      const t1 = (i + 1) / N_U;
      for (let j = 0; j + 1 < RINGS.length; j++) {
        const a = sec(t0, RINGS[j]);
        const b = sec(t1, RINGS[j]);
        const c = sec(t1, RINGS[j + 1]);
        const d = sec(t0, RINGS[j + 1]);
        const u0 = t0 * LEN;
        const u1 = t1 * LEN;
        const alt = (i + j) % 2 ? 0.96 : 1;
        const pts = [at(sc, s * a.w, u0, a.z), at(sc, s * b.w, u1, b.z), at(sc, s * c.w, u1, c.z), at(sc, s * d.w, u0, d.z)];
        quad(sc, "base", pts, shade(STRAKE[j], alt), [s, 0, 0], { seam: j >= 4 ? "rgba(30,20,10,0.22)" : "rgba(38,24,12,0.34)" });
        if (withInner) {
          const th = (x: { w: number }) => s * Math.max(0, x.w - 5);
          const inn = [at(sc, th(a), u0, a.z), at(sc, th(b), u1, b.z), at(sc, th(c), u1, c.z), at(sc, th(d), u0, d.z)];
          quad(sc, "base", inn, C.inner, [-s, 0, 0], { seam: "rgba(30,18,8,0.25)" });
        }
      }
    }
  }
  // кормовая стенка (изнутри видна)
  const t = 0;
  for (let j = 0; j + 1 < RINGS.length; j++) {
    const a = sec(t, RINGS[j]);
    const b = sec(t, RINGS[j + 1]);
    quad(sc, "base", [at(sc, -a.w + 5, 5, a.z), at(sc, a.w - 5, 5, a.z), at(sc, b.w - 5, 5, b.z), at(sc, -b.w + 5, 5, b.z)], C.inner, [0, 1, 0]);
  }
}

function floorBeams(sc: Scene) {
  // пол трюма: доски вдоль оси
  for (let i = 0; i < N_U; i += 1) {
    const t0 = i / N_U;
    const t1 = (i + 1) / N_U;
    const w = (t: number) => sec(t, 0.12).w - 6;
    const z = (t: number) => sec(t, 0.12).z + 1;
    quad(sc, "base", [at(sc, -w(t0), t0 * LEN, z(t0)), at(sc, w(t0), t0 * LEN, z(t0)), at(sc, w(t1), t1 * LEN, z(t1)), at(sc, -w(t1), t1 * LEN, z(t1))], i % 2 ? "#8b6238" : "#946a3d", [0, 0, 1]);
  }
}

function deck(sc: Scene) {
  const cols = 8;
  for (let i = 0; i < N_U; i++) {
    const t0 = i / N_U;
    const t1 = (i + 1) / N_U;
    const w0 = widthAt(t0, deckZ(t0)) - 5;
    const w1 = widthAt(t1, deckZ(t1)) - 5;
    for (let k = 0; k < cols; k++) {
      const a0 = -w0 + (2 * w0 * k) / cols;
      const a1 = -w0 + (2 * w0 * (k + 1)) / cols;
      const b0 = -w1 + (2 * w1 * k) / cols;
      const b1 = -w1 + (2 * w1 * (k + 1)) / cols;
      quad(sc, "base", [at(sc, a0, t0 * LEN, deckZ(t0)), at(sc, a1, t0 * LEN, deckZ(t0)), at(sc, b1, t1 * LEN, deckZ(t1)), at(sc, b0, t1 * LEN, deckZ(t1))], (k + (i >> 1)) % 2 ? C.deckA : C.deckB, [0, 0, 1], { seam: "rgba(70,44,20,0.28)", lw: 0.6 });
    }
  }
  // планширь: широкий поручень по обоим бортам и внутренняя стенка фальшборта
  for (const s of [-1, 1]) {
    for (let i = 0; i < N_U; i++) {
      const t0 = i / N_U;
      const t1 = (i + 1) / N_U;
      const o0 = widthAt(t0, sheer(t0));
      const o1 = widthAt(t1, sheer(t1));
      quad(sc, "base", [at(sc, s * o0, t0 * LEN, sheer(t0)), at(sc, s * o1, t1 * LEN, sheer(t1)), at(sc, s * (o1 - 6), t1 * LEN, sheer(t1)), at(sc, s * (o0 - 6), t0 * LEN, sheer(t0))], C.cap, [0, 0, 1], { seam: "rgba(60,38,16,0.3)" });
      quad(sc, "base", [at(sc, s * (o0 - 6), t0 * LEN, sheer(t0)), at(sc, s * (o1 - 6), t1 * LEN, sheer(t1)), at(sc, s * (o1 - 6), t1 * LEN, deckZ(t1)), at(sc, s * (o0 - 6), t0 * LEN, deckZ(t0))], "#a87a48", [-s, 0, 0], { seam: "rgba(50,30,12,0.3)" });
    }
  }
  // люк трюма с решёткой, швартовые тумбы, шпиль у носа
  const hu = 0.52 * LEN;
  box(sc, "base", -22, hu, deckU(hu), 22, hu + 46, deckU(hu) + 6, "#8a6038");
  for (let k = 0; k < 5; k++) box(sc, "base", -18 + k * 8, hu + 4, deckU(hu) + 6, -13 + k * 8, hu + 42, deckU(hu) + 7.4, "#3a2a1c", { seam: null });
  for (const s of [-1, 1]) {
    for (const u of [92, LEN - 70]) {
      const w = widthAt(u / LEN, deckU(u)) - 9;
      box(sc, "base", s * w - 3.5, u - 3.5, deckU(u), s * w + 3.5, u + 3.5, deckU(u) + 9, "#6e4c2c");
    }
  }
  const cu = LEN - 100;
  box(sc, "base", -6, cu - 6, deckU(cu), 6, cu + 6, deckU(cu) + 15, "#7a5632");
  box(sc, "base", -10, cu - 10, deckU(cu) + 15, 10, cu + 10, deckU(cu) + 19, "#a07a4c");
}

/** Ограждение борта: стойки и два поручня на планшире; `gaps` - проходы (по u). Восточный борт в слое `rig` (перед персонажами), западный - в `base`. */
function bulwarkFence(sc: Scene, side: 1 | -1, u0: number, u1: number, gaps: readonly (readonly [number, number])[]) {
  const layer: Layer = side === 1 ? "rail" : "base";
  const H = 12;
  const pos = (u: number) => ({ v: side * (widthAt(u / LEN, sheer(u / LEN)) - 3), z: sheer(u / LEN) });
  const inGap = (u: number) => gaps.some((g) => u > g[0] - 0.01 && u < g[1] + 0.01);
  const step = 18;
  const posts: number[] = [];
  for (let u = u0; u <= u1 + 0.01; u += step) if (!inGap(u)) posts.push(u);
  for (const u of posts) {
    const q = pos(u);
    box(sc, layer, q.v - 1.4, u - 1.4, q.z, q.v + 1.4, u + 1.4, q.z + H, "#a8794a", { seam: "rgba(40,24,10,0.3)" });
    box(sc, layer, q.v - 2, u - 2, q.z + H, q.v + 2, u + 2, q.z + H + 2, "#d9b878", { seam: null });
  }
  for (let i = 0; i + 1 < posts.length; i++) {
    const a = posts[i];
    const b = posts[i + 1];
    if (b - a > step + 0.5) continue;
    const pa = pos(a);
    const pb = pos(b);
    beam(sc, layer, [[a, pa.z + H - 1], [b, pb.z + H - 1]], (pa.v + pb.v) / 2, 2.6, 2.2, "#cfa468", { seam: "rgba(40,24,10,0.3)" });
    beam(sc, layer, [[a, pa.z + H * 0.45], [b, pb.z + H * 0.45]], (pa.v + pb.v) / 2, 2, 1.6, "#b78a54", { seam: null });
  }
}

/** Круглый иллюминатор с латунным кольцом в вертикальной плоскости: ось `ax` (0 - стена к востоку, 1 - стена к югу). */
function porthole(sc: Scene, ax: 0 | 1, c1: number, c2: number, z: number, r: number) {
  const ring = (rr: number, col: string, off: number, o: QOpt) => {
    const pts: V3[] = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const q = c2 + Math.cos(a) * rr;
      const h = z + Math.sin(a) * rr;
      pts.push(ax === 0 ? at(sc, c1 + off, q, h) : at(sc, q, c1 + off, h));
    }
    quad(sc, "base", pts, col, ax === 0 ? [1, 0, 0] : [0, 1, 0], o);
  };
  ring(r + 2.2, C.gold, 0.35, { seam: "#7a5416", lw: 0.8, flat: true });
  ring(r, "#335a78", 0.6, { seam: null, flat: true });
  ring(r * 0.78, C.glass, 0.8, { seam: null, flat: true });
}

function cabin(sc: Scene) {
  const u0 = 22;
  const u1 = 112;
  const hv = 44;
  const H = 40;
  const zz = (u: number) => deckU(u);
  const wood = ["#c79a5e", "#bd9054"];
  // деревянная обшивка: узкие доски по высоте, у основания синий пояс как на корпусе
  const band = 7;
  const nS = Math.round((H - band) / 6);
  const hS = (H - band) / nS;
  for (let k = 0; k < nS; k++) {
    const za = band + k * hS;
    const zb = za + hS;
    const col = wood[k % 2];
    quad(sc, "base", [at(sc, hv, u0, zz(u0) + za), at(sc, hv, u1, zz(u1) + za), at(sc, hv, u1, zz(u1) + zb), at(sc, hv, u0, zz(u0) + zb)], col, [1, 0, 0], { seam: "rgba(50,30,12,0.34)" });
    quad(sc, "base", [at(sc, -hv, u1, zz(u1) + za), at(sc, hv, u1, zz(u1) + za), at(sc, hv, u1, zz(u1) + zb), at(sc, -hv, u1, zz(u1) + zb)], col, [0, 1, 0], { seam: "rgba(50,30,12,0.34)" });
  }
  quad(sc, "base", [at(sc, hv, u0, zz(u0)), at(sc, hv, u1, zz(u1)), at(sc, hv, u1, zz(u1) + band), at(sc, hv, u0, zz(u0) + band)], C.band, [1, 0, 0]);
  quad(sc, "base", [at(sc, -hv, u1, zz(u1)), at(sc, hv, u1, zz(u1)), at(sc, hv, u1, zz(u1) + band), at(sc, -hv, u1, zz(u1) + band)], C.band, [0, 1, 0]);
  // угловые стойки и золотой багет под карнизом
  for (const [v, u] of [[hv, u0], [hv, u1], [-hv, u1]] as const) box(sc, "base", v - 2.4, u - 2.4, zz(u), v + 2.4, u + 2.4, zz(u) + H, C.cabinTrim, { seam: "rgba(40,24,10,0.3)" });
  for (const k of [1, 2, 3]) {
    const u = u0 + k * 22.5;
    box(sc, "base", hv, u - 1.2, zz(u) + band, hv + 1.6, u + 1.2, zz(u) + H, C.cabinTrim, { seam: null });
  }
  // иллюминаторы по восточной стене, окна-«розы» на носовой
  for (let k = 0; k < 4; k++) {
    const u = u0 + 11 + k * 22.5;
    porthole(sc, 0, hv, u, zz(u) + 24, 6);
  }
  for (const v of [-28, 28]) porthole(sc, 1, u1, v, zz(u1) + 24, 6.4);
  // дверь на носовой стене: синяя рама, золотая ручка, латунный иллюминатор
  const dz = zz(u1);
  quad(sc, "base", [at(sc, -10.5, u1 + 0.3, dz + band - 1), at(sc, 10.5, u1 + 0.3, dz + band - 1), at(sc, 10.5, u1 + 0.3, dz + 33), at(sc, -10.5, u1 + 0.3, dz + 33)], C.band, [0, 1, 0], { seam: C.gold, lw: 1.1 });
  quad(sc, "base", [at(sc, -8, u1 + 0.5, dz + band), at(sc, 8, u1 + 0.5, dz + band), at(sc, 8, u1 + 0.5, dz + 31), at(sc, -8, u1 + 0.5, dz + 31)], "#7a5230", [0, 1, 0], { seam: "rgba(30,16,6,0.4)" });
  porthole(sc, 1, u1 + 0.4, 0, dz + 22, 3.4);
  box(sc, "base", 5, u1 + 0.5, dz + 14, 6.6, u1 + 1.8, dz + 17, C.gold, { seam: null });
  // карниз и плоская крыша из досок с бортиком и ограждением (как продолжение палубы)
  const rz = zz(u1) + H;
  const ov = 4;
  box(sc, "base", -hv - ov, u0 - ov, rz, hv + ov, u1 + ov, rz + 4, C.cap, { seam: "rgba(60,38,16,0.3)" });
  for (let k = 0; k < 6; k++) {
    const va = -hv - ov + (k * (2 * (hv + ov))) / 6;
    const vb = -hv - ov + ((k + 1) * (2 * (hv + ov))) / 6;
    quad(sc, "base", [at(sc, va, u0 - ov, rz + 4.2), at(sc, vb, u0 - ov, rz + 4.2), at(sc, vb, u1 + ov, rz + 4.2), at(sc, va, u1 + ov, rz + 4.2)], k % 2 ? C.deckA : C.deckB, [0, 0, 1], { seam: "rgba(70,44,20,0.28)", lw: 0.6 });
  }
  box(sc, "base", -hv - ov, u1 + ov - 1, rz + 4, hv + ov, u1 + ov + 1.4, rz + 5, C.band, { seam: null });
  // световой люк на крыше
  box(sc, "base", -12, 52, rz + 4, 12, 80, rz + 9, "#8a6038");
  box(sc, "base", -9, 55, rz + 9, 9, 77, rz + 10.4, C.glass, { seam: "#6a4524", flat: true });
  // ограждение крыши
  const fz = rz + 4;
  const rails: [number, number, number, number][] = [[-hv - ov + 2, u1 + ov - 2, hv + ov - 2, u1 + ov - 2], [hv + ov - 2, u0 - ov + 2, hv + ov - 2, u1 + ov - 2], [-hv - ov + 2, u0 - ov + 2, -hv - ov + 2, u1 + ov - 2]];
  for (const [va, ua, vb, ub] of rails) {
    const n = Math.max(1, Math.round(Math.hypot(vb - va, ub - ua) / 16));
    for (let k = 0; k <= n; k++) {
      const v = va + ((vb - va) * k) / n;
      const u = ua + ((ub - ua) * k) / n;
      box(sc, "base", v - 1.2, u - 1.2, fz + 1, v + 1.2, u + 1.2, fz + 11, "#a8794a", { seam: null });
    }
    const x0 = Math.min(va, vb) - 1;
    const x1 = Math.max(va, vb) + 1;
    const y0 = Math.min(ua, ub) - 1;
    const y1 = Math.max(ua, ub) + 1;
    box(sc, "base", x0, y0, fz + 10, x1, y1, fz + 12, "#cfa468", { seam: null });
  }
}

function mastsAndYards(sc: Scene, withYards: boolean) {
  for (const m of MASTS) {
    const z0 = deckU(m.u);
    mast(sc, "rig", 0, m.u, z0, z0 + m.h, 5.4, 3.2);
    box(sc, "rig", -9, m.u - 9, z0, 9, m.u + 9, z0 + 6, "#6e4c2c");
    if (withYards) {
      for (const [zb, zt, hw] of [[m.course[0], m.course[1], m.hw], [m.top[0], m.top[1], m.tw]] as const) {
        // рея: брус поперёк на верхней кромке паруса
        box(sc, "rig", -hw - 7, m.u + 2, z0 + zt - 1.6, hw + 7, m.u + 6.2, z0 + zt + 1.6, "#8a6038", { seam: null });
        void zb;
      }
    }
    // марс: площадка у верхней трети
    box(sc, "rig", -11, m.u - 11, z0 + m.h * 0.58, 11, m.u + 11, z0 + m.h * 0.58 + 3, "#7a5632");
  }
  // бушприт
  const bu = LEN - 38;
  beam(sc, "rig", [[bu, deckU(bu) + 4], [LEN + 62, deckU(LEN) + 34]], 0, 6, 6, "#8a6038");
}

function sail(sc: Scene, mUi: number, zb: number, zt: number, hw: number, belly: number, emblem: boolean) {
  const m = MASTS[mUi];
  const z0 = deckU(m.u);
  const NI = 10;
  const NJ = 8;
  const P = (r: number, s: number): V3 => {
    const w = hw * (1 - 0.1 * s) * r;
    const u = m.u + 7 + belly * Math.sin(Math.PI * (0.06 + 0.88 * s)) * (1 - r * r * 0.82);
    return at(sc, w, u, z0 + zb + (zt - zb) * s);
  };
  const first = sc.rig.length;
  for (let i = 0; i < NI; i++) {
    for (let j = 0; j < NJ; j++) {
      const r0 = -1 + (2 * i) / NI;
      const r1 = -1 + (2 * (i + 1)) / NI;
      const s0 = j / NJ;
      const s1 = (j + 1) / NJ;
      quad(sc, "rig", [P(r0, s0), P(r1, s0), P(r1, s1), P(r0, s1)], C.sail, [0, 1, 0], { both: true, seam: i % 2 ? "rgba(150,120,70,0.16)" : "rgba(150,120,70,0.10)", lw: 0.8 });
    }
  }
  if (emblem) {
    const c = proj(P(0, 0.5));
    let key = -1e9;
    for (let q = first; q < sc.rig.length; q++) key = Math.max(key, sc.rig[q].key);
    key += 0.01;
    sc.rig.push({
      key,
      draw: (g) => {
        g.save();
        g.translate(c[0], c[1]);
        g.transform(ISO_X, ISO_Y, 0, -1, 0, 0);
        g.fillStyle = "#3f6fb5";
        g.beginPath();
        g.arc(0, 0, 21, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = C.gold;
        g.lineWidth = 2.4;
        g.stroke();
        g.fillStyle = "#f6efd8";
        g.beginPath();
        g.arc(0, 0, 8.5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = C.gold;
        g.lineWidth = 1.6;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          g.beginPath();
          g.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
          g.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
          g.stroke();
        }
        g.restore();
      },
    });
  }
}

function jib(sc: Scene, a: V3, b: V3, c: V3, belly: number) {
  // треугольный парус: сетка по двум рёбрам, с выпуклостью поперёк (к востоку)
  const N = 6;
  const L = (p: V3, q: V3, t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  for (let i = 0; i < N; i++) {
    const t0 = i / N;
    const t1 = (i + 1) / N;
    const e0 = L(a, b, t0);
    const e1 = L(a, b, t1);
    const f0 = L(a, c, t0);
    const f1 = L(a, c, t1);
    const bl = (p: V3, s: number): V3 => [p[0] + belly * Math.sin(Math.PI * s), p[1], p[2]];
    quad(sc, "rig", [bl(e0, t0), bl(e1, t1), bl(f1, t1), bl(f0, t0)].map((p) => at(sc, p[0], p[1], p[2])), shade("#efe3c2", 0.9 + 0.1 * Math.sin(i)), [1, 0, 0], { both: true, flat: true, seam: "rgba(150,120,70,0.14)" });
  }
}

function rigging(sc: Scene) {
  const rope0 = "#3d2f22";
  for (const m of MASTS) {
    const z0 = deckU(m.u);
    for (const s of [-1, 1]) {
      const wBase = widthAt((m.u - 8) / LEN, deckU(m.u - 8)) - 3;
      const wBase2 = widthAt((m.u + 14) / LEN, deckU(m.u + 14)) - 3;
      const tz = z0 + m.h * 0.58;
      // ванты: от марса к фальшборту, ратлины между
      rope(sc, [[0, m.u - 3, tz], [s * wBase, m.u - 8, deckU(m.u - 8) + 14]], rope0, 1.2);
      rope(sc, [[0, m.u + 3, tz], [s * wBase2, m.u + 14, deckU(m.u + 14) + 14]], rope0, 1.2);
      for (let k = 1; k <= 7; k++) {
        const f = k / 8;
        const zz = deckU(m.u) + 14 + (tz - deckU(m.u) - 14) * f;
        const lerp = (a: number, b: number) => a + (b - a) * (1 - f);
        rope(sc, [[lerp(0, s * wBase), lerp(m.u - 3, m.u - 8), zz], [lerp(0, s * wBase2), lerp(m.u + 3, m.u + 14), zz]], "#7b6648", 0.9, 0.9);
      }
    }
  }
  // штаги: грот -> фок -> бушприт, грот -> корма
  const m0 = MASTS[0];
  const m1 = MASTS[1];
  const topM0: V3 = [0, m0.u, deckU(m0.u) + m0.h - 4];
  const topM1: V3 = [0, m1.u, deckU(m1.u) + m1.h - 4];
  rope(sc, [topM0, topM1], rope0, 1.3);
  rope(sc, [topM1, [0, LEN + 60, deckU(LEN) + 34]], rope0, 1.3);
  rope(sc, [topM0, [0, 30, deckU(30) + 40]], rope0, 1.2);
  rope(sc, [[0, m1.u, deckU(m1.u) + m1.h * 0.58], [0, LEN - 30, deckU(LEN - 30) + 14]], rope0, 1);
  // шкоты у нижних парусов
  for (const m of MASTS) {
    const z0 = deckU(m.u);
    for (const s of [-1, 1]) rope(sc, [[s * m.hw * 0.92, m.u + 10, z0 + m.course[0] + 1], [s * (widthAt((m.u + 26) / LEN, deckU(m.u + 26)) - 8), m.u + 30, z0 + 8]], "#6b5539", 1);
  }
}

function helm(sc: Scene) {
  const u = 132;
  const z = deckU(u);
  box(sc, "rig", -5, u - 5, z, 5, u + 5, z + 15, "#7a5632");
  // штурвал: кольцо в плоскости (v, z), смотрит на корму
  const cz = z + 30;
  const R = 15;
  const pts: V3[] = [];
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    pts.push([Math.cos(a) * R, u + 2, cz + Math.sin(a) * R]);
  }
  rope(sc, pts, "#b8823f", 3.4);
  rope(sc, pts, C.gold, 1.2);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    rope(sc, [[Math.cos(a) * (R + 5), u + 2, cz + Math.sin(a) * (R + 5)], [-Math.cos(a) * (R + 5), u + 2, cz - Math.sin(a) * (R + 5)]], "#8b5e2f", 2);
  }
  box(sc, "rig", -2.4, u, cz - 2.4, 2.4, u + 5, cz + 2.4, C.gold, { seam: null });
}

/** Кат-балка и клюз на борту у носа; сам якорь рисуется каждый кадр (`drawShipAnchor`): закреплён на корпусе или спущен. */
function anchor(sc: Scene) {
  const u = ANCHOR_U;
  const w = widthAt(u / LEN, deckU(u)) + 1.5;
  const z = deckU(u) + 4;
  box(sc, "rig", w - 6, u - 3.2, z + 5, w + 11, u + 3.2, z + 10, "#6e4c2c");
  box(sc, "rig", w + 8, u - 3.2, z + 1, w + 11, u + 3.2, z + 10, "#6e4c2c");
  // клюз: железное кольцо на корпусе ниже планширя
  const hz = anchorHawseZ();
  const hv = widthAt(u / LEN, hz) + 0.6;
  const pts: V3[] = [];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    pts.push([hv, u + Math.cos(a) * 4.4, hz + Math.sin(a) * 4.4]);
  }
  quad(sc, "rig", pts.map((p) => at(sc, p[0], p[1], p[2])), C.iron, [1, 0, 0], { seam: "#9aa0aa", lw: 1, flat: true });
}

function ladder(sc: Scene, u: number, onSlip: boolean) {
  // сходни: деревянная лестница с борта к земле (на стапеле) или короткие трапы (у причала)
  const w = widthAt(u / LEN, deckU(u)) + 1;
  const top = deckU(u) + 6;
  const bottom = onSlip ? -KZ : WL + 2;
  const rails: V3[][] = [
    [[w + 2, u - 7, top], [w + 22, u - 7, bottom]],
    [[w + 2, u + 7, top], [w + 22, u + 7, bottom]],
  ];
  for (const r of rails) rope(sc, r, "#6b4a2c", 2.4);
  for (let k = 1; k < 8; k++) {
    const f = k / 8;
    const z = top + (bottom - top) * f;
    const v = w + 2 + 20 * f;
    rope(sc, [[v, u - 7, z], [v, u + 7, z]], "#b58a52", 2);
  }
}

function lanterns(sc: Scene) {
  for (const L of LANTERNS) {
    const [v, u, z] = L;
    box(sc, "rig", v - 3.2, u - 3.2, z - 4, v + 3.2, u + 3.2, z + 2.6, "#2f2a26", { seam: null });
    box(sc, "rig", v - 2.4, u - 2.4, z - 3, v + 2.4, u + 2.4, z + 2, C.glass, { seam: null, flat: true });
    box(sc, "rig", v - 4, u - 4, z + 2.6, v + 4, u + 4, z + 4.4, C.gold, { seam: null });
  }
  // золотая отделка носа: резной завиток у форштевня
  const g0 = [LEN + 2, sheer(1) + 4] as const;
  beam(sc, "rig", [[LEN - 12, sheer(1) - 6], [g0[0] + 8, g0[1] + 6], [g0[0] + 2, g0[1] + 18]], 0, 7, 6, C.gold, { seam: "rgba(90,60,10,0.4)" });
  // золотая полоса по борту: тонкая линия вдоль планширя
  const line: V3[] = [];
  for (let i = 0; i <= N_U; i++) {
    const t = i / N_U;
    line.push([widthAt(t, sheer(t) - 2) + 0.5, t * LEN, sheer(t) - 2]);
  }
  rope(sc, line, C.gold, 1.2, 0.9);
}

function cargo(sc: Scene) {
  // бочки и ящики у люка и каюты: жизнь на палубе
  const barrel = (v: number, u: number) => {
    const z = deckU(u);
    box(sc, "base", v - 6, u - 6, z, v + 6, u + 6, z + 14, "#9b6c3a");
    box(sc, "base", v - 6.4, u - 6.4, z + 3, v + 6.4, u + 6.4, z + 4.6, "#3b3f48", { seam: null });
    box(sc, "base", v - 6.4, u - 6.4, z + 10, v + 6.4, u + 6.4, z + 11.6, "#3b3f48", { seam: null });
  };
  const crate = (v: number, u: number, s: number) => box(sc, "base", v - s, u - s, deckU(u), v + s, u + s, deckU(u) + s * 1.6, "#b0824a");
  const w = (u: number) => widthAt(u / LEN, deckU(u)) - 13;
  barrel(-w(190), 190);
  barrel(-w(190) + 14, 196);
  crate(w(196) - 1, 196, 7);
  crate(-w(350), 350, 7);
  barrel(w(344), 344);
  // бухта каната у шпиля
  const cu = LEN - 100;
  for (let k = 0; k < 3; k++) box(sc, "base", 20 - k * 0.5, cu + 4 - k * 0.5, deckU(cu) + k * 2.4, 34 + k * 0.5, cu + 18 + k * 0.5, deckU(cu) + k * 2.4 + 2.4, "#cfb27a", { seam: null });
}

// ───── сборка ─────
export interface ShipSprites {
  base: Sprite;
  rig: Sprite;
  /** Ограждение восточного борта (полосы по длине, `railSlice`). */
  rail: Sprite;
  stage: number;
  floating: boolean;
}

function buildScene(stage: number, floating: boolean): Scene {
  const sc: Scene = { base: [], rig: [], rail: [], lines: [], under: [], zoff: floating ? -WL : KZ };
  if (stage <= 0) {
    // подготовка: брусья киля лежат на блоках, рядом стопка досок
    for (const [off, len] of [[-9, 300], [9, 340]] as const) box(sc, "base", off - 5, 70, 0.5, off + 5, 70 + len, 9, "#d4ab6c");
    box(sc, "base", 38, 30, 0, 74, 120, 13, "#c39a60");
    return sc;
  }
  keelAndPosts(sc);
  if (stage === 2 || stage === 3) ribs(sc, stage === 3);
  if (stage >= 3) {
    planking(sc, true);
    if (stage === 3) floorBeams(sc);
  }
  if (stage >= 4) {
    deck(sc);
    cargo(sc);
  }
  if (stage >= 5) {
    cabin(sc);
    mastsAndYards(sc, true);
  }
  if (stage >= 6) {
    for (const [mi, m] of MASTS.entries()) {
      sail(sc, mi, m.course[0], m.course[1], m.hw, 18, mi === 0);
      sail(sc, mi, m.top[0], m.top[1], m.tw, 12, false);
    }
    const bz = deckU(LEN - 36) + 16;
    jib(sc, [0, MASTS[1].u + 8, deckU(MASTS[1].u) + MASTS[1].h - 14], [0, LEN + 54, deckU(LEN) + 34], [0, LEN - 40, bz], 8);
    jib(sc, [0, MASTS[1].u + 8, deckU(MASTS[1].u) + MASTS[1].h * 0.62], [0, LEN - 26, deckU(LEN) + 36], [0, LEN - 56, bz], 6);
    rigging(sc);
  }
  if (stage >= 7) {
    helm(sc);
    anchor(sc);
    bulwarkFence(sc, 1, 30, LEN - 52, [GAP_E]);
    bulwarkFence(sc, -1, 30, LEN - 52, [GAP_W]);
    if (!floating) ladder(sc, 0.3 * LEN, true);
  }
  if (stage >= 8) lanterns(sc);
  return sc;
}

/** Контур ватерлинии: точки (v, u) вдоль правого борта, носа и левого борта. */
function waterline(): [number, number][] {
  const pts: [number, number][] = [];
  const N = 60;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    pts.push([widthAt(t, WL), t * LEN]);
  }
  for (let i = N; i >= 0; i--) {
    const t = i / N;
    pts.push([-widthAt(t, WL), t * LEN]);
  }
  return pts;
}

function bounds(): { x0: number; y0: number; x1: number; y1: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const u of [-14, LEN + 80]) {
    for (const v of [-HB - 34, HB + 34]) {
      for (const z of [-30, 340]) {
        const [x, y] = proj([v, u, z]);
        xs.push(x);
        ys.push(y);
      }
    }
  }
  return { x0: Math.min(...xs) - 10, y0: Math.min(...ys) - 10, x1: Math.max(...xs) + 10, y1: Math.max(...ys) + 40 };
}

const SC = 0.8;

/** Число полос восточного ограждения и их границы по u. */
export const RAIL_SLICES = 8;
const RAIL_U0 = 26;
const RAIL_U1 = LEN - 46;
/** Полоса i ограждения: границы по экранной x (единицы проекции), глубина v + u середины (прибавить x + y начала корабля). */
export function railSlice(i: number): { x0: number; x1: number; depth: number } {
  const ua = RAIL_U0 + ((RAIL_U1 - RAIL_U0) * i) / RAIL_SLICES;
  const ub = RAIL_U0 + ((RAIL_U1 - RAIL_U0) * (i + 1)) / RAIL_SLICES;
  const um = (ua + ub) / 2;
  const vm = widthAt(um / LEN, sheer(um / LEN)) - 3;
  const vA = widthAt(ua / LEN, sheer(ua / LEN)) - 3;
  const vB = widthAt(ub / LEN, sheer(ub / LEN)) - 3;
  return { x0: (vB - ub) * ISO_X - (i === RAIL_SLICES - 1 ? 24 : 3), x1: (vA - ua) * ISO_X + (i === 0 ? 24 : 3), depth: vm + um };
}
function railBounds(): { x0: number; y0: number; x1: number; y1: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const u of [0, LEN]) for (const v of [0, HB]) for (const z of [30 - WL, 130 + KZ]) {
    const [x, y] = proj([v, u, z]);
    xs.push(x);
    ys.push(y);
  }
  return { x0: Math.min(...xs) - 8, y0: Math.min(...ys) - 8, x1: Math.max(...xs) + 8, y1: Math.max(...ys) + 8 };
}

function paint(prims: Prim[], g: G) {
  prims.sort((a, b) => a.key - b.key);
  for (const p of prims) p.draw(g);
}

/** Спрайты корабля для этапа 0-8: на стапеле или на воде (ватерлиния, пена). */
export function buildShipSprites(stage: number, floating: boolean): ShipSprites {
  const sc = buildScene(stage, floating);
  const b = bounds();
  const W = Math.ceil((b.x1 - b.x0) * SC);
  const H = Math.ceil((b.y1 - b.y0) * SC);
  const mk = () => {
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const g = cv.getContext("2d")!;
    g.scale(SC, SC);
    g.translate(-b.x0, -b.y0);
    return { cv, g };
  };
  const base = mk();
  const rig = mk();
  const rb = railBounds();
  const railCv = document.createElement("canvas");
  railCv.width = Math.ceil((rb.x1 - rb.x0) * SC);
  railCv.height = Math.ceil((rb.y1 - rb.y0) * SC);
  const rg = railCv.getContext("2d")!;
  rg.scale(SC, SC);
  rg.translate(-rb.x0, -rb.y0);
  paint(sc.rail, rg);
  const wl = floating ? waterline().map(([v, u]) => proj([v, u, 0])) : [];
  if (floating) {
    const g = base.g;
    // тень и тёмная вода у борта, затем пена по ватерлинии
    g.fillStyle = "rgba(10,40,60,0.28)";
    g.beginPath();
    wl.forEach(([x, y], i) => (i ? g.lineTo(x + 5, y + 3.5) : g.moveTo(x + 5, y + 3.5)));
    g.closePath();
    g.fill();
    g.lineJoin = "round";
    g.strokeStyle = "rgba(170,230,238,0.10)";
    g.lineWidth = 6;
    g.beginPath();
    wl.forEach(([x, y], i) => (i ? g.lineTo(x, y + 1) : g.moveTo(x, y + 1)));
    g.closePath();
    g.stroke();
  } else {
    // на стапеле: тень корпуса на подмостях и земле
    const g = base.g;
    g.fillStyle = "rgba(25,30,20,0.22)";
    g.beginPath();
    const pts: [number, number][] = [];
    for (let i = 0; i <= 30; i++) pts.push(proj([HB * 0.9 * plan(i / 30) + 12, (i / 30) * LEN, 0]));
    for (let i = 30; i >= 0; i--) pts.push(proj([-HB * 0.9 * plan(i / 30) + 8, (i / 30) * LEN, 0]));
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  }
  // корпус: рисуем отдельно и обрезаем по ватерлинии
  const hullCv = floating ? mk() : base;
  paint(sc.base, hullCv.g);
  if (floating) {
    const m = mk();
    m.g.fillStyle = "#fff";
    for (let k = 0; k <= 380; k += 4) {
      m.g.beginPath();
      wl.forEach(([x, y], i) => (i ? m.g.lineTo(x, y - k) : m.g.moveTo(x, y - k)));
      m.g.closePath();
      m.g.fill();
    }
    hullCv.g.save();
    hullCv.g.setTransform(1, 0, 0, 1, 0, 0);
    hullCv.g.globalCompositeOperation = "destination-in";
    m.g.setTransform(1, 0, 0, 1, 0, 0);
    hullCv.g.drawImage(m.cv, 0, 0);
    hullCv.g.restore();
    base.g.save();
    base.g.setTransform(1, 0, 0, 1, 0, 0);
    base.g.drawImage(hullCv.cv, 0, 0);
    base.g.restore();
    hullCv.cv.width = hullCv.cv.height = 0;
    m.cv.width = m.cv.height = 0;
    // у неподвижного корабля у воды лишь тонкая светлая кромка; пена и след рисуются живыми, пока корабль идёт (`drawShipWake`)
    base.g.strokeStyle = "rgba(235,248,252,0.32)";
    base.g.lineWidth = 1.1;
    base.g.lineJoin = "round";
    base.g.beginPath();
    wl.slice(0, 61).forEach(([x, y], i) => (i ? base.g.lineTo(x, y) : base.g.moveTo(x, y)));
    base.g.stroke();
  }
  paint(sc.rig, rig.g);
  for (const l of sc.lines) l(rig.g);
  const sprite = (c: { cv: HTMLCanvasElement }): Sprite => ({ cv: c.cv, ax: -b.x0 * SC, ay: -b.y0 * SC, k: 1 / SC });
  return { base: sprite(base), rig: sprite(rig), rail: { cv: railCv, ax: -rb.x0 * SC, ay: -rb.y0 * SC, k: 1 / SC }, stage, floating };
}

/** Освобождение памяти полотен спрайта (кэш держит только нужное). */
export function freeShipSprites(s: ShipSprites | undefined) {
  if (!s) return;
  s.base.cv.width = s.base.cv.height = 0;
  s.rig.cv.width = s.rig.cv.height = 0;
  s.rail.cv.width = s.rail.cv.height = 0;
}

/** Точка локальной системы корабля -> смещение на экране (в пикселях спрайта) от начала координат корабля. */
export function shipScreenOffset(v: number, u: number, z: number, floating: boolean): [number, number] {
  return proj([v, u, z + (floating ? -WL : KZ)]);
}

// ───── положение и спуск ─────
export interface ShipPlace {
  /** Начало координат корабля в мире (корма, ось). */
  x: number;
  y: number;
  stage: number;
  /** 0..1: доля варианта «на воде» (плавный переход при спуске). */
  water: number;
  /** На воде у причала или на плаву (качка). */
  afloat: boolean;
  /** Всплеск при спуске: 0..1 (0 - нет). */
  splash: number;
  /** Ход по воде 0..1: след за кормой и пена у носа видны только при движении. */
  speed: number;
}

const SLIDE = 420;
const ease2 = (s: number) => s * s;

/**
 * Где и каким показывать корабль: на стапеле по этапу постройки, при спуске - скольжение по полозьям, переход на плав и дрейф к причалу, затем у причала.
 * `null` - корабля ещё нет. Чистая функция локального времени: спуск начинается у клиента в момент `launchAt`.
 */
export function shipPlace(sh: ShipView, now: number): ShipPlace | null {
  const sl = SHIP.slip;
  const br = SHIP.berth;
  if (sh.launch === 2) return { x: br.cx, y: br.y0, stage: 8, water: 1, afloat: true, splash: 0, speed: 0 };
  if (sh.launch === 1 && sh.launchAt !== null) {
    const k = clamp((now - sh.launchAt) / SHIP.launchMs, 0, 1);
    if (k >= 1) return { x: br.cx, y: br.y0, stage: 8, water: 1, afloat: true, splash: 0, speed: 0 };
    const slide = 0.55;
    if (k < slide) {
      const d = SLIDE * ease2(k / slide);
      return { x: sl.cx, y: sl.y0 + d, stage: 8, water: sm(clamp((d - 130) / 70, 0, 1)), afloat: d > 200, splash: clamp((d - 150) / 200, 0, 1) * (d > 150 ? 1 : 0), speed: d > 200 ? clamp((k / slide) * 0.9, 0, 1) : 0 };
    }
    const g = (k - slide) / (1 - slide);
    const e = 1 - Math.pow(1 - g, 3);
    return { x: sl.cx + (br.cx - sl.cx) * e, y: sl.y0 + SLIDE + (br.y0 - sl.y0 - SLIDE) * e, stage: 8, water: 1, afloat: true, splash: clamp(1 - g * 2.4, 0, 1) * 0.8, speed: Math.pow(1 - g, 2) * 0.9 };
  }
  const stage = sh.stage;
  if (stage <= 0 && !sh.building) return null;
  return { x: sl.cx, y: sl.y0, stage, water: 0, afloat: false, splash: 0, speed: 0 };
}

/** Флаг королевства на топе грот-мачты: рисуется каждый кадр (развевается), остальной корабль - готовый спрайт. */
export function drawShipFlag(c: CanvasRenderingContext2D, x: number, y: number, z: number, now: number) {
  // древко вверх, полотнище по ветру к корме (вправо-вверх в изометрии)
  const pole = 30 * z;
  c.strokeStyle = "#5a3d22";
  c.lineWidth = 2 * z;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - pole);
  c.stroke();
  c.fillStyle = C.gold;
  c.beginPath();
  c.arc(x, y - pole, 2.4 * z, 0, Math.PI * 2);
  c.fill();
  const W = 44 * z;
  const Hh = 24 * z;
  const n = 9;
  const dx = 0.89;
  const dy = -0.45;
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const wave = Math.sin(now / 150 + t * 3.6) * 3.2 * t * z;
    const droop = t * 5 * z;
    top.push([x + dx * t * W, y - pole + 2 * z + dy * t * W + wave + droop]);
    bot.push([x + dx * t * W, y - pole + 2 * z + Hh * (1 - t * 0.28) + dy * t * W + wave + droop]);
  }
  const shape = () => {
    c.beginPath();
    c.moveTo(top[0][0], top[0][1]);
    for (const q of top) c.lineTo(q[0], q[1]);
    for (let i = bot.length - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
    c.closePath();
  };
  c.fillStyle = "#3f6fb5";
  shape();
  c.fill();
  c.strokeStyle = "#e0b84a";
  c.lineWidth = 1.5 * z;
  shape();
  c.stroke();
  const mi = Math.floor(n * 0.36);
  c.fillStyle = "#f6efd8";
  c.beginPath();
  c.arc((top[mi][0] + bot[mi][0]) / 2, (top[mi][1] + bot[mi][1]) / 2, Hh * 0.24, 0, Math.PI * 2);
  c.fill();
}


// ───── живые части: якорь, след, трап, высота палубы ─────
const smooth = (t: number) => sm(clamp(t, 0, 1));

/** Якорь у носа по восточному борту. `k`: 0 - закреплён на корпусе (по-походному), 1 - спущен на дно; между - подъём или спуск на цепи. */
export function drawShipAnchor(c: CanvasRenderingContext2D, X: number, Y: number, zm: number, k: number, now: number, floating: boolean) {
  const e = smooth(k);
  const u = ANCHOR_U;
  const hz = anchorHawseZ();
  const zr = hz - 3 + (WL - 40 - (hz - 3)) * e;
  const sway = Math.sin(now / 900) * e * 3;
  const side = (z: number, extra = 0) => widthAt(u / LEN, Math.max(z, 6)) + 2.4 + extra;
  const P = (v: number, uu: number, z: number): [number, number] => {
    const [ox, oy] = shipScreenOffset(v, uu, z, floating);
    return [X + ox * zm, Y + oy * zm];
  };
  const deep = clamp((WL + 6 - (zr - 24)) / 36, 0, 1);
  c.save();
  c.globalAlpha = 1 - 0.45 * deep;
  c.lineCap = "round";
  c.lineJoin = "round";
  const line = (pts: [number, number][], col: string, lw: number) => {
    c.strokeStyle = col;
    c.lineWidth = lw * zm;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  };
  const vr = side(zr, e * (5 + sway));
  const vc = side(zr - 24, e * (5 + sway));
  // цепь от клюза к кольцу якоря
  const hv = widthAt(u / LEN, hz) + 1;
  const chain = [P(hv, u, hz), P((hv + vr) / 2 + e * 2, u, (hz + zr) / 2 - 1), P(vr, u, zr + 3)];
  c.setLineDash([2.2 * zm, 1.6 * zm]);
  line(chain, "#5b5e66", 1.9);
  c.setLineDash([]);
  // веретено, штока, лапы
  const ring = P(vr, u, zr);
  const crown = P(vc, u, zr - 24);
  line([ring, crown], "#2f333b", 3.2);
  line([P(vr, u - 9, zr - 4), P(vr, u + 9, zr - 4)], "#3d424b", 2.6);
  const arm = (sgn: number) => [crown, P(vc + 0.5, u + sgn * 6, zr - 25), P(vc + 1, u + sgn * 11, zr - 17)] as [number, number][];
  line(arm(-1), "#2f333b", 2.8);
  line(arm(1), "#2f333b", 2.8);
  line([P(vr - 4, u, zr + 1), P(vr + 4, u, zr + 1)], "#3d424b", 2);
  c.strokeStyle = "#aab0ba";
  c.lineWidth = 1.2 * zm;
  c.beginPath();
  c.arc(ring[0], ring[1] - 2.2 * zm, 2.6 * zm, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

/** След: два расходящихся уса за кормой от плеч корпуса, буруны у носа и вода за кормой. Виден, пока корабль идёт (`speed` 0..1). */
export function drawShipWake(c: CanvasRenderingContext2D, X: number, Y: number, zm: number, speed: number, now: number) {
  if (speed <= 0.03) return;
  const P = (v: number, u: number): [number, number] => {
    const [ox, oy] = shipScreenOffset(v, u, WL, true);
    return [X + ox * zm, Y + oy * zm];
  };
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const s of [-1, 1]) {
    const arm = (spread: number, a: number, lw: number, dash: number) => {
      c.strokeStyle = `rgba(240,252,255,${a * speed})`;
      c.lineWidth = lw * zm;
      c.setLineDash([dash * zm, dash * 0.7 * zm]);
      c.lineDashOffset = -(now / 40) * speed;
      c.beginPath();
      for (let i = 0; i <= 10; i++) {
        const f = i / 10;
        const u = LEN * 0.74 - f * (LEN * 0.74 + 140);
        const v = s * (widthAt(0.74, WL) + 3 + f * (spread + 40 * speed));
        const [x, y] = P(v, u);
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    };
    arm(46, 0.7, 2.4, 9);
    arm(78, 0.38, 1.6, 6);
    // буруны у носа
    c.setLineDash([]);
    c.strokeStyle = `rgba(250,255,255,${0.75 * speed})`;
    c.lineWidth = 2.2 * zm;
    c.beginPath();
    const [bx, by] = P(s * 6, LEN - 6);
    const [cx2, cy2] = P(s * 20, LEN - 34);
    c.moveTo(bx, by);
    c.lineTo(cx2, cy2);
    c.stroke();
  }
  c.setLineDash([]);
  // вода за кормой: расходящиеся пятна пены
  for (let i = 0; i < 4; i++) {
    const [x, y] = P(Math.sin(now / 300 + i) * 8, -12 - i * 26);
    c.fillStyle = `rgba(240,252,255,${0.32 * speed * (1 - i / 4)})`;
    c.beginPath();
    c.ellipse(x, y, (14 + i * 7) * zm, (6 + i * 3) * zm, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** Высота пола под (x, y) в мире над уровнем воды у причала: палуба или трап корабля на плаву у причала, иначе 0. Без качки (её добавляет рендер). */
export function shipDeckLift(x: number, y: number): number {
  const { cx, y0 } = SHIP.berth;
  const D = SHIP.deck;
  const u = y - y0;
  const v = x - cx;
  if (u >= D.step && u < D.step * (D.half.length - 1)) {
    const i = Math.floor(u / D.step);
    const h = Math.min(D.half[i], D.half[i + 1]);
    if (h >= 12 && Math.abs(v) <= h + 1) return deckU(u) - WL;
  }
  const R = D.ramp;
  if (x >= R.x0 && x <= R.x1 && Math.abs(u - R.u) <= R.hw + 1) return clamp((RAMP_FOOT - x) / (RAMP_FOOT - RAMP_TOP), 0, 1) * (deckU(R.u) - WL);
  return 0;
}
/** Трап начинает подниматься на настиле у x = RAMP_FOOT и выходит на палубу у RAMP_TOP. */
const RAMP_FOOT = -150;
const RAMP_TOP = -198;

/** Трап от настила причала к палубе: доски, боковые брусья, стойки и леер. Конец у борта качается вместе с палубой (`bob`). */
export function drawShipGangway(c: CanvasRenderingContext2D, scr: (x: number, y: number) => { X: number; Y: number }, zm: number, bob: number) {
  const R = SHIP.deck.ramp;
  const yc = SHIP.berth.y0 + R.u;
  const top = deckU(R.u) - WL;
  const N = 12;
  const zAt = (x: number) => {
    const t = clamp((RAMP_FOOT - x) / (RAMP_FOOT - RAMP_TOP), 0, 1);
    return t * (top + bob);
  };
  const pt = (x: number, y: number, z: number): [number, number] => {
    const q = scr(x, y);
    return [q.X, q.Y - z * zm];
  };
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  // тень на воде и настиле
  c.fillStyle = "rgba(20,35,50,0.12)";
  c.beginPath();
  for (const [x, y] of [[R.x0, yc - R.hw], [R.x1, yc - R.hw], [R.x1, yc + R.hw], [R.x0, yc + R.hw]] as const) {
    const [px, py] = pt(x + 4, y + 5, 0);
    c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  // боковые брусья (снизу) и доски
  for (const sgn of [-1, 1]) {
    c.strokeStyle = "#5a3d22";
    c.lineWidth = 3.2 * zm;
    c.beginPath();
    for (let i = 0; i <= N; i++) {
      const x = R.x1 - ((R.x1 - R.x0) * i) / N;
      const [px, py] = pt(x, yc + sgn * R.hw, zAt(x) - 1.5);
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.stroke();
  }
  for (let i = 0; i < N; i++) {
    const xa = R.x1 - ((R.x1 - R.x0) * i) / N;
    const xb = R.x1 - ((R.x1 - R.x0) * (i + 1)) / N;
    const q = [pt(xa, yc - R.hw, zAt(xa)), pt(xb, yc - R.hw, zAt(xb)), pt(xb, yc + R.hw, zAt(xb)), pt(xa, yc + R.hw, zAt(xa))];
    c.fillStyle = i % 2 ? "#c9a064" : "#bb9358";
    c.strokeStyle = "rgba(60,38,16,0.55)";
    c.lineWidth = 0.9 * zm;
    c.beginPath();
    q.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
    c.fill();
    c.stroke();
  }
  // стойки и леер по обеим сторонам
  for (const sgn of [-1, 1]) {
    const ys = yc + sgn * (R.hw + 0.5);
    const tops: [number, number][] = [];
    for (let i = 0; i <= 4; i++) {
      const x = R.x1 - ((R.x1 - R.x0) * i * 3) / N;
      const z = zAt(x);
      const a = pt(x, ys, z);
      const b = pt(x, ys, z + 13);
      c.strokeStyle = "#7a5632";
      c.lineWidth = 2.2 * zm;
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.stroke();
      tops.push(b);
    }
    c.strokeStyle = "#d8c08c";
    c.lineWidth = 1.6 * zm;
    c.beginPath();
    tops.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.stroke();
  }
  c.restore();
}

/** Ход якоря к цели за `dtMs`: полный подъём или спуск занимает 3.2 с, как у лебёдки; не перелетает цель. */
export function anchorStep(k: number, target: number, dtMs: number): number {
  const d = target - k;
  return k + Math.sign(d) * Math.min(Math.abs(d), Math.max(0, dtMs) / 3200);
}
