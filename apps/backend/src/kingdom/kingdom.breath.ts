/**
 * Плавание и воздух (главы 15 и 16): вода на участках, нырок, воздушные карманы, затопленные проходы и морской дар.
 * Не знает про комнату и не зависит от морского маршрута главы 11. Числа черновые.
 */
export type Box = readonly [number, number, number, number];
export type Circle = readonly [number, number, number];

export interface Waters {
  /** Вода: здесь плывут и можно нырнуть. */
  water: readonly Box[];
  /** Затопленные проходы: пройти можно только под водой. */
  arches: readonly Box[];
  /** Воздушные карманы и колокола: под водой воздух здесь восстанавливается. */
  pockets: readonly Circle[];
  /** Всё под водой (затонувший город): плывут без нырка, всплыть некуда, воздух дают только карманы. */
  deep?: boolean;
}

export const BREATH = {
  airMs: 12_000,
  /** С дыхательной маской. */
  maskMs: 30_000,
  /** Плывут медленнее, чем бегут. */
  swim: 0.65,
} as const;

export interface PersistedBreath {
  /** uid -> [маска, морской дар]. */
  i?: Record<string, number[]>;
}

interface Lungs {
  under: boolean;
  air: number;
  /** Последнее место вне затопленного прохода: туда выносит, если воздух кончился. */
  safe: [number, number] | null;
}

export type BreathEvent = { k: 'gasp'; slot: number; x: number; y: number } | { k: 'back'; slot: number; x: number; y: number };

const inBox = (x: number, y: number, [x0, y0, x1, y1]: Box) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

export class Breath {
  /** uid -> [маска, морской дар]. */
  readonly items = new Map<string, [number, number]>();
  readonly lungs = new Map<number, Lungs>();

  static restore(s?: PersistedBreath): Breath {
    const b = new Breath();
    for (const [uid, v] of Object.entries(s?.i ?? {})) if (Array.isArray(v)) b.items.set(uid, [v[0] ? 1 : 0, v[1] ? 1 : 0]);
    return b;
  }

  serialize(): PersistedBreath | undefined {
    return this.items.size ? { i: Object.fromEntries(this.items) } : undefined;
  }

  has(uid: string, what: 'mask' | 'gift'): boolean {
    return !!this.items.get(uid)?.[what === 'mask' ? 0 : 1];
  }

  /** Маска или морской дар («кислород не расходуется», глава 16). Повторно не выдаётся. */
  give(uid: string, what: 'mask' | 'gift'): boolean {
    if (this.has(uid, what)) return false;
    const v: [number, number] = [...(this.items.get(uid) ?? [0, 0])] as [number, number];
    v[what === 'mask' ? 0 : 1] = 1;
    this.items.set(uid, v);
    return true;
  }

  max(uid: string): number {
    return this.has(uid, 'mask') ? BREATH.maskMs : BREATH.airMs;
  }

  private of(slot: number, uid: string): Lungs {
    let l = this.lungs.get(slot);
    if (!l) this.lungs.set(slot, (l = { under: false, air: this.max(uid), safe: null }));
    return l;
  }

  under(slot: number): boolean {
    return !!this.lungs.get(slot)?.under;
  }

  inWater(x: number, y: number, w: Waters): boolean {
    return w.water.some((r) => inBox(x, y, r));
  }

  /** Множитель скорости: в воде плывут. */
  speed(x: number, y: number, w: Waters): number {
    return this.inWater(x, y, w) ? BREATH.swim : 1;
  }

  dive(slot: number, uid: string, x: number, y: number, w: Waters): 'ok' | 'bad' | 'far' {
    const l = this.of(slot, uid);
    if (l.under) return 'bad';
    if (!this.inWater(x, y, w)) return 'far';
    l.under = true;
    return 'ok';
  }

  surface(slot: number, x: number, y: number, w: Waters): 'ok' | 'bad' | 'locked' {
    const l = this.lungs.get(slot);
    if (!l?.under) return 'bad';
    if (w.deep && this.inWater(x, y, w)) return 'locked';
    // в затопленном проходе над головой камень
    if (w.arches.some((r) => inBox(x, y, r))) return 'locked';
    l.under = false;
    return 'ok';
  }

  drop(slot: number) {
    this.lungs.delete(slot);
  }

  /** Шаг. `back` - без нырка в затопленный проход не войти; `gasp` - воздух кончился, выносит назад (без гибели). */
  step(dt: number, actors: readonly { slot: number; uid: string; x: number; y: number }[], w: Waters): BreathEvent[] {
    const out: BreathEvent[] = [];
    for (const a of actors) {
      const l = this.of(a.slot, a.uid);
      const arch = w.arches.some((r) => inBox(a.x, a.y, r));
      const pocket = w.pockets.some(([cx, cy, r]) => Math.hypot(a.x - cx, a.y - cy) <= r);
      // в затонувшем городе «назад» - это последний воздух, а не последний шаг
      if (w.deep ? pocket || !this.inWater(a.x, a.y, w) : !arch) l.safe = [a.x, a.y];
      if (w.deep && this.inWater(a.x, a.y, w)) l.under = true;
      else if (!l.under && l.safe) {
        out.push({ k: 'back', slot: a.slot, x: l.safe[0], y: l.safe[1] });
        continue;
      }
      if (l.under && !this.inWater(a.x, a.y, w) && !arch) l.under = false;
      if (!l.under || pocket) {
        l.air = this.max(a.uid);
        continue;
      }
      if (this.has(a.uid, 'gift')) continue;
      l.air -= dt;
      if (l.air > 0) continue;
      l.under = false;
      l.air = this.max(a.uid);
      const [x, y] = l.safe ?? [a.x, a.y];
      out.push({ k: 'gasp', slot: a.slot, x, y });
    }
    return out;
  }

  /** [слот, под водой 0/1, воздух %, маска, дар] по каждой овечке. */
  view(uids: readonly string[]): number[][] {
    return uids.map((uid, slot) => {
      const l = this.lungs.get(slot);
      return [slot, l?.under ? 1 : 0, l ? Math.max(0, Math.round((l.air / this.max(uid)) * 100)) : 100, this.has(uid, 'mask') ? 1 : 0, this.has(uid, 'gift') ? 1 : 0];
    });
  }
}
