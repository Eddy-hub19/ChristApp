import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import axios, { type AxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';
import { LOPUKHIN_BOOKS, findLopukhinBook } from './lopukhin-books.data';
import { parseChapterHtml } from './lopukhin-html.parser';
import { LOPUKHIN_PARSER_OPTIONS, buildDefaultOptions } from './lopukhin.config';
import type {
  BookMeta,
  ChapterFile,
  LopukhinParserOptions,
  ParseErrorInfo,
  ParsedCommentary,
  ParseSummary,
  SingleChapterResult,
  StartParsingOptions,
} from './lopukhin.types';

const DB_BATCH_SIZE = 500;
const MAX_STORED_ERRORS = 200;
const MAX_RETRY_AFTER_MS = 60_000;

class ParsingAbortedError extends Error {
  constructor() {
    super('Parsing aborted');
  }
}

class NonRetryableHttpError extends Error {}

type RunOptions = Required<StartParsingOptions>;

@Injectable()
export class LopukhinParserService {
  private readonly logger = new Logger(LopukhinParserService.name);
  private readonly options: LopukhinParserOptions;

  private state: ParseSummary['state'] = 'idle';
  private abortController: AbortController | null = null;
  private stopRequested = false;
  private summary: ParseSummary;

  constructor(
    private readonly http: HttpService,
    @Optional() private readonly prisma?: PrismaService,
    @Optional()
    @Inject(LOPUKHIN_PARSER_OPTIONS)
    overrides?: Partial<LopukhinParserOptions>,
  ) {
    this.options = { ...buildDefaultOptions(), ...overrides };
    this.summary = this.emptySummary();
  }

  // ===== Публичный API =====

  getStatus(): ParseSummary {
    return { ...this.summary, errors: [...this.summary.errors] };
  }

  /** Запускает полный прогон в фоне и сразу возвращает статус. */
  startParsing(input: StartParsingOptions = {}): ParseSummary {
    if (this.state === 'running') {
      throw new ConflictException('Парсинг уже запущен');
    }
    const options = this.resolveRunOptions(input);
    if (options.saveToDb && !this.prisma) {
      throw new BadRequestException(
        'saveToDb: PrismaService недоступен в этом приложении',
      );
    }
    const books = options.books.map((slug) => this.requireBook(slug));

    this.stopRequested = false;
    this.abortController = new AbortController();
    this.summary = {
      ...this.emptySummary(),
      state: 'running',
      totalChapters: books.reduce((n, b) => n + b.chapters, 0),
      options,
      startedAt: new Date().toISOString(),
    };
    this.state = 'running';

    void this.run(books, options, this.abortController.signal);
    return this.getStatus();
  }

  /** Мягкая остановка: текущий запрос прерывается, готовые главы остаются в чекпоинте. */
  stopParsing(): ParseSummary {
    if (this.state === 'running') {
      this.logger.warn('Остановка парсинга по запросу');
      this.stopRequested = true;
      this.abortController?.abort();
    }
    return this.getStatus();
  }

  /** Парсит одну главу без записи на диск - для быстрой проверки селекторов. */
  async parseSingleChapter(
    slug: string,
    chapter: number,
  ): Promise<SingleChapterResult> {
    const book = this.requireBook(slug);
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
      throw new BadRequestException(
        `Глава должна быть от 1 до ${book.chapters} для ${book.slug}`,
      );
    }
    const url = this.chapterUrl(book, chapter);
    const html = await this.fetchHtml(url);
    const items = html
      ? parseChapterHtml(html, book, chapter, url, this.options.selectors)
      : [];
    return {
      book: book.slug,
      chapter,
      url,
      itemsCount: items.length,
      versesCount: items.filter((i) => i.verseStart > 0).length,
      items,
    };
  }

  /** Сохраняет толкования в PostgreSQL. Без PrismaService ничего не делает. */
  async saveToPrisma(items: ParsedCommentary[]): Promise<number> {
    if (!this.prisma) {
      this.logger.warn('PrismaService недоступен - сохранение в БД пропущено');
      return 0;
    }
    let created = 0;
    for (let i = 0; i < items.length; i += DB_BATCH_SIZE) {
      const batch = items.slice(i, i + DB_BATCH_SIZE).map((item) => ({
        bookSlug: item.bookSlug,
        bookName: item.bookName,
        bookNumber: item.bookNumber,
        chapter: item.chapter,
        verseStart: item.verseStart,
        verseEnd: item.verseEnd ?? 0,
        reference: item.reference,
        quote: item.quote,
        text: item.text,
        sourceUrl: item.sourceUrl,
      }));
      const result = await this.prisma.lopukhinCommentary.createMany({
        data: batch,
        skipDuplicates: true,
      });
      created += result.count;
    }
    return created;
  }

  // ===== Фоновый прогон =====

  private async run(
    books: BookMeta[],
    options: RunOptions,
    signal: AbortSignal,
  ): Promise<void> {
    this.logger.log(
      `Старт: книг ${books.length}, глав ${this.summary.totalChapters}, пауза ${options.delayMs} мс, БД: ${options.saveToDb}`,
    );
    try {
      await mkdir(this.options.outputDir, { recursive: true });
      for (const book of books) {
        if (signal.aborted) break;
        const complete = await this.runBook(book, options, signal);
        if (complete) await this.writeBookFile(book);
      }
      if (!signal.aborted) await this.writeIndexFile();
      this.finish(signal.aborted ? 'stopped' : 'completed');
    } catch (error) {
      if (error instanceof ParsingAbortedError || signal.aborted) {
        this.finish('stopped');
        return;
      }
      this.logger.error(
        `Парсинг остановлен из-за ошибки: ${this.errorMessage(error)}`,
      );
      this.finish('error');
    }
  }

  /** @returns true, если по всем главам книги есть файлы чекпоинта. */
  private async runBook(
    book: BookMeta,
    options: RunOptions,
    signal: AbortSignal,
  ): Promise<boolean> {
    let complete = true;
    for (let chapter = 1; chapter <= book.chapters; chapter++) {
      if (signal.aborted) return false;
      this.summary.currentBook = book.slug;
      this.summary.currentChapter = chapter;

      const saved = await this.readChapterFile(book, chapter);
      if (saved) {
        this.summary.resumedChapters++;
        this.summary.itemsCount += saved.items.length;
        await this.persistToDb(saved.items, options);
        this.markProcessed();
        continue;
      }

      try {
        const url = this.chapterUrl(book, chapter);
        const html = await this.fetchHtml(url, signal);
        const items = html
          ? parseChapterHtml(html, book, chapter, url, this.options.selectors)
          : [];
        await this.writeChapterFile({
          bookSlug: book.slug,
          chapter,
          notFound: html === null,
          fetchedAt: new Date().toISOString(),
          items,
        });
        this.summary.itemsCount += items.length;
        if (html !== null && items.length === 0) {
          this.recordError(
            book,
            chapter,
            'Страница загружена, но толкования не найдены (проверьте селекторы)',
          );
        }
        await this.persistToDb(items, options);
        this.logger.log(
          `${book.slug} ${chapter}/${book.chapters}: ${items.length} блоков`,
        );
      } catch (error) {
        if (error instanceof ParsingAbortedError || signal.aborted) return false;
        complete = false;
        this.recordError(book, chapter, this.errorMessage(error));
      }
      this.markProcessed();
      if (!(await this.sleep(options.delayMs, signal))) return false;
    }
    return complete;
  }

  private async persistToDb(
    items: ParsedCommentary[],
    options: RunOptions,
  ): Promise<void> {
    if (!options.saveToDb || items.length === 0) return;
    try {
      this.summary.savedToDb += await this.saveToPrisma(items);
    } catch (error) {
      const first = items[0];
      this.recordError(
        findLopukhinBook(first.bookSlug) ?? LOPUKHIN_BOOKS[0],
        first.chapter,
        `БД: ${this.errorMessage(error)}`,
      );
    }
  }

  // ===== HTTP: заголовки, retry, rate limit =====

  /** @returns HTML страницы или null, если её нет на сайте (404). */
  private async fetchHtml(
    url: string,
    signal?: AbortSignal,
  ): Promise<string | null> {
    const { maxRetries, retryBaseDelayMs } = this.options;
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      if (signal?.aborted) throw new ParsingAbortedError();
      let retryAfterMs: number | null = null;
      try {
        const response = await firstValueFrom(
          this.http.get<string>(url, {
            headers: {
              'User-Agent': this.options.userAgent,
              'Accept-Language': this.options.acceptLanguage,
              Accept: 'text/html,application/xhtml+xml',
              Referer: this.options.referer,
            },
            timeout: this.options.requestTimeoutMs,
            responseType: 'text',
            maxRedirects: 5,
            signal,
            validateStatus: () => true,
          }),
        );
        const status = response.status;
        if (status === 404) return null;
        if (status >= 200 && status < 300) return String(response.data);
        if (status === 429 || status >= 500) {
          retryAfterMs = this.parseRetryAfter(response.headers?.['retry-after']);
          lastError = new Error(`HTTP ${status}`);
        } else {
          throw new NonRetryableHttpError(`HTTP ${status} для ${url}`);
        }
      } catch (error) {
        if (error instanceof NonRetryableHttpError) throw error;
        if (signal?.aborted || axios.isCancel(error)) {
          throw new ParsingAbortedError();
        }
        lastError = error; // сетевые ошибки и таймауты - повторяем
      }

      if (attempt < maxRetries) {
        const backoff = retryBaseDelayMs * 2 ** (attempt - 1);
        const jitter = Math.floor(Math.random() * 250);
        const wait = Math.max(backoff + jitter, retryAfterMs ?? 0);
        this.logger.warn(
          `Попытка ${attempt}/${maxRetries} не удалась (${this.errorMessage(lastError)}), повтор через ${wait} мс`,
        );
        if (!(await this.sleep(wait, signal))) throw new ParsingAbortedError();
      }
    }
    throw new Error(
      `Не удалось загрузить ${url} за ${maxRetries} попыток: ${this.errorMessage(lastError)}`,
    );
  }

  private parseRetryAfter(header: unknown): number | null {
    const seconds = Number(Array.isArray(header) ? header[0] : header);
    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }

  /** @returns false, если ожидание прервано остановкой. */
  private sleep(ms: number, signal?: AbortSignal): Promise<boolean> {
    return new Promise((resolve) => {
      if (signal?.aborted) return resolve(false);
      const onAbort = () => {
        clearTimeout(timer);
        resolve(false);
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve(true);
      }, ms);
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }

  // ===== Чекпоинты и файлы =====

  private chapterUrl(book: BookMeta, chapter: number): string {
    return `${this.options.baseUrl}${book.commentaryId}/${chapter}`;
  }

  private bookDir(book: BookMeta): string {
    return join(this.options.outputDir, book.slug);
  }

  private chapterPath(book: BookMeta, chapter: number): string {
    return join(this.bookDir(book), `${chapter}.json`);
  }

  private async readChapterFile(
    book: BookMeta,
    chapter: number,
  ): Promise<ChapterFile | null> {
    try {
      const raw = await readFile(this.chapterPath(book, chapter), 'utf8');
      const parsed = JSON.parse(raw) as ChapterFile;
      return Array.isArray(parsed.items) ? parsed : null;
    } catch {
      return null; // нет файла или он повреждён - главу перекачаем
    }
  }

  /** Атомарная запись: сначала временный файл, потом rename - прерывание не оставит битый JSON. */
  private async writeJsonAtomic(path: string, data: unknown): Promise<void> {
    const tmp = `${path}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
    await rename(tmp, path);
  }

  private async writeChapterFile(file: ChapterFile): Promise<void> {
    const book = this.requireBook(file.bookSlug);
    await mkdir(this.bookDir(book), { recursive: true });
    await this.writeJsonAtomic(this.chapterPath(book, file.chapter), file);
  }

  /** Склеивает чекпоинты глав в один файл книги: <outputDir>/<slug>.json. */
  private async writeBookFile(book: BookMeta): Promise<void> {
    const items: ParsedCommentary[] = [];
    for (let chapter = 1; chapter <= book.chapters; chapter++) {
      const file = await this.readChapterFile(book, chapter);
      if (file) items.push(...file.items);
    }
    await this.writeJsonAtomic(join(this.options.outputDir, `${book.slug}.json`), {
      book: {
        slug: book.slug,
        name: book.name,
        number: book.number,
        chapters: book.chapters,
      },
      generatedAt: new Date().toISOString(),
      itemsCount: items.length,
      items,
    });
  }

  private async writeIndexFile(): Promise<void> {
    const books: Array<{ slug: string; chapters: number; items: number }> = [];
    for (const book of LOPUKHIN_BOOKS) {
      let items = 0;
      let present = 0;
      for (let chapter = 1; chapter <= book.chapters; chapter++) {
        const file = await this.readChapterFile(book, chapter);
        if (file) {
          present++;
          items += file.items.length;
        }
      }
      if (present > 0) books.push({ slug: book.slug, chapters: present, items });
    }
    await this.writeJsonAtomic(join(this.options.outputDir, 'index.json'), {
      generatedAt: new Date().toISOString(),
      books,
    });
  }

  // ===== Вспомогательное =====

  private resolveRunOptions(input: StartParsingOptions): RunOptions {
    const delay = input.delayMs ?? this.options.delayMs;
    if (!Number.isFinite(delay) || delay < this.options.minDelayMs) {
      throw new BadRequestException(
        `delayMs должен быть не меньше ${this.options.minDelayMs} мс`,
      );
    }
    const books =
      input.books && input.books.length > 0
        ? Array.from(new Set(input.books))
        : LOPUKHIN_BOOKS.map((b) => b.slug);
    return { books, saveToDb: input.saveToDb ?? false, delayMs: Math.floor(delay) };
  }

  private requireBook(slug: string): BookMeta {
    const book = findLopukhinBook(slug);
    if (!book) throw new BadRequestException(`Неизвестная книга: ${slug}`);
    return book;
  }

  private markProcessed(): void {
    this.summary.processedChapters++;
    const { processedChapters, totalChapters } = this.summary;
    this.summary.progressPercent = totalChapters
      ? Math.round((processedChapters / totalChapters) * 1000) / 10
      : 0;
  }

  private recordError(book: BookMeta, chapter: number, message: string): void {
    this.logger.error(`${book.slug} ${chapter}: ${message}`);
    if (this.summary.errors.length >= MAX_STORED_ERRORS) return;
    const entry: ParseErrorInfo = {
      bookSlug: book.slug,
      chapter,
      message,
      at: new Date().toISOString(),
    };
    this.summary.errors.push(entry);
  }

  private finish(state: 'completed' | 'stopped' | 'error'): void {
    this.state = state;
    this.summary.state = state;
    this.summary.finishedAt = new Date().toISOString();
    this.abortController = null;
    this.logger.log(
      `Завершено (${state}): глав ${this.summary.processedChapters}/${this.summary.totalChapters}, блоков ${this.summary.itemsCount}, ошибок ${this.summary.errors.length}`,
    );
  }

  private emptySummary(): ParseSummary {
    return {
      state: 'idle',
      currentBook: null,
      currentChapter: null,
      totalChapters: 0,
      processedChapters: 0,
      resumedChapters: 0,
      progressPercent: 0,
      itemsCount: 0,
      savedToDb: 0,
      errors: [],
      options: null,
      startedAt: null,
      finishedAt: null,
      outputDir: this.options?.outputDir ?? '',
    };
  }

  private errorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
      const e = error as AxiosError;
      return e.code ? `${e.code}: ${e.message}` : e.message;
    }
    return error instanceof Error ? error.message : String(error);
  }
}
