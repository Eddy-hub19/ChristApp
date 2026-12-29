"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { useTranslations } from "next-intl";
import { fillKeys } from "../controls/config";
import { useControlPrefs, useHintDevice } from "../controls/useControls";
import { MENTOR_NAME } from "./catalog";
import { drawMentor } from "./draw";
import type { Lang, Mentor } from "./types";
import { UI } from "./ui";
import type { TutorialApi } from "./useTutorial";
import { playLine, voiceId } from "./voice";
import s from "./lesson.module.scss";

/** Крупный портрет наставника: та же фигурка, что и в мире. */
function Portrait({ mentor }: { mentor: Mentor }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const size = cv.clientWidth;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!size) return;
      if (cv.width !== Math.round(size * dpr)) cv.width = cv.height = Math.round(size * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, size, size);
      const z = size / 74;
      drawMentor(c, size * 0.44, size * 0.72 + Math.sin(now / 700) * z, z, dpr, now, false, mentor, "");
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [mentor]);
  return <canvas ref={ref} className={s.portrait} aria-hidden />;
}

/** Режим обучения «Первые шаги»: большое окно наставника, цель шага и подсветка нужной кнопки. */
export default function LessonDialog({ api, lang, touch, pad, talk, compact, low, folded, onFold, boxRef }: {
  api: TutorialApi;
  lang: Lang;
  touch: boolean;
  pad: boolean;
  talk: boolean;
  /** Открыто игровое окно: наставник ужимается и уходит наверх. */
  compact: boolean;
  /** Окно игры занимает верх (рюкзак): на телефоне наставник уходит вниз. */
  low: boolean;
  folded: boolean;
  onFold: (v: boolean) => void;
  boxRef: Ref<HTMLElement>;
}) {
  const t = useTranslations("kingdom.pad");
  const [menu, setMenu] = useState(false);
  // на телефоне клавиш нет, даже если устройство ввода ещё не определилось
  const keys = useHintDevice() === "keys" && !touch;
  useControlPrefs();
  const v = api.view;
  const id = v ? voiceId(v.tutorial.id, v.index, lang) : "";
  useEffect(() => (id ? playLine(id) : undefined), [id]);
  if (!v) return null;
  const { tutorial, step, index, total } = v;
  const text = keys && step.keysText ? fillKeys(step.keysText[lang]) : (touch && !pad && step.touchText ? step.touchText : step.text)[lang];
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();

  if (folded)
    return (
      <button type="button" className={s.folded} onPointerDown={stop} onClick={() => onFold(false)}>
        🎓 {UI.expand[lang]}
      </button>
    );

  return (
    <>
      {api.rect && (!v.replay || v.waiting) ? (
        <div className={s.ring} style={{ left: api.rect.x - 6, top: api.rect.y - 6, width: api.rect.w + 12, height: api.rect.h + 12 }} aria-hidden>
          {/* у кнопок боковых колонок стрелка подходит сбоку и не закрывает соседнюю кнопку */}
          <span className={api.rect.x > window.innerWidth - 130 ? s.arrowSide : api.rect.y < 90 ? s.arrowBelow : s.arrow} />
        </div>
      ) : null}
      <section ref={boxRef} className={`${s.box} ${talk ? s.talk : s.act} ${compact ? s.compact : ""} ${compact && low ? s.low : ""}`} onPointerDown={stop} onKeyDown={stop} aria-live="polite" data-holds-talk data-pad-ctx data-key-skip>
        <div className={s.face}>
          <Portrait mentor={tutorial.mentor} />
          <b>{MENTOR_NAME[tutorial.mentor][lang]}</b>
        </div>
        <div className={s.body}>
          <header className={s.head}>
            <span className={s.title}>
              {UI.lesson[lang]} · {tutorial.title[lang]}
            </span>
            <span className={s.count}>
              {index + 1}/{total}
            </span>
            <button type="button" className={s.fold} onClick={() => onFold(true)} aria-label={UI.hide[lang]}>
              –
            </button>
          </header>
          <div className={s.progress} role="progressbar" aria-label={UI.step[lang]} aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1}>
            <i style={{ width: `${((index + 1) / total) * 100}%` }} />
          </div>
          <p key={`${tutorial.id}:${index}:${lang}`} className={s.text}>
            {text}
          </p>
          {pad ? <p className={s.hint}>🎮 {t(`tut.${tutorial.category}`)}</p> : null}
          {step.goal && v.waiting ? (
            <p className={s.goal}>
              <span aria-hidden>🎯</span> {step.goal[lang]}
              {api.count ? <b>{api.count}</b> : null}
            </p>
          ) : null}
          {menu ? (
            <div className={s.row}>
              {(["this", ...(v.replay ? [] : ["intro", "all"])] as const).map((k) => (
                <button key={k} type="button" className={s.ghost} onClick={() => { setMenu(false); api.skip(k as "this" | "intro" | "all"); }}>
                  {k === "this" ? UI.skipThis[lang] : k === "intro" ? UI.skipIntro[lang] : UI.skipAll[lang]}
                </button>
              ))}
              <button type="button" className={s.link} onClick={() => setMenu(false)}>
                {UI.cancel[lang]}
              </button>
            </div>
          ) : (
            <footer className={s.row}>
              <button type="button" className={s.link} onClick={() => (v.replay ? api.skip("this") : setMenu(true))}>
                {v.replay ? UI.close[lang] : UI.skip[lang]}
              </button>
              <span className={s.spacer} />
              {v.canBack ? (
                <button type="button" className={s.ghost} onClick={() => api.back()}>
                  {UI.back[lang]}
                </button>
              ) : null}
              {v.waiting ? (
                <>
                  <span className={s.wait}>{UI.doIt[lang]}</span>
                  {v.replay ? (
                    <button type="button" className={s.link} onClick={() => api.next()}>
                      {UI.skipStep[lang]}
                    </button>
                  ) : null}
                </>
              ) : (
                <button type="button" data-key-next className={s.primary} onClick={() => api.next()}>
                  {!v.replay && v.last ? UI.toChapter1[lang] : v.last ? UI.ok[lang] : UI.next[lang]}
                </button>
              )}
            </footer>
          )}
        </div>
      </section>
    </>
  );
}
