"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { fillKeys } from "../controls/config";
import { useControlPrefs, useHintDevice } from "../controls/useControls";
import { INTRO_ID, MENTOR_NAME } from "./catalog";
import type { Lang } from "./types";
import { UI } from "./ui";
import type { TutorialApi } from "./useTutorial";
import s from "./tutorial.module.scss";

/** Диалог наставника и контур вокруг нужной кнопки. */
export default function TutorialPanel({ api, lang, touch, top, pad = false, into = null }: { api: TutorialApi; lang: Lang; touch: boolean; top: boolean; pad?: boolean; into?: HTMLElement | null }) {
  const t = useTranslations("kingdom.pad");
  const [menu, setMenu] = useState(false);
  const [folded, setFolded] = useState("");
  // на клавиатуре - текст с действующими клавишами
  const keys = useHintDevice() === "keys";
  useControlPrefs();
  const v = api.view;
  if (!v) return null;
  const { tutorial, step, index, total } = v;
  const key = `${tutorial.id}:${index}`;
  const text = keys && step.keysText ? fillKeys(step.keysText[lang]) : (touch && !pad && step.touchText ? step.touchText : step.text)[lang];
  const finale = !v.replay && tutorial.id === INTRO_ID && v.last;
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();
  const inPlace = (node: React.ReactNode) => (into ? createPortal(node, into) : node);
  const box = folded === key ? (
        <button type="button" className={`${s.folded} ${into ? s.inFeed : top ? s.top : ""}`} onPointerDown={stop} onClick={() => setFolded("")}>
          🎓 {UI.expand[lang]}
        </button>
      ) : (
        <section className={`${s.panel} ${into ? s.inFeed : top ? s.top : ""}`} onPointerDown={stop} onKeyDown={stop} aria-live="polite" data-holds-talk data-pad-ctx data-key-skip>
          <header className={s.head}>
            <b className={s.name}>{MENTOR_NAME[tutorial.mentor][lang]}</b>
            <span className={s.topic}>{tutorial.title[lang]}</span>
            <button type="button" className={s.fold} onClick={() => setFolded(key)} aria-label={UI.hide[lang]}>
              –
            </button>
          </header>
          <p className={s.text}>{text}</p>
          {pad ? <p className={s.text}>🎮 {t(`tut.${tutorial.category}`)}</p> : null}
          <div className={s.dots} role="img" aria-label={`${UI.step[lang]} ${index + 1}/${total}`}>
            {tutorial.steps.map((_, i) => (
              <i key={i} className={i === index ? s.dotNow : i < index ? s.dotDone : ""} />
            ))}
          </div>
          {menu ? (
            <div className={s.menu}>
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
                  {finale ? UI.toChapter1[lang] : v.last ? UI.ok[lang] : UI.next[lang]}
                </button>
              )}
            </footer>
          )}
        </section>
      );
  return (
    <>
      {api.rect && (!v.replay || v.waiting) ? (
        <div className={s.ring} style={{ left: api.rect.x - 5, top: api.rect.y - 5, width: api.rect.w + 10, height: api.rect.h + 10 }} aria-hidden>
          <span className={api.rect.y < 70 ? s.arrowBelow : s.arrow} />
        </div>
      ) : null}
      {inPlace(box)}
    </>
  );
}
