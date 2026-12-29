import { ADMIN_THRESHOLDS } from '../admin-thresholds';
import type { HostState } from './host-metrics';

export type AlertLevel = 'warn' | 'bad';
/** `key` отличает тревоги одного вида (например, по разным контейнерам). */
export type Alert = { code: string; key: string; level: AlertLevel; value: number | null; detail: string | null };

export type AlertInput = {
  cpuPct: number | null;
  memoryPct: number | null;
  diskPct: number | null;
  dbOk: boolean;
  dbConnectionsPct: number | null;
  errorsLastHour: number;
  http: { requests: number; c5xx: number; p95Ms: number | null };
  host: HostState;
};

const DOCKER_DISK_WARN_MB = 15 * 1024;
const LOGS_WARN_MB = 1024;
const P95 = { warn: 1000, bad: 3000 };
const HTTP_5XX_PCT = { warn: 2, bad: 10 };
/** Доля ошибок и время ответа считаются только при заметном числе запросов: один медленный запрос не тревога. */
const MIN_REQUESTS = 20;

export function evaluateAlerts(i: AlertInput): Alert[] {
  const out: Alert[] = [];
  const add = (code: string, level: AlertLevel, value: number | null = null, detail: string | null = null, key = code) =>
    out.push({ code, key, level, value: value === null ? null : Math.round(value * 10) / 10, detail });
  const high = (code: string, v: number | null, t: { warn: number; bad: number }) => {
    if (v !== null && v >= t.warn) add(code, v >= t.bad ? 'bad' : 'warn', v);
  };

  const t = ADMIN_THRESHOLDS;
  if (!i.dbOk) add('db_down', 'bad');
  high('cpu', i.cpuPct, t.cpuLoadPct);
  high('memory', i.memoryPct, t.memoryPct);
  high('disk', i.diskPct, t.diskPct);
  high('db_connections', i.dbConnectionsPct, t.dbConnectionsPct);
  high('errors', i.errorsLastHour, t.errorsLastHour);
  if (i.http.requests >= MIN_REQUESTS) {
    high('http_slow', i.http.p95Ms, P95);
    high('http_5xx', (i.http.c5xx / i.http.requests) * 100, HTTP_5XX_PCT);
  }
  if (i.host.state === 'stale' || i.host.state === 'unavailable') add('collector', 'warn');
  if (i.host.state === 'ok') {
    const { containers, docker } = i.host.data;
    for (const c of containers) {
      // разовый контейнер миграций после успешного завершения - норма
      if (c.state !== 'running' && !/migrate/.test(c.name)) add('container_down', 'bad', null, c.name, `container_down:${c.name}`);
      else if (c.health === 'unhealthy') add('container_unhealthy', 'bad', null, c.name, `container_unhealthy:${c.name}`);
    }
    const images = (docker.imagesMb ?? 0) + (docker.buildCacheMb ?? 0);
    if (images >= DOCKER_DISK_WARN_MB) add('docker_disk', 'warn', images);
    if ((docker.logsMb ?? 0) >= LOGS_WARN_MB) add('docker_logs', 'warn', docker.logsMb);
  }
  return out;
}
