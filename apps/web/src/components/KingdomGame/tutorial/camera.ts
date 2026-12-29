/**
 * Камера режима обучения: только локальный кадр этого игрока. Координаты персонажей не меняются,
 * рендерер лишь плавно подъезжает к нужному месту и так же плавно возвращается.
 */
import type { Point } from "./facts";

export interface LessonShot {
  /** Куда смотреть (мировые координаты). */
  x: number;
  y: number;
  /** Во сколько раз ближе обычного. */
  zoom: number;
  /** Сцена разговора: окружение приглушено. */
  dim: boolean;
  /** Кто должен остаться светлым. */
  keep: Point[];
  /** Сколько экрана (css px) занято окном наставника: центр кадра смещается от него. */
  top: number;
  bottom: number;
  right: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const LESSON_ZOOM = 1.8;
export const LESSON_ZOOM_SMALL = 1.7;

/** Куда уместить кадр, чтобы окно наставника никого не перекрывало. */
export function insets(box: Box | null, w: number, h: number): Pick<LessonShot, "top" | "bottom" | "right"> {
  const none = { top: 0, bottom: 0, right: 0 };
  if (!box || box.right <= box.left) return none;
  // телефон боком: окно стоит справа
  if (w > h && h <= 460 && box.left > w * 0.4) return { ...none, right: w - box.left };
  if (box.top > h / 2) return { ...none, bottom: h - box.top };
  if (box.bottom < h / 2) return { ...none, top: box.bottom };
  return { ...none, bottom: h - box.top };
}

/** Цель ближе этого - на задании держим в кадре и её, и игрока. */
const NEAR_MARK = 330;

/**
 * Разговор: игрок и наставник (и объект, о котором речь) в центре. Задание: камера идёт за игроком,
 * а когда цель рядом - за серединой между ними, чтобы окно наставника её не закрыло.
 */
export function lessonShot(o: { talk: boolean; me: Point; mentor: Point | null; mark: Point | null; w: number; h: number; box: Box | null }): LessonShot {
  const { talk, me, mentor, mark, w, h } = o;
  const keep = [me, ...(mentor ? [mentor] : []), ...(mark ? [mark] : [])];
  let at: Point = me;
  if (!talk && mark && Math.hypot(mark.x - me.x, mark.y - me.y) < NEAR_MARK) at = { x: (me.x + mark.x) / 2, y: (me.y + mark.y) / 2 };
  if (talk) {
    // далёкий объект показываем самого, близкий - вместе с игроком и наставником
    const far = mark && Math.hypot(mark.x - me.x, mark.y - me.y) > 320;
    const group = far ? [mark] : keep;
    at = {
      x: (Math.min(...group.map((p) => p.x)) + Math.max(...group.map((p) => p.x))) / 2,
      y: (Math.min(...group.map((p) => p.y)) + Math.max(...group.map((p) => p.y))) / 2,
    };
  }
  return { x: at.x, y: at.y, zoom: Math.min(w, h) < 600 ? LESSON_ZOOM_SMALL : LESSON_ZOOM, dim: talk, keep, ...insets(o.box, w, h) };
}
