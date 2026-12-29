/** Сравнение словарей: каких ключей нет или какие пустые в каждом языке относительно объединения всех. */
export type Dict = Record<string, unknown>;

export function flatten(dict: Dict, prefix = "", out: Map<string, unknown> = new Map()): Map<string, unknown> {
  for (const [k, v] of Object.entries(dict)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") flatten(v as Dict, key, out);
    else out.set(key, v);
  }
  return out;
}

export function coverage<L extends string>(dicts: Record<L, Dict>): { total: number; missing: Record<L, string[]> } {
  const flat = Object.entries(dicts).map(([l, d]) => [l as L, flatten(d as Dict)] as const);
  const all = [...new Set(flat.flatMap(([, m]) => [...m.keys()]))].sort();
  const missing = Object.fromEntries(flat.map(([l, m]) => [l, all.filter((k) => !m.has(k) || m.get(k) === "")])) as Record<L, string[]>;
  return { total: all.length, missing };
}
