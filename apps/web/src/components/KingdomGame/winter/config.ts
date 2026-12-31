/** Зеркало backend/src/kingdom/kingdom.winter.ts и kingdom.season.ts: координаты и размеры должны совпадать. */
export const WINTER_FEATURES = ['look', 'snowfall', 'festive', 'tree', 'valley', 'rides', 'snowmen', 'decor'] as const;
export type WinterFeature = (typeof WINTER_FEATURES)[number];
export const winterBit = (f: WinterFeature) => 1 << WINTER_FEATURES.indexOf(f);

export const VALLEY = {
  rect: { x0: -1560, y0: 100, x1: -200, y1: 1460 },
  bridge: { x0: -260, y0: 784, x1: 80, y1: 856 },
} as const;
export const MOUNTAIN = { x: -1420, y: 300, r: 900, h: 260 } as const;
/** Спуск: от вершины к подножию. */
export const TRACK_POINTS: readonly (readonly [number, number])[] = [
  [-1420, 320], [-1230, 320], [-1090, 470], [-1150, 700], [-1010, 870], [-790, 880], [-650, 1040], [-560, 1150],
];
export const SLED = { half: 55, slope: 240, drag: 0.5, brake: 340, max: 460, steer: 190, drift: 0.16, haulMs: 3500, reach: 90 } as const;
export const SLED_BASES: readonly (readonly [number, number])[] = [[-520, 1180], [-460, 1250]];
export const SKI = { speed: 1.3, grip: 3, glide: 1.1, slope: 420, max: 2 } as const;
/** Куда возвращается игрок, когда долина закрывается. */
export const VALLEY_HOME = [90, 820] as const;

export const TREE = { x: 1090, y: 1000, reach: 180, ladder: [1166, 986] as const, ladderReach: 80 } as const;
/** Праздничная площадь вокруг ели: центр города между складом, рынком и ратушей, свободный во всех королевствах. */
export const PLAZA_R = 135;
export const inPlaza = (x: number, y: number, pad = 0) => Math.hypot(x - TREE.x, y - TREE.y) < PLAZA_R + pad;
/** Ель рисуется крупнее: она выше всех домов. */
export const TREE_SCALE = 1.3;
/** Ресурсы первых четырёх этапов: основание, ель, лестница, игрушки. */
export const TREE_COSTS: readonly Readonly<Record<string, number>>[] = [{ s: 20, w: 10 }, { w: 40 }, { w: 30, i: 6 }, { w: 15, s: 10, i: 8, f: 6 }];
export const BRANCH_SLOTS = [6, 5, 4] as const;
export const GARLANDS = 3;
export const GIFTS = 5;
/** Этапы: 0..3 стройка, 4..6 игрушки (нижние, средние, верхние ветки), 7 гирлянды, 8 подарки, 9 звезда, 10 готово. */
export const TREE_DONE = 10;
export const ORNAMENTS = 24; // 4 формы по 6 цветов
export const DECOR_COST = [4, 2, 6, 3, 3] as const; // гирлянда, венок, ёлочка, подарки, фонарь: дерево
export const DECOR_MAX = 60;
export const SNOWMEN_MAX = 12;
export const SNOWMAN_PARTS = 6;
export const SNOW_MAX = 5;
const BALL_RANGE = 420;

export type HeldKind = 0 | 1 | 2 | 3 | 4; // пусто, игрушка, гирлянда, подарок, звезда

/** Сглаженная ломаная спуска (Catmull-Rom), считается один раз. */
const TRACK: { x: number; y: number; s: number }[] = (() => {
  const P = TRACK_POINTS;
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
})();
export const TRACK_LENGTH = TRACK[TRACK.length - 1].s;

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
  return k > 0 ? MOUNTAIN.h * Math.pow(k, 1.3) : 0;
}
