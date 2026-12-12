/** Настройки «Запоминания стихов». Клиент получает их из GET /memorize, чтобы значения не расходились с сервером. */
export const MEMORIZE_CONFIG = {
  /** Сколько стихов (карточек) можно учить одновременно (выученные не считаются). */
  maxActive: 50,
  /** Сколько стихов подряд можно взять одной карточкой. */
  maxRangeVerses: 5,
  /**
   * Интервалы между повторениями в днях: после достижения ступени k (1..N) следующее повторение через intervalsDays[k-1] дней.
   * Верный ответ на последней ступени = «выучен».
   */
  intervalsDays: [1, 2, 4, 7, 14, 30],
  /** На сколько ступеней падает стих при ошибке, по текущей ступени (0..N). Стих возвращается в очередь на сегодня. */
  failDrop: [0, 1, 1, 1, 2, 2, 2],
  /** Порог точности для «Напиши по памяти» (доля верных слов 0..1). Почти верно: от nearThreshold до порога. */
  accuracyThreshold: 0.85,
  nearThreshold: 0.65,
  /** Задания по ступеням (0..N): клиент выбирает из списка по кругу; ступень растёт - добавляются сложные. */
  tasksByLevel: [
    ['read', 'cloze'],
    ['cloze', 'firstLetters'],
    ['firstLetters', 'order'],
    ['order', 'guessRef'],
    ['write', 'guessRef'],
    ['write', 'order'],
    ['write', 'guessRef'],
  ],
  /** Сколько карточек отдаём в очередь за раз. */
  queueLimit: 50,
  /**
   * Награды. В первой версии отключены (нули). Включить: rubiesPerLearnedVerse > 0 - за каждый выученный стих один раз
   * (идемпотентно, флаг rewardGrantedAt), суммарно не больше dailyCapRubies в сутки (0 - без дополнительного потолка).
   * Выплата идёт тем же путём, что и награды за задания («не входит в потолок арены»).
   */
  rewards: { rubiesPerLearnedVerse: 0, dailyCapRubies: 0 },
  /** Лимит частоты запросов на запись (добавить/удалить/ответить) на человека. */
  writeRateLimit: { windowMs: 60_000, max: 90 },
} as const;

export type MemorizeTask = 'read' | 'cloze' | 'firstLetters' | 'order' | 'write' | 'guessRef';
export const MEMORIZE_TASKS: readonly MemorizeTask[] = ['read', 'cloze', 'firstLetters', 'order', 'write', 'guessRef'];
