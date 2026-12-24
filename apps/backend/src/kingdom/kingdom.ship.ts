/**
 * Корабль экспедиции на стапеле (глава 10): этапы постройки, работа корабелов и спуск на воду.
 * Не знает про комнату: нужное берёт через `ShipHost`, поэтому проверяется без сети и таймеров.
 */
import { SHIP, SHIP_STAGES, type ShipCode } from './kingdom.block2';
import type { PersistedNav } from './kingdom.sail';

export type ShipResult = 'ok' | 'bad' | 'poor' | 'busy' | 'none' | 'locked';

export interface ShipHost {
  /** Верфь и склад верфи построены. */
  yardReady(): boolean;
  /** Списать материалы этапа со склада верфи (всё или ничего). */
  spend(need: Partial<Record<ShipCode, number>>): boolean;
  /** Остаток материалов на складе верфи (для проверки «хватает ли»). */
  have(code: ShipCode): number;
  /** Суммарный вес бригады корабелов (0 - ночью и без корабелов). */
  crew(): number;
  touch(): void;
}

export interface PersistedShip {
  /** Построено этапов. */
  s?: number;
  /** Прогресс текущего этапа, мс (в единицах нормальной скорости). */
  p?: number;
  /** Этап начат (материалы списаны). */
  b?: number;
  /** Спуск: 1 идёт, 2 на воде. */
  l?: number;
  /** Сколько мс спуска прошло. */
  t?: number;
  /** Ход корабля после спуска (положение, якорь, паруса, швартовка). */
  n?: PersistedNav;
}

const STAGES = SHIP_STAGES.length;

export class ShipBuild {
  /** Законченные этапы 0..8. */
  stage = 0;
  building = false;
  p = 0;
  /** 0 на стапеле, 1 спускается, 2 на воде. */
  launch: 0 | 1 | 2 = 0;
  launchT = 0;
  private syncAt = 0;
  /** Скорость (в %), о которой знают клиенты. */
  private sentRate = 0;

  constructor(private readonly host: ShipHost) {}

  static restore(host: ShipHost, s?: PersistedShip): ShipBuild {
    const b = new ShipBuild(host);
    if (!s || typeof s !== 'object') return b;
    const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
    b.stage = int(s.s, STAGES);
    b.building = !!s.b && b.stage < STAGES;
    b.p = b.building ? Math.min(SHIP_STAGES[b.stage].ms, int(s.p, 1e9)) : 0;
    if (b.stage >= STAGES && (s.l === 1 || s.l === 2)) {
      b.launch = s.l;
      b.launchT = b.launch === 1 ? Math.min(SHIP.launchMs - 1, int(s.t, 1e9)) : 0;
    }
    return b;
  }

  touched(): boolean {
    return this.stage > 0 || this.building || this.launch > 0;
  }

  serialize(): PersistedShip | undefined {
    if (!this.touched()) return undefined;
    return { s: this.stage || undefined, p: this.building ? Math.round(this.p) : undefined, b: this.building ? 1 : undefined, l: this.launch || undefined, t: this.launch === 1 ? Math.round(this.launchT) : undefined };
  }

  /** Строка для клиента: [этапов, прогресс, начат, спуск, прошло мс спуска, скорость стройки в %]. Клиент сам продолжает полосу по этой скорости. */
  row(): number[] {
    this.sentRate = this.building ? Math.round(this.rate() * 100) : 0;
    return [this.stage, Math.round(this.p), this.building ? 1 : 0, this.launch, Math.round(this.launchT), this.sentRate];
  }

  /** Скорость стройки: 1 при полной бригаде из двух корабелов, 0 - никто не работает. */
  rate(): number {
    return Math.max(0, this.host.crew()) / SHIP.crewRef;
  }

  done(): boolean {
    return this.stage >= STAGES;
  }

  /** Материалы следующего этапа (пусто, если корабль закончен). */
  nextNeed(): Partial<Record<ShipCode, number>> | undefined {
    return this.stage < STAGES ? SHIP_STAGES[this.stage].need : undefined;
  }

  /** Начать следующий этап: материалы списываются со склада верфи, дальше стройка идёт силами корабелов. */
  start(): ShipResult {
    if (!this.host.yardReady()) return 'locked';
    if (this.launch > 0) return 'bad';
    if (this.done()) return 'none';
    if (this.building) return 'busy';
    if (!this.host.spend(SHIP_STAGES[this.stage].need)) return 'poor';
    this.building = true;
    this.p = 0;
    this.host.touch();
    return 'ok';
  }

  /** Спустить готовый корабль со стапеля на воду (один раз). */
  launchNow(): ShipResult {
    if (!this.host.yardReady()) return 'locked';
    if (!this.done()) return 'none';
    if (this.launch > 0) return 'busy';
    this.launch = 1;
    this.launchT = 0;
    this.host.touch();
    return 'ok';
  }

  step(dt: number, now: number) {
    if (this.launch === 1) {
      this.launchT += dt;
      if (this.launchT >= SHIP.launchMs) {
        this.launch = 2;
        this.launchT = 0;
        this.host.touch();
      }
      return;
    }
    if (!this.building || !this.host.yardReady()) return;
    const k = this.rate();
    // ночью или без бригады стройка стоит: клиентам нужно знать об этом сразу, иначе полоса уйдёт вперёд
    if (Math.round(k * 100) !== this.sentRate) {
      this.syncAt = now + 4000;
      this.host.touch();
    }
    if (k <= 0) return;
    this.p += dt * k;
    const ms = SHIP_STAGES[this.stage].ms;
    if (this.p >= ms) {
      this.stage++;
      this.building = false;
      this.p = 0;
      this.syncAt = 0;
      this.host.touch();
    } else if (now >= this.syncAt) {
      this.syncAt = now + 4000;
      this.host.touch();
    }
  }
}
