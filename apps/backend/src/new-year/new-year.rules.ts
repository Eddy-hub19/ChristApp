/** Новый год 2027: расписание по умолчанию, каталог и места на ёлке. */

export const EVENT_ID = 'ny2027';

/** По Киеву зимой UTC+2: запуск 31.12 в 18:00, поздравление в полночь, событие идёт две недели. Меняется в админке. */
export const DEFAULT_SCHEDULE = {
  enabled: true,
  startsAt: new Date('2026-12-31T18:00:00+02:00'),
  greetingAt: new Date('2027-01-01T00:00:00+02:00'),
  endsAt: new Date('2027-01-15T00:00:00+02:00'),
};

export const KINDS = ['toy', 'gift', 'garland'] as const;
export type Kind = (typeof KINDS)[number];
export const SLOTS: Record<Kind, number> = { toy: 5, gift: 1, garland: 1 };

export const DESIGNS: Record<Kind, readonly string[]> = {
  toy: ['ball-red', 'ball-gold', 'ball-blue', 'ball-silver', 'snowflake', 'star', 'angel', 'bell', 'bible', 'cross', 'sheep', 'crown', 'horse', 'house', 'bow'],
  gift: ['gift-red', 'gift-blue', 'gift-green', 'gift-gold', 'gift-purple', 'gift-white'],
  garland: ['lights-warm', 'lights-color', 'beads-gold', 'tinsel-silver'],
};

export const WISH_MAX = 300;
export const REPORTS_TO_HIDE = 3;

export type Point = { x: number; y: number };

/** Координаты сцены 1000×1200: крона - треугольник с вершиной (500, 130) и основанием на y = 940. */
const halfWidth = (y: number) => (370 * (y - 130)) / 810;

function toySpots(): Point[] {
  const out: Point[] = [];
  for (let row = 0, y = 240; y <= 905; y += 48, row++) {
    const reach = halfWidth(y) - 26;
    for (let x = -Math.floor(reach / 52) * 52 + (row % 2 ? 26 : 0); x <= reach; x += 52) out.push({ x: 500 + x, y: y + (Math.abs(x) % 104 ? 8 : -4) });
  }
  return out;
}

function giftSpots(): Point[] {
  const out: Point[] = [];
  [1000, 1075, 1150].forEach((y, row) => {
    for (let x = 90 + (row % 2 ? 42 : 0); x <= 920; x += 84) out.push({ x, y });
  });
  return out;
}

function garlandSpots(): Point[] {
  const out: Point[] = [];
  for (let y = 300; y <= 900; y += 85) {
    const reach = halfWidth(y) - 10;
    const count = Math.max(1, Math.floor((reach * 2) / 150));
    for (let i = 0; i < count; i++) out.push({ x: 500 - reach + (reach * 2 * (i + 0.5)) / count, y });
  }
  return out;
}

export const LAYOUT: Record<Kind, Point[]> = { toy: toySpots(), gift: giftSpots(), garland: garlandSpots() };

/**
 * Свободное место: у выбранной точки - ближайшее в этой части ёлки, иначе случайное в первой незаполненной.
 * `taken` - занятые ключи «zone:spot» этого вида.
 */
export function freeSpot(kind: Kind, taken: Set<string>, wanted?: { zone: number; x: number; y: number }, random = Math.random) {
  const spots = LAYOUT[kind];
  const free = (zone: number) => spots.map((p, spot) => ({ ...p, spot })).filter((p) => !taken.has(`${zone}:${p.spot}`));
  if (wanted) {
    const near = free(wanted.zone).sort((a, b) => Math.hypot(a.x - wanted.x, a.y - wanted.y) - Math.hypot(b.x - wanted.x, b.y - wanted.y));
    if (near.length) return { zone: wanted.zone, spot: near[0].spot };
  }
  for (let zone = 0; ; zone++) {
    const list = free(zone);
    if (list.length) return { zone, spot: list[Math.floor(random() * list.length)].spot };
  }
}
