import { ADMIN_THRESHOLDS, type AdminThresholds } from './admin-thresholds';

export type Level = 'ok' | 'warn' | 'bad';

/** Проблема в виде кода и числа: текст и рекомендацию подбирает интерфейс на языке пользователя. */
export type VerdictIssue = { level: Level; code: IssueCode; value?: number };
export type Verdict = { level: Level; issues: VerdictIssue[] };

export type IssueCode = 'db_down' | 'cpu' | 'memory' | 'disk' | 'db_connections' | 'db_slow' | 'errors' | 'backup_missing' | 'backup_stale' | 'backup_no_access' | 'backup_not_configured';

export type BackupState = 'ok' | 'empty' | 'no_access' | 'not_configured';

/** Все поля необязательны: недоступный источник в вердикте не участвует (значения не выдумываются). */
export type VerdictInput = {
  cpuLoadPct?: number | null;
  memoryPct?: number | null;
  diskPct?: number | null;
  dbOk?: boolean | null;
  dbConnectionsPct?: number | null;
  dbRttMs?: number | null;
  errorsLastHour?: number | null;
  backupState?: BackupState | null;
  backupAgeHours?: number | null;
};

const rank = (l: Level) => (l === 'bad' ? 0 : 1);

function high(value: number | null | undefined, t: { warn: number; bad: number }): Level {
  if (value == null || !Number.isFinite(value)) return 'ok';
  return value >= t.bad ? 'bad' : value >= t.warn ? 'warn' : 'ok';
}

/** Чистая функция: без обращений к серверу. Красные проблемы идут первыми. */
export function computeVerdict(input: VerdictInput, t: AdminThresholds = ADMIN_THRESHOLDS): Verdict {
  const issues: VerdictIssue[] = [];
  const add = (level: Level, code: IssueCode, value?: number) => {
    if (level !== 'ok') issues.push({ level, code, ...(value === undefined ? {} : { value: Math.round(value * 10) / 10 }) });
  };

  if (input.dbOk === false) issues.push({ level: 'bad', code: 'db_down' });
  add(high(input.cpuLoadPct, t.cpuLoadPct), 'cpu', input.cpuLoadPct ?? 0);
  add(high(input.memoryPct, t.memoryPct), 'memory', input.memoryPct ?? 0);
  add(high(input.diskPct, t.diskPct), 'disk', input.diskPct ?? 0);
  add(high(input.dbConnectionsPct, t.dbConnectionsPct), 'db_connections', input.dbConnectionsPct ?? 0);
  add(high(input.dbRttMs, t.dbRttMs), 'db_slow', input.dbRttMs ?? 0);
  add(high(input.errorsLastHour, t.errorsLastHour), 'errors', input.errorsLastHour ?? 0);

  if (input.backupState === 'empty') add('warn', 'backup_missing');
  else if (input.backupState === 'no_access') add('warn', 'backup_no_access');
  else if (input.backupState === 'not_configured') add('warn', 'backup_not_configured');
  else if (input.backupState === 'ok' && input.backupAgeHours != null) add(high(input.backupAgeHours, t.backupAgeHours), 'backup_stale', input.backupAgeHours);

  issues.sort((a, b) => rank(a.level) - rank(b.level));
  const level: Level = issues.some((i) => i.level === 'bad') ? 'bad' : issues.length ? 'warn' : 'ok';
  return { level, issues };
}
