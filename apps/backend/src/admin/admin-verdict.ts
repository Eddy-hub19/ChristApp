import { ADMIN_THRESHOLDS, type AdminThresholds } from './admin-thresholds';

export type Level = 'ok' | 'warn' | 'bad';

export type VerdictReason = { level: Level; text: string };
export type Verdict = { level: Level; headline: string; reasons: VerdictReason[] };

/** Что нужно для вердикта: все поля необязательны - если источник недоступен, он просто не участвует. */
export type VerdictInput = {
  cpuLoadPct?: number | null;
  memoryPct?: number | null;
  diskPct?: number | null;
  dbOk?: boolean | null;
  dbConnectionsPct?: number | null;
  dbCacheHitPct?: number | null;
  dbRttMs?: number | null;
  dbLongQueries?: number | null;
  dbBlockedQueries?: number | null;
  loopLagP99Ms?: number | null;
  errorsLastHour?: number | null;
  pushSent?: number;
  pushFailed?: number;
  /** null = резервных копий не найдено (настроено, но пусто); undefined = проверка недоступна. */
  backupAgeHours?: number | null;
  backupChecked?: boolean;
};

const HEADLINES: Record<Level, string> = {
  ok: 'Всё в порядке',
  warn: 'Есть замечания',
  bad: 'Есть проблема',
};

/** «Больше - хуже». */
function high(value: number | null | undefined, t: { warn: number; bad: number }): Level {
  if (value == null || !Number.isFinite(value)) return 'ok';
  return value >= t.bad ? 'bad' : value >= t.warn ? 'warn' : 'ok';
}

/** «Меньше - хуже». */
function low(value: number | null | undefined, t: { warn: number; bad: number }): Level {
  if (value == null || !Number.isFinite(value)) return 'ok';
  return value <= t.bad ? 'bad' : value <= t.warn ? 'warn' : 'ok';
}

const pct = (n: number) => `${Math.round(n)}%`;

/** Вердикт по порогам и список причин простым русским. Чистая функция: без обращений к серверу. */
export function computeVerdict(input: VerdictInput, t: AdminThresholds = ADMIN_THRESHOLDS): Verdict {
  const reasons: VerdictReason[] = [];
  const add = (level: Level, text: string) => {
    if (level !== 'ok') reasons.push({ level, text });
  };

  if (input.dbOk === false) reasons.push({ level: 'bad', text: 'База данных не отвечает: приложение не сможет сохранять и читать данные' });
  add(high(input.cpuLoadPct, t.cpuLoadPct), `Процессор загружен на ${pct(input.cpuLoadPct ?? 0)}: сервер может тормозить`);
  add(high(input.memoryPct, t.memoryPct), `Память занята на ${pct(input.memoryPct ?? 0)}: при нехватке сервер перезапустится`);
  add(high(input.diskPct, t.diskPct), `Диск заполнен на ${pct(input.diskPct ?? 0)}: скоро закончится место`);
  add(high(input.dbConnectionsPct, t.dbConnectionsPct), `Подключения к базе заняты на ${pct(input.dbConnectionsPct ?? 0)}: новым запросам может не хватить мест`);
  add(low(input.dbCacheHitPct, t.dbCacheHitPct), `База часто читает с диска (кэш ${pct(input.dbCacheHitPct ?? 0)}): запросы станут медленнее`);
  add(high(input.dbRttMs, t.dbRttMs), `База отвечает медленно: ${Math.round((input.dbRttMs ?? 0) * 10) / 10} мс на простейший запрос`);
  add(high(input.dbLongQueries, t.dbLongQueries), `В базе есть запросы дольше 30 секунд: ${input.dbLongQueries}`);
  add(high(input.dbBlockedQueries, t.dbBlockedQueries), `В базе запросы ждут друг друга (блокировки): ${input.dbBlockedQueries}`);
  add(high(input.loopLagP99Ms, t.loopLagP99Ms), `Сервер «подвисает» до ${Math.round(input.loopLagP99Ms ?? 0)} мс: игроки могут чувствовать лаги`);
  add(high(input.errorsLastHour, t.errorsLastHour), `Ошибок сервера за последний час: ${input.errorsLastHour}`);

  const sent = input.pushSent ?? 0;
  const failed = input.pushFailed ?? 0;
  if (sent + failed >= 20) add(high((failed / (sent + failed)) * 100, t.pushFailPct), `Много неудачных отправок уведомлений: ${failed} из ${sent + failed}`);

  if (input.backupChecked) {
    if (input.backupAgeHours == null) reasons.push({ level: 'warn', text: 'Резервное копирование не найдено: при поломке базы данные не удастся вернуть' });
    else add(high(input.backupAgeHours, t.backupAgeHours), `Последняя резервная копия сделана ${Math.round(input.backupAgeHours)} ч назад`);
  }

  const level: Level = reasons.some((r) => r.level === 'bad') ? 'bad' : reasons.length ? 'warn' : 'ok';
  reasons.sort((a, b) => (a.level === b.level ? 0 : a.level === 'bad' ? -1 : 1));
  return { level, headline: HEADLINES[level], reasons };
}
