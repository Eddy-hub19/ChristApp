import { TERRITORIES, interiorAt } from "./kingdomMap";

/** Территории домашнего королевства: главный остров и соседние, соединённые мостами (главы 1-15). */
const HOME_LAST = 6;
/** Запас вокруг территории: мосты и прибрежная вода рядом с домом. */
const SHORE = 180;

/** Где стоит игрок: дома, на другой территории или в подземелье/храме. */
export function regionAt(x: number, y: number): "home" | "away" {
  if (interiorAt(x, y) >= 0) return "away";
  return TERRITORIES.some((t) => t.id <= HOME_LAST && x >= t.rect.x0 - SHORE && x <= t.rect.x1 + SHORE && y >= t.rect.y0 - SHORE && y <= t.rect.y1 + SHORE) ? "home" : "away";
}

/** Обычные события дома: вдали от него они не показываются. Сюжетные и личные уведомления идут всегда. */
const HOME_NOTES: ReadonlySet<string> = new Set([
  "newResident", "grownUp", "grabbed", "grabStopped", "delivered", "cursedRes", "wounded", "guardHired", "siege", "wolfDown", "alphaDown", "foxTake", "eagle", "eagleGrab",
]);
/** События зданий: показываются там, где стоит само здание (дом или, например, бухта с верфью). */
const SITE_NOTES: ReadonlySet<string> = new Set(["built", "upgraded", "structDown"]);

export function showNote(kind: string, me: { x: number; y: number } | null | undefined, site?: { x: number; y: number }): boolean {
  if (!me) return true;
  if (HOME_NOTES.has(kind)) return regionAt(me.x, me.y) === "home";
  if (SITE_NOTES.has(kind) && site) return regionAt(me.x, me.y) === "home" ? regionAt(site.x, site.y) === "home" : Math.hypot(site.x - me.x, site.y - me.y) < 700;
  return true;
}
