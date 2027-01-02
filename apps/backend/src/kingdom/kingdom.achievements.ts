/**
 * Достижения Королевства. Выдаются сервером за совершённое действие, один раз на аккаунт: запись `ach:<id>` в том же журнале
 * наград, что и рубины за главы, поэтому повторы, переподключения и новые королевства ничего не дают дважды.
 * Рубины достижений не входят в бюджет кампании.
 */
export const ACHIEVEMENTS = {
  /** Победа над пиратами после абордажа со своей шлюпки. */
  boardingFirst: 30,
  /** Корабль пиратов уничтожен огненными стрелами. */
  fireSea: 30,
  /** Корабль пиратов захвачен. */
  newCaptain: 50,
  /** Оба корабля доведены домой (появится вместе с буксиром). */
  fleet: 30,
  /** Уйти от погони. */
  outfoxed: 20,
  /** Побег из плена, ни разу не попавшись. */
  quietShadow: 50,
  /** Лабиринт Варрена без единого неверного поворота. */
  mazeMaster: 20,
  /** Первое место в заячьих гонках. */
  hareRacer: 30,
} as const;

export type AchievementId = keyof typeof ACHIEVEMENTS;
export const ACHIEVEMENT_IDS = Object.keys(ACHIEVEMENTS) as AchievementId[];
export const achievementKey = (id: AchievementId) => `ach:${id}`;
export const isAchievement = (v: unknown): v is AchievementId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(ACHIEVEMENTS, v);
