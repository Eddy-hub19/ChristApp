import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { PrismaService } from 'src/prisma/prisma.service';
import { reasonFrom, type AuditDetails } from './audit-context';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
/** Параметры пути, по которым узнаётся объект действия, если обработчик не назвал его сам. */
const TARGET_PARAMS = ['id', 'userId', 'bugId', 'code'];

const json = (v: unknown): Prisma.InputJsonValue | undefined => (v === undefined || v === null ? undefined : (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue));

/**
 * Аудит административных операций: каждый изменяющий запрос (и успешный, и отклонённый обработчиком) оставляет строку
 * «кто / что / над чем / было / стало / причина / результат». Тела запросов целиком не сохраняются: значения кладёт
 * сам обработчик (auditDetails). Сбой записи журнала никогда не ломает запрос.
 */
@Injectable()
export class AdminAuditInterceptor implements NestInterceptor {
  private readonly log = new Logger('AdminAudit');
  constructor(private readonly prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = ctx.switchToHttp();
    const req = http.getRequest<Request & { user?: { id?: string; username?: string }; adminAudit?: AuditDetails }>();
    if (!MUTATING.has(req.method)) return next.handle();
    const write = (status: number) => {
      const path = (req.originalUrl || req.url || '').split('?')[0].slice(0, 200);
      const d = req.adminAudit ?? {};
      const param = TARGET_PARAMS.map((k) => req.params?.[k]).find((v): v is string => typeof v === 'string');
      void this.prisma.adminAuditLog
        .create({
          data: {
            actorId: req.user?.id ?? 'unknown',
            actorName: (req.user?.username ?? 'unknown').slice(0, 64),
            method: req.method,
            path,
            status,
            action: (d.action ?? `${ctx.getClass().name.replace(/Controller$/, '')}.${ctx.getHandler().name}`).slice(0, 80),
            targetType: d.targetType?.slice(0, 32),
            targetId: (d.targetId ?? param)?.slice(0, 64),
            before: json(d.before),
            after: json(d.after),
            reason: (d.reason || reasonFrom(req)) || undefined,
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
