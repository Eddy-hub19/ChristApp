import {
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt.guard';
import {
  CommentaryService,
  type CommentaryChapterIndex,
  type CommentaryItem,
} from './commentary.service';

/**
 * Толкования читаются по клику, поэтому список стихов (индекс главы) и сам текст - разные запросы.
 * Данные статичны: браузер может держать ответ сутки.
 */
@Controller('commentary')
@UseGuards(JwtAuthGuard)
export class CommentaryController {
  constructor(private readonly commentary: CommentaryService) {}

  /** GET /commentary/chapter/43/3 - у каких стихов главы есть толкование. */
  @Get('chapter/:book/:chapter')
  @Header('Cache-Control', 'private, max-age=86400')
  chapter(
    @Param('book', ParseIntPipe) book: number,
    @Param('chapter', ParseIntPipe) chapter: number,
  ): Promise<CommentaryChapterIndex> {
    return this.commentary.getChapterIndex(book, chapter);
  }

  /** GET /commentary/verse/43/3/16 - текст толкования (стих 0 - введение к главе). */
  @Get('verse/:book/:chapter/:verse')
  @Header('Cache-Control', 'private, max-age=86400')
  verse(
    @Param('book', ParseIntPipe) book: number,
    @Param('chapter', ParseIntPipe) chapter: number,
    @Param('verse', ParseIntPipe) verse: number,
  ): Promise<{ items: CommentaryItem[] }> {
    return this.commentary.getVerseCommentary(book, chapter, verse);
  }
}
