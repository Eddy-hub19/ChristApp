import { Injectable } from '@nestjs/common';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PrismaService } from 'src/prisma/prisma.service';
import { ServerMetricsService } from './server-metrics.service';
import { errorLog } from './error-log';
import { ADMIN_THRESHOLDS } from './admin-thresholds';
import { computeVerdict, type BackupState } from './admin-verdict';

/** Лёгкие показатели (процессор, память, диск, ошибки) пересчитываются не чаще раза в 15 с. */
export const LIGHT_TTL_MS = 15_000;
/** Тяжёлые запросы к базе (размер базы, подключения) - не чаще раза в минуту. */
export const HEAVY_TTL_MS = 60_000;
/** Любой запрос к базе или диску в обзоре обрывается через это время: админка не должна ломать сервер. */
const SOURCE_TIMEOUT_MS = 3_000;
/** Не больше стольких обращений к обзору в минуту на процесс. */
const MAX_PER_MINUTE = 30;

const round1 = (n: number) => Math.round(n * 10) / 10;
const mb = (bytes: number) => round1(bytes / 1024 / 1024);

/** Источник недоступен: причина показывается в админке вместо молчаливого пропуска. */
export type Unavailable = { available: false; reason: string };
const na = (reason: string): Unavailable => ({ available: false, reason });

async function withTimeout<T>(p: Promise<T>, ms = SOURCE_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([p, new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), ms); })]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Безопасно: любой сбой источника превращается в «недоступно», страница не ломается. */
async function safe<T>(reason: string, fn: () => Promise<T>): Promise<T | Unavailable> {
  try {
    return await withTimeout(fn());
  } catch {
    return na(reason);
  }
}

export const isUnavailable = (v: unknown): v is Unavailable => !!v && typeof v === 'object' && (v as Unavailable).available === false;

function readNum(file: string): number | null {
  try {
    const raw = fs.readFileSync(file, 'utf8').trim();
    if (raw === 'max') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/** Память контейнера: лимит и использование из cgroup (v2, затем v1). null - вне контейнера или без лимита. */
export function containerMemory(): { usedMb: number; limitMb: number } | null {
  const v2 = { used: readNum('/sys/fs/cgroup/memory.current'), limit: readNum('/sys/fs/cgroup/memory.max') };
  const v1 = { used: readNum('/sys/fs/cgroup/memory/memory.usage_in_bytes'), limit: readNum('/sys/fs/cgroup/memory/memory.limit_in_bytes') };
  const pick = v2.used != null && v2.limit != null ? v2 : v1.used != null && v1.limit != null && v1.limit < 2 ** 50 ? v1 : null;
  return pick ? { usedMb: mb(pick.used!), limitMb: mb(pick.limit!) } : null;
}

/** Суммарные байты сети (без lo) из /proc/net/dev; только Linux. */
export function readNetBytes(): { rx: number; tx: number } | null {
  try {
    const lines = fs.readFileSync('/proc/net/dev', 'utf8').split('\n').slice(2);
    let rx = 0;
    let tx = 0;
    for (const line of lines) {
      const [name, rest] = line.split(':');
      if (!rest || name.trim() === 'lo') continue;
      const f = rest.trim().split(/\s+/).map(Number);
      rx += f[0] || 0;
      tx += f[8] || 0;
    }
    return { rx, tx };
  } catch {
    return null;
  }
}

@Injectable()
export class AdminOverviewService {
  private light: { at: number; data: Record<string, unknown> } | null = null;
  private heavy: { at: number; data: Record<string, unknown> } | null = null;
  private lastNet: { at: number; rx: number; tx: number } | null = null;
  private hits: number[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: ServerMetricsService,
  ) {}

  /** true, если обращений за последнюю минуту слишком много (контроллер отвечает 429). */
  tooMany(now = Date.now()): boolean {
    this.hits = this.hits.filter((t) => now - t < 60_000);
    if (this.hits.length >= MAX_PER_MINUTE) return true;
    this.hits.push(now);
    return false;
  }

  async overview(now = Date.now()) {
    if (!this.light || now - this.light.at >= LIGHT_TTL_MS) {
      this.light = { at: now, data: await this.collectLight(now) };
    }
    if (!this.heavy || now - this.heavy.at >= HEAVY_TTL_MS) {
      this.heavy = { at: now, data: await this.collectHeavy() };
    }
    const light = this.light.data as { server: any; errors: any; backups: any };
    const db = (this.heavy.data as { db: any }).db;
    const b = light.backups as { state: BackupState; latest?: { ageHours: number } };
    const verdict = computeVerdict({
      cpuLoadPct: light.server.cpu?.loadPct,
      memoryPct: light.server.memory?.usedPct,
      diskPct: isUnavailable(light.server.disk) ? null : light.server.disk.usedPct,
      dbOk: db.ok,
      dbConnectionsPct: db.connections && !isUnavailable(db.connections) ? db.connections.usedPct : null,
      dbRttMs: db.rttMs,
      errorsLastHour: light.errors.lastHour,
      backupState: b.state,
      backupAgeHours: b.latest?.ageHours ?? null,
    });
    return {
      generatedAt: new Date(now).toISOString(),
      verdict,
      thresholds: ADMIN_THRESHOLDS,
      server: light.server,
      db,
      errors: { lastHour: light.errors.lastHour, last24h: light.errors.last24h },
      backups: light.backups,
    };
  }

  private async collectLight(now: number) {
    const snap = this.metrics.snapshot();
    const cores = Math.max(1, os.cpus().length);
    const load1 = snap.host.loadAvg[0] ?? 0;
    const cm = containerMemory();
    const memTotal = cm?.limitMb ?? snap.host.totalMemMb;
    const memUsed = cm?.usedMb ?? round1(snap.host.totalMemMb - snap.host.freeMemMb);

    const disk = await safe('statfs', async () => {
      const s = await fs.promises.statfs('/');
      const total = Number(s.blocks) * Number(s.bsize);
      const free = Number(s.bavail) * Number(s.bsize);
      return { available: true as const, totalGb: round1(total / 1024 ** 3), usedGb: round1((total - free) / 1024 ** 3), usedPct: round1(((total - free) / total) * 100) };
    });

    const net = readNetBytes();
    let netOut: Unavailable | { available: true; rxKbps: number; txKbps: number } = na('linux_only');
    if (net) {
      const prev = this.lastNet;
      this.lastNet = { at: now, ...net };
      const dt = prev ? (now - prev.at) / 1000 : 0;
      netOut = {
        available: true,
        rxKbps: dt > 0 ? round1((net.rx - prev!.rx) / 1024 / dt) : 0,
        txKbps: dt > 0 ? round1((net.tx - prev!.tx) / 1024 / dt) : 0,
      };
    }

    const server = {
      cpu: { loadPct: round1((load1 / cores) * 100), cores },
      memory: { usedMb: memUsed, totalMb: memTotal, usedPct: memTotal > 0 ? round1((memUsed / memTotal) * 100) : null },
      disk,
      net: netOut,
      uptimeSec: snap.process.uptimeSec,
      app: {
        version: this.packageVersion(),
        commit: process.env.GIT_COMMIT_SHA?.slice(0, 8) || null,
      },
    };

    return { server, errors: errorLog.summary(now, 0), backups: await this.backups(now) };
  }

  private packageVersion(): string | null {
    try {
      return (JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')) as { version?: string }).version ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Резервные копии: только метаданные файлов (дата, размер, количество) из BACKUP_DIR; имена и содержимое наружу не уходят.
   * «Нет доступа к папке» и «в папке нет копий» - разные состояния.
   */
  private async backups(now: number) {
    const dir = process.env.BACKUP_DIR?.trim();
    if (!dir) return { state: 'not_configured' as const };
    let names: string[];
    try {
      names = await withTimeout(fs.promises.readdir(dir));
    } catch (e) {
      return { state: 'no_access' as const, code: (e as NodeJS.ErrnoException).code ?? 'UNKNOWN' };
    }
    let count = 0;
    let best: { mtime: number; size: number } | null = null;
    for (const n of names.slice(0, 2000)) {
      if (!/\.(dump|sql|gz|zst|bak|tar)$/i.test(n)) continue;
      try {
        const st = await withTimeout(fs.promises.stat(path.join(dir, n)));
        if (!st.isFile()) continue;
        count++;
        if (!best || st.mtimeMs > best.mtime) best = { mtime: st.mtimeMs, size: st.size };
      } catch {
        // файл исчез или недоступен: пропускаем
      }
    }
    if (!best) return { state: 'empty' as const };
    return { state: 'ok' as const, count, latest: { at: new Date(best.mtime).toISOString(), ageHours: round1((now - best.mtime) / 3_600_000), sizeMb: mb(best.size) } };
  }

  private async collectHeavy() {
    const pool = this.prisma.pool;
    const q = async <T>(text: string): Promise<T[]> => (await withTimeout(pool.query(text))).rows as T[];

    const t0 = performance.now();
    const ok = await withTimeout(pool.query('SELECT 1')).then(() => true, () => false);
    const rttMs = ok ? round1(performance.now() - t0) : null;
    const connections = await safe('pg_stat_activity', async () => {
      const [r] = await q<{ used: number; max: number }>(`SELECT count(*)::int AS used, (SELECT setting::int FROM pg_settings WHERE name='max_connections') AS max FROM pg_stat_activity WHERE datname = current_database()`);
      return { available: true as const, used: r.used, max: r.max, usedPct: round1((r.used / r.max) * 100) };
    });
    const size = await safe('pg_database_size', async () => {
      const [r] = await q<{ bytes: string }>('SELECT pg_database_size(current_database())::bigint AS bytes');
      return { available: true as const, mb: mb(Number(r.bytes)) };
    });
    return { db: { ok, rttMs, connections, size } };
  }
}
