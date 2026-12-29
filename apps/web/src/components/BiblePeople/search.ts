import { foldText } from "@/lib/bibleBooks";
import type { CatalogEntry, Testament } from "@/content/biblePeople/types";

export type PeopleFilter = "all" | Testament;

/** Поиск по имени на любом из трёх языков; ё/е, і/и и регистр не различаются. */
export function filterPeople(people: CatalogEntry[], query: string, filter: PeopleFilter): CatalogEntry[] {
  const q = foldText(query.trim());
  return people.filter(
    (p) => (filter === "all" || p.testament === filter) && (!q || Object.values(p.name).some((n) => foldText(n).includes(q))),
  );
}
