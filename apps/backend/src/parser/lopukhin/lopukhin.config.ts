import { join } from 'node:path';
import type { LopukhinParserOptions, LopukhinSelectors } from './lopukhin.types';

/** Токен для переопределения настроек при регистрации модуля (необязательный). */
export const LOPUKHIN_PARSER_OPTIONS = Symbol('LOPUKHIN_PARSER_OPTIONS');

/**
 * Селекторы страницы /otechnik/Lopuhin/tolkovaja_biblija_{N}/{глава} (проверены на реальной вёрстке).
 * Если azbyka.ru поменяет разметку - достаточно добавить новые кандидаты в эти списки.
 */
export const DEFAULT_SELECTORS: LopukhinSelectors = {
  contentRoots: ['div.book', '#selectable-content', 'main'],
  chapterOutline: ['p.h6'],
  verseHeading: ['p.h5'],
  verseLabel: ['span.bibText1', 'span.bg_bibrefs'],
  verseQuote: ['span.quote'],
  paragraph: ['p.txt'],
  footnoteBlocks: ['.note'],
  excluded: [
    '.note',
    '.bg_data_tooltip',
    'a[href^="#note"]',
    'sup',
    'script',
    'style',
  ],
};

function envInt(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

export function buildDefaultOptions(): LopukhinParserOptions {
  return {
    baseUrl: 'https://azbyka.ru/otechnik/Lopuhin/tolkovaja_biblija_',
    referer: 'https://azbyka.ru/otechnik/Lopuhin/tolkovaja_biblia/',
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
    acceptLanguage: 'ru-RU,ru;q=0.9',
    requestTimeoutMs: envInt('LOPUKHIN_TIMEOUT_MS', 15_000),
    delayMs: envInt('LOPUKHIN_DELAY_MS', 1_000),
    // Не даём случайно выставить паузу, похожую на DoS-нагрузку на чужой сайт.
    minDelayMs: 250,
    maxRetries: 3,
    retryBaseDelayMs: 1_000,
    outputDir:
      process.env.LOPUKHIN_OUTPUT_DIR ?? join(process.cwd(), 'data', 'lopukhin'),
    selectors: DEFAULT_SELECTORS,
  };
}
