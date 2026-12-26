"use client";

import { useState } from "react";
import { TUTORIALS } from "./catalog";
import type { Lang } from "./types";
import { UI } from "./ui";
import type { TutorialApi } from "./useTutorial";
import s from "./tutorial.module.scss";

/** Панель тестировщика: любой урок, переход по шагам, сброс, пропуск. Прогресс аккаунта не пишется. */
export default function TutorialTester({ api, lang }: { api: TutorialApi; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState(TUTORIALS[0].id);
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();
  return (
    <div className={s.tester} onPointerDown={stop} onKeyDown={stop}>
      <button type="button" className={s.ghost} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        🎓 {UI.tester[lang]}
      </button>
      {open ? (
        <div className={s.testerBody}>
          <select value={id} onChange={(e) => setId(e.target.value)} aria-label={UI.book[lang]}>
            {TUTORIALS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title[lang]} ({t.steps.length})
              </option>
            ))}
          </select>
          <button type="button" className={s.primary} onClick={() => api.testRun(id)}>{UI.run[lang]}</button>
          <button type="button" className={s.ghost} onClick={() => api.testStep(-1)}>{UI.prevStep[lang]}</button>
          <button type="button" className={s.ghost} onClick={() => api.testStep(1)}>{UI.skipStep[lang]}</button>
          <button type="button" className={s.ghost} onClick={() => api.skip("this")}>{UI.skipThis[lang]}</button>
          <button type="button" className={s.ghost} onClick={() => api.testReset()}>{UI.reset[lang]}</button>
          <small>
            {api.progress.active ?? "-"} · {api.progress.step + 1} · ✓{api.progress.done.length} · ⤼{api.progress.skipped.length}
          </small>
        </div>
      ) : null}
    </div>
  );
}
