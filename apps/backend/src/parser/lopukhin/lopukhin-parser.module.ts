import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { PrismaModule } from '../../prisma/prisma.module';
import { LopukhinParserController } from './lopukhin-parser.controller';
import { LopukhinParserService } from './lopukhin-parser.service';

/**
 * Парсер «Толковой Библии» А. П. Лопухина с azbyka.ru.
 * Работает и без БД (результаты в JSON): PrismaService в сервисе подключается опционально.
 */
@Module({
  imports: [HttpModule, PrismaModule],
  providers: [LopukhinParserService],
  controllers: [LopukhinParserController],
  exports: [LopukhinParserService],
})
export class LopukhinParserModule {}
