/** Подсказки попугая: только из настоящего состояния игры, без догадок о том, что будет дальше. */

/** Порядок фраз и сторон - это формат передачи напарнику: новые добавлять только в конец. */
export const PARROT_KEYS = ["wolves", "hurt", "anchor", "sails", "bagFull", "toPier", "goal", "goalProgress", "goalMissing", "allDone", "dockNear", "dockSails", "dockLines", "dockArrived"] as const;
export type ParrotSay = (typeof PARROT_KEYS)[number];
const DIRS = [null, "n", "e", "s", "w"] as const;

export interface ParrotState {
  wolvesNear: boolean;
  hp: number;
  helming: boolean;
  anchorDown: boolean;
  sailUp: boolean;
  bagFull: boolean;
  inBoat: boolean;
  /** Корабль: расстояние до места швартовки, этап автопилота, паруса и малый ход. null - игрок не на корабле. */
  ship: { dist: number; moored: boolean; docking: boolean; phase: number; sailUp: boolean; rowing: boolean } | null;
  /** Первая невыполненная цель текущей главы; null - все выполнены. */
  goal: { label: string; have: number; need: number; missing: string; dir: "n" | "e" | "s" | "w" | null; index?: number; lack?: [string, number][] } | null;
}

export interface ParrotHint {
  key: ParrotSay;
  vars: Record<string, string | number>;
  dir: "n" | "e" | "s" | "w" | null;
  /** Задание, о котором речь: чтобы напарник перевёл его на свой язык. */
  goal?: NonNullable<ParrotState["goal"]>;
}

const hint = (key: ParrotSay, vars: Record<string, string | number> = {}, dir: ParrotHint["dir"] = null): ParrotHint => ({ key, vars, dir });

/** Срочное: то, о чём попугай может сказать сам. */
export function urgentHint(s: ParrotState): ParrotHint | null {
  if (s.wolvesNear) return hint("wolves");
  if (s.hp > 0 && s.hp <= 3) return hint("hurt");
  if (s.helming && s.anchorDown) return hint("anchor");
  // «расправь паруса» не к месту у причала, при швартовке и на малом ходу
  if (s.helming && !s.sailUp && !(s.ship && (s.ship.moored || s.ship.docking || s.ship.rowing || s.ship.dist < 700))) return hint("sails");
  if (s.bagFull) return hint(s.inBoat ? "toPier" : "bagFull");
  return null;
}

/** Подсказка по текущему заданию. */
export function goalHint(s: ParrotState): ParrotHint {
  const g = s.goal;
  if (!g) return hint("allDone");
  if (g.missing) return { ...hint("goalMissing", { goal: g.label, list: g.missing }, g.dir), goal: g };
  if (g.need > 1) return { ...hint("goalProgress", { goal: g.label, have: g.have, need: g.need }, g.dir), goal: g };
  return { ...hint("goal", { goal: g.label }, g.dir), goal: g };
}

/** Реплика в числах для напарника. */
export function encodeHint(h: ParrotHint): (string | number)[] {
  const g = h.goal;
  return [PARROT_KEYS.indexOf(h.key), DIRS.indexOf(h.dir), g?.index ?? -1, g?.have ?? 0, g?.need ?? 0, ...(g?.lack ?? []).slice(0, 8).flat()];
}

/** Та же реплика на языке слушающего. */
export function decodeHint(data: (string | number)[], goalLabel: (index: number) => string | null, resName: (code: string) => string): ParrotHint | null {
  const [k, d, i, have, need, ...lack] = data;
  const key = PARROT_KEYS[k as number];
  if (!key) return null;
  const dir = DIRS[d as number] ?? null;
  if (key !== "goal" && key !== "goalProgress" && key !== "goalMissing") return hint(key, {}, dir);
  const goal = goalLabel(i as number);
  if (goal === null) return null;
  const list: string[] = [];
  for (let n = 0; n + 1 < lack.length; n += 2) list.push(`${resName(String(lack[n]))} - ${lack[n + 1]}`);
  return hint(key, { goal, have: have as number, need: need as number, list: list.join(", ") }, dir);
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

/** Дальше этого расстояния до причала «почти у причала» не говорят; ближе этого паруса пора убирать. */
export const PARROT_NEAR = 640;
export const PARROT_FURL = 420;

/**
 * Подсказки при возвращении к причалу. Это не по таймеру: каждая звучит один раз за подход, в момент события
 * (подошли близко, пора убрать паруса, швартовы тянут корабль, пришвартовались). Обычная очередь и «тихие 45 с» им не мешают.
 */
export class ParrotShipEvents {
  private near = false;
  /** Подсказки «почти у причала» включаются, только когда корабль побывал далеко: сразу после отхода от причала они были бы не к месту. */
  private armed = false;
  private furl = false;
  private lines = false;
  private wasDocking = false;

  tick(s: ParrotState["ship"]): ParrotSay | null {
    if (!s) {
      this.reset();
      return null;
    }
    if (s.moored && !s.docking) {
      const arrived = this.wasDocking;
      this.reset();
      return arrived ? "dockArrived" : null;
    }
    this.wasDocking = s.docking && s.phase !== 3;
    if (s.docking) {
      if (s.phase === 2 && !this.lines) {
        this.lines = true;
        return "dockLines";
      }
      return null;
    }
    if (s.dist > PARROT_NEAR + 120) {
      this.near = false;
      this.furl = false;
      this.armed = true;
      return null;
    }
    if (!this.armed) return null;
    if (!this.near && s.dist <= PARROT_NEAR) {
      this.near = true;
      return "dockNear";
    }
    if (this.near && !this.furl && s.sailUp && s.dist <= PARROT_FURL) {
      this.furl = true;
      return "dockSails";
    }
    return null;
  }

  private reset() {
    this.armed = false;
    this.near = false;
    this.furl = false;
    this.lines = false;
    this.wasDocking = false;
  }
}
