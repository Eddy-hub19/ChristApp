/**
 * Адаптивное разрешение холста «Отары». Если кадры не укладываются в бюджет, внутренний DPR плавно снижается ступенями,
 * когда запас появляется - возвращается (с гистерезисом, чтобы картинка не дёргалась). Игрок ничего не включает.
 *
 * Чистая логика без DOM: `frame(now, intervalMs, workMs)` вызывается раз за кадр, `scale` читается при пересборке холста.
 *  - интервал между кадрами (rAF) показывает, что кадр реально не уложился (вертикальная синхронизация не даёт ему быть короче ~16,7 мс);
 *  - время работы самого кадра (JS) нужно, чтобы понять, есть ли запас на возврат: если интервал ~16,7 мс, одного интервала мало.
 * Очень длинные кадры (> STALL_MS: вкладка была в фоне, сборка мусора, смена размера) в среднее не попадают.
 */

/** Ступени множителя разрешения от базового DPR. */
export const DPR_STEPS = [1, 0.85, 0.72, 0.6, 0.5] as const;

export interface AdaptiveDprOptions {
  /** Бюджет среднего кадра, мс: ПК ~18 (60 FPS с допуском), телефон ~24 (около 40 FPS). */
  budgetMs: number;
  /** Длина окна оценки, мс. */
  windowMs?: number;
  /** Сколько мс подряд должен быть запас, чтобы подняться на ступень. */
  upAfterMs?: number;
  /** Пауза после смены ступени: кадры сразу после пересборки холста не оцениваем. */
  settleMs?: number;
}

const STALL_MS = 250;

export class AdaptiveDpr {
  private step = 0;
  /** Самая высокая допустимая ступень качества (минимальный индекс): ставим, если подъём сразу провалился (антидребезг). */
  private ceilingStep = 0;
  private lastUpAt = -Infinity;
  private winStart = -1;
  private n = 0;
  private sumInterval = 0;
  private sumWork = 0;
  private roomSince = -1;
  private settleUntil = 0;
  private lastDownAt = -Infinity;
  private minInterval = Infinity;
  /** Включено ли «низкое качество» эффектов (потолок ступеней достигнут, а кадры всё равно не укладываются). */
  lowFx = false;
  private readonly o: Required<AdaptiveDprOptions>;

  constructor(o: AdaptiveDprOptions) {
    this.o = { windowMs: 1000, upAfterMs: 6000, settleMs: 1200, ...o };
  }

  /** Множитель к базовому DPR (1 = полное разрешение). */
  get scale(): number {
    return DPR_STEPS[this.step];
  }

  /** Принудительно вернуть полное разрешение (смена размера окна, новый матч). */
  reset() {
    this.step = 0;
    this.ceilingStep = 0;
    this.lowFx = false;
    this.winStart = -1;
    this.roomSince = -1;
    this.n = 0;
    this.sumInterval = 0;
    this.sumWork = 0;
  }

  /**
   * Один кадр. Возвращает true, если множитель изменился (вызывающий пересобирает холст).
   * @param now метка времени кадра (мс)
   * @param intervalMs время с прошлого кадра
   * @param workMs время, потраченное в самом кадре (JS)
   */
  frame(now: number, intervalMs: number, workMs: number): boolean {
    if (intervalMs > STALL_MS || intervalMs <= 0) {
      this.winStart = -1; // вкладка была в фоне или кадр «залип»: окно начинаем заново
      return false;
    }
    if (now < this.settleUntil) return false;
    if (this.winStart < 0) {
      this.winStart = now;
      this.n = 0;
      this.sumInterval = 0;
      this.sumWork = 0;
    }
    this.n++;
    this.sumInterval += intervalMs;
    this.sumWork += workMs;
    if (intervalMs < this.minInterval) this.minInterval = intervalMs;
    if (now - this.winStart < this.o.windowMs || this.n < 8) return false;

    const avg = this.sumInterval / this.n;
    const work = this.sumWork / this.n;
    this.winStart = -1;

    if (avg > this.o.budgetMs) {
      this.roomSince = -1;
      if (this.step < DPR_STEPS.length - 1) {
        this.step++;
        // подъём провалился (вернулись вниз вскоре после него): выше этой ступени больше не пробуем
        if (now - this.lastUpAt < this.o.upAfterMs * 2) this.ceilingStep = Math.max(this.ceilingStep, this.step);
        this.lastDownAt = now;
        this.settleUntil = now + this.o.settleMs;
        return true;
      }
      // ступени кончились, кадры всё ещё тяжёлые: облегчаем эффекты
      if (!this.lowFx) {
        this.lowFx = true;
        this.settleUntil = now + this.o.settleMs;
      }
      return false;
    }

    // запас: кадр уложился в бюджет И сам почти ничего не стоит (иначе интервал просто упирается в частоту экрана)
    const vsync = Math.max(this.minInterval, 1);
    const hasRoom = avg <= Math.max(this.o.budgetMs * 0.85, vsync * 1.25) && work < vsync * 0.4;
    if (!hasRoom) {
      this.roomSince = -1;
      return false;
    }
    if (this.roomSince < 0) this.roomSince = now;
    if (now - this.roomSince < this.o.upAfterMs || now - this.lastDownAt < this.o.upAfterMs) return false;
    this.roomSince = -1;
    if (this.lowFx) {
      this.lowFx = false;
      this.settleUntil = now + this.o.settleMs;
      return false;
    }
    if (this.step > this.ceilingStep) {
      this.step--;
      this.lastUpAt = now;
      this.settleUntil = now + this.o.settleMs;
      return true;
    }
    return false;
  }
}

/** Бюджет кадра: телефон (грубый указатель / узкий экран) мягче, ПК строже. */
export function budgetForDevice(coarsePointer: boolean): number {
  return coarsePointer ? 24 : 18;
}
