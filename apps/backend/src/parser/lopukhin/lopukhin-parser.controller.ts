import { RequirePermission } from 'src/admin/access/require-permission.decorator';
import { AdminAuditInterceptor } from 'src/admin/admin-audit.interceptor';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AdminGuard } from '../../admin/admin.guard';
import { JwtAuthGuard } from '../../auth/jwt.guard';
import { LopukhinParserService } from './lopukhin-parser.service';
import type {
  ParseSummary,
  SingleChapterResult,
  StartParsingOptions,
} from './lopukhin.types';

/** Запуск парсера создаёт нагрузку на внешний сайт, поэтому доступ только администраторам. */
@Controller('parser/lopukhin')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
@RequirePermission('content.manage')
export class LopukhinParserController {
  constructor(private readonly parser: LopukhinParserService) {}

  /** GET /parser/lopukhin/test?book=Jn&chapter=1 */
  @Get('test')
  test(
    @Query('book') book?: string,
    @Query('chapter') chapter?: string,
  ): Promise<SingleChapterResult> {
    if (!book) throw new BadRequestException('Укажите ?book=<слаг>, например Jn');
    const chapterNumber = Number(chapter ?? '1');
    return this.parser.parseSingleChapter(book, chapterNumber);
  }

  /** POST /parser/lopukhin/start  { books?, saveToDb?, delayMs? } */
  @Post('start')
  @HttpCode(202)
  start(@Body() body?: Record<string, unknown>): ParseSummary {
    return this.parser.startParsing(this.parseStartBody(body ?? {}));
  }

  @Get('status')
  status(): ParseSummary {
    return this.parser.getStatus();
  }

  @Post('stop')
  @HttpCode(200)
  stop(): ParseSummary {
    return this.parser.stopParsing();
  }

  private parseStartBody(body: Record<string, unknown>): StartParsingOptions {
    const result: StartParsingOptions = {};

    if (body.books !== undefined) {
      if (
        !Array.isArray(body.books) ||
        !body.books.every((b): b is string => typeof b === 'string')
      ) {
        throw new BadRequestException('books должен быть массивом строк');
      }
      result.books = body.books;
    }
    if (body.saveToDb !== undefined) {
      if (typeof body.saveToDb !== 'boolean') {
        throw new BadRequestException('saveToDb должен быть boolean');
      }
      result.saveToDb = body.saveToDb;
    }
    if (body.delayMs !== undefined) {
      if (typeof body.delayMs !== 'number' || !Number.isFinite(body.delayMs)) {
        throw new BadRequestException('delayMs должен быть числом');
      }
      result.delayMs = body.delayMs;
    }
    return result;
  }
}
