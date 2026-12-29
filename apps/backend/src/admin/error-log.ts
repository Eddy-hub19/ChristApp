import { ArgumentsHost, Catch, HttpException, HttpStatus } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { errorCollector } from 'src/observability/error-collector';

export type ErrorEntry = { at: number; status: number; route: string; kind: string };

const MAX = 300;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Маршрут без личных данных: числа, uuid и длинные токены в путях заменяются на `:id`, строка запроса отбрасывается. */
export function maskRoute(method: string, url: string): string {
  const path = (url || '').split('?')[0].replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id').replace(/\/[^/]{20,}/g, '/:id').replace(/\/\d+/g, '/:id');
  return `${method} ${path}`.slice(0, 120);
}

/** Журнал серверных ошибок (5xx) в памяти процесса: только время, код, маска маршрута и тип ошибки - без текстов и данных запроса. */
export class ErrorLog {
  private readonly items: ErrorEntry[] = [];

  record(entry: ErrorEntry) {
    this.items.push(entry);
    if (this.items.length > MAX) this.items.shift();
  }

  summary(now = Date.now(), recent = 10) {
    const hour = this.items.filter((e) => now - e.at <= HOUR).length;
    const day = this.items.filter((e) => now - e.at <= DAY).length;
    return { lastHour: hour, last24h: day, recent: [...this.items].reverse().slice(0, recent) };
  }
}

export const errorLog = new ErrorLog();

/** Записывает 5xx в журнал и дальше работает как стандартный обработчик Nest. */
@Catch()
export class ErrorLogFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() === 'http') {
      const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
      if (status >= 500) {
        const req = host.switchToHttp().getRequest<{ method?: string; originalUrl?: string; url?: string }>();
        errorLog.record({
          at: Date.now(),
          status,
          route: maskRoute(req?.method ?? '?', req?.originalUrl ?? req?.url ?? ''),
          kind: exception instanceof Error ? exception.constructor.name : 'Unknown',
        });
        // прочие исключения Nest сам пишет в лог (оттуда они и попадают в журнал), HttpException - нет
        if (exception instanceof HttpException) {
          errorCollector.capture({ source: 'api', level: 'ERROR', message: `${status} ${exception.message}`, stack: exception.stack, context: maskRoute(req?.method ?? '?', req?.originalUrl ?? req?.url ?? '') });
        }
      }
    }
    super.catch(exception, host);
  }
}
