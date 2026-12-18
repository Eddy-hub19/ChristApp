import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { PrismaService } from 'src/prisma/prisma.service';

/** Пути, чьи тела/параметры могут содержать секреты, в журнал попадают без идентификаторов в query (query не пишем вообще). */
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Аудит административных операций: каждый изменяющий запрос к /admin/* (и успешный, и отклонённый) оставляет строку
 * «кто / метод / путь / код ответа». Тела запросов не сохраняются. Сбой записи журнала никогда не ломает сам запрос.
 */
@Injectable()
export class AdminAuditInterceptor implements NestInterceptor {
  private readonly log = new Logger('AdminAudit');
  constructor(private readonly prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = ctx.switchToHttp();
    const req = http.getRequest<Request & { user?: { id?: string; username?: string } }>();
    if (!MUTATING.has(req.method)) return next.handle();
    const write = (status: number) => {
      const path = (req.originalUrl || req.url || '').split('?')[0].slice(0, 200);
      void this.prisma.adminAuditLog
        .create({
          data: {
            actorId: req.user?.id ?? 'unknown',
            actorName: (req.user?.username ?? 'unknown').slice(0, 64),
            method: req.method,
            path,
            status,
          },
        })
        .catch((e: unknown) => this.log.warn(`audit write failed: ${e instanceof Error ? e.message : String(e)}`));
    };
    return next.handle().pipe(
      tap({
        next: () => write(http.getResponse<Response>().statusCode),
        error: (e: { status?: number; getStatus?: () => number }) => write(e?.getStatus?.() ?? e?.status ?? 500),
      }),
    );
  }
}
