import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CommentaryChapterIndex {
  /** Есть вводное толкование ко всей главе. */
  hasIntro: boolean;
  /** Диапазоны стихов [с, по], у которых есть толкование (без текста - для пометок). */
  ranges: Array<[number, number]>;
}

export interface CommentaryItem {
  verseStart: number;
  verseEnd: number | null;
  reference: string | null;
  quote: string | null;
  paragraphs: string[];
  sourceUrl: string;
}

const MAX_BOOK = 66;
const MAX_CHAPTER = 150;
const MAX_VERSE = 176;

export function assertRef(book: number, chapter: number, verse?: number): void {
  const bad = (n: number, max: number, min = 1) =>
    !Number.isInteger(n) || n < min || n > max;
  if (bad(book, MAX_BOOK)) throw new BadRequestException('Неверная книга');
  if (bad(chapter, MAX_CHAPTER)) throw new BadRequestException('Неверная глава');
  if (verse !== undefined && bad(verse, MAX_VERSE, 0)) {
    throw new BadRequestException('Неверный стих');
  }
}

@Injectable()
export class CommentaryService {
  constructor(private readonly prisma: PrismaService) {}

  /** Лёгкий индекс главы: только номера стихов, без текста толкований. */
  async getChapterIndex(
    bookNumber: number,
    chapter: number,
  ): Promise<CommentaryChapterIndex> {
    assertRef(bookNumber, chapter);
    const rows = await this.prisma.lopukhinCommentary.findMany({
      where: { bookNumber, chapter },
      select: { verseStart: true, verseEnd: true },
      orderBy: { verseStart: 'asc' },
    });
    return {
      hasIntro: rows.some((r) => r.verseStart === 0),
      ranges: rows
        .filter((r) => r.verseStart > 0)
        .map((r): [number, number] => [
          r.verseStart,
          r.verseEnd > r.verseStart ? r.verseEnd : r.verseStart,
        ]),
    };
  }

  /** Толкование, относящееся к стиху (одиночное или диапазон, куда он входит). verse = 0 - введение к главе. */
  async getVerseCommentary(
    bookNumber: number,
    chapter: number,
    verse: number,
  ): Promise<{ items: CommentaryItem[] }> {
    assertRef(bookNumber, chapter, verse);
    const rows = await this.prisma.lopukhinCommentary.findMany({
      where:
        verse === 0
          ? { bookNumber, chapter, verseStart: 0 }
          : {
              bookNumber,
              chapter,
              OR: [
                { verseStart: verse, verseEnd: 0 },
                { verseStart: { lte: verse }, verseEnd: { gte: verse } },
              ],
            },
      orderBy: [{ verseStart: 'asc' }, { verseEnd: 'asc' }],
    });
    return {
      items: rows.map((r) => ({
        verseStart: r.verseStart,
        verseEnd: r.verseEnd > 0 ? r.verseEnd : null,
        reference: r.reference,
        quote: r.quote,
        paragraphs: r.text.split('\n\n'),
        sourceUrl: r.sourceUrl,
      })),
    };
  }
}
