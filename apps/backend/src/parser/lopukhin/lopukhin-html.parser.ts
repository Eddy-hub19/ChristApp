import { load, type Cheerio, type CheerioAPI } from 'cheerio';
import type { AnyNode } from 'domhandler';
import type {
  BookMeta,
  LopukhinSelectors,
  ParsedCommentary,
} from './lopukhin.types';

const REF_RE = /(\d+)\s*[:.]\s*(\d+)(?:\s*[-–—]\s*(?:(\d+)\s*[:.]\s*)?(\d+))?/;
/** Абзац, который сам начинается с диапазона: «Ст. 1–5. Текст…». */
const PARAGRAPH_RANGE_RE =
  /^\s*Ст\.\s*(\d+)(?:\s*[-–—]\s*(\d+))?\s*[.:—–-]\s*/;

export interface VerseRange {
  start: number;
  end: number | null;
  reference: string;
  /** Индекс в исходной строке, где закончилась подпись стиха. */
  endIndex: number;
}

export function normalizeSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/** «Ин.1:1», «Ин.1:1-5», «Быт.1:31-2:3» -> стих/диапазон. Для чужих форматов возвращает null. */
export function parseVerseRange(raw: string): VerseRange | null {
  const m = REF_RE.exec(raw);
  if (!m) return null;
  const chapter = Number(m[1]);
  const start = Number(m[2]);
  const endChapter = m[3] === undefined ? chapter : Number(m[3]);
  const endVerse = m[4] === undefined ? null : Number(m[4]);
  const sameChapterRange =
    endVerse !== null && endChapter === chapter && endVerse > start;
  const endIndex = m.index + m[0].length;
  return {
    start,
    end: sameChapterRange ? endVerse : null,
    reference: normalizeSpaces(raw.slice(0, endIndex)),
    endIndex,
  };
}

interface Draft {
  verseStart: number;
  verseEnd: number | null;
  reference: string | null;
  quotes: string[];
  paragraphs: string[];
}

function newDraft(
  verseStart: number,
  verseEnd: number | null,
  reference: string | null,
): Draft {
  return { verseStart, verseEnd, reference, quotes: [], paragraphs: [] };
}

function cleanedText(
  $: CheerioAPI,
  el: AnyNode,
  excluded: string[],
): string {
  const copy = $(el).clone();
  if (excluded.length) copy.find(excluded.join(',')).remove();
  return normalizeSpaces(copy.text());
}

function firstMatch(
  $: CheerioAPI,
  scope: Cheerio<AnyNode>,
  selectors: string[],
): Cheerio<AnyNode> | null {
  for (const selector of selectors) {
    const found = scope.find(selector).first();
    if (found.length) return found;
  }
  return null;
}

/**
 * Разбирает страницу одной главы в список толкований.
 * Первый элемент (verseStart = 0) - вводное толкование ко всей главе, если оно есть.
 * Толкование к диапазону («Ин.1:1-5») сохраняется одним блоком с verseEnd.
 */
export function parseChapterHtml(
  html: string,
  book: BookMeta,
  chapter: number,
  sourceUrl: string,
  selectors: LopukhinSelectors,
): ParsedCommentary[] {
  const $ = load(html);

  let root: Cheerio<AnyNode> | null = null;
  for (const candidate of selectors.contentRoots) {
    const found = $(candidate).first();
    if (found.length) {
      root = found;
      break;
    }
  }
  if (!root) return [];

  const blockSelector = [
    ...selectors.chapterOutline,
    ...selectors.verseHeading,
    ...selectors.paragraph,
  ].join(',');
  const isHeading = (el: AnyNode) =>
    selectors.verseHeading.some((s) => $(el).is(s));
  const isOutline = (el: AnyNode) =>
    selectors.chapterOutline.some((s) => $(el).is(s));

  const drafts = new Map<string, Draft>();
  const draftFor = (
    start: number,
    end: number | null,
    reference: string | null,
  ): Draft => {
    const key = `${start}-${end ?? 0}`;
    let draft = drafts.get(key);
    if (!draft) {
      draft = newDraft(start, end, reference);
      drafts.set(key, draft);
    }
    return draft;
  };

  let current = draftFor(0, null, null);

  root
    .find(blockSelector)
    .toArray()
    .filter((el) => $(el).closest(selectors.footnoteBlocks.join(',')).length === 0)
    .forEach((el) => {
      if (isHeading(el)) {
        const heading = $(el);
        const labelEl = firstMatch($, heading, selectors.verseLabel);
        const fullText = cleanedText($, el, selectors.excluded);
        const range =
          parseVerseRange(
            labelEl ? cleanedText($, labelEl.get(0)!, selectors.excluded) : '',
          ) ??
          parseVerseRange(fullText.slice(0, 40));

        const quoteNodes = selectors.verseQuote.flatMap((s) =>
          heading.find(s).toArray(),
        );
        let quote = normalizeSpaces(
          quoteNodes.map((n) => cleanedText($, n, selectors.excluded)).join(' '),
        );
        if (!quote && range) {
          // Вёрстка без отдельной цитаты: текст стиха идёт сразу после подписи.
          const rest = fullText.slice(range.endIndex).replace(/^[\s.:—–-]+/, '');
          quote = normalizeSpaces(rest);
        }

        if (range) {
          current = draftFor(range.start, range.end, range.reference);
        }
        // Заголовок без подписи - продолжение цитаты того же стиха («сотворил Бог»).
        // Фраза, уже входящая в цитату («да будет» внутри «да будет свет»), второй раз не добавляется.
        if (quote && !current.quotes.join(' ').includes(quote)) {
          current.quotes.push(quote);
        }
        return;
      }

      const text = cleanedText($, el, selectors.excluded);
      if (!text) return;

      if (isOutline(el)) {
        drafts.get('0-0')?.paragraphs.push(text);
        return;
      }

      const rangeInParagraph = PARAGRAPH_RANGE_RE.exec(text);
      if (rangeInParagraph) {
        const start = Number(rangeInParagraph[1]);
        const endRaw =
          rangeInParagraph[2] === undefined ? null : Number(rangeInParagraph[2]);
        const end = endRaw !== null && endRaw > start ? endRaw : null;
        const label = normalizeSpaces(rangeInParagraph[0]).replace(/[.:—–-]$/, '');
        current = draftFor(start, end, label);
        const rest = text.slice(rangeInParagraph[0].length).trim();
        if (rest) current.paragraphs.push(rest);
        return;
      }

      current.paragraphs.push(text);
    });

  return Array.from(drafts.values())
    .filter((d) => d.paragraphs.length > 0)
    .map((d) => ({
      bookSlug: book.slug,
      bookName: book.name,
      bookNumber: book.number,
      chapter,
      verseStart: d.verseStart,
      verseEnd: d.verseEnd,
      reference: d.reference,
      quote: d.quotes.length ? normalizeSpaces(d.quotes.join(' ')) : null,
      paragraphs: d.paragraphs,
      text: d.paragraphs.join('\n\n'),
      sourceUrl,
    }));
}
