/**
 * Маршрут «Затонувший корабль» (глава 11): спасение тонущей овечки под водой.
 * Подводная сцена - вертикальный разрез у борта: `x` вбок от якорной цепи (цепь на x=0), `d` глубина (0 - поверхность).
 * Не знает про комнату: только пловцы, тонущий и воздух. Числа черновые.
 */
export const DIVE = {
  /** Границы сцены. */
  halfW: 380,
  depth: 560,
  /** Воздух одного погружения, мс; у поверхности (`d <= surface`) восстанавливается сразу. */
  airMs: 24_000,
  surface: 10,
  /** Скорость пловца и с тонущим на руках, ед./с. */
  speed: 115,
  carrySpeed: 70,
  /** Тонущий: где оказывается после падения и где перестаёт тонуть, с какой скоростью. */
  fallX: 150,
  fallD: 140,
  restD: 420,
  sinkSpeed: 55,
  /** Радиус подхвата и расстояние до цепи, на котором можно привязать. */
  grab: 46,
  chain: 26,
  /** Сколько длится крепление канатом, мс. */
  tieMs: 1500,
} as const;

export interface Diver {
  x: number;
  d: number;
  air: number;
}

export type RescueResult = 'ok' | 'bad' | 'far' | 'busy';

export class Rescue {
  vx: number = DIVE.fallX;
  vd: number = DIVE.fallD;
  /** Слот спасателя, который держит тонущего; -1 - никто. */
  carrier = -1;
  tied = false;
  /** До какого времени идёт крепление. */
  tieUntil = 0;
  readonly divers = new Map<number, Diver>();

  /** `victim`: слот тонущей овечки или -1 (юнга). */
  constructor(public victim: number) {}

  dive(slot: number): RescueResult {
    if (slot === this.victim || this.divers.has(slot)) return 'bad';
    this.divers.set(slot, { x: 0, d: 0, air: DIVE.airMs });
    return 'ok';
  }

  grab(slot: number): RescueResult {
    const s = this.divers.get(slot);
    if (!s) return 'bad';
    if (this.carrier >= 0) return 'busy';
    if (Math.hypot(s.x - this.vx, s.d - this.vd) > DIVE.grab) return 'far';
    this.carrier = slot;
    return 'ok';
  }

  /** Прикрепить тонущего канатом к спасателю у якорной цепи. */
  tie(slot: number, now: number): RescueResult {
    const s = this.divers.get(slot);
    if (!s || this.carrier !== slot || this.tied) return 'bad';
    if (Math.abs(s.x) > DIVE.chain) return 'far';
    if (this.tieUntil) return 'busy';
    this.tieUntil = now + DIVE.tieMs;
    return 'ok';
  }

  /** Подняться на лестницу у борта. `saved` - вытащил и тонущего. */
  climb(slot: number): { res: RescueResult; saved: boolean } {
    const s = this.divers.get(slot);
    if (!s) return { res: 'bad', saved: false };
    if (s.d > DIVE.surface) return { res: 'far', saved: false };
    // с тонущим на руках без крепления на борт не выбраться
    if (this.carrier === slot && !this.tied) return { res: 'busy', saved: false };
    this.divers.delete(slot);
    return { res: 'ok', saved: this.carrier === slot };
  }

  /** Пловец пропал (отключился) или захлебнулся: тонущий возвращается вниз, ничего не теряется. */
  drop(slot: number) {
    this.divers.delete(slot);
    if (this.carrier !== slot) return;
    this.carrier = -1;
    this.tied = false;
    this.tieUntil = 0;
    this.vx = DIVE.fallX;
    this.vd = DIVE.restD;
  }

  /** `input(slot)` - направление пловца на экране (`ax` вправо, `ad` вглубь), длина не больше 1. Возвращает захлебнувшихся. */
  step(dt: number, now: number, input: (slot: number) => { ax: number; ad: number }): number[] {
    const failed: number[] = [];
    if (this.carrier < 0) this.vd = Math.max(this.vd, Math.min(DIVE.restD, this.vd + (DIVE.sinkSpeed * dt) / 1000));
    for (const [slot, s] of this.divers) {
      const tying = this.carrier === slot && this.tieUntil > 0;
      if (tying && now >= this.tieUntil) {
        this.tied = true;
        this.tieUntil = 0;
      }
      if (!tying || this.tied) {
        const { ax, ad } = input(slot);
        const v = ((this.carrier === slot ? DIVE.carrySpeed : DIVE.speed) * dt) / 1000;
        s.x = Math.max(-DIVE.halfW, Math.min(DIVE.halfW, s.x + ax * v));
        s.d = Math.max(0, Math.min(DIVE.depth, s.d + ad * v));
        // привязанного поднимают по цепи
        if (this.carrier === slot && this.tied) s.x = 0;
      }
      if (this.carrier === slot) {
        this.vx = s.x;
        this.vd = s.d + 14;
      }
      s.air = s.d <= DIVE.surface ? DIVE.airMs : Math.max(0, s.air - dt);
      if (s.air <= 0) failed.push(slot);
    }
    for (const slot of failed) this.drop(slot);
    return failed;
  }

  /** Строка для клиента: [тонущий слот, x, d, кто несёт, привязан, идёт крепление, (слот, x, d, воздух%)...]. */
  row(): number[] {
    const out = [this.victim, Math.round(this.vx), Math.round(this.vd), this.carrier, this.tied ? 1 : 0, this.tieUntil ? 1 : 0];
    for (const [slot, s] of this.divers) out.push(slot, Math.round(s.x), Math.round(s.d), Math.round((s.air / DIVE.airMs) * 100));
    return out;
  }
}

/** Мировой угол джойстика -> направление на экране (изометрия клиента 0.8 / 0.4): вправо `x`, вниз (вглубь) `y`. */
export function screenDir(ang: number): [number, number] {
  const x = (Math.cos(ang) - Math.sin(ang)) * 0.8;
  const y = (Math.cos(ang) + Math.sin(ang)) * 0.4;
  const n = Math.hypot(x, y) || 1;
  return [x / n, y / n];
}
