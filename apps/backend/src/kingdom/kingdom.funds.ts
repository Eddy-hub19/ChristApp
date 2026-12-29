import { TERRITORIES } from './kingdom.config';

/**
 * Общий расчёт «рюкзак + склад» для стройки, улучшений и изготовления: сначала из своего рюкзака, остаток со склада.
 * Всё или ничего: нехватка даёт null, ничего не меняется. Комната однопоточна, поэтому «проверил и списал» атомарно.
 */
export type CostList = readonly (readonly [string, number])[];

export interface SpendPlan {
  /** Рюкзак после оплаты. */
  carry: string[];
  /** Сколько каждого кода снять со склада. */
  store: [string, number][];
}

export function planSpend(cost: CostList, carry: readonly string[], store: Readonly<Record<string, number>>): SpendPlan | null {
  const need = new Map<string, number>();
  for (const [code, n] of cost) need.set(code, (need.get(code) ?? 0) + n);
  const left = [...carry];
  const fromStore: [string, number][] = [];
  for (const [code, n] of need) {
    let rest = n;
    for (let i = left.length - 1; i >= 0 && rest > 0; i--) {
      if (left[i] !== code) continue;
      left.splice(i, 1);
      rest--;
    }
    if (rest <= 0) continue;
    if ((store[code] ?? 0) < rest) return null;
    fromStore.push([code, rest]);
  }
  return { carry: left, store: fromStore };
}

/** Есть ли с территории путь по мостам до домашнего острова. На морские острова склад «не дотягивается»: там только рюкзак. */
export function storeLinked(territory: number): boolean {
  let t = TERRITORIES[territory];
  if (!t) return true;
  while (t.bridge) t = TERRITORIES[t.bridge.from];
  return t.id === 0;
}
