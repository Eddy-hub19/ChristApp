import { ConsoleLogger } from '@nestjs/common';
import { errorCollector, sourceOf, type ErrorLevel } from './error-collector';

/** Обычный логгер Nest, который дополнительно складывает WARN и выше в журнал ошибок админки. */
export class CaptureLogger extends ConsoleLogger {
  override warn(message: unknown, ...rest: unknown[]) {
    super.warn(message, ...(rest as [string?]));
    this.collect('WARN', message, rest);
  }

  override error(message: unknown, ...rest: unknown[]) {
    super.error(message, ...(rest as [string?]));
    this.collect('ERROR', message, rest);
  }

  override fatal(message: unknown, ...rest: unknown[]) {
    super.fatal(message, ...(rest as [string?]));
    this.collect('FATAL', message, rest);
  }

  private collect(level: ErrorLevel, message: unknown, rest: unknown[]) {
    const strings = rest.filter((v): v is string => typeof v === 'string');
    // Nest передаёт имя логгера последним, стек (у error) - перед ним
    const stack = strings.find((s) => /\n\s+at /.test(s)) ?? (message instanceof Error ? message.stack : undefined);
    const context = strings.length && strings[strings.length - 1] !== stack ? strings[strings.length - 1] : (this.context ?? '');
    errorCollector.capture({ source: sourceOf(context, typeof message === 'string' ? message : ''), level, message, stack, context });
  }
}

/** Часть кода пишет прямо в console: WARN и ERROR оттуда тоже попадают в журнал. Вывод Nest идёт мимо console. */
export function captureConsole() {
  for (const [method, level] of [['warn', 'WARN'], ['error', 'ERROR']] as const) {
    const original = console[method].bind(console);
    console[method] = (...args: unknown[]) => {
      original(...args);
      const [first, ...others] = args;
      const error = args.find((a): a is Error => a instanceof Error);
      // объекты после текста не пишем: в них бывают данные пользователя
      const text = [first, ...others.filter((a) => typeof a === 'string' || a instanceof Error)]
        .map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : ''))
        .join(' ')
        .trim();
      if (text) errorCollector.capture({ source: sourceOf('', text), level, message: text, stack: error?.stack, context: 'console' });
    };
  }
  process.on('uncaughtExceptionMonitor', (e) => errorCollector.capture({ source: 'api', level: 'FATAL', message: e.message, stack: e.stack, context: 'uncaughtException' }));
}
