"use client";

import { useEffect, useRef, useState } from "react";
import { kingdomTitleFont } from "../kingdomFonts";
import { playSfx } from "../kingdomSound";
import { INTRO_UI } from "../tutorial/intro/script";
import type { Lang } from "../tutorial/types";
import s from "../tutorial/intro/intro.module.scss";

/** Удержанная в бою клавиша не должна сразу пропустить сцену, мс. */
const SKIP_AFTER_MS = 700;

export type SceneDraw = (c: CanvasRenderingContext2D, w: number, h: number, t: number, calm: number) => void;
export type SceneCue = readonly [number, Parameters<typeof playSfx>[0]];

/** Общая оболочка бессловесной катсцены движка заставки: холст во весь экран, подпись в конце и кнопка пропуска. */
export default function KingdomCutscene({ draw, seconds, cues, lang, caption, next, onDone }: { draw: SceneDraw; seconds: number; cues: readonly SceneCue[]; lang: Lang; caption: string; next: string; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const opened = useRef(0);
  const scene = useRef({ draw, seconds, cues });
  const [ended, setEnded] = useState(false);
  const skip = () => {
    if (performance.now() - opened.current >= SKIP_AFTER_MS) onDone();
  };

  useEffect(() => {
    const cv = canvas.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const { draw: paint, seconds: length, cues: sounds } = scene.current;
    // при «меньше движения» сразу показываем последний кадр
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = (opened.current = performance.now());
    let raf = 0;
    let cue = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const t = still ? length : (now - start) / 1000;
      while (!still && cue < sounds.length && t >= sounds[cue][0]) playSfx(sounds[cue++][1]);
      if (t >= length) setEnded(true);
      const dpr = Math.min(window.innerWidth < 600 ? 1.75 : 2, window.devicePixelRatio || 1);
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(c, w, h, t, still ? 0 : 1);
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
