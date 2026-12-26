/**
 * Глава 11 глазами команды: кто и когда что говорит в пути, в шторм и на острове. Тексты - `kingdom.crew.lines.<сцена>.<номер>`.
 * Пока команда не найдена (до лагеря, точка 5), на берегу говорит только попугай.
 */
export type Speaker = "bosun" | "boy" | "cook" | "parrot";

export const SCRIPTS: Record<string, readonly Speaker[]> = {
  cast: ["bosun", "boy", "bosun"],
  bay: ["cook", "parrot"],
  clouds: ["boy", "bosun"],
  wind: ["bosun", "parrot"],
  storm: ["bosun"],
  leak: ["cook"],
  sail: ["bosun"],
  reef: ["boy", "bosun"],
  point0: ["parrot"],
  point2: ["parrot"],
  point5: ["bosun", "bosun", "boy"],
  point6: ["boy", "parrot"],
  point8: ["bosun"],
  point12: ["cook"],
  point14: ["boy", "bosun"],
  point15: ["parrot", "bosun"],
  point16: ["cook"],
  point20: ["boy", "bosun"],
  point24: ["bosun"],
  point25: ["cook"],
  point26: ["boy", "parrot"],
  point28: ["boy", "bosun"],
};

export interface CrewScene {
  sea: number | null;
  storm: { left: number; flood: number; crash: number; tasks: readonly { kind: number }[] } | null;
  /** Только что осмотренная точка острова. */
  point: number | null;
}

/** Пороги перехода, %: с них начинаются реплики о пути и о портящейся погоде. */
const SEA_MARKS: readonly [number, string][] = [[0, "cast"], [1, "bay"], [40, "clouds"], [75, "wind"]];
const REEF_MS = 12_000;

/** Какие сцены начались между двумя состояниями. `seen` - уже сказанное за это плавание: повторов нет. */
export function crewCues(next: CrewScene, seen: Set<string>): string[] {
  const out: string[] = [];
  const say = (id: string) => {
    if (seen.has(id) || !SCRIPTS[id]) return;
    seen.add(id);
    out.push(id);
  };
  if (next.sea !== null) for (const [from, id] of SEA_MARKS) if (next.sea >= from) say(id);
  if (next.storm) {
    say("storm");
    if (next.storm.tasks.some((t) => t.kind === 0)) say("leak");
    if (next.storm.tasks.some((t) => t.kind === 1)) say("sail");
    if (next.storm.crash < 0 && next.storm.left <= REEF_MS) say("reef");
  }
  if (next.point !== null) say(`point${next.point}`);
  // вернулись к причалу или начали главу заново: следующее плавание говорит всё снова
  if (next.sea === 0 && seen.has("storm")) {
    seen.clear();
    say("cast");
  }
  return out;
}

/** Сколько держать реплику на экране, мс. */
export const readMs = (text: string) => Math.min(6500, 1800 + text.length * 55);
