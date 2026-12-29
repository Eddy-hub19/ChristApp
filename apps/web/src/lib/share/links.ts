/**
 * Единственное место, где собираются ссылки для «Поделиться». Модуль без серверных зависимостей: им пользуются и кнопки
 * на клиенте, и metadata. Пути без локали, её добавляет `shareUrl`.
 */
/** `tr` - перевод отправителя: получатель увидит в карточке и в читалке тот же текст. */
const translationQuery = (tr?: string) => (tr ? `&tr=${tr}` : "");

export const sharePaths = {
  chapter: (book: string, chapter: number, tr?: string) => `/bible/${book}?chapter=${chapter}${translationQuery(tr)}`,
  verse: (book: string, chapter: number, from: number, to?: number, tr?: string) =>
    `/bible/${book}?chapter=${chapter}&verse=${from}${to && to > from ? `-${to}` : ""}${translationQuery(tr)}`,
  randomChapter: (book: string, chapter: number, tr?: string) => `/bible/${book}?chapter=${chapter}&share=random${translationQuery(tr)}`,
  person: (id: string) => `/bible/people/${id}`,
  personResult: (id: string, score: number) => `/bible/people/${id}?score=${score}`,
  movie: (id: number) => `/movie/${id}`,
} as const;

export function shareUrl(origin: string, locale: string, path: string): string {
  return `${origin.replace(/\/+$/, "")}/${locale}${path === "/" ? "" : path}`;
}
