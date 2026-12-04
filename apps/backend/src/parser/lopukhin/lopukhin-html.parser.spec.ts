import { findLopukhinBook } from './lopukhin-books.data';
import { DEFAULT_SELECTORS } from './lopukhin.config';
import { parseChapterHtml, parseVerseRange } from './lopukhin-html.parser';

const jn = findLopukhinBook('Jn')!;

const label = (ref: string) =>
  `<span class="bibText1"><span class="bg_data_title bg_bibrefs"><span class="bg_data_tooltip">подсказка</span><a href="#">${ref}</a></span>.</span>`;

const PAGE = `
<html><body>
<div class="menu"><p class="txt">меню - не толкование</p></div>
<div class="book">
  <p class="h6">1–18. Пролог.   – 19–28. Свидетельство.</p>
  <p class="txt">Вводное
     толкование <a href="#note7" id="note7_return"><sup>7</sup></a>к главе.</p>
  <p class="h5">${label('Ин.1:1')} <span class="quote synodal">В начале</span></p>
  <p class="txt">Про «начало».</p>
  <p class="h5"><span class="quote synodal">было Слово</span></p>
  <p class="txt">Про «Слово».</p>
  <p class="txt">Второй абзац
  к стиху 1.</p>
  <p class="h5">${label('Ин.1:2–5')} <span class="quote synodal">Оно было</span></p>
  <p class="txt">Общее толкование к ст. 2–5.</p>
  <p class="txt">Ст. 6–8. Текст, начинающийся с диапазона.</p>
  <p class="h2">Примечания</p>
  <div class="note"><a href="#note7_return"><sup>7</sup></a><p class="txt">Текст сноски - не должен попасть.</p></div>
</div></body></html>`;

describe('parseVerseRange', () => {
  it.each([
    ['Ин.1:1.', 1, null, 'Ин.1:1'],
    ['Ин.1:1-5', 1, 5, 'Ин.1:1-5'],
    ['Быт.1:29–30', 29, 30, 'Быт.1:29–30'],
    ['1Ин. 3 : 16', 16, null, '1Ин. 3 : 16'],
    ['Быт.1:31-2:3', 31, null, 'Быт.1:31-2:3'],
  ])('%s', (raw, start, end, reference) => {
    const r = parseVerseRange(raw);
    expect(r).toMatchObject({ start, end, reference });
  });

  it('не принимает текст без подписи стиха', () => {
    expect(parseVerseRange('В начале было Слово')).toBeNull();
  });
});

describe('parseChapterHtml', () => {
  const items = parseChapterHtml(PAGE, jn, 1, 'https://x/54/1', DEFAULT_SELECTORS);
  const byStart = (n: number) => items.find((i) => i.verseStart === n)!;

  it('выделяет вводное толкование главы со стихом 0', () => {
    const intro = byStart(0);
    expect(intro.reference).toBeNull();
    expect(intro.paragraphs).toEqual([
      '1–18. Пролог. – 19–28. Свидетельство.',
      'Вводное толкование к главе.',
    ]);
  });

  it('сохраняет диапазон стихов и подпись', () => {
    const range = byStart(2);
    expect(range.verseEnd).toBe(5);
    expect(range.reference).toBe('Ин.1:2–5');
    expect(range.quote).toBe('Оно было');
  });

  it('склеивает фразы одного стиха и держит абзацы по порядку', () => {
    const verse = byStart(1);
    expect(verse.verseEnd).toBeNull();
    expect(verse.quote).toBe('В начале было Слово');
    expect(verse.paragraphs).toEqual([
      'Про «начало».',
      'Про «Слово».',
      'Второй абзац к стиху 1.',
    ]);
    expect(verse.text).toBe(verse.paragraphs.join('\n\n'));
  });

  it('понимает абзац, который сам начинается с «Ст. 6–8.»', () => {
    const para = byStart(6);
    expect(para.verseEnd).toBe(8);
    expect(para.paragraphs).toEqual(['Текст, начинающийся с диапазона.']);
  });

  it('не берёт сноски, подсказки и текст вне контейнера книги', () => {
    const all = items.map((i) => i.text).join(' ');
    expect(all).not.toContain('сноски');
    expect(all).not.toContain('подсказка');
    expect(all).not.toContain('меню');
  });

  it('заполняет метаданные книги', () => {
    expect(items[0]).toMatchObject({
      bookSlug: 'Jn',
      bookNumber: 43,
      chapter: 1,
      sourceUrl: 'https://x/54/1',
    });
  });

  it('возвращает пустой список для страницы без контента', () => {
    expect(
      parseChapterHtml('<html></html>', jn, 1, 'u', DEFAULT_SELECTORS),
    ).toEqual([]);
  });
});
