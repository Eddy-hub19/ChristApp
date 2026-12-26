/** Нажатие на попугая отделено от джойстика: подсказка только за короткий тап с отпусканием пальца на месте. */
export const TAP_SLOP = 10;
export const TAP_MAX_MS = 350;

export class ParrotTap {
  private id = -1;
  private x = 0;
  private y = 0;
  private at = 0;

  /** Палец лёг на попугая: тап ещё может состояться. */
  down(id: number, x: number, y: number, now: number) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.at = now;
  }

  /** Палец сдвинулся за допуск - это уже управление, а не тап. */
  move(id: number, x: number, y: number) {
    if (id === this.id && Math.hypot(x - this.x, y - this.y) > TAP_SLOP) this.id = -1;
  }

  cancel() {
    this.id = -1;
  }

  /** Отпускание: true только для короткого тапа на месте. Повторное отпускание того же касания не считается. */
  up(id: number, x: number, y: number, now: number) {
    const ok = id === this.id && now - this.at <= TAP_MAX_MS && Math.hypot(x - this.x, y - this.y) <= TAP_SLOP;
    if (id === this.id) this.id = -1;
    return ok;
  }
}
