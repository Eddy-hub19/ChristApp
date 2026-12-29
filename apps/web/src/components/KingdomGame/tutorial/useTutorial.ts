"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KingdomWorld } from "../kingdomWorld";
import { loadProgress, saveProgress } from "./api";
import { INTRO_ID, MENTOR_NAME, tutorialById } from "./catalog";
import type { Guide } from "./draw";
import * as E from "./engine";
import { factsOf, targetPoint, type Point, type UiFacts } from "./facts";
import { EMPTY_PROGRESS, type Facts, type Lang } from "./types";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const viewKey = (v: E.View | null) => (v ? `${v.tutorial.id}:${v.index}:${v.waiting}:${v.replay}` : "");

/**
 * Связка движка с игрой. `persist=false` (режим тестировщика) - прогресс только в памяти,
 * обычный аккаунт не меняется. Тик приходит из игрового цикла, своих таймеров отрисовки нет.
 */
export function useTutorial(persist: boolean, lang: Lang, sites: readonly Point[]) {
  const engine = useRef(E.createEngine(EMPTY_PROGRESS));
  const facts = useRef<Facts | null>(null);
  const fresh = useRef(false);
  const ready = useRef(false);
  const persistRef = useRef(persist);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shown = useRef("");
  const guide = useRef<Guide | null>(null);
  const [view, setView] = useState<E.View | null>(null);
  const [progress, setProgress] = useState(EMPTY_PROGRESS);
  const [rect, setRect] = useState<Rect | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [count, setCount] = useState("");

  const commit = useCallback((next: E.EngineState, save = true) => {
    const before = engine.current.progress;
    engine.current = next;
    if (next.progress !== before) {
      setProgress(next.progress);
      if (save && persistRef.current && ready.current) {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => {
          saveTimer.current = null;
          void saveProgress(engine.current.progress);
        }, 700);
      }
    }
    const v = E.viewOf(next);
    const key = viewKey(v);
    if (key !== shown.current) {
      shown.current = key;
      setView(v);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    persistRef.current = persist;
    ready.current = false;
    fresh.current = false;
    shown.current = "";
    guide.current = null;
    engine.current = E.createEngine(EMPTY_PROGRESS);
    void (persist ? loadProgress() : Promise.resolve({ fresh: false, progress: EMPTY_PROGRESS })).then((r) => {
      if (!alive) return;
      setLoaded(true);
      setView(null);
      // сервер не ответил: не показываем ничего и не затираем сохранённое
      if (!r) return setProgress(EMPTY_PROGRESS);
      fresh.current = r.fresh;
      ready.current = true;
      engine.current = E.createEngine(r.progress);
      setProgress(r.progress);
    });
    return () => {
      alive = false;
      // несохранённое дописываем сразу
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
        void saveProgress(engine.current.progress);
      }
    };
  }, [persist]);

  const tick = useCallback(
    (w: KingdomWorld, ui: UiFacts, o: E.TickOpts, now: number) => {
      if (!ready.current) return;
      const f = factsOf(w, ui);
      if (!f) return;
      facts.current = f;
      if (fresh.current && !o.training) {
        fresh.current = false;
        commit({ ...engine.current, progress: E.seedKnown(engine.current.progress, f) });
      }
      commit(E.tick(engine.current, f, { ...o, tester: !persistRef.current }));
      const v = E.viewOf(engine.current);
      const aim = v && (!v.replay || v.waiting) ? v.step.target : undefined;
      const target = (v?.waiting && v.step.point?.(f)) || aim;
      const base = v?.replay ? engine.current.replay?.base : engine.current.base;
      const count = v?.replay ? v.step.again?.count : v?.step.count;
      const c = v && base && v.waiting ? count?.(f, base) : undefined;
      setCount(c ? `${c[0]}/${c[1]}` : "");
      let r: Rect | null = null;
      if (v && !o.busy) {
        let el: HTMLElement | null = null;
        if (target?.kind === "ui") el = document.querySelector<HTMLElement>(`[data-tut="${target.key}"]${target.site === undefined ? "" : `[data-site="${target.site}"]`}`);
        const b = el?.getBoundingClientRect();
        if (b && b.width > 0) r = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
        // кнопки на экране нет (далеко от здания) - ведём по земле
        const mark = targetPoint(w, r ? undefined : target?.kind === "ui" ? aim : target, sites);
        const g = guide.current;
        const mentor = v.tutorial.mentor;
        const avoid = [
          ...sites.map((q) => ({ x: q.x, y: q.y, tall: true })),
          ...w.map.nodes.filter((n) => !n.cleared).map((n) => ({ x: n.x, y: n.y, tall: false })),
        ];
        guide.current = { mentor, name: MENTOR_NAME[mentor][lang], mark, avoid, at: g?.at ?? null, slot: g?.slot, t: g?.t ?? now, lesson: v.tutorial.id === INTRO_ID };
      } else guide.current = null;
      setRect((old) => (old?.x === r?.x && old?.y === r?.y && old?.w === r?.w && old?.h === r?.h ? old : r));
    },
    [commit, lang, sites],
  );

  return useMemo(() => {
    const at = () => facts.current;
    return {
      view,
      progress,
      rect,
      count,
      loaded,
      guide,
      tick,
      next: () => at() && commit(E.next(engine.current, at()!)),
      back: () => commit(E.back(engine.current)),
      skip: (kind: E.SkipKind) => {
        commit(E.skip(engine.current, kind));
        guide.current = null;
        setRect(null);
      },
      restartIntro: () => commit(E.restartIntro(engine.current)),
      replay: (id: string) => commit(E.replay(engine.current, id)),
      setHints: (on: boolean) => commit(E.setHints(engine.current, on)),
      available: () => E.available(engine.current.progress, at()),
      introPending: () => ready.current && E.introPending(engine.current.progress),
      /** Режим тестировщика: запуск любого урока, переход по шагам, сброс. */
      testRun: (id: string) => {
        const f = at();
        if (!f || !tutorialById(id)) return;
        const p = engine.current.progress;
        commit({ ...engine.current, replay: null, look: null, base: f, progress: { ...p, active: id, step: 0, done: p.done.filter((x) => x !== id), skipped: p.skipped.filter((x) => x !== id) } });
      },
      testStep: (d: 1 | -1) => {
        const p = engine.current.progress;
        const t = tutorialById(p.active);
        if (!t || !at()) return;
        const step = p.step + d;
        if (step >= t.steps.length) commit(E.skip(engine.current, "this"));
        else commit({ ...engine.current, look: null, base: at(), progress: { ...p, step: Math.max(0, step) } });
      },
      testReset: () => {
        commit({ ...E.createEngine({ ...EMPTY_PROGRESS }) });
        guide.current = null;
      },
    };
  }, [view, progress, rect, count, loaded, tick, commit]);
}

export type TutorialApi = ReturnType<typeof useTutorial>;
