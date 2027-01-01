"use client";

import { useEffect, useRef, useState } from "react";
import { kingdomTitleFont } from "../kingdomFonts";
import { playSfx } from "../kingdomSound";
import { INTRO_UI } from "../tutorial/intro/script";
import type { Lang } from "../tutorial/types";
import s from "../tutorial/intro/intro.module.scss";
import { drawAncientMapScene, MAP_SCENE_S } from "./ancientMapScene";

/** Удержанная после боя клавиша не должна сразу пропустить сцену, мс. */
const SKIP_AFTER_MS = 700;
/** Моменты звуков, секунды: корона поднимается, лист выходит, на карте появляются берега. */
const CUES: readonly [number, Parameters<typeof playSfx>[0]][] = [[0.8, "rescue"], [4.3, "drop"], [8, "chapter"]];

/** Катсцена обнаружения Древней карты: идёт перед диалогом финала подглавы 30. Своих реплик нет; подпись - уже существующий список находок. */
export default function AncientMapCinematic({ lang, caption, next, onDone }: { lang: Lang; caption: string; next: string; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const opened = useRef(0);
  const [ended, setEnded] = useState(false);
  const skip = () => {
    if (performance.now() - opened.current >= SKIP_AFTER_MS) onDone();
  };

  useEffect(() => {
    const cv = canvas.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    // при «меньше движения» сразу показываем готовую карту
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = (opened.current = performance.now());
    let raf = 0;
    let cue = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const t = still ? MAP_SCENE_S : (now - start) / 1000;
      while (!still && cue < CUES.length && t >= CUES[cue][0]) playSfx(CUES[cue++][1]);
      if (t >= MAP_SCENE_S) setEnded(true);
      const dpr = Math.min(window.innerWidth < 600 ? 1.75 : 2, window.devicePixelRatio || 1);
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawAncientMapScene(c, w, h, t, still ? 0 : 1);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();

  return (
    <div className={`${s.root} ${kingdomTitleFont.variable}`} role="dialog" aria-modal="true" aria-label={caption} onPointerDown={stop} onKeyDown={stop}>
      <canvas ref={canvas} className={s.canvas} aria-hidden />
      <div className={s.captions}>
        <section className={s.subtitle} aria-live="polite">
          {ended && <b className={s.name}>{caption}</b>}
          {/* класс primary - сюда встаёт фокус геймпада */}
          <button type="button" autoFocus className={`${s.forward} primary`} onClick={skip}>
            {ended ? next : INTRO_UI.skip[lang]}
          </button>
        </section>
      </div>
    </div>
  );
}
