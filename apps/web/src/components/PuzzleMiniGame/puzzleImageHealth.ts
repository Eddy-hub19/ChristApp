/** Сколько раз подряд «Случайная» выбирает другую картину, если выбранная не загрузилась. */
export const MAX_RANDOM_RETRIES = 3;

export type RandomStep = "retry" | "giveUp";

/** После неудачной загрузки случайной картины: ещё раз выбрать или показать сообщение (failedInRow - сколько подряд уже не загрузилось, включая эту). */
export function nextRandomStep(failedInRow: number): RandomStep {
  return failedInRow <= MAX_RANDOM_RETRIES ? "retry" : "giveUp";
}

/** Начать игру можно только с картиной, которая не помечена как недоступная. */
export function canStartWith(imageUrl: string | null | undefined, failedUrls: ReadonlySet<string>): boolean {
  return Boolean(imageUrl) && !failedUrls.has(imageUrl as string);
}
