import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AdminController } from './admin.controller';
import { AdminGuard } from './admin.guard';
import { AdminOverviewService, HEAVY_TTL_MS, LIGHT_TTL_MS } from './admin-overview.service';
import { ADMIN_THRESHOLDS } from './admin-thresholds';
import { computeVerdict } from './admin-verdict';
import { ErrorLog, maskRoute } from './error-log';

jest.mock('src/prisma/prisma.service', () => ({ PrismaService: class PrismaService {} }), { virtual: true });
jest.mock('src/push/push.service', () => ({ PushService: class PushService {} }), { virtual: true });

describe('вердикт по порогам', () => {
  it('всё в норме -> «Всё в порядке» без причин', () => {
    const v = computeVerdict({ cpuLoadPct: 20, memoryPct: 40, diskPct: 50, dbOk: true, dbConnectionsPct: 10, dbCacheHitPct: 99, dbRttMs: 0.3, errorsLastHour: 0, backupChecked: true, backupAgeHours: 5 });
    expect(v).toEqual({ level: 'ok', headline: 'Всё в порядке', reasons: [] });
  });

  it('диск 91% -> красный с понятной причиной; жёлтые причины идут после красных', () => {
    const v = computeVerdict({ diskPct: 91, memoryPct: ADMIN_THRESHOLDS.memoryPct.warn });
    expect(v.level).toBe('bad');
    expect(v.headline).toBe('Есть проблема');
    expect(v.reasons[0]).toEqual({ level: 'bad', text: 'Диск заполнен на 91%: скоро закончится место' });
    expect(v.reasons[1].level).toBe('warn');
  });

  it('пороги: ровно на границе warn - жёлтый, на bad - красный; кэш БД «меньше - хуже»', () => {
    expect(computeVerdict({ cpuLoadPct: 70 }).level).toBe('warn');
    expect(computeVerdict({ cpuLoadPct: 90 }).level).toBe('bad');
    expect(computeVerdict({ dbCacheHitPct: 99 }).level).toBe('ok');
    expect(computeVerdict({ dbCacheHitPct: 90 }).level).toBe('warn');
    expect(computeVerdict({ dbCacheHitPct: 80 }).level).toBe('bad');
  });

  it('база не отвечает - красный; нет резервных копий - жёлтое замечание; недоступные источники не мешают', () => {
    expect(computeVerdict({ dbOk: false }).level).toBe('bad');
    const v = computeVerdict({ backupChecked: true, backupAgeHours: null });
    expect(v.level).toBe('warn');
    expect(v.reasons[0].text).toContain('Резервное копирование не найдено');
    expect(computeVerdict({ diskPct: null, dbRttMs: undefined, backupChecked: false }).level).toBe('ok');
  });

  it('пуши: доля ошибок считается только от 20 отправок', () => {
    expect(computeVerdict({ pushSent: 1, pushFailed: 5 }).level).toBe('ok');
    expect(computeVerdict({ pushSent: 5, pushFailed: 20 }).level).toBe('bad');
  });
});

describe('журнал ошибок без личных данных', () => {
  it('маска маршрута убирает id, токены и строку запроса', () => {
    expect(maskRoute('GET', '/api/members/9f1c2a3e-1111-2222-3333-444455556666/flock?email=a@b.c&token=secret')).toBe('GET /api/members/:id/flock');
    expect(maskRoute('POST', '/push/unsubscribe/123456')).toBe('POST /push/unsubscribe/:id');
    expect(maskRoute('GET', '/x/abcdefghijklmnopqrstuvwxyz0123')).toBe('GET /x/:id');
  });

  it('считает за час и сутки, хранит только время, код, маршрут и тип', () => {
    const log = new ErrorLog();
    const now = 1_000_000_000;
    log.record({ at: now - 10 * 60_000, status: 500, route: 'GET /a', kind: 'Error' });
    log.record({ at: now - 5 * 3_600_000, status: 503, route: 'GET /b', kind: 'Error' });
    const s = log.summary(now);
    expect(s.lastHour).toBe(1);
    expect(s.last24h).toBe(2);
    expect(Object.keys(s.recent[0]).sort()).toEqual(['at', 'kind', 'route', 'status']);
  });
});

describe('AdminOverviewService', () => {
  const makePool = (fail = false) => ({
    totalCount: 3,
    idleCount: 2,
    waitingCount: 0,
    options: { max: 10 },
    query: jest.fn((text: string) => {
      if (fail && !text.startsWith('SELECT 1')) return Promise.reject(new Error('boom'));
      if (text.startsWith('SELECT 1')) return Promise.resolve({ rows: [{}] });
      if (text.includes('max_connections')) return Promise.resolve({ rows: [{ used: 5, max: 100 }] });
      if (text.includes('pg_database_size')) return Promise.resolve({ rows: [{ bytes: String(50 * 1024 * 1024) }] });
      if (text.includes('pg_total_relation_size')) return Promise.resolve({ rows: [{ name: 'Message', bytes: String(20 * 1024 * 1024) }] });
      if (text.includes('blks_hit')) return Promise.resolve({ rows: [{ hit: '990', read: '10' }] });
      if (text.includes('pg_stat_activity')) return Promise.resolve({ rows: [{ long: 0, blocked: 0 }] });
      if (text.includes('pg_extension')) return Promise.resolve({ rows: [{ on: false }] });
      return Promise.resolve({ rows: [] });
    }),
  });
  const make = (fail = false) => {
    const pool = makePool(fail);
    const prisma = { pool, pushSubscription: { count: jest.fn().mockResolvedValue(118) }, queryStats: { snapshot: jest.fn(() => ({ windowSec: 300, total: 10, perSec: 0.5, series: [], top: [{ label: 'UPDATE PushSubscription', count: 2000, perSec: 6.7, avgMs: 2 }, { label: 'SELECT User', count: 60, perSec: 0.2, avgMs: 30 }] })) } };
    const metrics = { snapshot: () => ({ host: { loadAvg: [0.4, 0.3, 0.2], totalMemMb: 8000, freeMemMb: 4000 }, process: { uptimeSec: 100, rssMb: 200, heapUsedMb: 80, nodeVersion: 'v22' }, latest: { cpuPercent: 3, loopLagP99Ms: 1 } }) };
    const latency = { latest: () => ({ medianMs: 0.2, p95Ms: 0.3 }) };
    const push = { deliveryStats: { snapshot: () => ({ chat: { sent: 3, failed: 0, removed: 0, retried: 0, errors: {} } }) } };
    return { svc: new AdminOverviewService(prisma as never, metrics as never, latency as never, push as never), pool, prisma };
  };

  it('собирает блоки и не отдаёт секретов, адресов подписок и путей', async () => {
    process.env.DATABASE_URL = 'postgres://user:SUPERSECRET@host/db';
    process.env.WEB_PUSH_PRIVATE_KEY = 'PRIVATEKEYVALUE';
    const { svc } = make();
    const out = await svc.overview();
    const json = JSON.stringify(out);
    expect(json).not.toContain('SUPERSECRET');
    expect(json).not.toContain('PRIVATEKEYVALUE');
    expect(json).not.toContain('postgres://');
    expect(out.db.connections).toMatchObject({ used: 5, max: 100, usedPct: 5 });
    expect(out.db.size).toMatchObject({ mb: 50 });
    expect(out.db.cacheHitPct).toBe(99);
    expect(out.db.queries.byTime[0]).toMatchObject({ label: 'UPDATE PushSubscription', totalMs: 4000 }); // 2000 x 2 мс против 60 x 30 = 1800 мс
    expect(out.db.queries.byCount[0].label).toBe('UPDATE PushSubscription');
  });

  it('сбой источников базы не ломает ответ: показатели помечены «недоступно»', async () => {
    const { svc } = make(true);
    const out = await svc.overview();
    expect(out.db.connections).toMatchObject({ available: false });
    expect(out.db.tables).toMatchObject({ available: false });
    expect(out.verdict.level).toBeDefined();
    expect(out.tasks).toMatchObject({ available: false });
  });

  it('кэш: повторный запрос в пределах TTL не ходит в базу; тяжёлые - раз в минуту', async () => {
    const { svc, pool } = make();
    const t0 = 1_000_000;
    await svc.overview(t0);
    const calls = pool.query.mock.calls.length;
    await svc.overview(t0 + LIGHT_TTL_MS + 1);
    expect(pool.query.mock.calls.length).toBe(calls);
    await svc.overview(t0 + HEAVY_TTL_MS + 1);
    expect(pool.query.mock.calls.length).toBeGreaterThan(calls);
  });

  it('ограничение частоты: не больше 30 обращений в минуту', () => {
    const { svc } = make();
    for (let i = 0; i < 30; i++) expect(svc.tooMany(5000)).toBe(false);
    expect(svc.tooMany(5000)).toBe(true);
    expect(svc.tooMany(5000 + 61_000)).toBe(false);
  });
});

describe('доступ', () => {
  it('контроллер админки закрыт AdminGuard целиком, обзор - в его составе', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, AdminController) as unknown[];
    expect(guards).toContain(AdminGuard);
    expect(typeof AdminController.prototype.overview).toBe('function');
  });
});
