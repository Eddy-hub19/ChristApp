import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { CommentaryService } from './commentary.service';

function makeService(rows: unknown[]) {
  const findMany = jest.fn().mockResolvedValue(rows);
  const service = new CommentaryService({
    lopukhinCommentary: { findMany },
  } as unknown as PrismaService);
  return { service, findMany };
}

describe('CommentaryService', () => {
  it('индекс главы: диапазоны без текста и признак введения', async () => {
    const { service, findMany } = makeService([
      { verseStart: 0, verseEnd: 0 },
      { verseStart: 1, verseEnd: 0 },
      { verseStart: 2, verseEnd: 5 },
    ]);
    await expect(service.getChapterIndex(43, 1)).resolves.toEqual({
      hasIntro: true,
      ranges: [
        [1, 1],
        [2, 5],
      ],
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ select: { verseStart: true, verseEnd: true } }),
    );
  });

  it('толкование стиха ищет и одиночные, и диапазоны, куда стих входит', async () => {
    const { service, findMany } = makeService([
      {
        verseStart: 2,
        verseEnd: 5,
        reference: 'Ин.1:2–5',
        quote: 'q',
        text: 'a\n\nb',
        sourceUrl: 'u',
      },
    ]);
    const result = await service.getVerseCommentary(43, 1, 3);
    expect(result.items[0]).toMatchObject({
      verseStart: 2,
      verseEnd: 5,
      paragraphs: ['a', 'b'],
    });
    expect(findMany.mock.calls[0][0].where.OR).toEqual([
      { verseStart: 3, verseEnd: 0 },
      { verseStart: { lte: 3 }, verseEnd: { gte: 3 } },
    ]);
  });

  it('стих 0 - введение к главе', async () => {
    const { service, findMany } = makeService([]);
    await service.getVerseCommentary(43, 1, 0);
    expect(findMany.mock.calls[0][0].where).toEqual({
      bookNumber: 43,
      chapter: 1,
      verseStart: 0,
    });
  });

  it('отклоняет неверные номера', async () => {
    const { service } = makeService([]);
    await expect(service.getChapterIndex(0, 1)).rejects.toThrow(BadRequestException);
    await expect(service.getChapterIndex(43, 999)).rejects.toThrow(BadRequestException);
    await expect(service.getVerseCommentary(43, 1, -1)).rejects.toThrow(BadRequestException);
  });
});
