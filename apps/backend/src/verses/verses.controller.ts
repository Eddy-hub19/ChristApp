import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { VersesService } from './verses.service';
import { JwtAuthGuard } from '../auth/jwt.guard';

@Controller('verses')
@UseGuards(JwtAuthGuard)
export class VersesController {
  constructor(private versesService: VersesService) {}

  @Post('save')
  saveVerse(
    @Req() req,
    @Body()
    dto: {
      book: string;
      chapter: number;
      verse: number;
      text: string;
      translation: string;
    },
  ) {
    const userId = req.user.id;
    return this.versesService.saveVerse(
      userId,
      dto.book,
      dto.chapter,
      dto.verse,
      dto.text,
      dto.translation,
    );
  }

  @Get('saved')
  getUserSavedVerses(@Req() req) {
    const userId = req.user.id;
    return this.versesService.getUserSavedVerses(userId);
  }

  @Get('saved/book/:book')
  getSavedVersesByBook(@Req() req, @Param('book') book: string) {
    const userId = req.user.id;
    return this.versesService.getSavedVersesByBook(userId, book);
  }

  @Get('saved/check')
  checkVerseSaved(
    @Req() req,
    @Query()
    query: {
      book: string;
      chapter: string;
      verse: string;
      translation: string;
    },
  ) {
    const userId = req.user.id;
    return this.versesService.isVerseSaved(
      userId,
      query.book,
      parseInt(query.chapter),
      parseInt(query.verse),
      query.translation,
    );
  }

  @Get('highlights')
  getHighlights(@Req() req) {
    return this.versesService.getHighlights(req.user.id);
  }

  @Put('highlights')
  setHighlights(
    @Req() req,
    @Body()
    dto: {
      bookId: string;
      chapter: number;
      verses: number[];
      color: string | null;
    },
  ) {
    return this.versesService.setHighlights(
      req.user.id,
      String(dto.bookId ?? ''),
      Number(dto.chapter),
      Array.isArray(dto.verses) ? dto.verses.map(Number) : [],
      dto.color ?? null,
    );
  }

  @Get('notes')
  getNotes(@Req() req) {
    return this.versesService.getNotes(req.user.id);
  }

  @Post('notes')
  addNote(@Req() req, @Body() dto: { text?: string }) {
    return this.versesService.addNote(req.user.id, String(dto.text ?? ''));
  }

  @Delete('notes/:noteId')
  deleteNote(@Req() req, @Param('noteId') noteId: string) {
    return this.versesService.deleteNote(req.user.id, noteId);
  }

  @Get('user/:userId')
  getUserCollection(@Param('userId') userId: string) {
    return this.versesService.getPublicCollection(userId);
  }

  @Patch(':verseId/note')
  updateNote(
    @Req() req,
    @Param('verseId') verseId: string,
    @Body() dto: { note?: string | null },
  ) {
    return this.versesService.updateNote(req.user.id, verseId, dto.note ?? null);
  }

  @Delete(':verseId')
  deleteSavedVerse(@Req() req, @Param('verseId') verseId: string) {
    const userId = req.user.id;
    return this.versesService.deleteSavedVerse(userId, verseId);
  }
}
