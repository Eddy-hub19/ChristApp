import type { PeopleLang, Person, PersonData, PersonText } from "./types";

/** Тексты грузятся отдельными чанками только для открытого персонажа: запросов к серверу приложения нет. */
export async function loadPerson(id: string, lang: PeopleLang): Promise<Person> {
  const [data, text] = await Promise.all([
    import(`./people/${id}/data.json`),
    import(`./people/${id}/${lang}.json`),
  ]);
  return { data: data.default as PersonData, text: text.default as PersonText };
}
