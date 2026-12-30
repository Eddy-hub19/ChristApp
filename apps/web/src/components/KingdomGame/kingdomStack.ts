/** Ноша над головой овечки: раскладка по рядам, плавный рост и убывание. Чистая логика, рисует рендер. */
export const STACK_PER_LAYER = 3;
/** Выше стопка не растёт, сколько бы ни лежало в рюкзаке. */
export const STACK_MAX_LAYERS = 6;
export const STACK_MAX = STACK_PER_LAYER * STACK_MAX_LAYERS;
/** Высота ряда в единицах экрана при zoom = 1. */
export const STACK_LAYER_H = 7;
/** Предметов в секунду: столько стопка набирает и сбрасывает. */
const SPEED = 14;

/**
 * Что показывать: одинаковые вещи лежат вместе, виды идут в порядке появления в рюкзаке. Если всё не помещается, каждый вид
 * получает хотя бы одно место, остальные делятся по количеству: разные ресурсы видны одновременно.
 */
export function stackItems(carry: string, max = STACK_MAX): string[] {
  const count = new Map<string, number>();
  for (const c of carry) count.set(c, (count.get(c) ?? 0) + 1);
  const kinds = [...count.keys()].slice(0, max);
  const total = kinds.reduce((a, k) => a + count.get(k)!, 0);
  const share = new Map(kinds.map((k) => [k, total <= max ? count.get(k)! : 1]));
  if (total > max) {
    for (let free = max - kinds.length; free > 0; free--) {
      let best = kinds[0];
      for (const k of kinds) if (count.get(k)! / (share.get(k)! + 1) > count.get(best)! / (share.get(best)! + 1)) best = k;
      share.set(best, share.get(best)! + 1);
    }
  }
  return kinds.flatMap((k) => Array<string>(share.get(k)!).fill(k));
}

export interface StackAnim {
  items: string[];
  /** Сколько предметов видно сейчас (дробное: верхний «вырастает» или тает). */
  shown: number;
}

/** Шаг анимации к нынешнему рюкзаку. При убывании старые предметы остаются, пока не растают. */
export function stepStack(prev: StackAnim | undefined, carry: string, dtMs: number): StackAnim {
  const next = stackItems(carry);
  if (!prev) return { items: next, shown: next.length };
  const step = (SPEED * Math.max(0, dtMs)) / 1000;
  const shown = next.length >= prev.shown ? Math.min(next.length, prev.shown + step) : Math.max(next.length, prev.shown - step);
  const shrinking = shown > next.length;
  return { items: shrinking ? [...next, ...prev.items.slice(next.length)] : next, shown };
}

/** Высота стопки при zoom = 1. */
export const stackHeight = (shown: number) => Math.ceil(Math.min(STACK_MAX, shown) / STACK_PER_LAYER) * STACK_LAYER_H;
