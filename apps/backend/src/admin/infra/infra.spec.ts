import { HttpMetrics } from 'src/observability/http-metrics';
import { evaluateAlerts, type AlertInput } from './alerts';
import { parseHostMetrics, readHostMetrics } from './host-metrics';
import { downsample, type Sample } from './infra.service';

const base: AlertInput = { cpuPct: 10, memoryPct: 30, diskPct: 40, dbOk: true, dbConnectionsPct: 5, errorsLastHour: 0, http: { requests: 100, c5xx: 0, p95Ms: 100 }, host: { state: 'not_configured' } };

describe('инфраструктура', () => {
  it('HTTP: ошибки, среднее и перцентили; окно сбрасывается', () => {
    const m = new HttpMetrics();
    for (let i = 1; i <= 100; i++) m.record(i > 98 ? 500 : i > 95 ? 404 : 200, i);
    expect(m.take()).toEqual({ requests: 100, c4xx: 3, c5xx: 2, avgMs: 51, p95Ms: 95, p99Ms: 99 });
    expect(m.take()).toMatchObject({ requests: 0, avgMs: null, p95Ms: null });
  });

  it('из файла сборщика берутся только известные поля', () => {
    const d = parseHostMetrics({ collectedAt: new Date().toISOString(), secret: 'x', containers: [{ name: 'db', state: 'running', env: ['PASSWORD=1'] }], memory: { usedMb: 1, totalMb: 2 } });
    expect(JSON.stringify(d)).not.toMatch(/PASSWORD|secret/);
    expect(d).toMatchObject({ memory: { usedMb: 1, totalMb: 2 }, containers: [{ name: 'db', state: 'running', health: null, restarts: 0 }] });
    expect(parseHostMetrics({ collectedAt: 'вчера' })).toBeNull();
  });

  it('без файла и с битым путём показатели хоста не выдумываются', async () => {
    expect(await readHostMetrics('')).toEqual({ state: 'not_configured' });
    expect(await readHostMetrics('/nope/host.json')).toEqual({ state: 'unavailable' });
  });

  it('тревоги: пороги, контейнеры и место под Docker', () => {
    expect(evaluateAlerts(base)).toEqual([]);
    const host = { state: 'ok' as const, data: parseHostMetrics({ collectedAt: new Date().toISOString(), containers: [{ name: 'x-backend-1', state: 'exited' }, { name: 'x-migrate-1', state: 'exited' }], docker: { imagesMb: 20000, logsMb: 10 } })! };
    const codes = evaluateAlerts({ ...base, diskPct: 95, http: { requests: 100, c5xx: 20, p95Ms: 1500 }, host }).map((a) => `${a.key}:${a.level}`);
    expect(codes).toEqual(['disk:bad', 'http_slow:warn', 'http_5xx:bad', 'container_down:x-backend-1:bad', 'docker_disk:warn']);
    // мало запросов - не тревога
    expect(evaluateAlerts({ ...base, http: { requests: 2, c5xx: 2, p95Ms: 9000 } })).toEqual([]);
  });

  it('история прореживается: запросы складываются, перцентиль - худший', () => {
    const s = (req: number, p95: number, cpu: number) => ({ req, p95, cpu, c4xx: 0, c5xx: 0 }) as Sample;
    const out = downsample([{ at: new Date(0), data: s(1, 10, 20) }, { at: new Date(60_000), data: s(2, 30, 40) }], 1);
    expect(out).toEqual([expect.objectContaining({ req: 3, p95: 30, cpu: 30, at: new Date(60_000).toISOString() })]);
  });
});
