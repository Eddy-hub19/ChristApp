/**
 * Иллюстрации карточек королевств в лобби: стадия развития зависит от текущей главы.
 * Чтобы добавить стадию (например, для глав 31-60), допишите строку в KINGDOM_STAGES: `from` — первая глава стадии.
 * Список должен идти по возрастанию `from`; последняя стадия действует до конца кампании и после неё.
 */
export type KingdomStage = { id: string; from: number; image: string };

const ROOT = "/kingdom-lobby";

export const KINGDOM_STAGES: readonly KingdomStage[] = [
  { id: "early", from: 1, image: `${ROOT}/kingdom-early.webp` },
  { id: "middle", from: 6, image: `${ROOT}/kingdom-middle.webp` },
  { id: "advanced", from: 16, image: `${ROOT}/kingdom-advanced.webp` },
];

/** Зимняя копия летней иллюстрации лежит в /kingdom-winter под тем же именем. */
export const winterArt = (image: string) => image.replace(ROOT, "/kingdom-winter");

export function kingdomStageFor(chapter: number, stages: readonly KingdomStage[] = KINGDOM_STAGES): KingdomStage {
  const c = Number.isFinite(chapter) ? Math.max(1, Math.floor(chapter)) : 1;
  let found = stages[0];
  for (const s of stages) if (s.from <= c) found = s;
  return found;
}
