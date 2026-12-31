/** Отрисовка ярмарки, саней, подарков и сияния. Лавки и сани запечены; за кадр только видимое. */
import type { KingdomWorld, PlayerView } from "../kingdomWorld";
import { Aurora, auroraOn, auroraPower } from "./aurora";
import { FairArt, snowmanExtras, treat } from "./fairArt";
import { STALLS } from "./fairConfig";
import { GIFT_MS } from "./festive";
import { gift, puff, star, type Env } from "./scene";
import { RESORT } from "./config";
import { SleighArt } from "./sleighArt";

type Proj = (x: number, y: number) => { X: number; Y: number };
export type FestiveItem = "stall" | "sleigh";

export class FestiveView {
  private art = new FairArt();
  private sleighArt = new SleighArt();
  private aurora = new Aurora();
  /** Настройка читается раз в секунду, а не каждый кадр. */
  private allowed = true;
  private checkedAt = -1e9;

  /** Предметы для общей сортировки по глубине: лавки и сани. */
  collect(world: KingdomWorld, push: (kind: FestiveItem, i: number, x: number, y: number, depth?: number) => void) {
    const w = world.winter;
    if (w.on("fair")) STALLS.forEach(([x, y], i) => push("stall", i, x, y));
    else this.art.free();
    const s = w.on("sleigh") ? w.festive.sleigh : null;
    if (s) push("sleigh", 0, s.x, s.y, s.x + s.y - 1);
    else this.sleighArt.free();
  }

  draw(e: Env, world: KingdomWorld, kind: FestiveItem, i: number, X: number, Y: number, pt: Proj, open: boolean) {
    if (kind === "stall") return this.art.draw(e, X, Y, i, open);
    const s = world.winter.festive.sleigh;
    if (!s) return;
    const { c, z } = e;
    const puller = s.puller >= 0 ? world.players[s.puller] : null;
    if (puller) {
      const nose = pt(s.x + Math.cos(s.ang) * 38, s.y + Math.sin(s.ang) * 38);
      const p = pt(puller.x, puller.y);
      const slack = Math.max(0, 1 - Math.hypot(puller.x - s.x, puller.y - s.y) / 62);
      this.sleighArt.rope(c, nose.X, nose.Y - 14 * z, p.X, p.Y - 10 * z, z, slack);
    }
    this.sleighArt.draw(c, X, Y, z, s.ang, s.cargo);
  }

  /** Угощение в копытцах и плед на пассажире. */
  over(e: Env, world: KingdomWorld, p: PlayerView, X: number, Y: number, r: number) {
    const f = world.winter.festive;
    if (f.rides(p.slot)) {
      e.c.fillStyle = "#3f7d63";
      e.c.fillRect(X - r * 0.75, Y + r * 0.25, r * 1.5, r * 0.55);
      e.c.fillStyle = "#f4e3b0";
      e.c.fillRect(X - r * 0.75, Y + r * 0.45, r * 1.5, r * 0.1);
    }
    const item = f.treat(p.slot, e.now);
    if (item >= 0) treat(e.c, X + r * 0.95, Y - r * 0.1, e.z, item, e.now);
  }

  extras(e: Env, X: number, Y: number, mask: number) {
    if (mask) snowmanExtras(e.c, X, Y, e.z, mask);
  }

  /** Подарки: коробка летит дугой, раскрывается, из неё вылетают искры. */
  gifts(e: Env, world: KingdomWorld, pt: Proj) {
    const { c, z, now } = e;
    for (const g of world.winter.festive.gifts) {
      const a = world.players[g.from];
      const b = world.players[g.to];
      if (!a || !b) continue;
      const age = now - g.born;
      const fly = Math.min(1, age / 900);
      const from = pt(a.x, a.y);
      const to = pt(b.x, b.y);
      const x = from.X + (to.X - from.X) * fly;
      const y = from.Y + (to.Y - from.Y) * fly - (56 + Math.sin(fly * Math.PI) * 60) * z;
      if (age < 1800) {
        const shake = age > 900 ? Math.sin(now / 40) * 2 * z : 0;
        gift(c, x + shake, y, 11 * z, g.color);
        continue;
      }
      const k = (age - 1800) / (GIFT_MS - 1800);
      puff(c, x, y, z, Math.min(1, k * 2), 30 * z);
      for (let i = 0; i < 6; i++) {
        const q = (i * Math.PI) / 3;
        star(c, x + Math.cos(q) * k * 46 * z, y + Math.sin(q) * k * 30 * z, (7 - 5 * k) * z);
      }
    }
  }

  private power(world: KingdomWorld, now: number) {
    if (now - this.checkedAt > 1000) {
      this.checkedAt = now;
      this.allowed = auroraOn();
    }
    const w = world.winter;
    if (!this.allowed || !w.on("aurora")) return 0;
    const rare = auroraPower(w.festive.aurora, world.clockMs(now));
    // в дальнем лесу у хижины слабое сияние видно каждую ночь
    const me = world.me;
    const forest = me && w.on("valley") && me.x < -1800 ? 0.6 * Math.min(1, (-1800 - me.x) / (-1800 - RESORT.x)) : 0;
    // сияние видно только в темноте
    return Math.max(rare, forest) * Math.min(1, world.nightK * 1.4);
  }

  /** Поверх ночной тьмы: ленты и отражения на воде. */
  sky(c: CanvasRenderingContext2D, world: KingdomWorld, now: number, pt: Proj, z: number, W: number, H: number) {
    const k = this.power(world, now);
    if (k <= 0.01) return this.aurora.free();
    this.aurora.reflect(c, pt, z, W, H, k, now, world.chapter);
    this.aurora.draw(c, W, H, k, now);
  }
}
