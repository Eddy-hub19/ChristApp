import 'reflect-metadata';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AdminController } from './admin.controller';
import { AdminGuard } from './admin.guard';
import { AdminOverviewService, HEAVY_TTL_MS, LIGHT_TTL_MS } from './admin-overview.service';
import { ADMIN_THRESHOLDS } from './admin-thresholds';
import { computeVerdict } from './admin-verdict';
import { backgroundTasks } from './background-tasks';
import { ErrorLog, maskRoute } from './error-log';

jest.mock('src/prisma/prisma.service', () => ({ PrismaService: class PrismaService {} }), { virtual: true });

describe('вердикт по порогам', () => {
  it('всё в норме -> ok без проблем', () => {
    const v = computeVerdict({ cpuLoadPct: 20, memoryPct: 40, diskPct: 50, dbOk: true, dbConnectionsPct: 10, dbRttMs: 0.3, errorsLastHour: 0, backupState: 'ok', backupAgeHours: 5 });
    expect(v).toEqual({ level: 'ok', issues: [] });
  });

  it('диск 91% -> красный; жёлтые проблемы идут после красных', () => {
    const v = computeVerdict({ diskPct: 91, memoryPct: ADMIN_THRESHOLDS.memoryPct.warn });
    expect(v.level).toBe('bad');
    expect(v.issues[0]).toEqual({ level: 'bad', code: 'disk', value: 91 });
    expect(v.issues[1].level).toBe('warn');
  });

  it('пороги: ровно на границе warn - жёлтый, на bad - красный', () => {
    expect(computeVerdict({ cpuLoadPct: 70 }).level).toBe('warn');
    expect(computeVerdict({ cpuLoadPct: 90 }).level).toBe('bad');
  });

  it('база не отвечает - красный; недоступные источники не мешают', () => {
    expect(computeVerdict({ dbOk: false }).issues[0].code).toBe('db_down');
    expect(computeVerdict({ diskPct: null, dbRttMs: undefined, backupState: null }).level).toBe('ok');
  });

  it('резервные копии: нет копий, нет доступа, не подключено и устаревшая - разные проблемы', () => {
    expect(computeVerdict({ backupState: 'empty' }).issues[0].code).toBe('backup_missing');
    expect(computeVerdict({ backupState: 'no_access' }).issues[0].code).toBe('backup_no_access');
    expect(computeVerdict({ backupState: 'not_configured' }).issues[0].code).toBe('backup_not_configured');
    expect(computeVerdict({ backupState: 'ok', backupAgeHours: 40 }).issues[0]).toMatchObject({ level: 'warn', code: 'backup_stale' });
    expect(computeVerdict({ backupState: 'ok', backupAgeHours: 80 }).level).toBe('bad');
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
      return Promise.resolve({ rows: [] });
    }),
  });
  const make = (fail = false) => {
    const pool = makePool(fail);
    const prisma = { pool };
    const metrics = { snapshot: () => ({ host: { loadAvg: [0.4, 0.3, 0.2], totalMemMb: 8000, freeMemMb: 4000 }, process: { uptimeSec: 100, rssMb: 200, heapUsedMb: 80, nodeVersion: 'v22' }, latest: { cpuPercent: 3, loopLagP99Ms: 4 } }) };
    return { svc: new AdminOverviewService(prisma as never, metrics as never), pool };
  };

  afterEach(() => {
    delete process.env.BACKUP_DIR;
  });

  it('собирает блоки и не отдаёт секретов, путей и SQL', async () => {
    process.env.DATABASE_URL = 'postgres://user:SUPERSECRET@host/db';
    const { svc } = make();
    const out = await svc.overview();
    const json = JSON.stringify(out);
    expect(json).not.toContain('SUPERSECRET');
    expect(json).not.toContain('postgres://');
    expect(out.db.connections).toMatchObject({ used: 5, max: 100, usedPct: 5 });
    expect(out.db.size).toMatchObject({ mb: 50 });
    expect(out.db.ok).toBe(true);
    expect(typeof out.db.rttMs).toBe('number');
    expect(out.db).not.toHaveProperty('queries');
    expect(out.db).not.toHaveProperty('tables');
  });

  it('сбой источников базы не ломает ответ: показатели помечены «недоступно»', async () => {
    const { svc } = make(true);
    const out = await svc.overview();
    expect(out.db.connections).toMatchObject({ available: false });
    expect(out.db.size).toMatchObject({ available: false });
    expect(out.verdict.level).toBeDefined();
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

  describe('резервные копии', () => {
    const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bk-'));

    it('BACKUP_DIR не задан -> not_configured', async () => {
      delete process.env.BACKUP_DIR;
      expect((await make().svc.overview()).backups).toEqual({ state: 'not_configured' });
    });

    it('папки нет или нет прав -> no_access (это не «копий нет»)', async () => {
      process.env.BACKUP_DIR = path.join(os.tmpdir(), 'definitely-missing-backup-dir');
      expect((await make().svc.overview()).backups).toMatchObject({ state: 'no_access', code: 'ENOENT' });
    });

    it('пустая папка -> empty', async () => {
      const d = dir();
      process.env.BACKUP_DIR = d;
      fs.writeFileSync(path.join(d, 'readme.txt'), 'x');
      expect((await make().svc.overview()).backups).toEqual({ state: 'empty' });
    });

    it('считает копии и берёт самую свежую; имена файлов наружу не уходят', async () => {
      const d = dir();
      process.env.BACKUP_DIR = d;
      fs.writeFileSync(path.join(d, 'secret-name-old.dump'), Buffer.alloc(1024));
      fs.utimesSync(path.join(d, 'secret-name-old.dump'), new Date(Date.now() - 48 * 3_600_000), new Date(Date.now() - 48 * 3_600_000));
      fs.writeFileSync(path.join(d, 'secret-name-new.dump'), Buffer.alloc(2 * 1024 * 1024));
      const out = await make().svc.overview();
      expect(out.backups).toMatchObject({ state: 'ok', count: 2, latest: { sizeMb: 2 } });
      expect((out.backups as { latest: { ageHours: number } }).latest.ageHours).toBeLessThan(1);
      expect(JSON.stringify(out)).not.toContain('secret-name');
      expect(fs.readdirSync(d)).toHaveLength(2);
    });
  });
});

describe('реестр фоновых задач', () => {
  it('фиксирует запуск, длительность и ошибку; async-ошибка не уходит в unhandled rejection', async () => {
    const reg = new (backgroundTasks.constructor as new () => typeof backgroundTasks)();
    await reg.track('ok', 1000, async () => 1)();
    await reg.track('bad', 1000, async () => { throw new TypeError('secret text'); })();
    const by = Object.fromEntries(reg.snapshot().map((t) => [t.id, t]));
    expect(by.ok).toMatchObject({ lastOk: true, runs: 1, failures: 0 });
    expect(by.bad).toMatchObject({ lastOk: false, failures: 1, lastError: 'TypeError' });
    expect(JSON.stringify(by.bad)).not.toContain('secret text');
  });

  it('синхронная ошибка пробрасывается и записывается', () => {
    const reg = new (backgroundTasks.constructor as new () => typeof backgroundTasks)();
    expect(() => reg.track('sync', 1000, () => { throw new Error('x'); })()).toThrow('x');
    expect(reg.snapshot()[0]).toMatchObject({ lastOk: false, lastError: 'Error' });
  });
});

describe('доступ', () => {
  it('контроллер админки закрыт AdminGuard целиком, обзор - в его составе', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, AdminController) as unknown[];
    expect(guards).toContain(AdminGuard);
    expect(typeof AdminController.prototype.overview).toBe('function');
  });
});
