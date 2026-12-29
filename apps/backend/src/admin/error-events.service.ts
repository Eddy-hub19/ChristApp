import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { ERROR_LEVELS, ERROR_SOURCES, errorCollector } from 'src/observability/error-collector';
import { backgroundTasks } from './background-tasks';

const FLUSH_MS = 5_000;
const KEEP_DAYS = 30;
const KEEP_OCCURRENCES = 20;
const EXPORT_LIMIT = 500;

export type ErrorQuery = { search?: string; source?: string; level?: string; hours?: string; page?: string; pageSize?: string };

const int = (v: string | undefined, def: number, min: number, max: number) => {
  const n = parseInt(v ?? '', 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

/** Журнал ошибок в БД: сброс накопителя, поиск, выгрузка и очистка старого. */
@Injectable()
export class ErrorEventsService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('ErrorEvents');
  private timer: ReturnType<typeof setInterval> | null = null;
  private stopCleanup: (() => void) | null = null;
  private flushing = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.flush(), FLUSH_MS);
    this.timer.unref?.();
    this.stopCleanup = backgroundTasks.schedule('error-log-cleanup', 6 * 3_600_000, () => this.cleanup(), { manual: true });
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.stopCleanup?.();
    await this.flush();
  }

  async flush() {
    if (this.flushing) return;
    this.flushing = true;
    try {
      for (const g of errorCollector.drain()) {
        const row = await this.prisma.errorGroup.upsert({
          where: { fingerprint: g.fingerprint },
          create: { fingerprint: g.fingerprint, source: g.source, level: g.level, message: g.message, stack: g.stack, context: g.context, firstSeenAt: new Date(g.firstAt), lastSeenAt: new Date(g.lastAt), count: g.count },
          update: { lastSeenAt: new Date(g.lastAt), count: { increment: g.count }, message: g.message, stack: g.stack, context: g.context },
          select: { id: true },
        });
        await this.prisma.errorOccurrence.createMany({ data: g.occurrences.map((o) => ({ groupId: row.id, at: new Date(o.at), requestId: o.requestId, userId: o.userId })) });
        const extra = await this.prisma.errorOccurrence.findMany({ where: { groupId: row.id }, orderBy: { at: 'desc' }, skip: KEEP_OCCURRENCES, select: { id: true } });
        if (extra.length) await this.prisma.errorOccurrence.deleteMany({ where: { id: { in: extra.map((e) => e.id) } } });
      }
    } catch (e) {
      // не через warn: иначе ошибка записи журнала сама попадала бы в журнал по кругу
      this.log.debug(`flush failed: ${e instanceof Error ? e.constructor.name : 'error'}`);
    } finally {
      this.flushing = false;
    }
  }

  private async cleanup() {
    await this.prisma.errorGroup.deleteMany({ where: { lastSeenAt: { lt: new Date(Date.now() - KEEP_DAYS * 86_400_000) } } });
  }

  private where(q: ErrorQuery): Prisma.ErrorGroupWhereInput {
    const where: Prisma.ErrorGroupWhereInput = {};
    if ((ERROR_SOURCES as readonly string[]).includes(q.source ?? '')) where.source = q.source;
    if ((ERROR_LEVELS as readonly string[]).includes(q.level ?? '')) where.level = q.level;
    const hours = int(q.hours, 0, 0, KEEP_DAYS * 24);
    if (hours) where.lastSeenAt = { gte: new Date(Date.now() - hours * 3_600_000) };
    const search = q.search?.trim().slice(0, 80);
    if (search) {
      where.OR = [
        { message: { contains: search, mode: 'insensitive' } },
        { context: { contains: search, mode: 'insensitive' } },
        { occurrences: { some: { requestId: search } } },
      ];
    }
    return where;
  }

  async list(q: ErrorQuery) {
    await this.flush();
    const page = int(q.page, 1, 1, 10_000);
    const pageSize = int(q.pageSize, 25, 5, 100);
    const where = this.where(q);
    const day = new Date(Date.now() - 86_400_000);
    const [total, items, recent] = await Promise.all([
      this.prisma.errorGroup.count({ where }),
      this.prisma.errorGroup.findMany({ where, orderBy: { lastSeenAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize, omit: { stack: true, fingerprint: true } }),
      this.prisma.errorGroup.groupBy({ by: ['level'], where: { lastSeenAt: { gte: day } }, _count: { _all: true } }),
    ]);
    return { total, page, pageSize, items, last24h: Object.fromEntries(recent.map((r) => [r.level, r._count._all])) };
  }

  async detail(id: string) {
    return this.prisma.errorGroup.findUnique({ where: { id }, include: { occurrences: { orderBy: { at: 'desc' }, take: KEEP_OCCURRENCES, select: { at: true, requestId: true, userId: true } } } });
  }

  /** Файл диагностики: то, что уже очищено при записи, плюс версия сборки. */
  async export(q: ErrorQuery) {
    await this.flush();
    const items = await this.prisma.errorGroup.findMany({ where: this.where(q), orderBy: { lastSeenAt: 'desc' }, take: EXPORT_LIMIT, include: { occurrences: { orderBy: { at: 'desc' }, take: 5, select: { at: true, requestId: true } } } });
    return {
      exportedAt: new Date().toISOString(),
      version: process.env.APP_VERSION ?? null,
      commit: process.env.GIT_COMMIT ?? null,
      node: process.version,
      uptimeSeconds: Math.round(process.uptime()),
      droppedGroups: errorCollector.dropped,
      truncated: items.length === EXPORT_LIMIT,
      items,
    };
  }
}
