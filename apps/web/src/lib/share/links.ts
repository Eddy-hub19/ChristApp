/**
 * Единственное место, где собираются ссылки для «Поделиться». Модуль без серверных зависимостей: им пользуются и кнопки
 * на клиенте, и metadata. Пути без локали, её добавляет `shareUrl`.
 */
export const sharePaths = {
  chapter: (book: string, chapter: number) => `/bible/${book}?chapter=${chapter}`,
  verse: (book: string, chapter: number, from: number, to?: number) =>
    `/bible/${book}?chapter=${chapter}&verse=${from}${to && to > from ? `-${to}` : ""}`,
  randomChapter: (book: string, chapter: number) => `/bible/${book}?chapter=${chapter}&share=random`,
  person: (id: string) => `/bible/people/${id}`,
  personResult: (id: string, score: number) => `/bible/people/${id}?score=${score}`,
  movie: (id: number) => `/movie/${id}`,
} as const;

export function shareUrl(origin: string, locale: string, path: string): string {
  return `${origin.replace(/\/+$/, "")}/${locale}${path === "/" ? "" : path}`;
}
