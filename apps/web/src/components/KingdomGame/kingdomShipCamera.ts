/**
 * Камера у штурвала: отдаление, сдвиг фокуса с овечки на корабль и вперёд по ходу. Чистая математика поверх обычной камеры:
 * своего цикла нет, шаг делается из кадра рендерера, состояние своё у каждого клиента и от снимков сервера не зависит.
 */
import { ISO_X, ISO_Y } from "./kingdomMap";

/** Во сколько раз шире обзор у штурвала: на компьютере и на телефоне (экран, где короткая сторона меньше `PHONE_SIDE`). */
export const HELM_VIEW = { desktop: 1.5, phone: 1.85 } as const;
const PHONE_SIDE = 600;
/** Доли экрана, на которые центр уходит вперёд на хорошем ходу. */
const LEAD_X = 0.2;
const LEAD_Y = 0.17;
/** Скорость корабля (ед/с), с которой сдвиг вперёд полный. */
const LEAD_SPEED = 48;
/** Скорости сглаживания, 1/с: масштаб, и отдельно сдвиг вперёд - повороты не должны дёргать кадр. */
const ZOOM_RATE = 2.2;
const LEAD_RATE = 1.2;

const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));

export class ShipCamera {
  /** 0 - обычная камера, 1 - полностью корабельная. */
  k = 0;
  /** Сдвиг вперёд в долях экрана. */
  private lx = 0;
  private ly = 0;

  reset() {
    this.k = this.lx = this.ly = 0;
  }

  step(dt: number, on: boolean, heading: number, speed: number) {
    this.k = ease(this.k, on ? 1 : 0, ZOOM_RATE, dt);
    if (this.k < 0.001 && !on) this.k = 0;
    let tx = 0;
    let ty = 0;
    if (on) {
      const sx = (Math.cos(heading) - Math.sin(heading)) * ISO_X;
      const sy = (Math.cos(heading) + Math.sin(heading)) * ISO_Y;
      const way = Math.max(-1, Math.min(1, speed / LEAD_SPEED)) / (Math.hypot(sx, sy) || 1);
      tx = sx * way * LEAD_X;
      ty = sy * way * LEAD_Y;
    }
    this.lx = ease(this.lx, tx, LEAD_RATE, dt);
    this.ly = ease(this.ly, ty, LEAD_RATE, dt);
  }

  /** Множитель к обычному масштабу экрана. */
  zoom(W: number, H: number): number {
    const view = Math.min(W, H) < PHONE_SIDE ? HELM_VIEW.phone : HELM_VIEW.desktop;
    return 1 / (1 + (view - 1) * this.k);
  }

  /** Куда смотреть (изометрические координаты камеры): от овечки к кораблю и вперёд по ходу. */
  focus(me: { sx: number; sy: number }, ship: { x: number; y: number }, W: number, H: number, zoom: number) {
    return {
      sx: me.sx + ((ship.x - ship.y) * ISO_X - me.sx) * this.k + (this.lx * W) / zoom,
      sy: me.sy + ((ship.x + ship.y) * ISO_Y - me.sy) * this.k + (this.ly * H) / zoom,
    };
  }
}
