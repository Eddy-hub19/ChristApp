/**
 * Праздничное дополнение зимы: покупки на ярмарке, подарки, пассажирские сани и северное сияние.
 * Живёт внутри `Winter`: тот отдаёт ему сохранение, общее состояние и действия, которых не знает сам.
 */
import { FAIR_GOODS, GIFT_COLORS, GIFT_RANGE, ITEM, ITEM_MAX, STALLS, STALL_REACH, SURPRISES, TREATS, TREAT_MS } from './kingdom.fair';
import type { WinterFeature } from './kingdom.season';
import { SLEIGH, Sleigh, type SleighPose } from './kingdom.sleigh';

/** Северное сияние: доля ночей, длительность и самое раннее начало (час суток). Игровые сутки - 12 минут. */
export const AURORA = { percent: 28, ms: 150_000, dayMs: 720_000, fromHour: 22.2, spreadHours: 3 } as const;

/** Начало сияния этой ночи по часам королевства, 0 - сейчас его нет. */
export function auroraAt(seed: number, clock: number): number {
  const night = Math.floor((clock - (22 / 24) * AURORA.dayMs) / AURORA.dayMs);
  let h = Math.imul((seed | 0) ^ Math.imul(night + 7, 0x9e3779b1), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  if (h % 100 >= AURORA.percent) return 0;
  const start = Math.round((night + (AURORA.fromHour + (((h >>> 8) % 100) / 100) * AURORA.spreadHours) / 24) * AURORA.dayMs);
  return clock >= start && clock < start + AURORA.ms ? start : 0;
}

export type FestiveResult = 'ok' | 'bad' | 'far' | 'poor' | 'closed' | 'busy' | 'cap' | 'cooldown';

export interface FestiveSaved {
  /** Покупки с ярмарки по игрокам: id товара -> сколько. */
  bag?: Record<string, Record<number, number>>;
  sleigh?: SleighPose;
}

export interface FestivePlayer {
  uid: string;
  x: number;
  y: number;
  online: boolean;
  free: boolean;
}

/** То, что знает только комната. */
export interface FestiveRoomHost {
  /** Рынок (и ярмарка) открыт по игровым часам. */
  open: () => boolean;
  /** Часы королевства, мс, и seed мира: по ним решается сияние. */
  clock: () => number;
  seed: () => number;
  /** Пройдут ли здесь пассажирские сани. */
  sleighClear: (x: number, y: number) => boolean;
  /** Переложить груз рюкзак <-> сани, не больше `room` штук; сколько переложено. */
  carry: (slot: number, cargo: string[], put: boolean, room: number) => number;
}

export interface FestiveHost extends FestiveRoomHost {
  time: () => number;
  count: () => number;
  player: (slot: number) => FestivePlayer | undefined;
  move: (slot: number, x: number, y: number) => void;
  spend: (slot: number, cost: [string, number][]) => boolean;
  emit: (...e: (string | number)[]) => void;
  dirty: () => void;
  on: (f: WinterFeature) => boolean;
  changed: (save?: boolean) => void;
  snowmen: () => number[][];
  /** Занята другим зимним делом (лестница, горка). */
  busy: (slot: number) => boolean;
  /** Убрать лыжи и снежок перед тем, как взяться за сани. */
  calm: (slot: number) => void;
}

export class Festive {
  bag: Record<string, Record<number, number>> = {};
  aurora = 0;
  readonly sleigh: Sleigh;
  private treats = new Map<string, { item: number; until: number }>();
  private gifts = 0;

  constructor(private readonly host: FestiveHost) {
    this.sleigh = new Sleigh({ player: (slot) => host.player(slot), move: (slot, x, y) => host.move(slot, x, y), clear: (x, y) => host.sleighClear(x, y) });
  }

  load(saved: FestiveSaved) {
    this.bag = Object.fromEntries(Object.entries(saved.bag ?? {}).map(([uid, b]) => [uid, { ...b }]));
    this.sleigh.load(saved.sleigh);
  }

  serialize(): FestiveSaved {
    const bought = Object.keys(this.bag).length > 0;
    const sleigh = this.sleigh.serialize();
    return {
      ...(bought ? { bag: Object.fromEntries(Object.entries(this.bag).map(([uid, b]) => [uid, { ...b }])) } : {}),
      ...(sleigh ? { sleigh } : {}),
    };
  }

  /** Поля общего зимнего снимка: покупки и угощение по слотам, сияние, сани. */
  view() {
    const slots = Array.from({ length: this.host.count() }, (_, i) => this.host.player(i)!.uid);
    const h = this.sleigh.pose;
    return {
      b: slots.map((uid) => this.bag[uid] ?? {}),
      e: slots.map((uid) => {
        const t = this.treats.get(uid);
        const left = t ? Math.max(0, Math.round(t.until - this.host.time())) : 0;
        return left ? [t!.item, left] : [-1, 0];
      }),
      a: this.aurora,
      h: h ? [Math.round(h.x), Math.round(h.y), Math.round((h.ang * 180) / Math.PI), this.sleigh.puller, this.sleigh.rider, h.cargo.length] : null,
    };
  }

  /** Возможности сезона сменились: покупки остаются, из саней высаживаем. */
  apply() {
    if (!this.host.on('sleigh')) this.sleigh.releaseAll();
    if (!this.host.on('aurora')) this.aurora = 0;
  }

  onOffline(slot: number) {
    if (this.sleigh.leave(slot)) this.host.changed(false);
  }

  step(dt: number) {
    const at = this.host.on('aurora') ? auroraAt(this.host.seed(), this.host.clock()) : 0;
    if (at !== this.aurora) {
      this.aurora = at;
      this.host.changed(false);
    }
    const h = this.sleigh.pose;
    if (!this.host.on('sleigh') || !h) return;
    const roles = this.sleigh.step(dt);
    if (this.sleigh.moving) {
      this.host.emit('Xm', Math.round(h.x), Math.round(h.y), Math.round((h.ang * 180) / Math.PI));
      this.host.dirty();
    }
    if (roles) this.host.changed();
  }

  act(slot: number, op: string, arg: unknown): FestiveResult {
    const p = this.host.player(slot);
    if (!p?.online) return 'bad';
    const n = typeof arg === 'number' && Number.isInteger(arg) ? arg : -1;
    switch (op) {
      case 'buy': return this.buy(slot, p, n);
      case 'gift': return this.gift(slot, p, n);
      case 'dress': return this.dress(p, n);
      case 'sleigh': return this.sleighAct(slot, p, arg);
      default: return 'bad';
    }
  }

  has(uid: string, item: number) {
    return this.bag[uid]?.[item] ?? 0;
  }

  add(uid: string, item: number, n: number) {
    const bag = (this.bag[uid] ??= {});
    bag[item] = Math.max(0, Math.min(ITEM_MAX, (bag[item] ?? 0) + n));
    if (!bag[item]) delete bag[item];
  }

  private near(p: FestivePlayer, x: number, y: number, r: number) {
    return Math.hypot(p.x - x, p.y - y) <= r;
  }

  private buy(slot: number, p: FestivePlayer, id: number): FestiveResult {
    const goods = FAIR_GOODS[id];
    if (!this.host.on('fair') || !goods || !p.free) return 'bad';
    const [x, y] = STALLS[goods.stall];
    if (!this.near(p, x, y, STALL_REACH)) return 'far';
    if (!this.host.open()) return 'closed';
    const treat = id >= TREATS[0] && id <= TREATS[1];
    if (id === ITEM.sleigh) {
      if (!this.host.on('sleigh')) return 'bad';
      if (this.sleigh.pose) return 'cap';
    } else if (id === ITEM.skis) {
      if (this.has(p.uid, id)) return 'cap';
    } else if (treat) {
      if ((this.treats.get(p.uid)?.until ?? 0) > this.host.time()) return 'cooldown';
    } else if (this.has(p.uid, id) >= ITEM_MAX) return 'cap';
    if (!this.host.spend(slot, Object.entries(goods.cost))) return 'poor';
    if (id === ITEM.sleigh) this.sleigh.build();
    else if (treat) this.treats.set(p.uid, { item: id, until: this.host.time() + TREAT_MS });
    else this.add(p.uid, id, 1);
    this.host.emit('Xo', slot, id);
    this.host.changed();
    return 'ok';
  }

  /** Подарок напарнику (или себе, когда играешь один): коробка летит, открывается, внутри сюрприз. */
  private gift(slot: number, p: FestivePlayer, color: number): FestiveResult {
    const item = ITEM.gift + color;
    if (!this.host.on('fair') || color < 0 || color >= GIFT_COLORS || !p.free) return 'bad';
    if (!this.has(p.uid, item)) return 'poor';
    let to = slot;
    for (let i = 0; i < this.host.count(); i++) {
      const q = this.host.player(i)!;
      if (i === slot || !q.online) continue;
      if (!this.near(p, q.x, q.y, GIFT_RANGE)) return 'far';
      to = i;
    }
    const surprise = SURPRISES[this.gifts++ % SURPRISES.length];
    this.add(p.uid, item, -1);
    this.add(this.host.player(to)!.uid, surprise, 1);
    this.host.emit('Xn', slot, to, color, surprise);
    this.host.changed();
    return 'ok';
  }

  /** Надеть на ближайшего готового снеговика шляпу, шарф или метлу. */
  private dress(p: FestivePlayer, id: number): FestiveResult {
    if (!this.host.on('fair') || !this.host.on('snowmen') || id < ITEM.hat || id > ITEM.broom || !p.free) return 'bad';
    if (!this.has(p.uid, id)) return 'poor';
    const bit = 1 << (id - ITEM.hat);
    const man = this.host.snowmen().find((m) => m[3] >= 6 && this.near(p, m[1], m[2], 90) && !((m[5] ?? 0) & bit));
    if (!man) return 'far';
    man[5] = (man[5] ?? 0) | bit;
    this.add(p.uid, id, -1);
    this.host.changed();
    return 'ok';
  }

  private sleighAct(slot: number, p: FestivePlayer, op: unknown): FestiveResult {
    const h = this.sleigh;
    const pose = h.pose;
    if (!this.host.on('sleigh') || !pose) return 'bad';
    if (op === 'off') {
      if (!h.leave(slot)) return 'bad';
      this.host.changed();
      return 'ok';
    }
    if (!p.free || this.host.busy(slot)) return 'bad';
    const mine = h.puller === slot || h.rider === slot;
    if (!mine && !this.near(p, pose.x, pose.y, SLEIGH.reach)) return 'far';
    switch (op) {
      case 'rope':
        if (h.puller >= 0 || h.rider === slot) return 'busy';
        h.puller = slot;
        break;
      case 'sit':
        if (h.rider >= 0 || h.puller === slot) return 'busy';
        h.rider = slot;
        this.host.move(slot, pose.x, pose.y);
        break;
      case 'swap': {
        const puller = h.puller >= 0 ? this.host.player(h.puller) : undefined;
        if (h.moving || !puller || h.rider < 0 || !mine) return 'busy';
        const seated = h.rider;
        const ahead = h.puller;
        const at = [puller.x, puller.y] as const;
        h.puller = seated;
        h.rider = ahead;
        this.host.move(seated, at[0], at[1]);
        this.host.move(ahead, pose.x, pose.y);
        break;
      }
      case 'load':
      case 'unload':
        if (h.rider >= 0) return 'busy';
        if (!this.host.carry(slot, pose.cargo, op === 'load', SLEIGH.cargo - pose.cargo.length)) return 'poor';
        break;
      default:
        return 'bad';
    }
    this.host.calm(slot);
    this.host.changed();
    return 'ok';
  }
}
