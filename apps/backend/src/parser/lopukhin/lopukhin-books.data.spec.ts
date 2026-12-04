import { LOPUKHIN_BOOKS, findLopukhinBook } from './lopukhin-books.data';

describe('LOPUKHIN_BOOKS', () => {
  it('содержит 66 книг: 39 Ветхого и 27 Нового Завета', () => {
    expect(LOPUKHIN_BOOKS).toHaveLength(66);
    expect(LOPUKHIN_BOOKS.filter((b) => b.testament === 'old')).toHaveLength(39);
    expect(LOPUKHIN_BOOKS.filter((b) => b.testament === 'new')).toHaveLength(27);
  });

  it('нумерует книги 1-66 подряд, слаги и номера страниц уникальны', () => {
    expect(LOPUKHIN_BOOKS.map((b) => b.number)).toEqual(
      Array.from({ length: 66 }, (_, i) => i + 1),
    );
    expect(new Set(LOPUKHIN_BOOKS.map((b) => b.slug)).size).toBe(66);
    expect(new Set(LOPUKHIN_BOOKS.map((b) => b.commentaryId)).size).toBe(66);
  });

  it('в сумме даёт 1189 глав (929 + 260)', () => {
    const sum = (t: 'old' | 'new') =>
      LOPUKHIN_BOOKS.filter((b) => b.testament === t).reduce(
        (n, b) => n + b.chapters,
        0,
      );
    expect(sum('old')).toBe(929);
    expect(sum('new')).toBe(260);
  });

  it('использует слаги azbyka.ru из задания', () => {
    expect(LOPUKHIN_BOOKS.map((b) => b.slug)).toEqual([
      'Gen', 'Ex', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1Sam', '2Sam',
      '1Kg', '2Kg', '1Chr', '2Chr', 'Ezr', 'Neh', 'Esth', 'Job', 'Ps', 'Prov',
      'Eccl', 'Song', 'Is', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Am',
      'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal', 'Mt',
      'Mk', 'Lk', 'Jn', 'Act', 'Rom', '1Cor', '2Cor', 'Gal', 'Eph', 'Phil',
      'Col', '1Tess', '2Tess', '1Tim', '2Tim', 'Titus', 'Phlm', 'Heb', 'Jas',
      '1Pet', '2Pet', '1Jn', '2Jn', '3Jn', 'Jude', 'Rev',
    ]);
  });

  it('связывает Ин с толкованием №54, Быт - №01', () => {
    expect(findLopukhinBook('Jn')?.commentaryId).toBe('54');
    expect(findLopukhinBook('Gen')?.commentaryId).toBe('01');
    expect(findLopukhinBook('Nope')).toBeUndefined();
  });
});
