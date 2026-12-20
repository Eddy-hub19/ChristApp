/** Состояния карты из реального прогресса королевства. `current` - номер текущей главы (как в KingdomListItem.chapter и hud.chapter). */
import { CAMPAIGN_DONE, CHAPTERS, TERRITORIES, type GoalDef, type SiteDef } from "../kingdomMap";
import { isMapped, type MapSegment } from "./campaignConfig";

export type NodeState = "done" | "current" | "locked";

/** Нормализует номер текущей главы: 1..CAMPAIGN_DONE (CAMPAIGN_DONE = кампания пройдена). */
export const normChapter = (n: number | undefined | null) => Math.min(CAMPAIGN_DONE, Math.max(1, Math.floor(Number.isFinite(n) ? (n as number) : 1)));

export const totalChapters = () => CHAPTERS.length;

/** Завершённые главы: 26-я текущая значит 25 завершённых, а не 26. */
export const completedCount = (current: number) => Math.min(totalChapters(), Math.max(0, normChapter(current) - 1));

export const progressPercent = (current: number) => Math.round((100 * completedCount(current)) / totalChapters());

export const campaignFinished = (current: number) => normChapter(current) >= CAMPAIGN_DONE;

export function nodeState(chapter: number, current: number): NodeState {
  const cur = normChapter(current);
  if (chapter < cur) return "done";
  if (chapter === cur) return "current";
  return "locked";
}

/** Отрезок дороги золотой, если глава, из которой он выходит, пройдена. */
export const segmentGold = (seg: Pick<MapSegment, "from">, current: number) => seg.from < normChapter(current);

/** Территория главы открыта (туман рассеян), когда глава пройдена или текущая. */
export const territoryRevealed = (chapter: number, current: number) => chapter <= normChapter(current);

/** Цели, по которым можно честно показать «победы»: данные берутся только из конфигурации глав. */
export const WIN_KINDS: ReadonlySet<GoalDef["kind"]> = new Set(["boss", "kills", "alpha", "beast", "siege", "defend", "protect"]);
export const BUILD_KINDS: ReadonlySet<GoalDef["kind"]> = new Set(["build", "level"]);

export const hasBoss = (chapter: number) => !!CHAPTERS[chapter - 1]?.goals.some((g) => g.kind === "boss" || g.kind === "alpha" || g.kind === "beast");

/** Остров раскрыт (туман рассеян): он нарисован на карте, и игрок дошёл до главы, которая его открывает. */
export const territoryOpen = (territory: number, current: number) => isMapped(territory) && (TERRITORIES[territory]?.chapter ?? Infinity) <= normChapter(current);

/**
 * Площадка построена: глава пройдена, либо это цель текущей главы и она выполнена (только если известно живое состояние заданий).
 * Здание текущей главы без подтверждённого выполнения не рисуем построенным.
 */
export const siteBuilt = (site: Pick<SiteDef, "id" | "chapter">, current: number, goalDone?: (siteId: number) => boolean) => {
  const cur = normChapter(current);
  return site.chapter < cur || (site.chapter === cur && !!goalDone?.(site.id));
};

/** «Призрак» будущего здания: площадка текущей главы, которую ещё предстоит построить. */
export const siteGhost = (site: Pick<SiteDef, "id" | "chapter">, current: number, goalDone?: (siteId: number) => boolean) => site.chapter === normChapter(current) && !siteBuilt(site, current, goalDone);
