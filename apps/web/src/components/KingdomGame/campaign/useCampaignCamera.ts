"use client";

import { useCallback, useEffect, useRef } from "react";
import { centerOn, clampCamera, dist, easeInOut, lerpCamera, MAX_ZOOM, minZoomFor, toScreen, zoomAt, type Camera, type View } from "./campaignCamera";
import type { Pt, Rect } from "./campaignConfig";

const DRAG_PX = 6;

/** Прокрутка двумя пальцами (двигает карту), а не колесо мыши (меняет масштаб). */
function isTrackpadScroll(e: WheelEvent) {
  if (e.deltaMode !== 0 || e.ctrlKey) return false;
  if (e.deltaX !== 0) return true;
  // щелчок колеса в браузерах на WebKit/Blink всегда кратен 120
  const notch = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
  return notch ? Math.abs(notch) % 120 !== 0 : Math.abs(e.deltaY) < 50;
}

interface Opts {
  bounds: Rect;
  reducedMotion: boolean;
  /** Жест или перелёт закончился (для догрузки видимых тайлов); вызывается редко, не на каждый кадр. */
  onSettle: (cam: Camera, view: View) => void;
  /** Начальная камера, когда окно получило первый размер. */
  initialCamera: (view: View) => Camera;
  /** Камера сдвинулась (каждый кадр жеста или перелёта): здесь перерисовывается canvas мира. */
  onCamera?: (cam: Camera, view: View) => void;
}

/**
 * Камера карты: жесты и перелёты меняют transform мира напрямую (без React-рендеров), цикл rAF живёт только во время
 * инерции и перелёта. Один палец - перемещение, два - масштаб, колёсико - масштаб к курсору, стрелки и +/- с клавиатуры.
 */
export function useCampaignCamera({ bounds, reducedMotion, onSettle, initialCamera, onCamera }: Opts) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const cam = useRef<Camera>({ x: 0, y: 0, z: 1 });
  const view = useRef<View>({ w: 0, h: 0 });
  const raf = useRef(0);
  const lastDrag = useRef(0);
  const settleTimer = useRef(0);
  const scaled = useRef<{ el: HTMLElement | null; z: number }>({ el: null, z: 0 });
  const cb = useRef({ onSettle, initialCamera, reducedMotion, onCamera });
  cb.current = { onSettle, initialCamera, reducedMotion, onCamera };

  const apply = useCallback((c: Camera) => {
    cam.current = c;
    cb.current.onCamera?.(c, view.current);
    const el = worldRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${c.x}px,${c.y}px,0) scale(${c.z})`;
    // при перемещении масштаб не меняется: переменные меток не трогаем, чтобы не пересчитывать стили каждый кадр
    if (scaled.current.el === el && scaled.current.z === c.z) return;
    scaled.current = { el, z: c.z };
    // Метки не должны становиться крошечными при отдалении: масштабируем их мягче, чем мир.
    // значки не должны теряться на обзоре всей карты: на дальнем плане держим их не меньше ~22 px
    el.style.setProperty("--ns", String(Math.min(8, Math.max(Math.min(2.6, Math.pow(c.z, -0.55)), 0.66 / c.z)).toFixed(3)));
    el.style.setProperty("--iz", String(Math.min(12, 1 / c.z).toFixed(3)));
    // далеко от карты подписи точек не нужны: остаются только номера
    el.dataset.far = c.z < 0.22 ? "1" : "0";
  }, []);

  const clampNow = useCallback((c: Camera) => clampCamera(c, view.current, bounds), [bounds]);
  const stop = useCallback(() => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = 0;
  }, []);
  const settle = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => cb.current.onSettle(cam.current, view.current), 120);
  }, []);

  /** Плавный перелёт камеры; при «уменьшить движение» - мгновенный переход. */
  const flyTo = useCallback(
    (target: Camera, ms = 520) => {
      stop();
      const to = clampNow(target);
      if (cb.current.reducedMotion || ms <= 0) {
        apply(to);
        settle();
        return;
      }
      const from = cam.current;
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / ms);
        apply(lerpCamera(from, to, easeInOut(t)));
        if (t < 1) raf.current = requestAnimationFrame(step);
        else {
          raf.current = 0;
          settle();
        }
      };
      raf.current = requestAnimationFrame(step);
    },
    [apply, clampNow, settle, stop],
  );

  /** Перелёт так, чтобы мировая точка оказалась на высоте yFrac окна (масштаб по умолчанию сохраняется). */
  const flyToPoint = useCallback((p: Pt, o: { z?: number; yFrac?: number; ms?: number } = {}) => flyTo(centerOn(view.current, p.x, p.y, o.z ?? cam.current.z, o.yFrac ?? 0.5), o.ms ?? 520), [flyTo]);
  /** Точка в нижней половине окна (под панелью главы) или у самого верха. */
  const needsLift = useCallback((p: Pt) => {
    const s = toScreen(cam.current, p);
    return s.y > view.current.h * 0.5 || s.y < 80;
  }, []);

  const zoomBy = useCallback(
    (factor: number, px = view.current.w / 2, py = view.current.h / 2) => {
      const c = cam.current;
      const z = Math.min(MAX_ZOOM, Math.max(minZoomFor(view.current, bounds), c.z * factor));
      flyTo(zoomAt(c, z, px, py), 160);
    },
    [bounds, flyTo],
  );

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const pts = new Map<number, Pt>();
    let dragging = false;
    let started: Pt | null = null;
    let pinchDist = 0;
    let pinchMid: Pt = { x: 0, y: 0 };
    let vel = { x: 0, y: 0 };
    let lastT = 0;

    const measure = () => {
      const r = vp.getBoundingClientRect();
      const first = view.current.w === 0;
      view.current = { w: r.width, h: r.height };
      if (first && r.width > 0) {
        apply(clampNow(cb.current.initialCamera(view.current)));
        settle();
      }
      else if (r.width > 0) apply(clampNow(cam.current));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(vp);
    measure();

    const local = (e: PointerEvent | WheelEvent): Pt => {
      const r = vp.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      stop();
      // первый палец или мышь: отпускание, потерянное за пределами окна, не должно превращать жест в щипок
      if (e.isPrimary) {
        pts.clear();
        pinchDist = 0;
      }
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) {
        started = local(e);
        dragging = false;
        vel = { x: 0, y: 0 };
        lastT = performance.now();
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinchDist = dist(a, b);
        pinchMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        dragging = true;
        try {
          vp.setPointerCapture(e.pointerId);
        } catch {}
      }
    };
    const onMove = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      // кнопку отпустили там, откуда pointerup не дошёл
      if (e.pointerType === "mouse" && !(e.buttons & 1)) return onUp(e);
      const p = local(e);
      pts.set(e.pointerId, p);
      if (pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const d = dist(a, b);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (pinchDist > 0) {
          const c = cam.current;
          const z = Math.min(MAX_ZOOM, Math.max(minZoomFor(view.current, bounds), c.z * (d / pinchDist)));
          const zoomed = zoomAt(c, z, pinchMid.x, pinchMid.y);
          // пальцы тянут карту вместе: добавляем сдвиг центра щипка
          apply(clampNow({ x: zoomed.x + (mid.x - pinchMid.x), y: zoomed.y + (mid.y - pinchMid.y), z: zoomed.z }));
        }
        pinchMid = mid;
        pinchDist = d;
        lastDrag.current = performance.now();
        return;
      }
      if (!started) return;
      if (!dragging) {
        if (Math.hypot(p.x - started.x, p.y - started.y) < DRAG_PX) return;
        dragging = true;
        try {
          vp.setPointerCapture(e.pointerId);
        } catch {}
      }
      const dx = p.x - prev.x;
      const dy = p.y - prev.y;
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      vel = { x: 0.8 * vel.x + 0.2 * (dx / dt), y: 0.8 * vel.y + 0.2 * (dy / dt) };
      lastT = now;
      const c = cam.current;
      apply(clampNow({ x: c.x + dx, y: c.y + dy, z: c.z }));
      lastDrag.current = now;
    };
    const onUp = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size === 1) {
        // после щипка оставшийся палец продолжает двигать карту без скачка
        started = [...pts.values()][0];
        pinchDist = 0;
        return;
      }
      if (pts.size > 0) return;
      const wasDrag = dragging;
      dragging = false;
      started = null;
      if (wasDrag) lastDrag.current = performance.now();
      const speed = Math.hypot(vel.x, vel.y);
      if (wasDrag && !cb.current.reducedMotion && speed > 0.15 && performance.now() - lastT < 80) {
        // инерция: rAF работает, пока карта не остановится
        let v = { ...vel };
        let prevT = performance.now();
        const step = (now: number) => {
          const dt = Math.min(48, now - prevT);
          prevT = now;
          const f = Math.pow(0.0025, dt / 1000);
          v = { x: v.x * f, y: v.y * f };
          const c = cam.current;
          const next = clampNow({ x: c.x + v.x * dt, y: c.y + v.y * dt, z: c.z });
          apply(next);
          if (Math.hypot(v.x, v.y) > 0.03 && (next.x !== c.x || next.y !== c.y)) raf.current = requestAnimationFrame(step);
          else {
            raf.current = 0;
            settle();
          }
        };
        raf.current = requestAnimationFrame(step);
      } else settle();
    };
    let wheelAt = -Infinity;
    let wheelPans = false;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stop();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const k = e.ctrlKey ? 0.01 : 0.0016;
      const p = local(e);
      const c = cam.current;
      // тип устройства определяется в начале жеста и не меняется до паузы: иначе он скачет между перемещением и зумом
      const now = performance.now();
      if (now - wheelAt > 160) wheelPans = isTrackpadScroll(e);
      wheelAt = now;
      if (wheelPans && !e.ctrlKey && !e.metaKey) {
        apply(clampNow({ x: c.x - e.deltaX * unit, y: c.y - e.deltaY * unit, z: c.z }));
        lastDrag.current = now;
        settle();
        return;
      }
      const z = Math.min(MAX_ZOOM, Math.max(minZoomFor(view.current, bounds), c.z * Math.exp(-e.deltaY * unit * k)));
      apply(clampNow(zoomAt(c, z, p.x, p.y)));
      lastDrag.current = performance.now();
      settle();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== vp) return;
      const step = 70;
      const c = cam.current;
      const map: Record<string, Camera | undefined> = {
        ArrowLeft: { ...c, x: c.x + step },
        ArrowRight: { ...c, x: c.x - step },
        ArrowUp: { ...c, y: c.y + step },
        ArrowDown: { ...c, y: c.y - step },
      };
      if (map[e.key]) {
        e.preventDefault();
        flyTo(map[e.key]!, 120);
      } else if (e.key === "+" || e.key === "=") zoomBy(1.25);
      else if (e.key === "-" || e.key === "_") zoomBy(0.8);
    };

    // геймпад: стик двигает, курки масштабируют; выбранный маркер подводим в окно
    const onPadPan = (e: Event) => {
      const { dx, dy, zoom } = (e as CustomEvent<{ dx: number; dy: number; zoom: number }>).detail;
      stop();
      const c = cam.current;
      const moved = clampNow({ x: c.x + dx, y: c.y + dy, z: c.z });
      const z = Math.min(MAX_ZOOM, Math.max(minZoomFor(view.current, bounds), moved.z * zoom));
      apply(clampNow(zoomAt(moved, z, view.current.w / 2, view.current.h / 2)));
      lastDrag.current = 0;
      settle();
    };
    const onPadShow = (e: Event) => {
      const el = (e as CustomEvent<HTMLElement>).detail;
      if (!vp.contains(el)) return;
      const r = vp.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      const x = b.left + b.width / 2 - r.left;
      const y = b.top + b.height / 2 - r.top;
      if (x > r.width * 0.15 && x < r.width * 0.85 && y > r.height * 0.15 && y < r.height * 0.6) return;
      const c = cam.current;
      flyTo({ x: c.x + r.width / 2 - x, y: c.y + r.height * 0.35 - y, z: c.z }, 260);
    };
    vp.addEventListener("kg-pad-pan", onPadPan);
    vp.addEventListener("kg-pad-show", onPadShow);
    vp.addEventListener("pointerdown", onDown);
    vp.addEventListener("pointermove", onMove);
    vp.addEventListener("pointerup", onUp);
    vp.addEventListener("pointercancel", onUp);
    vp.addEventListener("wheel", onWheel, { passive: false });
    vp.addEventListener("keydown", onKey);
    return () => {
      ro.disconnect();
      vp.removeEventListener("kg-pad-pan", onPadPan);
      vp.removeEventListener("kg-pad-show", onPadShow);
      vp.removeEventListener("pointerdown", onDown);
      vp.removeEventListener("pointermove", onMove);
      vp.removeEventListener("pointerup", onUp);
      vp.removeEventListener("pointercancel", onUp);
      vp.removeEventListener("wheel", onWheel);
      vp.removeEventListener("keydown", onKey);
      stop();
      window.clearTimeout(settleTimer.current);
    };
  }, [apply, bounds, clampNow, flyTo, settle, stop, zoomBy]);

  /** Нажатие сразу после перетаскивания не должно открывать главу. */
  const wasDragging = useCallback(() => performance.now() - lastDrag.current < 250, []);

  /** Текущая камера и окно (для рендера и кнопок «весь мир»). */
  const state = useCallback(() => ({ cam: cam.current, view: view.current }), []);

  return { viewportRef, worldRef, flyToPoint, needsLift, zoomBy, wasDragging, state, flyTo };
}
