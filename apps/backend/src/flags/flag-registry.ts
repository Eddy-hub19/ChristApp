import { createHash } from 'node:crypto';
import { adminRoles } from 'src/admin/access/role-registry';

/** Разделы приложения, которые можно закрыть без деплоя. Только те, для которых проверка на сервере действительно есть. */
export const SECTIONS = ['radio', 'cinema', 'flock', 'kingdom', 'bethlehem'] as const;
export type Section = (typeof SECTIONS)[number];

/** `kingdom.chapters`: главы выше `value` открыты только аудитории. */
export const FLAG_KEYS = [...SECTIONS.map((s) => `section.${s}` as const), 'kingdom.chapters', 'maintenance'] as const;
export type FlagKey = (typeof FLAG_KEYS)[number];

export const AUDIENCES = ['all', 'none', 'admins', 'testers', 'users', 'percent'] as const;
export type Audience = (typeof AUDIENCES)[number];

export type FlagState = { key: string; audience: string; userIds: string[]; percent: number; value: number | null; message: unknown };

export const isFlagKey = (v: unknown): v is FlagKey => (FLAG_KEYS as readonly unknown[]).includes(v);
export const isAudience = (v: unknown): v is Audience => (AUDIENCES as readonly unknown[]).includes(v);

/** Постоянный «жребий» 0..99: один и тот же человек при росте процента не теряет доступ. */
export const bucketOf = (key: string, userId: string) => createHash('sha1').update(`${key}:${userId}`).digest().readUInt32BE(0) % 100;

/** Флаги в памяти процесса: проверяются на каждом запросе и подключении. Нет строки - всё открыто. */
class FlagRegistry {
  private flags = new Map<string, FlagState>();
  private testers = new Set<string>();

  private decorState = { snow: true, garland: true };

  setDecor(raw: string | null | undefined) {
    let v: { snow?: unknown; garland?: unknown } = {};
    try {
      v = JSON.parse(raw ?? '{}') as typeof v;
    } catch {
      /* битое значение: всё включено */
    }
    this.decorState = { snow: v.snow !== false, garland: v.garland !== false };
  }

  /** Сезонное оформление приложения (снег, гирлянды). */
  decor() {
    return this.decorState;
  }

  replace(flags: FlagState[], testers: Iterable<string>) {
    this.flags = new Map(flags.map((f) => [f.key, f]));
    this.testers = new Set(testers);
  }

  private inAudience(f: FlagState, userId: string | undefined): boolean {
    if (f.audience === 'all') return true;
    if (!userId) return false;
    // сотрудники видят всё, кроме того, что выключено для всех
    if (f.audience === 'none') return false;
    if (adminRoles.roleOf(userId)) return true;
    if (f.audience === 'testers') return this.testers.has(userId);
    if (f.audience === 'users') return f.userIds.includes(userId);
    if (f.audience === 'percent') return bucketOf(f.key, userId) < f.percent;
    return false;
  }

  sectionOpen(section: Section, userId: string | undefined): boolean {
    const f = this.flags.get(`section.${section}`);
    return !f || this.inAudience(f, userId);
  }

  /** Можно ли входить в королевство на этой главе. */
  chapterOpen(chapter: number, userId: string): boolean {
    const f = this.flags.get('kingdom.chapters');
    return !f || f.value === null || chapter <= f.value || this.inAudience(f, userId);
  }

  maintenance(): { on: boolean; message: Record<string, string> } {
    const f = this.flags.get('maintenance');
    return { on: f?.value === 1, message: (f?.message as Record<string, string>) ?? {} };
  }

  /** Обслуживание не касается сотрудников: им нужно проверить и выключить режим. */
  blockedByMaintenance(userId: string | undefined): boolean {
    return this.maintenance().on && !adminRoles.roleOf(userId);
  }

  closedSections(userId: string | undefined): Section[] {
    return SECTIONS.filter((s) => !this.sectionOpen(s, userId));
  }
}

export const flags = new FlagRegistry();
