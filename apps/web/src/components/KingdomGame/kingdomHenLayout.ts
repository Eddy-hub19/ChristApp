/**
 * Глава 28: королевство курочек. Чистая раскладка (без Canvas): дороги, дома, поля, загоны, курятники, рынок, фонари и позиции жителей-курочек.
 * Сервер курочек не симулирует: каждая курочка живёт по формуле от (id, игровое время) - как `residentPos` у овечек. Всё детерминировано.
 * Серверные точки (король, ремонтируемые постройки, оборона) - в HEN (kingdomMap.ts), здесь только вид и маршруты.
 */
import { HEN, TERRITORIES, hourOf, outdoorK, rng } from "./kingdomMap";

export type XY = readonly [number, number];
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Вымощенные дороги: основная от причала к трону, улицы к домам, к колодцу, курятникам и полям. */
export const HEN_ROADS: readonly (readonly XY[])[] = [
  [[3452, 1680], [3600, 1680], [3700, 1680], [3790, 1684], [3880, 1654], [3950, 1625], [4040, 1610]],
  [[3640, 1680], [3640, 1600], [3640, 1520], [3650, 1380]],
  [[3720, 1684], [3720, 1760], [3716, 1850], [3730, 1950]],
  [[3880, 1654], [3930, 1700], [3992, 1770], [3992, 1830]],
  [[3880, 1654], [3872, 1560], [3866, 1480], [3866, 1400]],
  [[3992, 1830], [4000, 1900], [3990, 1932]],
];

/** Дома курочек: центр, вариант крыши (0 красная черепица, 1 солома, 2 охристая черепица) и стен. Полуразмеры основания - HOUSE_HALF. */
export const HEN_HOUSES: readonly { x: number; y: number; roof: 0 | 1 | 2; wall: number; side: 1 | -1 }[] = [
  { x: 3566, y: 1600, roof: 0, wall: 0, side: 1 },
  { x: 3566, y: 1520, roof: 1, wall: 1, side: 1 },
  { x: 3570, y: 1440, roof: 2, wall: 2, side: 1 },
  { x: 3716, y: 1530, roof: 2, wall: 1, side: -1 },
  { x: 3716, y: 1450, roof: 0, wall: 2, side: -1 },
  { x: 3722, y: 1380, roof: 1, wall: 0, side: -1 },
  { x: 3650, y: 1790, roof: 0, wall: 1, side: 1 },
  { x: 3652, y: 1890, roof: 2, wall: 0, side: 1 },
];
export const HOUSE_HALF = { x: 34, y: 28 } as const;

/** Пшеничные поля (колышущиеся колосья), загоны (плетёные заборчики), курятники (0 - с ремонтируемой крышей), прилавки рынка. */
export const HEN_FIELDS: readonly Box[] = [
  { x0: 3770, y0: 1350, x1: 3836, y1: 1470 },
  { x0: 3892, y0: 1360, x1: 3950, y1: 1500 },
  { x0: 4040, y0: 1700, x1: 4130, y1: 1800 },
];
export const HEN_PENS: readonly Box[] = [
  { x0: 3770, y0: 1800, x1: 3850, y1: 1880 },
  { x0: 3760, y0: 1920, x1: 3860, y1: 1990 },
];
export const HEN_COOPS: readonly XY[] = [
  [HEN.repairs[0].x, HEN.repairs[0].y],
  [4050, 1900],
  [3990, 1965],
];
export const COOP_HALF = { x: 34, y: 26 } as const;
export const HEN_STALLS: readonly XY[] = [
  [3700, 1620],
  [3760, 1606],
  [3826, 1612],
  [3790, 1750],
];
export const STALL_HALF = { x: 30, y: 22 } as const;
export const HEN_WELL: XY = [HEN.repairs[2].x, HEN.repairs[2].y];
export const HEN_GATE: XY = [HEN.repairs[1].x, HEN.repairs[1].y];
/** Рыночная площадь и мачта с гирляндами. */
export const HEN_PLAZA: XY = [3770, 1690];
/** Замок: основание, трон перед воротами. */
export const HEN_CASTLE: Box = { x0: 3978, y0: 1394, x1: 4142, y1: 1526 };
export const HEN_THRONE: XY = [HEN.king.x, HEN.king.y - 22];

/** Площадь, занятая предметами (маршруты курочек и расстановка декора обходят их). */
export function henObstacles(): Box[] {
  const out: Box[] = [];
  for (const h of HEN_HOUSES) out.push({ x0: h.x - HOUSE_HALF.x - 2, y0: h.y - HOUSE_HALF.y - 2, x1: h.x + HOUSE_HALF.x + 2, y1: h.y + HOUSE_HALF.y + 2 });
  for (const [x, y] of HEN_COOPS) out.push({ x0: x - COOP_HALF.x, y0: y - COOP_HALF.y, x1: x + COOP_HALF.x, y1: y + COOP_HALF.y });
  for (const [x, y] of HEN_STALLS) out.push({ x0: x - STALL_HALF.x, y0: y - STALL_HALF.y, x1: x + STALL_HALF.x, y1: y + STALL_HALF.y });
  out.push(...HEN_FIELDS, ...HEN_PENS);
  out.push({ x0: HEN_WELL[0] - 24, y0: HEN_WELL[1] - 24, x1: HEN_WELL[0] + 24, y1: HEN_WELL[1] + 24 });
  out.push({ x0: HEN_CASTLE.x0 - 4, y0: HEN_CASTLE.y0 - 40, x1: HEN_CASTLE.x1 + 4, y1: HEN_CASTLE.y1 + 34 });
  // ворота рынка: арка поперёк дороги (дорога идёт по x), столбы по бокам от проезда
  out.push({ x0: HEN_GATE[0] - 12, y0: HEN_GATE[1] - 46, x1: HEN_GATE[0] + 12, y1: HEN_GATE[1] - 28 }, { x0: HEN_GATE[0] - 12, y0: HEN_GATE[1] + 28, x1: HEN_GATE[0] + 12, y1: HEN_GATE[1] + 46 });
  return out;
}
const OBST = henObstacles();
export const inBox = (x: number, y: number, b: Box, pad = 0) => x >= b.x0 - pad && x <= b.x1 + pad && y >= b.y0 - pad && y <= b.y1 + pad;
export const blocked = (x: number, y: number, pad = 0): boolean => OBST.some((b) => inBox(x, y, b, pad));

function segDist(x: number, y: number, a: XY, b: XY): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
}
/** Расстояние от точки до ближайшей дороги. */
export function roadDist(x: number, y: number): number {
  let best = Infinity;
  for (const line of HEN_ROADS) for (let i = 0; i + 1 < line.length; i++) best = Math.min(best, segDist(x, y, line[i], line[i + 1]));
  return best;
}

/** Фонари вдоль основной дороги и улиц: через ~130 ед., сбоку от дороги, не на предметах. */
export const HEN_LANTERNS: readonly XY[] = (() => {
  const out: XY[] = [];
  HEN_ROADS.forEach((line, li) => {
    let carry = 60;
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      for (let d = carry; d < len; d += 100) {
        const side = (out.length + li) % 2 ? 1 : -1;
        const x = Math.round(ax + ((bx - ax) * d) / len + nx * 30 * side);
        const y = Math.round(ay + ((by - ay) * d) / len + ny * 30 * side);
        if (!blocked(x, y, 14) && out.every(([ox, oy]) => Math.hypot(ox - x, oy - y) > 60)) out.push([x, y]);
        carry = d + 100 - len;
      }
    }
  });
  return out;
})();

/** Флаги: мачты у ворот, у трона и на площади. */
export const HEN_FLAGPOLES: readonly XY[] = [[HEN_GATE[0] + 4, HEN_GATE[1] - 40], [HEN_GATE[0] + 4, HEN_GATE[1] + 40], [HEN_THRONE[0] - 52, HEN_THRONE[1] + 44], [HEN_THRONE[0] + 52, HEN_THRONE[1] + 44], [HEN_PLAZA[0] + 2, HEN_PLAZA[1] + 2]];

/** Плетёные заборчики вдоль улиц и у дока: отрезки [x0, y0, x1, y1]. */
export const HEN_WICKER: readonly (readonly [number, number, number, number])[] = [
  [3600, 1640, 3600, 1560],
  [3680, 1640, 3680, 1580],
  [3604, 1730, 3680, 1730],
  [3604, 1730, 3604, 1850],
  [4000, 1670, 4040, 1670],
  [3500, 1740, 3560, 1740],
  [3500, 1620, 3560, 1620],
];

/** Причал: ящики, бочки, снасти и тюки у берега (по бокам от настила, который идёт по y = LANDING.at). */
export const HEN_DOCK_PROPS: readonly { kind: "crate" | "barrel" | "net" | "bale"; x: number; y: number }[] = [
  { kind: "crate", x: 3506, y: 1650 },
  { kind: "crate", x: 3526, y: 1646 },
  { kind: "barrel", x: 3512, y: 1716 },
  { kind: "barrel", x: 3532, y: 1722 },
  { kind: "net", x: 3498, y: 1730 },
  { kind: "bale", x: 3552, y: 1650 },
  { kind: "crate", x: 3560, y: 1712 },
];

/** Декор вне дорог и предметов: бочки, сено, корзины, клумбы, яблони, кусты. Детерминирован. */
export interface HenDecor {
  kind: "barrel" | "bale" | "basket" | "flowers" | "tree" | "bush" | "scarecrow" | "sign";
  x: number;
  y: number;
  v: number;
}
export const HEN_DECOR: readonly HenDecor[] = (() => {
  const r = rng(0x28c1c4);
  const R = TERRITORIES[HEN.territory].rect;
  const out: HenDecor[] = [{ kind: "scarecrow", x: 3803, y: 1410, v: 0 }, { kind: "scarecrow", x: 4085, y: 1750, v: 1 }, { kind: "sign", x: 3500, y: 1664, v: 0 }, { kind: "sign", x: 3890, y: 1668, v: 1 }];
  const want: [HenDecor["kind"], number][] = [["flowers", 28], ["tree", 16], ["bush", 16], ["barrel", 9], ["bale", 9], ["basket", 9]];
  for (const [kind, n] of want) {
    let left = n;
    let guard = 0;
    while (left > 0 && guard++ < 9000) {
      const x = Math.round(R.x0 + 58 + r() * (R.x1 - R.x0 - 116));
      const y = Math.round(R.y0 + 58 + r() * (R.y1 - R.y0 - 116));
      const pad = kind === "tree" ? 30 : 18;
      if (blocked(x, y, pad) || roadDist(x, y) < (kind === "tree" ? 36 : 26)) continue;
      if (Math.hypot(x - HEN.king.x, y - HEN.king.y) < 120 || Math.hypot(x - HEN_PLAZA[0], y - HEN_PLAZA[1]) < 90) continue;
      if (HEN_LANTERNS.some(([lx, ly]) => Math.hypot(lx - x, ly - y) < 24)) continue;
      if (HEN_WICKER.some(([ax, ay, bx, by]) => segDist(x, y, [ax, ay], [bx, by]) < 24)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < (kind === "tree" ? 56 : 34))) continue;
      // деревья и кусты жмутся к краю острова и между домами, не в центре площади
      if (kind === "tree" && Math.min(x - R.x0, R.x1 - x, y - R.y0, R.y1 - y) > 200) continue;
      out.push({ kind, x, y, v: Math.floor(r() * 4) });
      left--;
    }
  }
  return out.sort((a, b) => a.x + a.y - (b.x + b.y));
})();

// ---------------------------------------------------------------------------------------------- жители-курочки

/** Сколько курочек живёт в поселении. Не по сети: только вид. */
export const HEN_COUNT = 12;
/** Скорость ходьбы (ед. в игровую секунду) и пауза у цели. */
const WALK = 26;

/** Маршруты по ролям: торговцы на рынке, горожане, фермеры у полей, хозяйки у загонов. Каждый отрезок обходит предметы (проверяется тестом). */
export const HEN_ROUTES: readonly (readonly XY[])[] = [
  [[3730, 1664], [3790, 1662], [3846, 1656], [3770, 1702]],
  [[3660, 1692], [3760, 1700], [3850, 1700], [3890, 1664], [3720, 1740]],
  [[3858, 1480], [3858, 1400], [3858, 1560], [3900, 1626], [3858, 1560]],
  [[3885, 1835], [3895, 1925], [3940, 1925], [3895, 1925], [3885, 1790]],
];
/** Поля для работы фермеров второй группы и хозяек у дальнего курятника. */
const ROUTE_ALT: readonly (readonly XY[])[] = [
  [[3700, 1664], [3650, 1692], [3700, 1704], [3760, 1664]],
  [[3700, 1706], [3640, 1700], [3704, 1650], [3690, 1730]],
  [[4020, 1690], [4000, 1696], [4020, 1820], [4000, 1760]],
  [[3940, 1925], [3990, 1915], [3940, 1925], [3895, 1925]],
];
/** Маршрут курочки: роль = id % 4, вторая половина жителей ходит по запасным маршрутам. */
export function henRoute(id: number): readonly XY[] {
  const role = id % 4;
  return Math.floor(id / 4) % 2 === 1 ? ROUTE_ALT[role] : HEN_ROUTES[role];
}
export const henHouse = (id: number) => HEN_HOUSES[id % HEN_HOUSES.length];
/** Где спит курочка: у стены своего дома со стороны улицы (дома стоят рядами вдоль улиц, спереди и сзади места нет). */
export function henBed(id: number): XY {
  const h = henHouse(id);
  const second = Math.floor(id / HEN_HOUSES.length) % 2;
  return [h.x + h.side * (HOUSE_HALF.x + 16), h.y + 2 + second * 18];
}

export interface HenPose {
  x: number;
  y: number;
  /** Угол взгляда (рад, мировые оси). */
  ang: number;
  sleeping: boolean;
  /** Идёт сейчас (анимация ходьбы). */
  moving: boolean;
  /** Стоит у цели и клюёт. */
  pecking: boolean;
}

/**
 * Поза курочки в игровое время `clockMs` (мс с начала игровых суток 0): ночью спит у двери своего дома; утром и вечером идёт между домом и маршрутом;
 * днём ходит по кругу своего маршрута с остановками. Без случайности и без состояния.
 */
export function henPose(id: number, clockMs: number): HenPose {
  const hour = hourOf(clockMs);
  const bed = henBed(id);
  const k = outdoorK(hour, id);
  if (k <= 0.001) return { x: bed[0], y: bed[1], ang: Math.PI / 2 + (id % 3) * 0.3, sleeping: true, moving: false, pecking: false };
  const route = henRoute(id);
  const jx = ((id * 53) % 9) - 4;
  const jy = ((id * 29) % 9) - 4;
  const legs = route.length;
  const dists: number[] = [];
  let travel = 0;
  for (let i = 0; i < legs; i++) {
    const a = route[i];
    const b = route[(i + 1) % legs];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    dists.push(d);
    travel += d;
  }
  const idle = 5200 + ((id * 977) % 3800);
  const total = (travel / WALK) * 1000 + idle * legs;
  let t = (clockMs + id * 5311) % total;
  let x = route[0][0];
  let y = route[0][1];
  let ang = 0;
  let moving = false;
  let pecking = false;
  for (let i = 0; i < legs; i++) {
    const a = route[i];
    const b = route[(i + 1) % legs];
    const walkMs = (dists[i] / WALK) * 1000;
    if (t < idle) {
      x = a[0];
      y = a[1];
      ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + ((i + id) % 2 ? 0.6 : -0.6);
      pecking = true;
      break;
    }
    t -= idle;
    if (t < walkMs) {
      const f = t / walkMs;
      x = a[0] + (b[0] - a[0]) * f;
      y = a[1] + (b[1] - a[1]) * f;
      ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      moving = true;
      break;
    }
    t -= walkMs;
  }
  x += jx;
  y += jy;
  if (k < 1) {
    // утро и вечер: от двери дома к маршруту
    const ex = bed[0] + (x - bed[0]) * k;
    const ey = bed[1] + (y - bed[1]) * k;
    return { x: ex, y: ey, ang: Math.atan2(y - bed[1], x - bed[0]), sleeping: false, moving: true, pecking: false };
  }
  return { x, y, ang, sleeping: false, moving, pecking };
}

/** Куда убегает курочка при нападении: к двери своего дома (или ближайшего курятника). */
export function henShelter(id: number): XY {
  const bed = henBed(id);
  return [bed[0], bed[1] + 4];
}

/** Точка в границах острова (для проверок). */
export const onHenIsland = (x: number, y: number, margin = 0): boolean => {
  const R = TERRITORIES[HEN.territory].rect;
  return x >= R.x0 + margin && x <= R.x1 - margin && y >= R.y0 + margin && y <= R.y1 - margin;
};
