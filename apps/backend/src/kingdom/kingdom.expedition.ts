/**
 * Экспедиция (глава 10): сюжетные вехи, карта неизведанных земель и дальше верфь, корабль, трюм, отряд.
 * Всё состояние королевства-экспедиции лежит здесь и сохраняется одним необязательным полем `ex` (старые сохранения читаются без него).
 * Комната отдаёт сюда действия игроков и спрашивает цели; класс сам проверяет всё, что касается главы 10.
 */
import { BAY_SITE, MENTIONS_MASK, MS, PORT_SITES, TOWNHALL_REACH } from './kingdom.block2';
import { SITES, TOWNHALL_SITE } from './kingdom.config';

export type ExResult = 'ok' | 'bad' | 'far' | 'locked' | 'poor' | 'cap';

/** Что нужно знать об окружающем королевстве. */
export interface ExHost {
  chapter: number;
  /** Позиция игрока (в сети) или undefined. */
  posOf(uid: string): { x: number; y: number } | undefined;
  townhallBuilt(): boolean;
  /** Состояние изменилось: сохранить и разослать. */
  touch(): void;
}

export interface PersistedEx {
  /** Биты сюжетных вех (MS). */
  ms?: number;
  /** Найденные упоминания островов (маска 0..2). */
  m?: number;
}

/** Что уходит клиенту (одинаково для обоих игроков). */
export interface ExView {
  ms: number;
  m: number;
}

export class Expedition {
  ms = 0;
  mentions = 0;

  constructor(private readonly host: ExHost) {}

  static restore(host: ExHost, p?: PersistedEx): Expedition {
    const e = new Expedition(host);
    if (!p) return e;
    e.ms = Number.isInteger(p.ms) ? Math.max(0, p.ms!) & 0xffff : 0;
    e.mentions = Number.isInteger(p.m) ? Math.max(0, p.m!) & MENTIONS_MASK : 0;
    return e;
  }

  touched(): boolean {
    return this.ms !== 0 || this.mentions !== 0;
  }

  serialize(): PersistedEx | undefined {
    if (!this.touched()) return undefined;
    return { ms: this.ms || undefined, m: this.mentions || undefined };
  }

  view(): ExView {
    return { ms: this.ms, m: this.mentions };
  }

  has(id: number): boolean {
    return ((this.ms >> id) & 1) === 1;
  }

  /** Поставить веху (идемпотентно). */
  set(id: number): boolean {
    if (this.has(id)) return false;
    this.ms |= 1 << id;
    this.host.touch();
    return true;
  }

  /** Игрок вошёл в храм в главе 31 («Вернуться в древний храм»). */
  onZoneEnter(zone: number) {
    if (zone === 1 && this.host.chapter >= 31) this.set(MS.temple);
  }

  /** Осмотрена точка тайного архива: сундук отдаёт карту. */
  onArchivePoint(kind: string) {
    if (kind === 'chest' && this.host.chapter >= 31) this.set(MS.mapFound);
  }

  private nearTownhall(uid: string): boolean {
    const p = this.host.posOf(uid);
    const s = SITES[TOWNHALL_SITE];
    return !!p && Math.hypot(p.x - s.x, p.y - s.y) <= TOWNHALL_REACH;
  }

  /**
   * Действия главы 10 (одно общее сообщение клиента). Все проверки здесь: глава, предыдущие вехи, расстояние.
   * 10.1-10.2: `give` (сдать карту в ратуше), `study`, `mark` (упоминание 0..2), `site` (место порта 0..2), `plan`.
   */
  act(uid: string, op: unknown, arg?: unknown): ExResult {
    const ch = this.host.chapter;
    const n = typeof arg === 'number' && Number.isInteger(arg) ? arg : -1;
    switch (op) {
      case 'give':
        if (ch < 31 || !this.has(MS.mapFound)) return 'locked';
        if (this.has(MS.mapGiven)) return 'ok';
        if (!this.host.townhallBuilt() || !this.nearTownhall(uid)) return 'far';
        this.set(MS.mapGiven);
        return 'ok';
      case 'study':
        if (ch < 32 || !this.has(MS.mapGiven)) return 'locked';
        if (!this.host.townhallBuilt() || !this.nearTownhall(uid)) return 'far';
        this.set(MS.studied);
        return 'ok';
      case 'mark': {
        if (ch < 32 || !this.has(MS.studied)) return 'locked';
        if (n < 0 || n >= 3) return 'bad';
        if (this.has(MS.mentions) || (this.mentions >> n) & 1) return 'ok';
        this.mentions |= 1 << n;
        if (this.mentions === MENTIONS_MASK) this.ms |= 1 << MS.mentions;
        this.host.touch();
        return 'ok';
      }
      case 'site':
        if (ch < 32 || !this.has(MS.mentions)) return 'locked';
        if (n < 0 || n >= PORT_SITES) return 'bad';
        // на карте три берега, подходит только бухта: остальные мелкие или скалистые
        if (n !== BAY_SITE) return 'poor';
        this.set(MS.site);
        return 'ok';
      case 'plan':
        if (ch < 32 || !this.has(MS.site)) return 'locked';
        this.set(MS.plan);
        return 'ok';
      default:
        return 'bad';
    }
  }
}
