import { BOAT, darknessOf, ISO_X, JOBS, LAIRS, nearestWater, NAV, outdoorK, RES_OK, RESIDENT_POS, SITES, STOCK_CAP } from "./kingdomMap";
import { audioReady, sample, soundSettings, type Voice } from "./kingdomSound";
import { fortAmbience } from "./kingdomBeastSound";
import type { KingdomWorld } from "./kingdomWorld";

type Point = { x: number; y: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const random = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

export function nearestBank(p: Point, chapter = 0): Point {
  const { x0, x1, y0, y1 } = NAV[0];
  const x = clamp(p.x, x0, x1), y = clamp(p.y, y0, y1);
  const old = [{ x: x0, y }, { x: x1, y }, { x, y: y0 }, { x, y: y1 }]
    .reduce((a, b) => distance(p, a) <= distance(p, b) ? a : b);
  // после разлива шумит и ближайшая новая вода
  const wide = nearestWater(chapter, p.x, p.y);
  return wide.d < distance(p, old) ? { x: wide.x, y: wide.y } : old;
}

export function spatialMix(p: Point, source: Point, range: number) {
  const d = distance(p, source);
  return { gain: Math.max(0, 1 - d / range) ** 1.4,
    pan: clamp(((source.x - p.x) - (source.y - p.y)) * ISO_X / Math.max(100, d), -1, 1) };
}

export function forestNear(w: KingdomWorld, p: Point): Point | undefined {
  let nearest: Point | undefined, best = 650;
  const nodes = w.map.nodes;
  for (let i = 0; i < nodes.length; i++) {
    const tree = nodes[i];
    if (tree.kind !== "tree" || !w.res[i] || !w.nodeAlive(i)) continue;
    const d = distance(p, tree);
    if (d < best) { nearest = tree; best = d; }
  }
  return nearest;
}

const clips = {
  wind: ["ambient/wind"], river: ["ambient/river"], crickets: ["ambient/crickets"],
  birds: ["ambient/birds1", "ambient/birds2", "ambient/birds3"], leaves: ["ambient/leaves1", "ambient/leaves2"],
  sheep: ["ambient/sheep1", "ambient/sheep2"], owl: ["ambient/owl"], wolf: ["ambient/wolf"],
  fish: ["effects/fish"], saw: ["effects/saw1", "effects/saw2"], hammer: ["effects/hammer"],
  step: ["effects/step"], cart: ["effects/cart"],
  boatRest: ["effects/boat-rest"], boatMove: ["effects/boat-move"], boatCreak: ["effects/boat-creak1", "effects/boat-creak2", "effects/boat-creak3"],
};
type Kind = keyof typeof clips;
type Placement = { volume: number; pan: number };
interface Slot { next: number; placement?: Placement; voice?: Voice; pending?: boolean; trim: number; shape?: Shape }
/** Подгонка одноразового звука: диапазон скорости воспроизведения, срез верхов (Гц), разброс громкости, плавность остановки (с). */
interface Shape { rate: [number, number]; lowpass: number; trim: [number, number]; fade: number }

/** Скорость тележки, при которой колёса звучат «на полную» (пикс/с: базовая скорость овечки x множитель тележки). */
export const CART_FULL_SPEED = 158;

/**
 * Звук тележки по скорости: медленно - тише, ниже и реже, быстро - чуть громче, выше и чаще. Всегда мягко:
 * тембр приглушён фильтром, громкость заметно ниже прежней (0.45).
 */
export function cartSound(speed: number) {
  const k = clamp(speed / CART_FULL_SPEED, 0.2, 1);
  return {
    volume: 0.16 + 0.1 * k,
    rate: 0.74 + 0.2 * k,
    gap: [1500 - 700 * k, 2300 - 900 * k] as [number, number],
    lowpass: 1500 + 500 * k,
  };
}

/** Скорость лодки, при которой волна и вёсла звучат в полную силу (пикс/с, лодка первого уровня). */
export const BOAT_FULL_SPEED = BOAT.speed;

/**
 * Звук деревянной лодки по скорости: в покое - тихий плеск о корпус и редкий скрип, на ходу плеск уступает волне
 * и вёслам, а скрип становится чаще. Переходы плавные: громкости меняются непрерывно.
 */
export function boatSound(speed: number) {
  const k = clamp(speed / BOAT_FULL_SPEED, 0, 1);
  return {
    rest: 0.3 - 0.18 * k,
    move: 0.5 * k,
    creak: 0.14 + 0.12 * k,
    creakGap: [9000 - 5000 * k, 17000 - 9000 * k] as [number, number],
  };
}

/** Петли звучат без случайной подстройки скорости, а при уходе и остановке затухают плавно. */
const BOAT_LOOP: Shape = { rate: [1, 1], lowpass: 0, trim: [1, 1], fade: 0.6 };

export class KingdomAmbience {
  private slots = new Map<Kind, Slot>();
  private nextUpdate = 0;
  private disposed = false;
  private boatPrev?: { id: number; x: number; y: number; t: number; speed: number };
  private cartPrev?: { x: number; y: number; t: number; speed: number };

  dispose() {
    this.disposed = true;
    for (const slot of this.slots.values()) slot.voice?.stop(slot.shape?.fade);
    this.slots.clear();
  }

  update(w: KingdomWorld, now: number) {
    const me = w.me;
    if (!me || now < this.nextUpdate || !audioReady()) return;
    this.nextUpdate = now + 100;
    for (const slot of this.slots.values()) slot.placement = undefined;
    const place = (kind: Kind, point: Point | undefined, volume: number, range: number, min = 0, max = min, shape?: Shape) => {
      if (!point) return;
      const effects = kind === "step" || kind === "cart" || kind === "boatRest" || kind === "boatMove" || kind === "boatCreak";
      const channel = effects ? "effects" : "ambient";
      const mix = spatialMix(me, point, range);
      volume *= mix.gain;
      if (volume < 0.004 || !soundSettings()[channel]) return;
      const loop = min === 0;
      let slot = this.slots.get(kind);
      if (!slot) {
        slot = { next: now + random(0, Math.min(min, 4500)), trim: 1 };
        this.slots.set(kind, slot);
      }
      slot.placement = { volume, pan: mix.pan };
      slot.shape = shape;
      if (slot.voice && !slot.voice.ended) {
        slot.voice.mix(volume * slot.trim, mix.pan);
        return;
      }
      if (slot.pending || slot.next > now) return;
      slot.pending = true;
      slot.next = now + (loop ? 800 : random(min, max));
      slot.trim = shape ? random(shape.trim[0], shape.trim[1]) : random(0.85, 1);
      const files = clips[kind];
      const file = files[Math.floor(Math.random() * files.length)];
      const current = slot;
      const rate = shape ? random(shape.rate[0], shape.rate[1]) : random(0.96, 1.04);
      void sample(file, channel, loop, rate, false, () => !this.disposed && !!current.placement, shape?.lowpass ?? 0).then(voice => {
        current.pending = false;
        if (!voice) return;
        current.voice = voice;
        if (this.disposed || !current.placement) voice.stop();
        else voice.mix(current.placement.volume * current.trim, current.placement.pan);
      });
    };

    const hour = w.hour(now), dark = darknessOf(hour), light = 1 - dark;
    const forest = forestNear(w, me);
    // зимой вместо летних звуков - мягкий ветер: без птиц, сверчков и шелеста листвы
    const winter = w.winter.on("look");
    place("wind", me, winter ? 0.2 : 0.09 + light * 0.06, 1);
    if (!winter) place("crickets", forest ?? me, dark * 0.25, 850);
    // глава 23-24: густой лес (территория 8) - без птиц, низкий ветер; крепость (9) - ветер и треск факелов
    const deep = me.y >= 3460 && me.y < 4220 && me.x > 1200 && me.x < 1900;
    const fortress = me.y >= 4220 && me.x > 1200 && me.x < 1900;
    if (deep || fortress) place("wind", me, 0.2, 1);
    if (fortress) fortAmbience(w, now);
    const birdsGap = hour < 11 ? 3800 : 8000;
    if (!winter && !deep && !fortress) place("birds", forest, light * 0.55, 650, birdsGap, birdsGap * 2);
    if (!winter) place("leaves", forest, light * 0.27, 340, 6500, 16000);
    place("owl", forest, dark * 0.45, 850, 26000, 52000);
    const den = LAIRS.reduce((a, b) => distance(me, a) < distance(me, b) ? a : b);
    place("wolf", den, dark * 0.32, 4100, 48000, 90000);

    if (w.chapter >= 16) {
      place("river", nearestBank(me, w.chapter), 0.45, 580);
      const fish = fishingRipple(now, me);
      place("fish", fish, 0.48, 410, 900, 2200);
    }
    const partner = w.players.find(p => p?.online && p.slot !== me.slot);
    let sheep: Point = partner ?? me;
    let closest = Infinity;
    for (const r of w.shownResidents()) {
      if (r.st !== RES_OK || !w.residentAt(r, w.srvNow(now))) continue;
      const d = distance(me, RESIDENT_POS);
      if (d < closest) {
        sheep = { x: RESIDENT_POS.x, y: RESIDENT_POS.y };
        closest = d;
      }
    }
    place("sheep", sheep, light * 0.36, 460, 17000, 40000);

    if (hour >= 6 && hour < 21.5) {
      for (const site of SITES) {
        if (site.type !== "forge" && site.type !== "sawmill") continue;
        const state = w.sites[site.id];
        if (!state?.built || state.stock >= STOCK_CAP + 2 * (state.level - 1)) continue;
        const working = w.residents.some(r => r.st === RES_OK && !r.kid && outdoorK(hour, r.id) > 0.5 &&
          (JOBS[r.job]?.building === site.type || (site.type === "sawmill" && !r.job)));
        if (working) place(site.type === "forge" ? "hammer" : "saw", site, light * 0.65, 490, 2600, 6500);
      }
    }
    if (partner?.moving && !partner.cart && !partner.boat) place("step", partner, 0.43, 270, 350, 540);
    this.updateCart(w, now, place);
    this.updateBoat(w, now, place);
    for (const slot of this.slots.values()) {
      if (!slot.placement) slot.voice?.stop(slot.shape?.fade);
    }
  }

  /** Лодка: по одной дорожке на слой, поэтому повторная посадка и переподключение не накладывают звук дважды. */
  private updateBoat(w: KingdomWorld, now: number, place: (kind: Kind, point: Point | undefined, volume: number, range: number, min?: number, max?: number, shape?: Shape) => void) {
    const boat = w.boat;
    if (!boat.built) { this.boatPrev = undefined; return; }
    // другая лодка (пересел, ближайшей стала соседняя) - скорость считается заново, а не по прыжку между ними
    const prev = this.boatPrev?.id === boat.id ? this.boatPrev : undefined;
    let speed = prev?.speed ?? 0;
    if (prev && now > prev.t) {
      const inst = distance(boat, prev) / ((now - prev.t) / 1000);
      speed += (Math.min(inst, BOAT_FULL_SPEED * 2) - speed) * 0.25;
    }
    this.boatPrev = { id: boat.id, x: boat.x, y: boat.y, t: now, speed };
    const s = boatSound(speed);
    place("boatRest", boat, s.rest, 320, 0, 0, BOAT_LOOP);
    if (speed >= 6) place("boatMove", boat, s.move, 370, 0, 0, BOAT_LOOP);
    place("boatCreak", boat, s.creak, 260, s.creakGap[0], s.creakGap[1]);
  }

  /** Колёса тележки: один голос на тележку (повтор только после окончания клипа), темп и тембр по реальной скорости, при остановке звук затухает ~0.35 с. */
  private updateCart(w: KingdomWorld, now: number, place: (kind: Kind, point: Point | undefined, volume: number, range: number, min?: number, max?: number, shape?: Shape) => void) {
    const cart = w.cart;
    if (!cart) { this.cartPrev = undefined; return; }
    const prev = this.cartPrev;
    let speed = prev?.speed ?? 0;
    if (prev && now > prev.t) {
      const inst = distance(cart, prev) / ((now - prev.t) / 1000);
      speed += (inst - speed) * 0.4;
    }
    this.cartPrev = { x: cart.x, y: cart.y, t: now, speed };
    if (!cart.moving || speed < 8) return;
    const s = cartSound(speed);
    place("cart", cart, s.volume, 330, s.gap[0], s.gap[1], { rate: [s.rate * 0.95, s.rate * 1.06], lowpass: s.lowpass, trim: [0.7, 1], fade: 0.35 });
  }
}

/** Same jump schedule and positions used by the water renderer. */
export function fishJump(index: number, now: number) {
  const r = NAV[0], period = 7 + index * 1.7, t = now / 1000 + index * 3.1;
  const slot = Math.floor(t / period);
  return { phase: (t % period) / period,
    x: r.x0 + 60 + ((slot * 131 + index * 197) % (r.x1 - r.x0 - 120)),
    y: r.y0 + 100 + ((slot * 277 + index * 331) % (r.y1 - r.y0 - 200)) };
}

function fishingRipple(now: number, p: Point) {
  let nearest: Point | undefined;
  for (let i = 0; i < 5; i++) {
    const fish = fishJump(i, now);
    if (fish.phase >= 0.055 && fish.phase < 0.16 && (!nearest || distance(p, fish) < distance(p, nearest))) nearest = fish;
  }
  return nearest;
}
