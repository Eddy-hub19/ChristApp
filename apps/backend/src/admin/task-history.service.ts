import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { errorCollector } from 'src/observability/error-collector';
import { PrismaService } from 'src/prisma/prisma.service';
import { backgroundTasks, TASK_HISTORY_LIMIT, type TaskRun, type TaskState, type TaskTrigger } from './background-tasks';

const DAY = 24 * 60 * 60_000;
/** Успешные запуски храним неделю, ошибки - месяц (задачи раз в минуту дают тысячи строк в сутки). */
const KEEP_OK_MS = 7 * DAY;
const KEEP_FAILED_MS = 30 * DAY;

const date = (ms: number | null) => (ms === null ? null : new Date(ms));
const ms = (d: Date | null) => (d ? d.getTime() : null);

/** Сохраняет историю фоновых задач в БД и возвращает её после перезапуска. Сбой записи задачам не мешает. */
@Injectable()
export class TaskHistoryService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('TaskHistory');
  private queue: Promise<unknown> = Promise.resolve();
  private stopPrune: (() => void) | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      for (const s of await this.prisma.backgroundTaskState.findMany()) {
        const runs = await this.prisma.backgroundTaskRun.findMany({ where: { taskId: s.id }, orderBy: { at: 'desc' }, take: TASK_HISTORY_LIMIT });
        backgroundTasks.restore(s.id, {
          runs: s.runs, successes: s.successes, failures: s.failures, lastRunAt: ms(s.lastRunAt), lastDurationMs: s.lastDurationMs,
          lastOk: s.lastOk, lastSuccessAt: ms(s.lastSuccessAt), lastError: s.lastError, lastErrorAt: ms(s.lastErrorAt),
          history: runs.map((r) => ({ at: r.at.getTime(), durationMs: r.durationMs, ok: r.ok, error: r.error, trigger: r.trigger as TaskTrigger })),
        });
      }
      backgroundTasks.persistTo((state, run) => this.save(state, run));
      this.stopPrune = backgroundTasks.schedule('task-history-cleanup', 6 * 60 * 60_000, () => this.prune(), { firstRunMs: 5 * 60_000, manual: true });
    } catch (e) {
      this.log.warn(`task history unavailable: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  onModuleDestroy() {
    this.stopPrune?.();
  }

  /** Записи по одной: не занимаем пул соединений ради статистики. */
  private save(s: TaskState, run: TaskRun) {
    if (!run.ok) errorCollector.capture({ source: 'task', level: 'ERROR', message: `${s.id}: ${run.error ?? 'failed'}`, context: s.id });
    const data = {
      runs: s.runs, successes: s.successes, failures: s.failures, lastRunAt: date(s.lastRunAt), lastDurationMs: s.lastDurationMs,
      lastOk: s.lastOk, lastSuccessAt: date(s.lastSuccessAt), lastError: s.lastError?.slice(0, 80) ?? null, lastErrorAt: date(s.lastErrorAt),
    };
    this.queue = this.queue
      .then(() => this.prisma.backgroundTaskState.upsert({ where: { id: s.id }, create: { id: s.id, ...data }, update: data }))
      .then(() => this.prisma.backgroundTaskRun.create({ data: { taskId: s.id, at: new Date(run.at), durationMs: run.durationMs, ok: run.ok, error: run.error?.slice(0, 80), trigger: run.trigger } }))
      .catch((e: unknown) => this.log.warn(`save failed: ${e instanceof Error ? e.message : String(e)}`));
  }

  async prune(now = Date.now()) {
    await this.prisma.backgroundTaskRun.deleteMany({
      where: { OR: [{ ok: true, at: { lt: new Date(now - KEEP_OK_MS) } }, { at: { lt: new Date(now - KEEP_FAILED_MS) } }] },
    });
  }

  /** Для тестов и остановки: дождаться записи накопленного. */
  flush() {
    return this.queue;
  }
}
