/** Прогресс изучения: на устройстве, отдельно для каждого пользователя. */
export type PersonProgress = { opened?: boolean; quizBest?: number; quizTotal?: number };
export type PeopleProgress = Record<string, PersonProgress>;
export type StudyStatus = "new" | "started" | "done";

/** Личность изучена, когда мини-тест пройден не хуже этой доли. */
export const PASS_SHARE = 0.7;

const key = (userId: string) => `christapp:biblePeople:v1:${userId}`;

export function statusOf(p: PersonProgress | undefined): StudyStatus {
  if (p?.quizTotal && (p.quizBest ?? 0) / p.quizTotal >= PASS_SHARE) return "done";
  return p?.opened || p?.quizTotal ? "started" : "new";
}

export function withQuizResult(all: PeopleProgress, id: string, score: number, total: number): PeopleProgress {
  const prev = all[id];
  return { ...all, [id]: { ...prev, opened: true, quizBest: Math.max(score, prev?.quizBest ?? 0), quizTotal: total } };
}

export function withOpened(all: PeopleProgress, id: string): PeopleProgress {
  return all[id]?.opened ? all : { ...all, [id]: { ...all[id], opened: true } };
}

export function readProgress(userId: string): PeopleProgress {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(key(userId)) ?? "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as PeopleProgress) : {};
  } catch {
    return {};
  }
}

export function writeProgress(userId: string, value: PeopleProgress) {
  try {
    window.localStorage.setItem(key(userId), JSON.stringify(value));
  } catch {}
}
