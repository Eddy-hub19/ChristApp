/** Ярмарка, сани и сияние на клиенте: присланное сервером и местное сглаживание. Живёт внутри `WinterClient`. */
import { FAIR_GOODS, GIFT_COLORS, GIFT_RANGE, ITEM, SLEIGH, STALLS, STALL_REACH } from "./fairConfig";

export interface FestiveView {
  /** По слотам: id товара -> сколько. */
  b?: Record<number, number>[];
  /** По слотам: [угощение, сколько мс ещё в копытцах]. */
  e?: number[][];
  a?: number;
  /** [x, y, градусы, кто тянет, кто сидит, груз]. */
  h?: number[] | null;
}

export interface SleighView {
  x: number;
  y: number;
  ang: number;
  tx: number;
  ty: number;
  tang: number;
  puller: number;
  rider: number;
  cargo: number;
  moving: boolean;
  movedAt: number;
}

export interface GiftFlight {
  from: number;
  to: number;
  color: number;
  item: number;
  born: number;
}

export const GIFT_MS = 3200;

export class Festive {
  bag: Record<number, number>[] = [];
  private treats: [number, number][] = [];
  aurora = 0;
  sleigh: SleighView | null = null;
  gifts: GiftFlight[] = [];

  apply(v: FestiveView, now: number) {
    this.bag = v.b ?? [];
    this.treats = (v.e ?? []).map(([item, left]) => [item, now + left]);
    this.aurora = v.a ?? 0;
    const h = v.h;
    if (!h) {
      this.sleigh = null;
      return;
    }
    const [x, y, deg, puller, rider, cargo] = h;
    const ang = (deg * Math.PI) / 180;
    const s = (this.sleigh ??= { x, y, ang, tx: x, ty: y, tang: ang, puller, rider, cargo, moving: false, movedAt: 0 });
    Object.assign(s, { tx: x, ty: y, tang: ang, puller, rider, cargo });
  }

  move(x: number, y: number, deg: number, now: number) {
    const s = this.sleigh;
    if (!s) return;
    s.tx = x;
    s.ty = y;
    s.tang = (deg * Math.PI) / 180;
    s.movedAt = now;
  }

  update(now: number, dt: number) {
    const s = this.sleigh;
    if (s) {
      const k = 1 - Math.exp(-dt * 12);
      if (Math.hypot(s.tx - s.x, s.ty - s.y) > 250) [s.x, s.y] = [s.tx, s.ty];
      s.x += (s.tx - s.x) * k;
      s.y += (s.ty - s.y) * k;
      const da = Math.atan2(Math.sin(s.tang - s.ang), Math.cos(s.tang - s.ang));
      s.ang += da * k;
      s.moving = now - s.movedAt < 250;
    }
    for (let i = this.gifts.length - 1; i >= 0; i--) if (now - this.gifts[i].born > GIFT_MS) this.gifts.splice(i, 1);
  }

  /** Угощение в копытцах или -1. */
  treat(slot: number, now: number): number {
    const t = this.treats[slot];
    return t && t[1] > now ? t[0] : -1;
  }

  count(slot: number, item: number): number {
    return this.bag[slot]?.[item] ?? 0;
  }

  paintedSkis(slot: number) {
    return this.count(slot, ITEM.skis) > 0;
  }

  rides(slot: number) {
    return this.sleigh?.rider === slot;
  }

  pulls(slot: number) {
    return this.sleigh?.puller === slot;
  }

  /** Тянущая овечка идёт медленнее - та же формула, что на сервере. */
  speedMul(slot: number): number {
    const s = this.sleigh;
    if (!s || s.puller !== slot) return 1;
    return SLEIGH.pull[s.rider >= 0 ? 2 : s.cargo ? 1 : 0];
  }

  /** Верёвка не пускает дальше предела (сани застряли). */
  tether(slot: number, x: number, y: number): [number, number] {
    const s = this.sleigh;
    if (!s || s.puller !== slot) return [x, y];
    const d = Math.hypot(x - s.tx, y - s.ty);
    if (d <= SLEIGH.ropeMax) return [x, y];
    return [s.tx + ((x - s.tx) / d) * SLEIGH.ropeMax, s.ty + ((y - s.ty) / d) * SLEIGH.ropeMax];
  }

  /** Что предложить рядом с лавкой, санями, напарником и снеговиком. `free` - овечка не в лодке, не на ковре и т.п. */
  actions(me: { x: number; y: number; slot: number }, partner: { x: number; y: number } | null, men: number[][], on: (f: "fair" | "sleigh" | "snowmen") => boolean, free: boolean) {
    const slot = me.slot;
    const fair = free && on("fair");
    const stall = fair ? this.stallAt(me.x, me.y) : -1;
    const goods = stall < 0 ? [] : FAIR_GOODS.map((g, id) => ({ id, ...g })).filter((g) => g.stall === stall && !(g.id === ITEM.sleigh && (this.sleigh || !on("sleigh"))) && !(g.id === ITEM.skis && this.paintedSkis(slot)));
    const together = !partner || Math.hypot(partner.x - me.x, partner.y - me.y) <= GIFT_RANGE;
    const gifts = fair && together ? Array.from({ length: GIFT_COLORS }, (_, i) => [i, this.count(slot, ITEM.gift + i)]).filter((g) => g[1] > 0) : [];
    const dress = fair && on("snowmen")
      ? [ITEM.hat, ITEM.hat + 1, ITEM.broom].filter((id) => this.count(slot, id) && men.some((m) => m[3] >= 6 && Math.hypot(m[1] - me.x, m[2] - me.y) <= 90 && !((m[5] ?? 0) & (1 << (id - ITEM.hat)))))
      : [];
    const s = on("sleigh") ? this.sleigh : null;
    let sleigh = null;
    if (s && free) {
      const mine = s.puller === slot || s.rider === slot;
      const near = Math.hypot(me.x - s.x, me.y - s.y) <= SLEIGH.reach;
      if (mine || near)
        sleigh = {
          rope: !mine && s.puller < 0,
          sit: !mine && s.rider < 0,
          drop: s.puller === slot,
          off: s.rider === slot,
          swap: mine && s.puller >= 0 && s.rider >= 0 && !s.moving,
          load: s.rider < 0 && s.cargo < SLEIGH.cargo,
          unload: s.rider < 0 && s.cargo > 0,
          cargo: s.cargo,
        };
    }
    return { stall, goods, gifts, alone: !partner, dress, sleigh };
  }

  /** Лавка, у прилавка которой стоит овечка, или -1. */
  stallAt(x: number, y: number): number {
    return STALLS.findIndex(([sx, sy]) => Math.hypot(x - sx, y - sy) <= STALL_REACH);
  }
}
