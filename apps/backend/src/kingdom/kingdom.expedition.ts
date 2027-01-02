/**
 * Экспедиция (глава 10): сюжетные вехи, карта неизведанных земель и дальше верфь, корабль, трюм, отряд.
 * Всё состояние королевства-экспедиции лежит здесь и сохраняется одним необязательным полем `ex` (старые сохранения читаются без него).
 * Комната отдаёт сюда действия игроков и спрашивает цели; класс сам проверяет всё, что касается главы 10.
 */
import { BAY_SITE, FAREWELL_REACH, FINALE_MS, HOLD_KEYS, HOLD_NEEDS, HOLD_REACH, KIT_COST, MED_CODES, MENTIONS_MASK, MS, PORT_SITES, TOWNHALL_REACH, TRIAL, type HoldKey } from './kingdom.block2';
import { DIALOG_FAREWELL, DIALOG_HORIZON, SITES, TOWNHALL_SITE } from './kingdom.config';

/** Маска четырёх буёв. */
const TRIAL_MASK = (1 << TRIAL.buoys.length) - 1;

export type ExResult = 'ok' | 'bad' | 'far' | 'locked' | 'poor' | 'cap';

/** Что нужно знать об окружающем королевстве. */
export interface ExHost {
  chapter: number;
  /** Позиция игрока (в сети) или undefined. */
  posOf(uid: string): { x: number; y: number } | undefined;
  townhallBuilt(): boolean;
  /** Состояние изменилось: сохранить и разослать. */
  touch(): void;
  /** Одиночная игра: цифры припасов уменьшаются (`scaled`). */
  scaled(n: number): number;
  /** Сколько единиц кода лежит на общем складе. */
  stockOf(code: string): number;
  /** Забрать со склада до `n` единиц кодов `codes` (самые простые первыми); сколько взято. Еда: `food`. */
  takeStock(codes: readonly string[] | 'food', n: number): number;
  /** Игрок на палубе или не дальше `reach` от корабля. */
  nearShip(uid: string, reach: number): boolean;
  /** Игрок у причала или на палубе: не дальше `reach` от места швартовки. */
  nearBerth(uid: string, reach: number): boolean;
  /** Слот игрока. */
  slotOf(uid: string): number;
  /** Слоты и uid онлайн-игроков, которые участвуют в сцене (живые, онлайн). */
  presentUids(): string[];
  /** Сюжетный диалог (один раз для королевства). */
  story(id: number): void;
  /** Вернуть корабль к причалу после выхода за горизонт. */
  shipHome(): void;
  /** Остановить управление кораблём (начало сцены): штурвал свободен. */
  freezeShip(): void;
  /** Открыть постройку шлюпки (после спасения). */
  openDinghy(): void;
}

export interface PersistedEx {
  /** Биты сюжетных вех (MS). */
  ms?: number;
  /** Найденные упоминания островов (маска 0..2). */
  m?: number;
  /** Трюм: еда, вода, лекарства, ремнаборы. */
  h?: number[];
  /** Пройденные буи первого плавания (маска). */
  t?: number;
  /** Сцена отплытия идёт (сколько мс прошло) - после перезапуска сервера начинается заново. */
  f?: number;
  /** Выбранное направление экспедиции (0..2): куда проложен курс. */
  d?: number;
  /** Маршрут, закреплённый утверждением курса (см. `ROUTE`). У старых сохранений его нет: их путь прежний. */
  rt?: number;
  /** Ход маршрута с затонувшим кораблём (см. `SQ`). */
  sq?: number;
  /** Маршрут пиратов: шаг (`PQ`), исход (`PO`), сидят ли сейчас в плену. */
  pq?: number;
  po?: number;
  cp?: number;
}

/** Что уходит клиенту (одинаково для обоих игроков). */
export interface ExView {
  ms: number;
  m: number;
  /** Трюм по `HOLD_KEYS`. */
  h?: number[];
  /** Пройденные буи (маска). */
  t?: number;
  /** Вечер прощания: слоты игроков, которые уже готовы, и сколько игроков сейчас в игре. */
  r?: number[];
  rn?: number;
  /** Сцена отплытия: сколько мс уже идёт (или отсутствует). */
  fn?: number;
  /** Выбранное направление (0..2), если выбрано. */
  d?: number;
  /** Закреплённый маршрут и ход маршрута 0. */
  rt?: number;
  sq?: number;
  pq?: number;
  po?: number;
  cp?: number;
}

/** Маршруты трёх берегов морской карты. */
export const ROUTE = { wreck: 0, pirates: 1, rocks: 2 } as const;
/** Шаги маршрута пиратов: перехват (катсцена), погоня, бой. Дальше - исход `PO`. */
export const PQ = { spotted: 1, chase: 2, battle: 3 } as const;
/** Чем кончилась встреча с пиратами: ушли домой, потопили, захватили корабль, сбежали из плена. */
export const PO = { fled: 1, sunk: 2, captured: 3, escaped: 4 } as const;
/** Этапы маршрута с затонувшим кораблём, по порядку. */
export const SQ = { collision: 1, anchored: 2, rescued: 3, home: 4, equipped: 5, squid: 6, treasure: 7 } as const;

export class Expedition {
  ms = 0;
  mentions = 0;
  hold: number[] = HOLD_KEYS.map(() => 0);
  trial = 0;
  /** Выбранное направление экспедиции (0..2) или -1. */
  dest = -1;
  /** Закреплённый маршрут или -1. */
  private rt = -1;
  private seq = 0;
  private pirate = { q: 0, o: 0, c: false };
  /** Сцена отплытия: прошло мс или -1. */
  fin = -1;
  private ready = new Set<string>();

  constructor(private readonly host: ExHost) {}

  static restore(host: ExHost, p?: PersistedEx): Expedition {
    const e = new Expedition(host);
    if (!p) return e;
    e.ms = Number.isInteger(p.ms) ? Math.max(0, p.ms!) & 0x1ffff : 0;
    e.mentions = Number.isInteger(p.m) ? Math.max(0, p.m!) & MENTIONS_MASK : 0;
    if (Array.isArray(p.h)) e.hold = HOLD_KEYS.map((_, i) => (Number.isInteger(p.h![i]) ? Math.max(0, Math.min(9999, p.h![i])) : 0));
    e.trial = Number.isInteger(p.t) ? Math.max(0, p.t!) & TRIAL_MASK : 0;
    e.dest = Number.isInteger(p.d) && p.d! >= 0 && p.d! < PORT_SITES ? p.d! : -1;
    // старые сохранения: место порта выбирали раньше, это была бухта
    if (e.dest < 0 && e.has(MS.site)) e.dest = BAY_SITE;
    e.rt = Number.isInteger(p.rt) && p.rt! >= 0 && p.rt! < PORT_SITES ? p.rt! : -1;
    e.seq = e.rt === ROUTE.wreck && Number.isInteger(p.sq) ? Math.max(0, Math.min(SQ.treasure, p.sq!)) : 0;
    if (e.rt === ROUTE.pirates) {
      const num = (v: unknown, max: number) => (Number.isInteger(v) ? Math.max(0, Math.min(max, v as number)) : 0);
      const o = num(p.po, PO.escaped);
      e.pirate = { q: num(p.pq, PQ.battle), o, c: !o && p.cp === 1 };
    }
    // сцена, прерванная перезапуском, проигрывается заново, пока веха отплытия не поставлена
    e.fin = p.f !== undefined && !e.has(MS.voyage) && e.has(MS.gate) ? 0 : -1;
    return e;
  }

  touched(): boolean {
    return this.ms !== 0 || this.mentions !== 0 || this.hold.some((n) => n > 0) || this.trial !== 0 || this.dest >= 0;
  }

  serialize(): PersistedEx | undefined {
    if (!this.touched()) return undefined;
    return { ms: this.ms || undefined, m: this.mentions || undefined, h: this.hold.some((n) => n > 0) ? [...this.hold] : undefined, t: this.trial || undefined, f: this.fin >= 0 ? 1 : undefined, d: this.dest >= 0 ? this.dest : undefined, rt: this.route() >= 0 ? this.route() : undefined, sq: this.sq() || undefined, pq: this.pq() || undefined, po: this.po() || undefined, cp: this.captive() ? 1 : undefined };
  }

  view(): ExView {
    const v: ExView = { ms: this.ms, m: this.mentions };
    if (this.host.chapter >= 37 || this.hold.some((n) => n > 0)) v.h = [...this.hold];
    if (this.host.chapter >= 38) v.t = this.trial;
    if (this.host.chapter >= 39 && !this.has(MS.farewell)) {
      v.r = [...this.ready].map((u) => this.host.slotOf(u));
      v.rn = this.host.presentUids().length;
    }
    if (this.fin >= 0) v.fn = Math.round(this.fin);
    if (this.dest >= 0) v.d = this.dest;
    if (this.route() >= 0) v.rt = this.route();
    if (this.sq()) v.sq = this.sq();
    if (this.pq()) v.pq = this.pq();
    if (this.po()) v.po = this.po();
    if (this.captive()) v.cp = 1;
    return v;
  }

  /** Закреплённый маршрут (`ROUTE`) или -1. Перезапуск главы снимает веху курса, а с ней и маршрут. */
  route(): number {
    return this.has(MS.plan) ? this.rt : -1;
  }

  /** Пройденный этап маршрута 0 (`SQ`), 0 - ещё ничего. */
  sq(): number {
    return this.route() === ROUTE.wreck ? this.seq : 0;
  }

  /** Следующий этап маршрута 0: только по порядку и по одному, повторы ничего не делают. */
  advanceSq(n: number): boolean {
    if (this.route() !== ROUTE.wreck || n !== this.seq + 1 || n > SQ.treasure) return false;
    this.seq = n;
    if (n === SQ.home) this.host.openDinghy();
    this.host.touch();
    return true;
  }

  /**
   * Боковая ветка маршрута ещё не пройдена: шторм следующей главы не начинается, иначе он разобьёт корабль по дороге к ней.
   */
  stormHeld(): boolean {
    return (this.route() === ROUTE.wreck && this.seq < SQ.treasure) || (this.route() === ROUTE.pirates && !this.pirate.o);
  }

  pq(): number {
    return this.route() === ROUTE.pirates ? this.pirate.q : 0;
  }

  po(): number {
    return this.route() === ROUTE.pirates ? this.pirate.o : 0;
  }

  captive(): boolean {
    return this.route() === ROUTE.pirates && this.pirate.c;
  }

  /** Следующий шаг встречи с пиратами: по порядку, пока нет исхода. */
  advancePq(n: number): boolean {
    if (this.route() !== ROUTE.pirates || this.pirate.o || n !== this.pirate.q + 1 || n > PQ.battle) return false;
    this.pirate.q = n;
    this.host.touch();
    return true;
  }

  /** Все игроки в плену (`true`) или снова в клетке уже никого (`false`). Только во время встречи, после перехвата. */
  setCaptive(on: boolean): boolean {
    if (this.route() !== ROUTE.pirates || this.pirate.o || !this.pirate.q || this.pirate.c === on) return false;
    this.pirate.c = on;
    this.host.touch();
    return true;
  }

  /**
   * Исход встречи, ставится один раз (`true` только тогда - на это вешаются награды). Из плена выход только побегом,
   * побег без плена невозможен. Захват и потопление - только после боя.
   */
  finishPirates(o: number): boolean {
    const p = this.pirate;
    if (this.route() !== ROUTE.pirates || p.o || !p.q) return false;
    if (p.c ? o !== PO.escaped : o === PO.escaped) return false;
    if ((o === PO.sunk || o === PO.captured) && p.q < PQ.battle) return false;
    if (o !== PO.fled && o !== PO.sunk && o !== PO.captured && o !== PO.escaped) return false;
    p.o = o;
    p.c = false;
    this.host.touch();
    return true;
  }

  /** Нужное количество в трюме. */
  holdNeed(i: number): number {
    return this.host.scaled(HOLD_NEEDS[HOLD_KEYS[i]]);
  }

  /** Лежит в трюме по ключу (`f|q|m|k`). */
  holdOf(key: string): number {
    const i = HOLD_KEYS.indexOf(key as HoldKey);
    return i < 0 ? 0 : this.hold[i];
  }

  finaleOn(): boolean {
    return this.fin >= 0;
  }

  /** Игрок взял штурвал в главе 38. */
  onHelm() {
    if (this.host.chapter >= 38) this.set(MS.helm);
  }

  /** Ход корабля за тик: буи первого плавания, возвращение к причалу, ворота горизонта. */
  onShip(x: number, y: number, moored: boolean, docking: boolean) {
    const ch = this.host.chapter;
    if (ch >= 38 && this.has(MS.helm) && !this.has(MS.trial) && !moored) {
      let m = this.trial;
      TRIAL.buoys.forEach((b, i) => {
        if (Math.hypot(x - b.x, y - b.y) <= TRIAL.r) m |= 1 << i;
      });
      if (m !== this.trial) {
        this.trial = m;
        if (m === TRIAL_MASK) this.ms |= 1 << MS.trial;
        this.host.touch();
      }
    }
    if (ch >= 38 && this.has(MS.trial) && !this.has(MS.back) && moored && !docking) this.set(MS.back);
    if (ch >= 40 && this.has(MS.farewell) && !this.has(MS.gate) && !moored && !docking && Math.hypot(x - TRIAL.gate.x, y - TRIAL.gate.y) <= TRIAL.gate.r) {
      this.ms |= 1 << MS.gate;
      this.fin = 0;
      this.host.freezeShip();
      this.host.touch();
    }
  }

  /** Время сцены отплытия: по окончании корабль возвращается к причалу, веха и награда. */
  step(dtMs: number) {
    if (this.fin < 0) return;
    this.fin += dtMs;
    if (this.fin >= FINALE_MS) {
      this.fin = -1;
      this.ms |= 1 << MS.voyage;
      this.host.shipHome();
      this.host.story(DIALOG_HORIZON);
      this.host.touch();
    }
  }

  /** Игрок вышел из игры: его готовность к вечеру прощания снимается. */
  onOffline(uid: string) {
    if (this.ready.delete(uid)) this.host.touch();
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
   * 10.1-10.2: `give` (сдать карту в ратуше), `study` (изучить её). 10.9: морская карта перед отплытием: `mark` (упоминание 0..2),
   * `site` (направление 0..2), `plan` (утвердить курс).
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
        if (ch < 39 || !this.has(MS.studied)) return 'locked';
        if (n < 0 || n >= 3) return 'bad';
        if (this.has(MS.mentions) || (this.mentions >> n) & 1) return 'ok';
        this.mentions |= 1 << n;
        if (this.mentions === MENTIONS_MASK) this.ms |= 1 << MS.mentions;
        this.host.touch();
        return 'ok';
      }
      case 'site':
        if (ch < 39 || !this.has(MS.mentions)) return 'locked';
        if (n < 0 || n >= PORT_SITES) return 'bad';
        // курс прокладывается к любому из трёх найденных берегов; шторм в начале следующей главы всё равно приведёт к острову потерпевших
        if (this.has(MS.site)) return 'ok';
        this.dest = n;
        this.set(MS.site);
        return 'ok';
      case 'plan':
        if (ch < 39 || !this.has(MS.site)) return 'locked';
        if (this.has(MS.plan)) return 'ok';
        this.rt = this.dest;
        this.seq = 0;
        this.set(MS.plan);
        return 'ok';
      case 'load': {
        // 10.7: грузим припасы со склада в трюм (всё, что нужно и есть), у корабля
        if (ch < 37) return 'locked';
        if (!this.host.nearShip(uid, HOLD_REACH)) return 'far';
        let moved = 0;
        let lacking = false;
        HOLD_KEYS.forEach((k, i) => {
          const want = this.holdNeed(i) - this.hold[i];
          if (want <= 0) return;
          let got = 0;
          if (k === 'f') got = this.host.takeStock('food', want);
          else if (k === 'q') got = this.host.takeStock(['q'], want);
          else if (k === 'm') got = this.host.takeStock(MED_CODES, want);
          else {
            // ремнабор: дерево и железо со склада
            const n = Math.min(want, Math.floor(this.host.stockOf('w') / KIT_COST.w), Math.floor(this.host.stockOf('i') / KIT_COST.i));
            if (n > 0) {
              this.host.takeStock(['w'], n * KIT_COST.w);
              this.host.takeStock(['i'], n * KIT_COST.i);
              got = n;
            }
          }
          this.hold[i] += got;
          moved += got;
          if (got < want) lacking = true;
        });
        if (moved > 0) this.host.touch();
        return moved > 0 || !lacking ? 'ok' : 'poor';
      }
      case 'fix': {
        // 10.8: два повреждения после первого плавания, по ремнабору на каждое
        if (ch < 38 || !this.has(MS.back)) return 'locked';
        if (!this.host.nearShip(uid, HOLD_REACH)) return 'far';
        if (this.has(MS.fix2)) return 'ok';
        const ki = HOLD_KEYS.indexOf('k');
        if (this.hold[ki] <= 0) return 'poor';
        this.hold[ki]--;
        if (this.has(MS.fix1)) this.ms |= 1 << MS.fix2;
        else this.ms |= 1 << MS.fix1;
        this.host.touch();
        return 'ok';
      }
      case 'ready': {
        // 10.9: вечер прощания начинается, когда готовы все, кто сейчас в игре
        if (ch < 39) return 'locked';
        if (this.has(MS.farewell)) return 'ok';
        if (!this.has(MS.plan)) return 'locked';
        if (!this.host.nearBerth(uid, FAREWELL_REACH)) return 'far';
        for (let i = 0; i < 3; i++) if (this.hold[i] < this.holdNeed(i)) return 'poor';
        this.ready.add(uid);
        const present = this.host.presentUids();
        if (present.length > 0 && present.every((u) => this.ready.has(u))) {
          this.ms |= 1 << MS.farewell;
          this.ready.clear();
          this.host.story(DIALOG_FAREWELL);
        }
        this.host.touch();
        return 'ok';
      }
      default:
        return 'bad';
    }
  }
}
