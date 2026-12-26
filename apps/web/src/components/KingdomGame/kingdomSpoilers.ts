/**
 * Что из заданий подглавы игроку уже можно знать. Сюжетные задания идут по порядку: пока не выполнено предыдущее, следующее не называется,
 * а имя противника не раскрывается, пока он не побеждён.
 */
import type { GoalDef } from "./kingdomMap";

type T = (key: string) => string;

const SEQUENTIAL = new Set<GoalDef["kind"]>(["zp", "alpha", "beast", "boss", "templeStage", "ms"]);

/** Задание, чья подпись называет противника. 27-я точка зон 7..18 - бой с хозяином подземелья. */
export function isRevealGoal(g: GoalDef): boolean {
  if (g.kind === "alpha" || g.kind === "beast" || g.kind === "boss") return true;
  return g.kind === "zp" && g.zone >= 7 && g.points[0] === 27;
}

/** До задания ещё не дошли. */
export function goalVeiled(goals: readonly GoalDef[], done: readonly boolean[], i: number): boolean {
  return !done[i] && SEQUENTIAL.has(goals[i].kind) && goals.slice(0, i).some((_, j) => !done[j]);
}

/** Подпись невыполненного задания без имени противника. */
export function teaseGoalLabel(g: GoalDef, label: (g: GoalDef) => string, t: T): string {
  return isRevealGoal(g) ? t("goal.finale") : label(g);
}

/** Подпись задания в списке с учётом прогресса. */
export function safeGoalLabel(goals: readonly GoalDef[], done: readonly boolean[], i: number, label: (g: GoalDef) => string, t: T): string {
  if (goalVeiled(goals, done, i)) return t("goal.veiled");
  return done[i] ? label(goals[i]) : teaseGoalLabel(goals[i], label, t);
}
