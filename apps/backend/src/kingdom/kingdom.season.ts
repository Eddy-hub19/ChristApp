/**
 * Сезоны королевства: глобальные настройки администратора и то, что из них действует прямо сейчас.
 * Сезон - только слой поверх мира: прогресс лежит в сохранении королевства и от настроек не зависит.
 * Новый сезон (весна, осень) - ещё один id со своим набором возможностей.
 */
export const SEASON_IDS = ['winter'] as const;
export type SeasonId = (typeof SEASON_IDS)[number];

/** Порядок задаёт биты маски; клиент повторяет его в winter/config.ts. */
export const WINTER_FEATURES = ['look', 'snowfall', 'festive', 'tree', 'valley', 'rides', 'snowmen', 'decor', 'fair', 'aurora', 'sleigh'] as const;
export type WinterFeature = (typeof WINTER_FEATURES)[number];
export const winterBit = (f: WinterFeature) => 1 << WINTER_FEATURES.indexOf(f);

export interface SeasonSettings {
  enabled: boolean;
  /** ISO-время или null: без ограничения. */
  startsAt: string | null;
  endsAt: string | null;
  features: Record<WinterFeature, boolean>;
}

const allOn = () => Object.fromEntries(WINTER_FEATURES.map((f) => [f, true])) as Record<WinterFeature, boolean>;
/** Пока администратор ничего не настроил, сезон выключен. */
export const defaultSeason = (): SeasonSettings => ({ enabled: false, startsAt: null, endsAt: null, features: allOn() });

const isoOrNull = (v: unknown): string | null => (typeof v === 'string' && v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);

/** Разбор сохранённых или присланных настроек: лишнее отбрасывается, недостающее - по умолчанию. */
export function parseSeason(raw: unknown): SeasonSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<SeasonSettings>;
  const features = allOn();
  for (const f of WINTER_FEATURES) if (r.features?.[f] === false) features[f] = false;
  return { enabled: r.enabled === true, startsAt: isoOrNull(r.startsAt), endsAt: isoOrNull(r.endsAt), features };
}

export function seasonActive(s: SeasonSettings, now: number): boolean {
  if (!s.enabled) return false;
  if (s.startsAt && now < Date.parse(s.startsAt)) return false;
  return !(s.endsAt && now >= Date.parse(s.endsAt));
}

/** Маска действующих возможностей: 0 - сезона нет. Сани и лыжи без долины не работают только для саней, лыжи остаются. */
export function seasonFlags(s: SeasonSettings, now: number): number {
  if (!seasonActive(s, now)) return 0;
  return WINTER_FEATURES.reduce((m, f) => (s.features[f] ? m | winterBit(f) : m), 0);
}
