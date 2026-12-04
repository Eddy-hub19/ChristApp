/**
 * Загрузка «Толковой Библии» А. П. Лопухина с azbyka.ru: JSON-чекпоинты + (опционально) PostgreSQL.
 * Запускается напрямую, без HTTP и админского токена. Повторный запуск продолжает с места остановки.
 *
 *   npm run lopukhin:import -- --books=Jn --db        # одна книга, в БД
 *   npm run lopukhin:import -- --db                   # все 66 книг, в БД
 *   npm run lopukhin:import -- --books=Jn,Mt          # только JSON в data/lopukhin/
 *
 * Флаги: --books=Slug,Slug  --db  --delay=1000 (мс между запросами, не меньше 250)
 * Ctrl+C - мягкая остановка, готовые главы сохраняются.
 */
import '../src/load-env';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { LopukhinParserModule } from '../src/parser/lopukhin/lopukhin-parser.module';
import { LopukhinParserService } from '../src/parser/lopukhin/lopukhin-parser.service';

@Module({ imports: [LopukhinParserModule] })
class ImportModule {}

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
}

async function main() {
  const app = await NestFactory.createApplicationContext(ImportModule, {
    logger: ['error', 'warn', 'log'],
  });
  const parser = app.get(LopukhinParserService);

  const books = arg('books')?.split(',').map((s) => s.trim()).filter(Boolean);
  const delay = arg('delay');
  parser.startParsing({
    books,
    saveToDb: process.argv.includes('--db'),
    delayMs: delay ? Number(delay) : undefined,
  });

  process.once('SIGINT', () => {
    console.log('\nОстанавливаю...');
    parser.stopParsing();
  });

  for (;;) {
    await new Promise((r) => setTimeout(r, 2000));
    const s = parser.getStatus();
    console.log(
      `[${s.state}] ${s.currentBook ?? '-'} ${s.currentChapter ?? ''} | ${s.processedChapters}/${s.totalChapters} (${s.progressPercent}%) | блоков ${s.itemsCount} | в БД ${s.savedToDb} | ошибок ${s.errors.length}`,
    );
    if (s.state !== 'running') {
      for (const e of s.errors.slice(0, 20)) {
        console.log(`  ! ${e.bookSlug} ${e.chapter}: ${e.message}`);
      }
      console.log(`Файлы: ${s.outputDir}`);
      break;
    }
  }
  await app.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
