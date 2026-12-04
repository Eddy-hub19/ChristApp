import type { BookMeta } from './lopukhin.types';

type Row = readonly [
  slug: string,
  name: string,
  chapters: number,
  commentaryId: string,
];

const OLD_TESTAMENT: readonly Row[] = [
  ['Gen', 'Бытие', 50, '01'],
  ['Ex', 'Исход', 40, '02'],
  ['Lev', 'Левит', 27, '03'],
  ['Num', 'Числа', 36, '04'],
  ['Deut', 'Второзаконие', 34, '05'],
  ['Josh', 'Книга Иисуса Навина', 24, '06'],
  ['Judg', 'Книга Судей Израилевых', 21, '07'],
  ['Ruth', 'Руфь', 4, '08'],
  ['1Sam', '1-я Царств', 31, '09'],
  ['2Sam', '2-я Царств', 24, '10'],
  ['1Kg', '3-я Царств', 22, '11'],
  ['2Kg', '4-я Царств', 25, '12'],
  ['1Chr', '1-я Паралипоменон', 29, '13'],
  ['2Chr', '2-я Паралипоменон', 36, '14'],
  ['Ezr', 'Ездра', 10, '15'],
  ['Neh', 'Неемия', 13, '16'],
  ['Esth', 'Есфирь', 10, '20'],
  ['Job', 'Иов', 42, '21'],
  ['Ps', 'Псалтирь', 150, '22'],
  ['Prov', 'Притчи', 31, '23'],
  ['Eccl', 'Екклесиаст', 12, '24'],
  ['Song', 'Песня Песней', 8, '25'],
  ['Is', 'Исаия', 66, '28'],
  ['Jer', 'Иеремия', 52, '29'],
  ['Lam', 'Плач Иеремии', 5, '30'],
  ['Ezek', 'Иезекииль', 48, '33'],
  ['Dan', 'Даниил', 12, '34'],
  ['Hos', 'Осия', 14, '35'],
  ['Joel', 'Иоиль', 3, '36'],
  ['Am', 'Амос', 9, '37'],
  ['Obad', 'Авдий', 1, '38'],
  ['Jonah', 'Иона', 4, '39'],
  ['Mic', 'Михей', 7, '40'],
  ['Nah', 'Наум', 3, '41'],
  ['Hab', 'Аввакум', 3, '42'],
  ['Zeph', 'Софония', 3, '43'],
  ['Hag', 'Аггей', 2, '44'],
  ['Zech', 'Захария', 14, '45'],
  ['Mal', 'Малахия', 4, '46'],
];

const NEW_TESTAMENT: readonly Row[] = [
  ['Mt', 'От Матфея', 28, '51'],
  ['Mk', 'От Марка', 16, '52'],
  ['Lk', 'От Луки', 24, '53'],
  ['Jn', 'От Иоанна', 21, '54'],
  ['Act', 'Деяния', 28, '55'],
  ['Rom', 'К Римлянам', 16, '63'],
  ['1Cor', '1-е Коринфянам', 16, '64'],
  ['2Cor', '2-е Коринфянам', 13, '65'],
  ['Gal', 'К Галатам', 6, '66'],
  ['Eph', 'К Ефесянам', 6, '67'],
  ['Phil', 'К Филиппийцам', 4, '68'],
  ['Col', 'К Колоссянам', 4, '69'],
  ['1Tess', '1-е Фессалоникийцам', 5, '70'],
  ['2Tess', '2-е Фессалоникийцам', 3, '71'],
  ['1Tim', '1-е Тимофею', 6, '72'],
  ['2Tim', '2-е Тимофею', 4, '73'],
  ['Titus', 'К Титу', 3, '74'],
  ['Phlm', 'К Филимону', 1, '75'],
  ['Heb', 'К Евреям', 13, '76'],
  ['Jas', 'Иакова', 5, '56'],
  ['1Pet', '1-е Петра', 5, '57'],
  ['2Pet', '2-е Петра', 3, '58'],
  ['1Jn', '1-е Иоанна', 5, '59'],
  ['2Jn', '2-е Иоанна', 1, '60'],
  ['3Jn', '3-е Иоанна', 1, '61'],
  ['Jude', 'Иуды', 1, '62'],
  ['Rev', 'Откровение', 22, '77'],
];

/** 66 канонических книг: 39 Ветхого и 27 Нового Завета (порядок канона). */
export const LOPUKHIN_BOOKS: readonly BookMeta[] = [
  ...OLD_TESTAMENT.map(
    ([slug, name, chapters, commentaryId], i): BookMeta => ({
      slug,
      name,
      number: i + 1,
      chapters,
      testament: 'old',
      commentaryId,
    }),
  ),
  ...NEW_TESTAMENT.map(
    ([slug, name, chapters, commentaryId], i): BookMeta => ({
      slug,
      name,
      number: OLD_TESTAMENT.length + i + 1,
      chapters,
      testament: 'new',
      commentaryId,
    }),
  ),
];

export const LOPUKHIN_BOOKS_BY_SLUG: ReadonlyMap<string, BookMeta> = new Map(
  LOPUKHIN_BOOKS.map((b) => [b.slug, b]),
);

export function findLopukhinBook(slug: string): BookMeta | undefined {
  return LOPUKHIN_BOOKS_BY_SLUG.get(slug);
}
