import { Injectable } from '@nestjs/common';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PrismaService } from 'src/prisma/prisma.service';
import { PushService } from 'src/push/push.service';
import { DbLatencyService } from './db-latency.service';
import { ServerMetricsService } from './server-metrics.service';
import { errorLog } from './error-log';
import { ADMIN_THRESHOLDS } from './admin-thresholds';
import { computeVerdict } from './admin-verdict';

/** Лёгкие показатели (процессор, память, диск, ошибки) пересчитываются не чаще раза в 15 с. */
export const LIGHT_TTL_MS = 15_000;
/** Тяжёлые запросы к базе (размеры таблиц, подключения, блокировки) - не чаще раза в минуту. */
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
    private readonly dbLatency: DbLatencyService,
    private readonly push: PushService,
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
    const light = this.light.data as { server: any; errors: any; backups: any; push: any };
    const heavy = this.heavy.data as { db: any; pushSubs: any };
    const db = heavy.db;
    const dbRtt = this.dbLatency.latest();
    const push = { ...light.push, subscriptions: heavy.pushSubs };
    const sent = Object.values(push.stats as Record<string, { sent: number; failed: number }>).reduce((a, s) => a + s.sent, 0);
    const failed = Object.values(push.stats as Record<string, { sent: number; failed: number }>).reduce((a, s) => a + s.failed, 0);
    const b = light.backups;
    const verdict = computeVerdict({
      cpuLoadPct: light.server.cpu?.loadPct,
      memoryPct: light.server.memory?.usedPct,
      diskPct: isUnavailable(light.server.disk) ? null : light.server.disk.usedPct,
      dbOk: db.ok,
      dbConnectionsPct: db.connections && !isUnavailable(db.connections) ? db.connections.usedPct : null,
      dbCacheHitPct: db.cacheHitPct && !isUnavailable(db.cacheHitPct) ? db.cacheHitPct : null,
      dbRttMs: dbRtt?.medianMs ?? null,
      dbLongQueries: db.activity && !isUnavailable(db.activity) ? db.activity.longQueries : null,
      dbBlockedQueries: db.activity && !isUnavailable(db.activity) ? db.activity.blockedQueries : null,
      loopLagP99Ms: light.server.loopLagP99Ms,
      errorsLastHour: light.errors.lastHour,
      pushSent: sent,
      pushFailed: failed,
      backupChecked: b.checked,
      backupAgeHours: b.checked && b.found ? b.ageHours : null,
    });
    return {
      generatedAt: new Date(now).toISOString(),
      verdict,
      thresholds: ADMIN_THRESHOLDS,
      server: light.server,
      db: { ...db, rtt: dbRtt },
      push,
      tasks: na('В приложении нет единого списка фоновых задач, поэтому «когда запускалась и чем закончилась» показать нечем'),
      errors: light.errors,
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

    const disk = await safe('Не удалось узнать место на диске', async () => {
      const s = await fs.promises.statfs('/');
      const total = Number(s.blocks) * Number(s.bsize);
      const free = Number(s.bavail) * Number(s.bsize);
      return { available: true as const, totalGb: round1(total / 1024 ** 3), usedGb: round1((total - free) / 1024 ** 3), usedPct: round1(((total - free) / total) * 100) };
    });

    const net = readNetBytes();
    let netOut: Unavailable | { available: true; rxKbps: number; txKbps: number; rxTotalMb: number; txTotalMb: number } = na('Сеть доступна только на Linux-сервере');
    if (net) {
      const prev = this.lastNet;
      this.lastNet = { at: now, ...net };
      const dt = prev ? (now - prev.at) / 1000 : 0;
      netOut = {
        available: true,
        rxKbps: dt > 0 ? round1((net.rx - prev!.rx) / 1024 / dt) : 0,
        txKbps: dt > 0 ? round1((net.tx - prev!.tx) / 1024 / dt) : 0,
        rxTotalMb: mb(net.rx),
        txTotalMb: mb(net.tx),
      };
    }

    const pkg = this.packageVersion();
    const server = {
      cpu: { loadPct: round1((load1 / cores) * 100), load1, cores, processPct: snap.latest?.cpuPercent ?? null },
      memory: { usedMb: memUsed, totalMb: memTotal, usedPct: memTotal > 0 ? round1((memUsed / memTotal) * 100) : null, processRssMb: snap.process.rssMb, heapUsedMb: snap.process.heapUsedMb, scope: cm ? 'container' : 'host' },
      disk,
      net: netOut,
      uptimeSec: snap.process.uptimeSec,
      nodeVersion: snap.process.nodeVersion,
      loopLagP99Ms: snap.latest?.loopLagP99Ms ?? null,
      app: {
        version: pkg,
        commit: process.env.GIT_COMMIT_SHA?.slice(0, 8) || null,
        builtAt: process.env.APP_BUILD_TIME || null,
        startedAt: new Date(now - snap.process.uptimeSec * 1000).toISOString(),
      },
    };

    return {
      server,
      errors: errorLog.summary(now),
      backups: await this.backups(now),
      push: { stats: this.push.deliveryStats.snapshot() },
    };
  }

  private packageVersion(): string | null {
    try {
      return (JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')) as { version?: string }).version ?? null;
    } catch {
      return null;
    }
  }

  /** Резервные копии: ищем самый свежий файл в папке BACKUP_DIR (если она задана и смонтирована в контейнер). */
  private async backups(now: number) {
    const dir = process.env.BACKUP_DIR?.trim();
    if (!dir) return { checked: false as const, reason: 'Папка с копиями не подключена к приложению (переменная BACKUP_DIR не задана)' };
    try {
      const names = await withTimeout(fs.promises.readdir(dir));
      let best: { mtime: number; size: number } | null = null;
      for (const n of names) {
        if (!/\.(dump|sql|gz|zst|bak|tar)$/i.test(n)) continue;
        const st = await fs.promises.stat(path.join(dir, n));
        if (!best || st.mtimeMs > best.mtime) best = { mtime: st.mtimeMs, size: st.size };
      }
      if (!best) return { checked: true as const, found: false as const };
      return { checked: true as const, found: true as const, ageHours: round1((now - best.mtime) / 3_600_000), sizeMb: mb(best.size), at: new Date(best.mtime).toISOString() };
    } catch {
      return { checked: true as const, found: false as const };
    }
  }

  private async collectHeavy() {
    const pool = this.prisma.pool;
    const q = async <T>(text: string): Promise<T[]> => (await withTimeout(pool.query(text))).rows as T[];

    const ok = await withTimeout(pool.query('SELECT 1')).then(() => true, () => false);
    const connections = await safe('Не удалось узнать число подключений', async () => {
      const [r] = await q<{ used: number; max: number }>(`SELECT count(*)::int AS used, (SELECT setting::int FROM pg_settings WHERE name='max_connections') AS max FROM pg_stat_activity WHERE datname = current_database()`);
      return { available: true as const, used: r.used, max: r.max, usedPct: round1((r.used / r.max) * 100) };
    });
    const size = await safe('Не удалось узнать размер базы', async () => {
      const [r] = await q<{ bytes: string }>('SELECT pg_database_size(current_database())::bigint AS bytes');
      return { available: true as const, mb: mb(Number(r.bytes)) };
    });
    const tables = await safe('Не удалось получить размеры таблиц', async () => {
      const rows = await q<{ name: string; bytes: string }>(`SELECT c.relname AS name, pg_total_relation_size(c.oid)::bigint AS bytes FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY 2 DESC LIMIT 8`);
      return { available: true as const, items: rows.map((r) => ({ name: r.name, mb: mb(Number(r.bytes)) })) };
    });
    const cacheHitPct = await safe('Не удалось узнать кэш базы', async () => {
      const [r] = await q<{ hit: string; read: string }>('SELECT blks_hit::bigint AS hit, blks_read::bigint AS read FROM pg_stat_database WHERE datname = current_database()');
      const hit = Number(r.hit);
      const read = Number(r.read);
      return hit + read > 0 ? round1((hit / (hit + read)) * 100) : 100;
    });
    const activity = await safe('Не удалось получить список текущих запросов', async () => {
      const [r] = await q<{ long: number; blocked: number }>(`SELECT count(*) FILTER (WHERE state = 'active' AND now() - query_start > interval '30 seconds')::int AS long, count(*) FILTER (WHERE wait_event_type = 'Lock')::int AS blocked FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()`);
      return { available: true as const, longQueries: r.long, blockedQueries: r.blocked };
    });
    const pgStatStatements = await safe('Не удалось проверить расширение', async () => {
      const [r] = await q<{ on: boolean }>(`SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_stat_statements') AS on`);
      return r.on;
    });
    const pushSubs = await safe('Не удалось посчитать подписки', async () => ({ available: true as const, total: await this.prisma.pushSubscription.count() }));

    const qs = this.prisma.queryStats.snapshot(undefined, 15);
    const byCount = [...qs.top].sort((a, b) => b.count - a.count).slice(0, 8);
    const byTime = [...qs.top].sort((a, b) => b.count * b.avgMs - a.count * a.avgMs).slice(0, 8).map((t) => ({ ...t, totalMs: Math.round(t.count * t.avgMs) }));

    return {
      db: {
        ok,
        pool: { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount, max: pool.options.max ?? 10 },
        connections,
        size,
        tables,
        cacheHitPct,
        activity,
        pgStatStatements,
        qps: qs.perSec,
        queries: { windowSec: qs.windowSec, byCount, byTime },
      },
      pushSubs,
    };
  }
}
