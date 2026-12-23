"use client";

import { useSyncExternalStore } from "react";

/** Сколько после загрузки страницы ждём, прежде чем запрашивать второстепенное (баннеры, промо, «что нового»). */
export const AFTER_FIRST_PAINT_DELAY_MS = 1500;

let ready = false;
let started = false;
const listeners = new Set<() => void>();

function markReady() {
  if (ready) return;
  ready = true;
  for (const l of listeners) l();
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const schedule = () => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    const afterDelay = () => setTimeout(markReady, AFTER_FIRST_PAINT_DELAY_MS);
    if (idle) idle(afterDelay, { timeout: 3000 });
    else afterDelay();
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
}

export function subscribeAfterFirstPaint(cb: () => void) {
  start();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function isAfterFirstPaint() {
  return ready;
}

/**
 * `true` после первой отрисовки и простоя (≈1.5 с после `load`). Запросы, не нужные для первого экрана
 * (баннеры, промо-карточки, окно «Что нового»), включаются этим флагом: критичный путь — авторизация,
 * сводка непрочитанного, список чатов — не делит с ними соединения и CPU сервера на холодном старте.
 * Один раз за загрузку страницы: SPA-переходы не откладывают запросы повторно.
 */
export function useAfterFirstPaint(): boolean {
  return useSyncExternalStore(
    subscribeAfterFirstPaint,
    isAfterFirstPaint,
    () => false,
  );
}

/** Только для тестов. */
export function resetAfterFirstPaintForTests() {
  ready = false;
  started = false;
}
