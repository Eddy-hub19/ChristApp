import { createHash } from 'node:crypto';
import { currentRequest, currentUserId } from './request-context';
import { sanitize, sanitizeStack } from './sanitize';

export const ERROR_SOURCES = ['api', 'web', 'ws', 'task', 'game', 'save', 'db'] as const;
export type ErrorSource = (typeof ERROR_SOURCES)[number];
export const ERROR_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL'] as const;
export type ErrorLevel = (typeof ERROR_LEVELS)[number];

export type Occurrence = { at: number; requestId: string | null; userId: string | null };
export type PendingGroup = {
  fingerprint: string; source: ErrorSource; level: ErrorLevel; message: string; stack: string | null; context: string | null;
  firstAt: number; lastAt: number; count: number; occurrences: Occurrence[];
};

export type Captured = {
  source: ErrorSource; level: ErrorLevel; message: unknown; stack?: unknown; context?: string | null; requestId?: string | null; userId?: string | null;
};

const MAX_GROUPS = 500;
const MAX_OCCURRENCES = 20;

/** Повторы одной ошибки: числа и идентификаторы из текста не должны плодить новые группы. */
export function fingerprintOf(source: string, level: string, message: string, stack: string | null): string {
  const norm = message.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '#').replace(/\d+/g, '#');
  const frame = stack?.split('\n')[0]?.replace(/:\d+:\d+/g, '') ?? '';
  return createHash('sha1').update(`${source}|${level}|${norm}|${frame}`).digest('hex');
}

/** Накопитель в памяти: в БД уходит пачками (ErrorEventsService), шквал одинаковых ошибок - одна запись со счётчиком. */
class ErrorCollector {
  private pending = new Map<string, PendingGroup>();
  dropped = 0;

  capture(input: Captured, now = Date.now()) {
    const message = sanitize(input.message);
    if (!message) return;
    const stack = sanitizeStack(input.stack);
    const fingerprint = fingerprintOf(input.source, input.level, message, stack);
    let g = this.pending.get(fingerprint);
    if (!g) {
      if (this.pending.size >= MAX_GROUPS) {
        this.dropped++;
        return;
      }
      g = { fingerprint, source: input.source, level: input.level, message, stack, context: input.context ? sanitize(input.context, 120) : null, firstAt: now, lastAt: now, count: 0, occurrences: [] };
      this.pending.set(fingerprint, g);
    }
    g.count++;
    g.lastAt = now;
    if (g.occurrences.length < MAX_OCCURRENCES) {
      g.occurrences.push({ at: now, requestId: input.requestId ?? currentRequest()?.requestId ?? null, userId: input.userId ?? currentUserId() ?? null });
    }
  }

  drain(): PendingGroup[] {
    const out = [...this.pending.values()];
    this.pending = new Map();
    return out;
  }
}

export const errorCollector = new ErrorCollector();

/** Источник по имени логгера и тексту. */
export function sourceOf(context: string, message: string): ErrorSource {
  const c = context.toLowerCase();
  if (/kingdom|flock|bethlehem/.test(c)) return /save|persist|сохран|збереж/i.test(message) ? 'save' : 'game';
  if (/prisma|database/.test(c) || /prisma\.|invocation|ECONNREFUSED.*5432/i.test(message)) return 'db';
  if (/gateway|^ws|websocket/.test(c) || message.startsWith('[WS]')) return 'ws';
  if (/task|cron|scheduler/.test(c)) return 'task';
  return 'api';
}
