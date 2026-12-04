export type Testament = 'old' | 'new';

export interface BookMeta {
  /** Слаг книги для azbyka.ru/biblia (`Jn`, `1Cor`, ...). */
  slug: string;
  /** Русское название. */
  name: string;
  /** Порядковый номер книги в каноне, 1–66. */
  number: number;
  /** Количество глав. */
  chapters: number;
  testament: Testament;
  /**
   * Внутренний номер книги в «Толковой Библии» Лопухина на azbyka.ru:
   * страница толкования - /otechnik/Lopuhin/tolkovaja_biblija_{commentaryId}/{глава}.
   * Он не совпадает с каноническим номером (у Лопухина есть и неканонические книги).
   */
  commentaryId: string;
}

export interface ParsedCommentary {
  bookSlug: string;
  bookName: string;
  bookNumber: number;
  chapter: number;
  /** Первый стих, к которому относится толкование. 0 - вводное толкование ко всей главе. */
  verseStart: number;
  /** Последний стих диапазона («Ст. 1–5»); null, если толкование к одному стиху или к главе. */
  verseEnd: number | null;
  /** Подпись из заголовка, например «Ин.1:1-5»; null для вводной части. */
  reference: string | null;
  /** Цитируемый текст стиха (синодальный) из заголовка толкования. */
  quote: string | null;
  /** Абзацы толкования в исходном порядке, без лишних пробелов и номеров сносок. */
  paragraphs: string[];
  /** Те же абзацы, склеенные через пустую строку. */
  text: string;
  sourceUrl: string;
}

export interface ChapterFile {
  bookSlug: string;
  chapter: number;
  /** Страницы нет на сайте (404) - в повторных запусках не запрашивается. */
  notFound: boolean;
  fetchedAt: string;
  items: ParsedCommentary[];
}

export type ParserState = 'idle' | 'running' | 'completed' | 'stopped' | 'error';

export interface ParseErrorInfo {
  bookSlug: string;
  chapter: number;
  message: string;
  at: string;
}

export interface StartParsingOptions {
  /** Слаги книг; по умолчанию все 66. */
  books?: string[];
  /** Дополнительно сохранять результаты в PostgreSQL (нужен PrismaService). */
  saveToDb?: boolean;
  /** Пауза между запросами, мс. */
  delayMs?: number;
}

export interface ParseSummary {
  state: ParserState;
  currentBook: string | null;
  currentChapter: number | null;
  totalChapters: number;
  /** Главы, обработанные в этом запуске (включая пропущенные из чекпоинта). */
  processedChapters: number;
  /** Из них взято из чекпоинта без запроса к сайту. */
  resumedChapters: number;
  progressPercent: number;
  itemsCount: number;
  savedToDb: number;
  errors: ParseErrorInfo[];
  options: Required<StartParsingOptions> | null;
  startedAt: string | null;
  finishedAt: string | null;
  outputDir: string;
}

export interface SingleChapterResult {
  book: string;
  chapter: number;
  url: string;
  /** Количество найденных блоков толкований (включая вводный). */
  itemsCount: number;
  /** Количество блоков, относящихся к конкретным стихам. */
  versesCount: number;
  items: ParsedCommentary[];
}

/** Селекторы страницы толкования. Вынесены сюда, чтобы при смене вёрстки править только их. */
export interface LopukhinSelectors {
  /** Контейнеры текста, по порядку приоритета; берётся первый найденный. */
  contentRoots: string[];
  /** Вводное описание главы («1–18. Пролог ...»). */
  chapterOutline: string[];
  /** Заголовок толкуемого стиха/диапазона. */
  verseHeading: string[];
  /** Элементы внутри заголовка, где лежит подпись стиха («Ин.1:1»). */
  verseLabel: string[];
  /** Цитата стиха внутри заголовка. */
  verseQuote: string[];
  /** Абзац толкования. */
  paragraph: string[];
  /** Блоки примечаний: их абзацы в толкование не попадают. */
  footnoteBlocks: string[];
  /** Элементы, которые вырезаются из текста абзаца (подсказки, номера сносок). */
  excluded: string[];
}

export interface LopukhinParserOptions {
  baseUrl: string;
  referer: string;
  userAgent: string;
  acceptLanguage: string;
  requestTimeoutMs: number;
  delayMs: number;
  minDelayMs: number;
  maxRetries: number;
  retryBaseDelayMs: number;
  outputDir: string;
  selectors: LopukhinSelectors;
}
