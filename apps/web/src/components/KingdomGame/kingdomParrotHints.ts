/** Подсказки попугая: только из настоящего состояния игры, без догадок о том, что будет дальше. */

export type ParrotSay = "wolves" | "hurt" | "anchor" | "sails" | "bagFull" | "toPier" | "goal" | "goalProgress" | "goalMissing" | "allDone";

export interface ParrotState {
  wolvesNear: boolean;
  hp: number;
  helming: boolean;
  anchorDown: boolean;
  sailUp: boolean;
  bagFull: boolean;
  inBoat: boolean;
  /** Первая невыполненная цель текущей главы; null - все выполнены. */
  goal: { label: string; have: number; need: number; missing: string; dir: "n" | "e" | "s" | "w" | null } | null;
}

export interface ParrotHint {
  key: ParrotSay;
  vars: Record<string, string | number>;
  dir: "n" | "e" | "s" | "w" | null;
}

const hint = (key: ParrotSay, vars: Record<string, string | number> = {}, dir: ParrotHint["dir"] = null): ParrotHint => ({ key, vars, dir });

/** Срочное: то, о чём попугай может сказать сам. */
export function urgentHint(s: ParrotState): ParrotHint | null {
  if (s.wolvesNear) return hint("wolves");
  if (s.hp > 0 && s.hp <= 3) return hint("hurt");
  if (s.helming && s.anchorDown) return hint("anchor");
  if (s.helming && !s.sailUp) return hint("sails");
  if (s.bagFull) return hint(s.inBoat ? "toPier" : "bagFull");
  return null;
}

/** Подсказка по текущему заданию. */
export function goalHint(s: ParrotState): ParrotHint {
  const g = s.goal;
  if (!g) return hint("allDone");
  if (g.missing) return hint("goalMissing", { goal: g.label, list: g.missing }, g.dir);
  if (g.need > 1) return hint("goalProgress", { goal: g.label, have: g.have, need: g.need }, g.dir);
  return hint("goal", { goal: g.label }, g.dir);
}

/** По нажатию: сначала срочное, иначе задание. */
export const askHint = (s: ParrotState): ParrotHint => urgentHint(s) ?? goalHint(s);

export const PARROT_GAP = 45_000;
export const PARROT_REPEAT = 180_000;
export const PARROT_STUCK = 90_000;

/** Когда попугай заговаривает сам: не чаще раза в 45 с, одно и то же - раз в 3 мин; помощь по заданию - если 90 с нет прогресса. */
export class ParrotScheduler {
  private quietUntil = 0;
  private said = new Map<ParrotSay, number>();
  private progress = "";
  private since = 0;

  /** Игрок спросил сам: попугай немного помолчит. */
  asked(now: number) {
    this.quietUntil = now + PARROT_GAP;
    this.since = now;
  }

  tick(s: ParrotState, now: number): ParrotHint | null {
    const progress = s.goal ? `${s.goal.label}:${s.goal.have}:${s.goal.missing}` : "done";
    if (progress !== this.progress) {
      this.progress = progress;
      this.since = now;
    }
    if (now < this.quietUntil || s.hp <= 0) return null;
    let next = urgentHint(s);
    if (next && now - (this.said.get(next.key) ?? -PARROT_REPEAT) < PARROT_REPEAT) next = null;
    if (!next && s.goal && now - this.since >= PARROT_STUCK) {
      next = goalHint(s);
      this.since = now;
    }
    if (!next) return null;
    this.quietUntil = now + PARROT_GAP;
    this.said.set(next.key, now);
    return next;
  }
}
