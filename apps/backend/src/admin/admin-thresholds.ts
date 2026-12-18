/**
 * Пороги светофора админки (значения в %, мс, штуках). Жёлтый = «предупреждение», красный = «проблема».
 * Числа зашиты только здесь.
 */
export const ADMIN_THRESHOLDS = {
  /** Нагрузка процессора: load average за минуту, делённая на число ядер, в %. */
  cpuLoadPct: { warn: 70, bad: 90 },
  /** Память контейнера (или сервера, если лимит контейнера неизвестен), % от лимита. */
  memoryPct: { warn: 80, bad: 92 },
  /** Диск, % занято. */
  diskPct: { warn: 80, bad: 90 },
  /** Подключения к PostgreSQL, % от максимума. */
  dbConnectionsPct: { warn: 70, bad: 90 },
  /** Отклик базы на простейший запрос, мс. */
  dbRttMs: { warn: 50, bad: 200 },
  /** Серверные ошибки (5xx) за последний час, штук. */
  errorsLastHour: { warn: 5, bad: 50 },
  /** Возраст последней резервной копии, часов. */
  backupAgeHours: { warn: 36, bad: 72 },
} as const;

export type AdminThresholds = typeof ADMIN_THRESHOLDS;
