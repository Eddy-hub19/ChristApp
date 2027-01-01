/**
 * Корабль экспедиции на стапеле (глава 10): этапы постройки из материалов, которые приносят овечки, и спуск на воду.
 * Не знает про комнату: нужное берёт через `ShipHost`, поэтому проверяется без сети и таймеров.
 */
import { DINGHY, SHIP, SHIP_CODES, SHIP_STAGES, type ShipCode } from './kingdom.block2';
import type { PersistedNav } from './kingdom.sail';

export type ShipResult = 'ok' | 'bad' | 'poor' | 'busy' | 'none' | 'locked';

export interface ShipHost {
  /** Верфь и склад верфи построены. */
  yardReady(): boolean;
  touch(): void;
}

export interface PersistedShip {
  /** Версия раскладки этапов: нет - старые 8 этапов, 2 - нынешние 9. */
  v?: 2;
  /** Построено этапов. */
  s?: number;
  /** Сдано в текущий этап, по порядку SHIP_CODES. */
  d?: number[];
  /** Старые сохранения: этап был начат, материалы уже списаны. */
  b?: number;
  /** Спуск: 1 идёт, 2 на воде. */
  l?: number;
  /** Сколько мс спуска прошло. */
  t?: number;
  /** Ход корабля после спуска (положение, якорь, паруса, швартовка). */
  n?: PersistedNav;
  /** Шлюпка (открыта сюжетом). */
  g?: PersistedDinghy;
  /** Снаряжение маршрутов: [костюм 0/1, гарпунов, клад привязан 0/1, огненных стрел]. */
  k?: number[];
  /** Трофейный пиратский корабль: [x, y, курс*1000, на буксире 0/1, приведён домой 0/1]. */
  r?: number[];
  j?: number[];
  w?: number;
}

export interface PersistedDinghy {
  /** Построено частей. */
  s?: number;
  /** Сдано в текущую часть, по порядку SHIP_CODES. */
  d?: number[];
  /** Спущена на воду: [x, y, угол в градусах]. Нет - на борту. */
  o?: number[];
}

const STAGES = SHIP_STAGES.length;
const none = (): number[] => SHIP_CODES.map(() => 0);

/** Постройка шлюпки по частям. Где она сейчас (на борту или на воде) знает комната: на воде она обычная лодка с id `DINGHY.id`. */
export class DinghyBuild {
  open = false;
  stage = 0;
  delivered: number[] = none();

  constructor(private readonly touch: () => void) {}

  restore(s?: PersistedDinghy) {
    if (!s || typeof s !== 'object') return;
    const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
    this.open = true;
    this.stage = int(s.s, DINGHY.stages.length);
    const need = DINGHY.stages[this.stage];
    if (need && Array.isArray(s.d)) this.delivered = SHIP_CODES.map((c, i) => int(s.d![i], need[c] ?? 0));
  }

  serialize(): PersistedDinghy | undefined {
    if (!this.open) return undefined;
    return { s: this.stage || undefined, d: this.delivered.some((n) => n > 0) ? [...this.delivered] : undefined };
  }

  done(): boolean {
    return this.stage >= DINGHY.stages.length;
  }

  remaining(code: string): number {
    const i = (SHIP_CODES as readonly string[]).indexOf(code);
    const need = DINGHY.stages[this.stage];
    return !this.open || i < 0 || !need ? 0 : (need[SHIP_CODES[i]] ?? 0) - this.delivered[i];
  }

  add(code: string): boolean {
    if (this.remaining(code) <= 0) return false;
    this.delivered[(SHIP_CODES as readonly string[]).indexOf(code)]++;
    if (SHIP_CODES.every((c) => this.remaining(c) <= 0)) {
      this.stage++;
      this.delivered = none();
    }
    this.touch();
    return true;
  }
}

export class ShipBuild {
  /** Законченные этапы 0..9. */
  stage = 0;
  /** Сдано в текущий этап, по порядку SHIP_CODES. */
  delivered: number[] = none();
  /** 0 на стапеле, 1 спускается, 2 на воде. */
  launch: 0 | 1 | 2 = 0;
  launchT = 0;
  /** Водолазный костюм, запас гарпунов и канат на кладе. */
  gear = { suit: false, spears: 0, hooked: false, flames: 0 };
  /** Захваченный у пиратов корабль: свой идентификатор - это поле (трофей всегда один), положение и курс. */
  trophy: { x: number; y: number; h: number; towed: boolean; home: boolean } | null = null;
  /** Сделанное в плену (вещи, ворота, клин, канаты, якорь); `null` - не в плену. */
  prison: { gear: boolean; gate: boolean; wedged: number; ropes: number; anchor: boolean; caught: boolean } | null = null;
  /** Разбит о риф: ставится только в момент крушения, корабля (палубы, шлюпки, верфи) больше нет. Трофея это не касается. */
  wrecked = false;
  readonly dinghy: DinghyBuild;

  constructor(private readonly host: ShipHost) {
    this.dinghy = new DinghyBuild(() => host.touch());
  }

  static restore(host: ShipHost, s?: PersistedShip): ShipBuild {
    const b = new ShipBuild(host);
    if (!s || typeof s !== 'object') return b;
    const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
    if (s.v === 2) {
      b.stage = int(s.s, STAGES);
      const need = b.nextNeed();
      if (need && Array.isArray(s.d)) b.delivered = SHIP_CODES.map((c, i) => int(s.d![i], need[c] ?? 0));
    } else {
      // старые 8 этапов: начатый этап уже оплачен и засчитывается; бывшие «мачты и каюта» стали двумя этапами
      const old = Math.min(STAGES - 1, int(s.s, STAGES - 1) + (s.b ? 1 : 0));
      b.stage = old <= 4 ? old : old + 1;
    }
    if (b.stage >= STAGES && (s.l === 1 || s.l === 2)) {
      b.launch = s.l;
      b.launchT = b.launch === 1 ? Math.min(SHIP.launchMs - 1, int(s.t, 1e9)) : 0;
    }
    if (b.launch === 2) b.dinghy.restore(s.g);
    if (b.launch === 2 && Array.isArray(s.k)) b.gear = { suit: !!s.k[0], spears: int(s.k[1], 999), hooked: !!s.k[2], flames: int(s.k[3], 999) };
    if (b.launch === 2 && Array.isArray(s.r) && s.r.length >= 3 && s.r.every((v) => Number.isFinite(v))) b.trophy = { x: s.r[0], y: s.r[1], h: s.r[2] / 1000, towed: !!s.r[3], home: !!s.r[4] };
    if (b.launch === 2 && Array.isArray(s.j)) b.prison = { gear: !!s.j[0], gate: !!s.j[1], wedged: int(s.j[2], 2) - 1, ropes: int(s.j[3], 3), anchor: !!s.j[4], caught: !!s.j[5] };
    if (b.launch === 2 && s.w === 1) b.wrecked = true;
    return b;
  }

  touched(): boolean {
    return this.stage > 0 || this.launch > 0 || this.delivered.some((n) => n > 0);
  }

  serialize(): PersistedShip | undefined {
    if (!this.touched()) return undefined;
    return { v: 2, s: this.stage || undefined, d: this.delivered.some((n) => n > 0) ? [...this.delivered] : undefined, l: this.launch || undefined, t: this.launch === 1 ? Math.round(this.launchT) : undefined, g: this.dinghy.serialize(), k: this.gear.suit || this.gear.spears || this.gear.flames ? [this.gear.suit ? 1 : 0, this.gear.spears, this.gear.hooked ? 1 : 0, this.gear.flames] : undefined, r: this.trophy ? [Math.round(this.trophy.x), Math.round(this.trophy.y), Math.round(this.trophy.h * 1000), this.trophy.towed ? 1 : 0, this.trophy.home ? 1 : 0] : undefined, j: this.prison ? [this.prison.gear ? 1 : 0, this.prison.gate ? 1 : 0, this.prison.wedged + 1, this.prison.ropes, this.prison.anchor ? 1 : 0, this.prison.caught ? 1 : 0] : undefined, w: this.wrecked ? 1 : undefined };
  }

  /** Строка для клиента: [этапов, 0, 0, спуск, прошло мс спуска, 0]. Сданное в этап идёт отдельным полем (`delivered`). */
  row(): number[] {
    return [this.stage, 0, 0, this.launch, Math.round(this.launchT), 0];
  }

  done(): boolean {
    return this.stage >= STAGES;
  }

  /** Материалы следующего этапа (пусто, если корабль закончен). */
  nextNeed(): Partial<Record<ShipCode, number>> | undefined {
    return this.stage < STAGES ? SHIP_STAGES[this.stage].need : undefined;
  }

  /** Сколько ещё материала `code` ждёт текущий этап. */
  remaining(code: string): number {
    const i = (SHIP_CODES as readonly string[]).indexOf(code);
    const need = this.nextNeed();
    return i < 0 || !need ? 0 : (need[SHIP_CODES[i]] ?? 0) - this.delivered[i];
  }

  /** Принять один предмет в текущий этап. false - не нужен. Последний нужный предмет закрывает этап. */
  add(code: string): boolean {
    if (!this.host.yardReady() || this.launch > 0 || this.remaining(code) <= 0) return false;
    this.delivered[(SHIP_CODES as readonly string[]).indexOf(code)]++;
    if (SHIP_CODES.every((c) => this.remaining(c) <= 0)) {
      this.stage++;
      this.delivered = none();
    }
    this.host.touch();
    return true;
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

  step(dt: number) {
    if (this.launch !== 1) return;
    this.launchT += dt;
    if (this.launchT >= SHIP.launchMs) {
      this.launch = 2;
      this.launchT = 0;
      this.host.touch();
    }
  }
}
