import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Ротированные (revoked) сессии живут 30 с «на повтор» (см. AuthService); дальше они лишние. */
export const REVOKED_SESSION_GRACE_MS = 30_000;
const FIRST_RUN_MS = 2 * 60_000;
const INTERVAL_MS = 6 * 60 * 60_000;
const BATCH = 1000;
const MAX_BATCHES_PER_RUN = 50;

/**
 * Периодическая чистка RefreshSession: просроченные (брошенные устройства копились вечно и раздували таблицу)
 * и давно ротированные. Раньше «ротированные» чистились отдельным DELETE на КАЖДЫЙ /auth/refresh.
 * Удаление пачками по 1000 коротких транзакций, без долгих блокировок.
 */
@Injectable()
export class RefreshSessionCleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(RefreshSessionCleanupService.name);
  private first: ReturnType<typeof setTimeout> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.first = setTimeout(() => {
      void this.run();
      this.timer = setInterval(() => void this.run(), INTERVAL_MS);
      this.timer.unref?.();
    }, FIRST_RUN_MS);
    this.first.unref?.();
  }

  onModuleDestroy() {
    if (this.first) clearTimeout(this.first);
    if (this.timer) clearInterval(this.timer);
    this.first = this.timer = null;
  }

  /** Возвращает число удалённых строк (для логов и тестов). */
  async run(now = Date.now()): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    let total = 0;
    try {
      for (let i = 0; i < MAX_BATCHES_PER_RUN; i++) {
        const deleted = await this.prisma.$executeRaw`
          DELETE FROM "RefreshSession"
          WHERE id IN (
            SELECT id FROM "RefreshSession"
            WHERE "expiresAt" < ${new Date(now)}
               OR ("isRevoked" = true AND "revokedAt" < ${new Date(now - REVOKED_SESSION_GRACE_MS)})
            LIMIT ${BATCH}
          )
        `;
        total += deleted;
        if (deleted < BATCH) break;
      }
      if (total > 0) this.log.log(`refresh-session cleanup: deleted=${total}`);
    } catch (err) {
      this.log.warn(`refresh-session cleanup failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      this.running = false;
    }
    return total;
  }
}
