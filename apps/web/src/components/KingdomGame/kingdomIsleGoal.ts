/** Глава 11: какая точка острова сейчас нужна по сюжету. Чистая логика для маркера, стрелки и карточки «что делать». */
import { chapterDefOf } from "./campaign/campaignBlocks";
import { ISLE, type InteriorPoint, INTERIORS } from "./kingdomMap";

/** Порядок огней на гребне (как в записях смотрителя). */
export const BEACON_ORDER = [23, 21, 24, 22];

export function isleGoal(chapter: number, seen: number): InteriorPoint | null {
  if (chapter < ISLE.first || chapter > ISLE.last) return null;
  for (const g of chapterDefOf(chapter)?.goals ?? []) {
    if (g.kind !== "zp") continue;
    const order = g.points.includes(BEACON_ORDER[0]) ? BEACON_ORDER : g.points;
    const id = order.find((p) => !((seen >> p) & 1));
    if (id !== undefined) return INTERIORS[ISLE.zone].points[id] ?? null;
  }
  return null;
}
