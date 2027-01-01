/** Зеркало backend/src/kingdom/kingdom.winter.ts и kingdom.season.ts: координаты и размеры должны совпадать. */
export const WINTER_FEATURES = ['look', 'snowfall', 'festive', 'tree', 'valley', 'rides', 'snowmen', 'decor', 'fair', 'aurora', 'sleigh'] as const;
export type WinterFeature = (typeof WINTER_FEATURES)[number];
export const winterBit = (f: WinterFeature) => 1 << WINTER_FEATURES.indexOf(f);

export const VALLEY = {
  rect: { x0: -4200, y0: -100, x1: -200, y1: 1700 },
  bridge: { x0: -260, y0: 784, x1: 80, y1: 856 },
} as const;
export const MOUNTAIN = { x: -1420, y: 300, r: 900, h: 260 } as const;
/** Спуск: от вершины к подножию. */
export const TRACK_POINTS: readonly (readonly [number, number])[] = [
  [-1420, 320], [-1230, 320], [-1090, 470], [-1150, 700], [-1010, 870], [-790, 880], [-650, 1040], [-560, 1150],
];
export const SLED = { half: 55, slope: 240, drag: 0.5, brake: 340, max: 460, steer: 190, drift: 0.16, haulMs: 3500, reach: 90 } as const;
export const SLED_BASES: readonly (readonly [number, number])[] = [[-520, 1180], [-460, 1250]];
export const SKI = { speed: 1.3, grip: 3, glide: 1.1, brake: 4.5, slope: 420, max: 2 } as const;
/** Холмы западного леса: [x, y, радиус, высота]. Все западнее -1560: старый рельеф не меняется. */
export const HILLS: readonly (readonly [number, number, number, number])[] = [
  [-2500, 330, 640, 180], [-3620, 300, 660, 300], [-3150, 1330, 520, 120], [-2250, 1420, 380, 70], [-3900, 950, 340, 110],
];
/** Лыжные трассы: зелёная, синяя, красная. Старты рядом, финиш общий. */
export const SKI_ROUTES: readonly (readonly (readonly [number, number])[])[] = [
  [[-1700, 760], [-1980, 690], [-2260, 790], [-2330, 1040], [-2120, 1180], [-1880, 1110], [-1640, 1210]],
  [[-1700, 880], [-2050, 860], [-2320, 620], [-2720, 470], [-3080, 620], [-3160, 900], [-2820, 1050], [-2960, 1330], [-2720, 1540], [-2300, 1450], [-2000, 1350], [-1640, 1210]],
  [[-1700, 1000], [-1980, 930], [-2080, 560], [-2150, 180], [-2600, 40], [-3000, 250], [-3380, 90], [-3850, 60], [-4090, 420], [-3760, 560], [-3420, 640], [-3760, 780], [-4100, 960], [-3930, 1260], [-4070, 1560], [-3600, 1620], [-3350, 1420], [-3000, 1600], [-2500, 1620], [-2080, 1580], [-1860, 1380], [-1640, 1210]],
];
export const SKI_GATE = { start: 48, check: 190, finish: 90, step: 450, countMs: 3000, maxMs: 300_000, raceReach: 130 } as const;
/** Куда возвращается игрок, когда долина закрывается. */
export const VALLEY_HOME = [90, 820] as const;

export const TREE = { x: 1090, y: 1000, reach: 180, ladder: [1166, 986] as const, ladderReach: 80 } as const;
/** Праздничная площадь вокруг ели: центр города между складом, рынком и ратушей, свободный во всех королевствах. */
export const PLAZA_R = 135;
export const inPlaza = (x: number, y: number, pad = 0) => Math.hypot(x - TREE.x, y - TREE.y) < PLAZA_R + pad;
/** Ель рисуется крупнее: она выше всех домов. */
export const TREE_SCALE = 1.3;
/**
 * Ресурсы каждой части ели по порядку: основание, низ и верх ствола, три яруса веток, верхушка, лестница, украшения, звезда.
 * `stage` - сколько частей уже построено.
 */
export const TREE_COSTS: readonly Readonly<Record<string, number>>[] = [
  { s: 20, w: 10 }, { w: 8 }, { w: 8 }, { w: 8 }, { w: 6 }, { w: 6 }, { w: 4 }, { w: 30, i: 6 }, { w: 15, s: 10, i: 8, f: 6 }, { i: 4, f: 4 },
];
export const BRANCH_SLOTS = [6, 5, 4] as const;
export const GARLANDS = 3;
export const GIFTS = 5;
export const TREE_DONE = TREE_COSTS.length;
/** Сколько частей должно стоять, чтобы были нижние ветви, лестница и всё убранство. */
export const TREE_BRANCHES = 4;
export const TREE_LADDER = 8;
export const TREE_TRIMMED = 9;
/** Верхняя ступень лестницы: под самой звездой. */
export const LADDER_TOP = 4;
export const ORNAMENTS = 24; // 4 формы по 6 цветов
export const DECOR_COST = [4, 2, 6, 3, 3] as const; // гирлянда, венок, ёлочка, подарки, фонарь: дерево
export const DECOR_MAX = 60;
export const SNOWMEN_MAX = 12;
export const SNOWMAN_PARTS = 6;
export const SNOW_MAX = 5;
const BALL_RANGE = 420;

export type HeldKind = 0 | 1; // пусто, игрушка

/** Сглаженная ломаная (Catmull-Rom) с длиной от начала. */
function spline(P: readonly (readonly [number, number])[]) {
  const out: { x: number; y: number; s: number }[] = [];
  let s = 0;
  for (let i = 0; i + 1 < P.length; i++) {
    const [p0, p1, p2, p3] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
    for (let k = i ? 1 : 0; k <= 12; k++) {
      const t = k / 12;
      const at = (c: 0 | 1) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t);
      const x = at(0);
      const y = at(1);
      const last = out[out.length - 1];
      if (last) s += Math.hypot(x - last.x, y - last.y);
      out.push({ x, y, s });
    }
  }
  return out;
}

/** Спуск на санях, считается один раз. */
const TRACK = spline(TRACK_POINTS);
export const TRACK_LENGTH = TRACK[TRACK.length - 1].s;

/** Сами линии трасс (для рисунка). */
export const SKI_LINES = SKI_ROUTES.map(spline);
export const ROUTE_COLORS = ["#2fa861", "#2f7fe0", "#d9443b"] as const;
/** Площадка стартов и зона отдыха в дальнем лесу. */
export const SKI_HUB = [-1700, 880] as const;
export const RESORT = { x: -3520, y: 1020 } as const;

/** Ворота трассы по порядку: старт, промежуточные через равные отрезки, финиш. */
export const SKI_GATES: readonly (readonly (readonly [number, number])[])[] = SKI_ROUTES.map((route) => {
  const line = spline(route);
  const end = line[line.length - 1];
  const out: [number, number][] = [[line[0].x, line[0].y]];
  let mark = SKI_GATE.step as number;
  for (const p of line) {
    if (p.s < mark || end.s - p.s < SKI_GATE.step / 2) continue;
    out.push([Math.round(p.x), Math.round(p.y)]);
    mark += SKI_GATE.step;
  }
  out.push([end.x, end.y]);
  return out;
});

/** Точка трассы на расстоянии `s` и единичное направление вниз. */
export function trackAt(s: number): { x: number; y: number; dx: number; dy: number } {
  const c = Math.max(0, Math.min(TRACK_LENGTH, s));
  let i = 1;
  while (i < TRACK.length - 1 && TRACK[i].s < c) i++;
  const a = TRACK[i - 1];
  const b = TRACK[i];
  const len = b.s - a.s || 1;
  const k = (c - a.s) / len;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len };
}

export const inValley = (x: number, y: number) => x < -180 && x >= VALLEY.rect.x0 - 40 && y >= VALLEY.rect.y0 - 40 && y <= VALLEY.rect.y1 + 40;

export function heightAt(x: number, y: number): number {
  if (!inValley(x, y)) return 0;
  const k = 1 - Math.hypot(x - MOUNTAIN.x, y - MOUNTAIN.y) / MOUNTAIN.r;
  let h = k > 0 ? MOUNTAIN.h * Math.pow(k, 1.3) : 0;
  for (const [hx, hy, r, top] of HILLS) {
    const u = 1 - ((x - hx) ** 2 + (y - hy) ** 2) / (r * r);
    if (u > 0) h += top * u * u;
  }
  return h;
}

/** Радиус ствола ели на единицу размера (совпадает с сервером). */
export const FIR_TRUNK = 13;
