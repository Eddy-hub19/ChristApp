import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class VersesService {
  constructor(private prisma: PrismaService) {}

  // Зберегти вірш
  async saveVerse(
    userId: string,
    book: string,
    chapter: number,
    verse: number,
    text: string,
    translation: string,
  ) {
    try {
      return await this.prisma.savedVerse.create({
        data: {
          userId,
          book,
          chapter,
          verse,
          text,
          translation,
        },
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new ConflictException('Этот стих уже сохранён');
      }
      throw error;
    }
  }

  // Отримати всі збережені вірші користувача
  async getUserSavedVerses(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) throw new NotFoundException('Пользователь не найден');

    return this.prisma.savedVerse.findMany({
      where: { userId },
      orderBy: { savedAt: 'desc' },
    });
  }

  // Отримати збережені вірші за книгою
  async getSavedVersesByBook(userId: string, book: string) {
    return this.prisma.savedVerse.findMany({
      where: { userId, book },
      orderBy: [{ chapter: 'asc' }, { verse: 'asc' }],
    });
  }

  // Видалити збережений вірш
  async deleteSavedVerse(userId: string, verseId: string) {
    const verse = await this.prisma.savedVerse.findUnique({
      where: { id: verseId },
    });

    if (!verse) throw new NotFoundException('Стих не найден');

    if (verse.userId !== userId) {
      throw new NotFoundException('Этот стих не принадлежит пользователю');
    }

    return this.prisma.savedVerse.delete({
      where: { id: verseId },
    });
  }

  // Перевірити, чи є вірш у збережених
  async isVerseSaved(
    userId: string,
    book: string,
    chapter: number,
    verse: number,
    translation: string,
  ) {
    const savedVerse = await this.prisma.savedVerse.findUnique({
      where: {
        userId_book_chapter_verse_translation: {
          userId,
          book,
          chapter,
          verse,
          translation,
        },
      },
    });

    return !!savedVerse;
  }

  // Заметка к сохранённому стиху (пустая строка - удалить заметку)
  async updateNote(userId: string, verseId: string, note: string | null) {
    const verse = await this.prisma.savedVerse.findUnique({
      where: { id: verseId },
    });
    if (!verse || verse.userId !== userId) {
      throw new NotFoundException('Стих не найден');
    }
    const clean = (note ?? '').trim().slice(0, 2000);
    return this.prisma.savedVerse.update({
      where: { id: verseId },
      data: { note: clean || null },
    });
  }

  // Вся подсветка пользователя (лёгкие строки: книга, глава, стих, цвет)
  async getHighlights(userId: string) {
    return this.prisma.verseHighlight.findMany({
      where: { userId },
      select: { bookId: true, chapter: true, verse: true, color: true },
    });
  }

  // Задать цвет (или снять, если color = null) сразу для нескольких стихов одной главы
  async setHighlights(
    userId: string,
    bookId: string,
    chapter: number,
    verses: number[],
    color: string | null,
  ) {
    if (!/^[A-Z0-9]{3}$/.test(bookId)) {
      throw new BadRequestException('Неверный код книги');
    }
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 200) {
      throw new BadRequestException('Неверная глава');
    }
    const unique = Array.from(new Set(verses)).filter(
      (v) => Number.isInteger(v) && v >= 1 && v <= 200,
    );
    if (unique.length === 0 || unique.length > 200) {
      throw new BadRequestException('Неверный список стихов');
    }
    if (color !== null && !/^#[0-9A-Fa-f]{6}$/.test(color)) {
      throw new BadRequestException('Неверный цвет');
    }

    if (color === null) {
      await this.prisma.verseHighlight.deleteMany({
        where: { userId, bookId, chapter, verse: { in: unique } },
      });
    } else {
      const value = color.toLowerCase();
      await this.prisma.$transaction(
        unique.map((verse) =>
          this.prisma.verseHighlight.upsert({
            where: {
              userId_bookId_chapter_verse: { userId, bookId, chapter, verse },
            },
            create: { userId, bookId, chapter, verse, color: value },
            update: { color: value },
          }),
        ),
      );
    }
    return { ok: true };
  }
}
