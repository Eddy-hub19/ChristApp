/** Состояния карты из реального прогресса королевства. `current` - номер текущей главы (как в KingdomListItem.chapter и hud.chapter). */
import { CAMPAIGN_DONE, CHAPTERS, type GoalDef } from "../kingdomMap";
import type { MapSegment } from "./campaignConfig";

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
