/**
 * Состояние удерживаемой кнопки («Ускорение», «Бросить»): какие указатели (пальцы/мышь) её сейчас держат.
 * «Зажата» = есть хотя бы один живой указатель. Отдельный набор id, а не один флаг, нужен потому, что:
 *  - два пальца на одной кнопке: отпускание первого не должно гасить второй;
 *  - потерянное «отпускание» (pointercancel, сворачивание приложения, disabled посреди нажатия) сбрасывается
 *    одним releaseAll(), и следующее нажатие всегда начинает с чистого состояния.
 */
export interface HoldTracker {
  /** Взять кнопку указателем; false - нажатие не принято (кнопка недоступна), состояние не меняется. */
  press(pointerId: number, enabled?: boolean): boolean;
  /** Отпустить конкретный указатель (pointerup/cancel/lostpointercapture); чужой id игнорируется. */
  release(pointerId: number): void;
  /** Сбросить всё: blur, visibilitychange, pagehide, смена режима касаний. */
  releaseAll(): void;
  readonly held: boolean;
}

export function createHoldTracker(): HoldTracker {
  const ids = new Set<number>();
  return {
    press(pointerId, enabled = true) {
      if (!enabled) return false;
      ids.add(pointerId);
      return true;
    },
    release(pointerId) {
      ids.delete(pointerId);
    },
    releaseAll() {
      ids.clear();
    },
    get held() {
      return ids.size > 0;
    },
  };
}
