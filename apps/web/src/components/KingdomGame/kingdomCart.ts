import { ISO_X, ISO_Y } from "./kingdomMap";

type Point = { X: number; Y: number };
type Corner = [number, number];

export interface CartDraw {
  x: number;
  y: number;
  sang: number;
  roll: number;
  moving: boolean;
  /** Фактическая скорость, пикс/с: от неё зависит покачивание. */
  pace?: number;
  cargo: string;
  /** Уровень телеги 1..4 (по умолчанию 1). */
  level?: number;
}

/** Внешний вид уровня: размеры кузова остаются в пределах старого следа (+несколько px), коллизии не затрагиваются. */
interface Look {
  hu: number;
  hv: number;
  top: number;
  woodA: string;
  woodB: string;
  edge: string;
  seam: string;
  rail: string;
  floor: string;
  /** 0 - без железа, 1 - угольники и обод, 2 - + стяжки, 3 - + латунь и резьба. */
  iron: number;
  wt: number;
  spokes: number;
  lamps: number;
}

const LOOKS: Look[] = [
  { hu: 25, hv: 17, top: 26, woodA: "#875332", woodB: "#a76b3d", edge: "#523521", seam: "#694329", rail: "#d29b5d", floor: "#70442b", iron: 0, wt: 0, spokes: 3, lamps: 1 },
  { hu: 25, hv: 17, top: 28, woodA: "#8c5733", woodB: "#ad703f", edge: "#4a2f1d", seam: "#68402a", rail: "#dba667", floor: "#6d4229", iron: 1, wt: 0, spokes: 3, lamps: 1 },
  { hu: 26, hv: 18, top: 32, woodA: "#94613a", woodB: "#b9804a", edge: "#4a2f1d", seam: "#68402a", rail: "#e0b074", floor: "#6a4028", iron: 2, wt: 1.5, spokes: 4, lamps: 1 },
  { hu: 27, hv: 19, top: 35, woodA: "#764629", woodB: "#93593a", edge: "#3b2415", seam: "#4f2e1c", rail: "#e2b85b", floor: "#5e3822", iron: 3, wt: 2.6, spokes: 4, lamps: 2 },
];

const IRON = "#454b55";
const IRON_HI = "#8590a0";
const GOLD = "#e2b85b";
const GOLD_DK = "#a67c2e";

/** Фонари последнего кадра (ближний первым): для ночного света у рендера. Массив переиспользуется. */
export const cartLamps: Point[] = [];

const bags: { X: number; Y: number; kind: "stone" | "iron" | "sack" }[] = [];

/** Сколько чего в кузове: брёвна (w), камни (s), железо (i), остальное. */
export function cartLoad(cargo: string) {
  const load = { wood: 0, stone: 0, iron: 0, rest: 0 };
  for (const c of cargo) load[c === "w" ? "wood" : c === "s" ? "stone" : c === "i" ? "iron" : "rest"]++;
  return load;
}

export function drawCart(
  ctx: CanvasRenderingContext2D,
  project: (x: number, y: number) => Point,
  zoom: number,
  cart: CartDraw,
  drawPassenger: (lift: number) => void,
): Point {
  const lv = Math.max(1, Math.min(4, Math.floor(cart.level ?? 1)));
  const L = LOOKS[lv - 1];
  const cos = Math.cos(cart.sang);
  const sin = Math.sin(cart.sang);
  const rock = Math.sin(cart.roll * 2) * 1.25 * Math.min(1, (cart.pace ?? (cart.moving ? 60 : 0)) / 60);
  const point = (u: number, v: number, h = 0) => {
    const { X, Y } = project(cart.x + u * cos - v * sin, cart.y + u * sin + v * cos);
    return { X, Y: Y - (h + rock + (u / 28) * rock * 0.45) * zoom };
  };
  const path = (points: Point[], fill: string | null, stroke: string | null, width = 1) => {
    ctx.beginPath();
    ctx.moveTo(points[0].X, points[0].Y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].X, points[i].Y);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width * zoom;
      ctx.stroke();
    }
  };
  const line = (a: Point, b: Point, color: string, width: number) => {
    ctx.beginPath();
    ctx.moveTo(a.X, a.Y);
    ctx.lineTo(b.X, b.Y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width * zoom;
    ctx.stroke();
  };
  const dot = (p: Point, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(p.X, p.Y, r * zoom, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  // колесо: диск в плоскости (u, h) на расстоянии v от оси телеги
  const disc = (v: number, full: boolean) => {
    const rim: Point[] = [];
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      rim.push(point(-2 + Math.cos(angle) * 13, v, 13 + Math.sin(angle) * 13));
    }
    path(rim, lv >= 4 ? "#6a4128" : "#6c452b", lv >= 2 ? "#2f2018" : "#3e2a22", lv >= 4 ? 3.8 : lv >= 3 ? 3.3 : 2.8);
    if (!full) return;
    if (L.iron) path(rim, null, IRON, lv >= 3 ? 2 : 1.5);
    const n = L.spokes;
    for (let i = 0; i < n; i++) {
      const a = cart.roll + i * Math.PI / n;
      const u = Math.cos(a) * 10;
      const h = Math.sin(a) * 10;
      const s0 = point(-2 - u, v, 13 - h);
      const s1 = point(-2 + u, v, 13 + h);
      line(s0, s1, "#ad7748", lv >= 3 ? 2 : 1.6);
    }
    if (L.iron) {
      // гвозди обода: вращаются вместе с колесом
      const nails = lv >= 3 ? 8 : 4;
      for (let i = 0; i < nails; i++) {
        const a = cart.roll + (i * Math.PI * 2) / nails + 0.4;
        dot(point(-2 + Math.cos(a) * 12.3, v, 13 + Math.sin(a) * 12.3), 0.8, IRON_HI);
      }
    }
    const hub = point(-2, v, 13);
    dot(hub, (lv >= 3 ? 3.3 : 2.6), lv >= 4 ? GOLD : L.iron ? "#9aa3b0" : "#d0a16b");
    if (lv >= 4) dot(hub, 1.4, GOLD_DK);
    else if (L.iron) dot(hub, 1.1, IRON);
  };
  const wheel = (v: number, near: boolean) => {
    if (!L.wt) return disc(v, true);
    const inner = v - Math.sign(v) * L.wt;
    if (near) {
      disc(inner, false);
      disc(v, true);
    } else {
      disc(v, false);
      disc(inner, true);
    }
  };

  const { hu, hv, top } = L;
  const corners: Corner[] = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]];
  const sides = corners.map((a, i) => ({ a, b: corners[(i + 1) % 4], i }));
  sides.sort((left, right) => point(...left.a).Y + point(...left.b).Y - point(...right.a).Y - point(...right.b).Y);
  const lo = 9;

  const board = ({ a, b, i }: (typeof sides)[number]) => {
    path([point(...a, lo), point(...b, lo), point(...b, top), point(...a, top)], i % 2 ? L.woodB : L.woodA, L.edge, lv >= 3 ? 1.7 : 1.4);
    const du = b[0] - a[0];
    const dv = b[1] - a[1];
    const len = Math.hypot(du, dv);
    const at = (t: number, h: number) => point(a[0] + du * t, a[1] + dv * t, h);
    // швы досок
    const mid = (lo + top) / 2 - 0.5;
    path([at(0, mid), at(1, mid)], null, L.seam, lv >= 2 ? 1.4 : 1.1);
    if (lv >= 3) {
      const m1 = lo + (top - lo) * 0.33;
      const m2 = lo + (top - lo) * 0.66;
      path([at(0, m1), at(1, m1)], null, L.seam, 1);
      path([at(0, m2), at(1, m2)], null, L.seam, 1);
    }
    if (lv >= 2) {
      // верхний брус потолще
      const rb = lv >= 4 ? 4.6 : 3.4;
      path([at(0, top - rb), at(1, top - rb), at(1, top), at(0, top)], lv >= 4 ? "#8e5a38" : "#bf8a52", L.edge, 1);
    }
    path([at(0, top), at(1, top)], null, L.rail, lv >= 4 ? 2.4 : 2);

    if (L.iron >= 1) {
      // угловые железные уголки
      const w = 3.6 / len;
      for (const [t0, t1] of [[0, w], [1 - w, 1]]) {
        path([at(t0, lo), at(t1, lo), at(t1, top), at(t0, top)], IRON, "#262b32", 0.9);
        line(at(t0 + (t1 - t0) * 0.3, lo + 1), at(t0 + (t1 - t0) * 0.3, top - 1), IRON_HI, 0.8);
      }
    }
    if (L.iron >= 2) {
      // вертикальные стяжки и пояс по борту
      const w = 1.8 / len;
      for (const t of [0.3, 0.7]) {
        path([at(t - w, lo), at(t + w, lo), at(t + w, top), at(t - w, top)], IRON, "#262b32", 0.8);
        dot(at(t, top - 3), 0.7, IRON_HI);
        dot(at(t, lo + 3), 0.7, IRON_HI);
      }
      const belt = lo + (top - lo) * 0.45;
      path([at(0, belt - 1.4), at(1, belt - 1.4), at(1, belt + 1.4), at(0, belt + 1.4)], IRON, "#262b32", 0.8);
    }
    if (L.iron >= 3) {
      // резьба по верхнему брусу: ряд золотых ромбов и латунная окантовка
      ctx.beginPath();
      const cy = top - 2.3;
      const n = 7;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const l = at(t - 0.022, cy);
        const r = at(t + 0.022, cy);
        const u2 = at(t, cy + 1.7);
        const d = at(t, cy - 1.7);
        ctx.moveTo(l.X, l.Y);
        ctx.lineTo(u2.X, u2.Y);
        ctx.lineTo(r.X, r.Y);
        ctx.lineTo(d.X, d.Y);
        ctx.closePath();
      }
      ctx.fillStyle = GOLD;
      ctx.fill();
      path([at(0, top - 4.6), at(1, top - 4.6)], null, GOLD_DK, 1);
      // нижняя латунная планка
      path([at(0.04, lo + 1.2), at(0.96, lo + 1.2)], null, GOLD_DK, 1.4);
    }
    if (lv >= 4) {
      // столб угла выше борта с латунным шаром
      const post0 = at(0, lo);
      const post1 = at(0, top + 3);
      line(post0, post1, "#2f1c10", 5.2);
      line(post0, post1, "#6d4026", 3.4);
      dot(post1, 2.6, GOLD);
      dot({ X: post1.X - 0.8 * zoom, Y: post1.Y - 0.8 * zoom }, 0.9, "#fff0b8");
    }
  };

  const nearWheel = cos - sin >= 0 ? 22 : -22;
  const ground = project(cart.x, cart.y);
  ctx.save();
  ctx.fillStyle = "rgba(43,34,24,0.24)";
  ctx.beginPath();
  ctx.ellipse(ground.X, ground.Y + 3 * zoom, (26 + lv) * zoom, (12 + lv * 0.5) * zoom, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const farV = -nearWheel;
  // дальний фонарь (4-й уровень): стоит на дальнем переднем углу
  const lampH = top + 6;
  const lampAt = (sv: number) => {
    const lampU = hu - 4;
    const base = point(lampU, sv, top - 3);
    const lamp = point(lampU, sv, lampH);
    path([base, lamp], null, lv >= 4 ? "#3a2616" : "#553821", lv >= 4 ? 2.6 : 2);
    return lamp;
  };
  const lampBox = (lamp: Point) => {
    ctx.fillStyle = lv >= 4 ? "#2f2a24" : "#48382b";
    ctx.fillRect(lamp.X - 3.5 * zoom, lamp.Y - 4 * zoom, 7 * zoom, 8 * zoom);
    ctx.fillStyle = "#cfaa68";
    ctx.fillRect(lamp.X - 2 * zoom, lamp.Y - 2.5 * zoom, 4 * zoom, 5 * zoom);
    if (lv >= 4) {
      ctx.fillStyle = GOLD;
      ctx.fillRect(lamp.X - 4 * zoom, lamp.Y - 5.2 * zoom, 8 * zoom, 1.5 * zoom);
      ctx.fillRect(lamp.X - 4 * zoom, lamp.Y + 3.8 * zoom, 8 * zoom, 1.2 * zoom);
    }
  };
  let farLamp: Point | null = null;

  wheel(farV, false);
  for (const v of [-14, 14]) {
    const handle = [point(-17, v, 14), point(-45, v * 0.75, 23)];
    path(handle, null, lv >= 3 ? "#3f2a1a" : "#583822", 5);
    path(handle, null, lv >= 4 ? "#a9733f" : "#bd884d", 2.5);
    if (lv >= 2) dot(handle[1], 2.2, lv >= 4 ? GOLD : IRON);
  }
  path(corners.map(([u, v]) => point(u, v, lv >= 3 ? 11 : 10)), L.floor, "#553822");
  if (lv >= 4 && L.lamps === 2) farLamp = lampAt(-Math.sign(nearWheel) * hv);
  board(sides[0]);
  board(sides[1]);

  // груз по видам: брёвна, камни, железо; всё остальное - в мешках
  const baseH = 20 + (top - 26) * 0.55;
  const { wood, stone, iron, rest } = cartLoad(cart.cargo);
  // брёвна лежат вдоль кузова: по три в ряд, ряды друг на друге
  const logs = Math.min(9, Math.ceil(wood / 6));
  for (let layer = 0; layer * 3 < logs; layer++) {
    const row = Array.from({ length: Math.min(3, logs - layer * 3) }, (_, k) => (k - 1) * 9.5 + (layer % 2) * 2.5);
    const h = baseH - 4 + layer * 6;
    row.sort((a, b) => point(0, a, h).Y - point(0, b, h).Y);
    for (const v of row) {
      const back = point(-hu + 5, v, h);
      const front = point(hu - 5, v, h);
      line(back, front, "#3f2616", 8);
      line(back, front, "#9a6a3e", 6);
      line(point(-hu + 8, v, h + 1.6), point(hu - 8, v, h + 1.6), "#bd8a55", 1.4);
      // спил с годовыми кольцами - на ближнем к зрителю торце
      const end = front.Y >= back.Y ? front : back;
      dot(end, 3.8, "#3f2616");
      dot(end, 3, "#e3bd84");
      dot(end, 1.7, "#a9774a");
      dot(end, 0.8, "#e3bd84");
    }
  }
  // камни, железо и мешки ставятся рядами поверх брёвен
  const goods = [
    ...Array<"stone">(Math.ceil(stone / 10)).fill("stone"),
    ...Array<"iron">(Math.ceil(iron / 10)).fill("iron"),
    ...Array<"sack">(Math.ceil(rest / 10)).fill("sack"),
  ].slice(0, 9);
  const lift = baseH + Math.ceil(logs / 3) * 5;
  bags.length = 0;
  goods.forEach((kind, i) => {
    const col = goods.length <= 3 ? 0 : Math.floor(i / 3);
    const row = goods.length <= 3 ? i : i % 3;
    const p = point(13 - col * 12.5, (row - 1) * (goods.length <= 3 ? 8 : 9.5), lift + (i % 2) * 3);
    bags.push({ X: p.X, Y: p.Y, kind });
  });
  bags.sort((a, b) => a.Y - b.Y);
  for (const bag of bags) {
    const at = (dx: number, dy: number): Point => ({ X: bag.X + dx * zoom, Y: bag.Y + dy * zoom });
    if (bag.kind === "stone") {
      path([at(-6, 2), at(-4, -4), at(1, -6), at(6, -2), at(5, 3), at(-1, 5)], "#8d93a0", null);
      path([at(-4, -4), at(1, -6), at(6, -2), at(0, -1)], "#b4bac6", null);
    } else if (bag.kind === "iron") {
      path([at(-6, -1), at(-3, -4), at(6, -4), at(4, -1)], "#c3ccda", null);
      path([at(-6, -1), at(4, -1), at(4, 3), at(-6, 3)], "#6f7a8c", null);
      path([at(4, -1), at(6, -4), at(6, 0), at(4, 3)], "#515a69", null);
    } else {
      ctx.fillStyle = "#c7ac70";
      ctx.beginPath();
      ctx.ellipse(bag.X, bag.Y, 5 * zoom, 6 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#745133";
      ctx.fillRect(bag.X - 2 * zoom, bag.Y - 5 * zoom, 4 * zoom, 1.5 * zoom);
    }
  }
  drawPassenger(20 + rock + (top - 26) * 0.4);
  board(sides[2]);
  board(sides[3]);
  wheel(nearWheel, true);

  const lamp = lv >= 3 ? lampAt(Math.sign(nearWheel) * hv) : point(21, Math.sign(nearWheel) * 17, 32);
  if (lv < 3) path([point(21, Math.sign(nearWheel) * 17, 23), lamp], null, "#553821", 2);
  lampBox(lamp);
  if (farLamp) lampBox(farLamp);
  ctx.restore();
  cartLamps.length = 0;
  cartLamps.push(lamp);
  if (farLamp) cartLamps.push(farLamp);
  return lamp;
}

/* ---------- превью для UI ---------- */

const previews = new Map<number, HTMLCanvasElement>();
const PV_W = 200;
const PV_H = 150;

/** Кэшированная картинка телеги нужного уровня (3/4 вид, прозрачный фон) для окна улучшения. 200x150 css px в 2x. */
export function cartPreview(level: number): HTMLCanvasElement {
  const lv = Math.max(1, Math.min(4, Math.floor(level)));
  const hit = previews.get(lv);
  if (hit) return hit;
  const S = 2;
  const cv = document.createElement("canvas");
  cv.width = PV_W * S;
  cv.height = PV_H * S;
  cv.style.width = `${PV_W}px`;
  cv.style.height = `${PV_H}px`;
  const g = cv.getContext("2d");
  if (g) {
    g.scale(S, S);
    const zoom = 1.7;
    const cx = PV_W / 2 + 12;
    const cy = PV_H / 2 + 30;
    // изометрия как в игре: мировая точка -> экран
    const project = (x: number, y: number): Point => ({ X: cx + (x - y) * ISO_X * zoom, Y: cy + (x + y) * ISO_Y * zoom });
    drawCart(g, project, zoom, { x: 0, y: 0, sang: -0.3, roll: 0.5, moving: false, cargo: "wwwwwwwwwwwwwwwwwwwwwwwwwwwwww", level: lv }, () => {});
  }
  previews.set(lv, cv);
  return cv;
}
