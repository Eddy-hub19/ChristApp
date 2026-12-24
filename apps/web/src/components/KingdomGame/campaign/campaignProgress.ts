/** Состояния карты из реального прогресса королевства. `current` - номер текущей главы (как в KingdomListItem.chapter и hud.chapter). */
import { CHAPTERS, TERRITORIES, type GoalDef } from "../kingdomMap";
import { placeOf, type BossKind } from "./campaignConfig";

/** Секретный узел карты: скрыт, пока врата не обнаружены; затем показывает ключи, путь в святилище и «исследовано». Не влияет на счётчик 30/30. */
export type SecretNodeState = "hidden" | "gate" | "open" | "done";
export function secretNodeState(sx: readonly number[] | null | undefined): SecretNodeState {
  if (!sx) return "hidden";
  const k = (sx[0] ?? 0) & 7;
  const f = (sx[2] ?? 0) & 15;
  if (f & 4) return "done";
  if (f & 1) return "open";
  return k > 0 || f & 2 ? "gate" : "hidden";
}
export const secretKeyCount = (sx: readonly number[] | null | undefined) => [1, 2, 4].filter((b) => ((sx?.[0] ?? 0) & b) !== 0).length;

export type NodeState = "done" | "current" | "locked";

/** Нормализует номер текущей главы: 1..CAMPAIGN_DONE (CAMPAIGN_DONE = кампания пройдена). */
export const normChapter = (n: number | undefined | null, end: number = CHAPTERS.length) => Math.min(end + 1, Math.max(1, Math.floor(Number.isFinite(n) ? (n as number) : 1)));

export const totalChapters = () => CHAPTERS.length;

/** Завершённые главы: 26-я текущая значит 25 завершённых, а не 26. */
export const completedCount = (current: number) => Math.min(totalChapters(), Math.max(0, normChapter(current) - 1));

export const progressPercent = (current: number) => Math.round((100 * completedCount(current)) / totalChapters());

export const campaignFinished = (current: number, end: number = CHAPTERS.length) => normChapter(current, end) > end;

export function nodeState(chapter: number, current: number, end: number = CHAPTERS.length): NodeState {
  const cur = normChapter(current, end);
  if (chapter < cur) return "done";
  if (chapter === cur) return "current";
  return "locked";
}

/** Отрезок дороги золотой, если глава, из которой он выходит, пройдена. */
export const segmentGold = (seg: { from: number }, current: number) => seg.from < Math.max(1, Math.floor(current));

/** Территория открыта (туман рассеян), когда игрок дошёл до главы, которая её открывает. */
export const territoryOpen = (territory: number, current: number) => (TERRITORIES[territory]?.chapter ?? Infinity) <= Math.max(1, Math.floor(current));

/** Цели, по которым можно честно показать «победы»: данные берутся только из конфигурации глав. */
export const WIN_KINDS: ReadonlySet<GoalDef["kind"]> = new Set(["boss", "kills", "alpha", "beast", "siege", "defend", "protect", "templeStage"]);
export const BUILD_KINDS: ReadonlySet<GoalDef["kind"]> = new Set(["build", "level"]);
/** Цели про освобождение жителей: достоверно известно только то, что записано в самой цели. */
export const FREE_KINDS: ReadonlySet<GoalDef["kind"]> = new Set(["curefree", "stat", "fort", "protect"]);

export const hasBoss = (chapter: number) => !!placeOf(chapter)?.boss;

/** Здание-цель текущей главы: стоит полупрозрачным, пока не построено. */
export function ghostSites(current: number): ReadonlySet<number> {
  const out = new Set<number>();
  for (const g of CHAPTERS[normChapter(current) - 1]?.goals ?? []) if (g.kind === "build") out.add(g.site);
  return out;
}

export type SiteState = "built" | "ghost" | "none";
/** `level` - известный уровень здания (0 - не построено). Призрак - только для цели текущей главы. */
export function siteState(siteId: number, level: number, current: number): SiteState {
  if (level > 0) return "built";
  return ghostSites(current).has(siteId) ? "ghost" : "none";
}

export type BossState = "hidden" | "alive" | "defeated";
/**
 * Противник главы: у закрытой главы скрыт (без спойлеров), у текущей - живой (победа - если живые цели подтвердили),
 * у пройденной - побеждён (глава не завершилась бы иначе).
 */
export function bossState(chapter: number, current: number, kind?: BossKind, liveBossDone = false): BossState {
  void kind;
  const st = nodeState(chapter, current);
  if (st === "locked") return "hidden";
  if (st === "done") return "defeated";
  return liveBossDone ? "defeated" : "alive";
}

/** Живая цель с противником у текущей главы выполнена? (индексы целей главы). */
export function liveBossDone(chapter: number, live: readonly { done: boolean }[] | null | undefined): boolean {
  if (!live) return false;
  const goals = CHAPTERS[chapter - 1]?.goals ?? [];
  const idx = goals.findIndex((g) => g.kind === "boss" || g.kind === "alpha" || g.kind === "beast");
  return idx >= 0 && !!live[idx]?.done;
}

/** Выполнена ли в живых целях главы цель данного вида (индексы целей главы). */
export function liveGoalDone(chapter: number, kind: string, live: readonly { done: boolean }[] | null | undefined): boolean {
  if (!live) return false;
  const goals = CHAPTERS[chapter - 1]?.goals ?? [];
  const idx = goals.findIndex((g) => g.kind === kind);
  return idx >= 0 && !!live[idx]?.done;
}
