"use client";

import ControlsGuide from "../controls/ControlsGuide";
import { CATEGORIES } from "./catalog";
import { INTRO_UI } from "./intro/script";
import type { Lang } from "./types";
import { UI } from "./ui";
import type { TutorialApi } from "./useTutorial";
import s from "./tutorial.module.scss";

/** Справочник «Обучение»: только открытые уроки, по категориям. */
export default function TutorialBook({ api, lang, onClose, onIntro }: { api: TutorialApi; lang: Lang; onClose: () => void; onIntro: () => void }) {
  const list = api.available();
  const { done, skipped, hints } = api.progress;
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();
  return (
    <div className={s.shade} onPointerDown={stop} onKeyDown={stop} onClick={onClose}>
      <div className={s.book} role="dialog" aria-modal="true" aria-label={UI.book[lang]} onClick={stop}>
        <header className={s.bookHead}>
          <h2>🎓 {UI.book[lang]}</h2>
          <span className={s.total}>
            ✓ {list.filter((t) => done.includes(t.id)).length}/{list.length}
          </span>
          <button type="button" className={s.ghost} onClick={onClose}>
            {UI.close[lang]}
          </button>
        </header>
        <div className={s.bookTop}>
          <button type="button" className={s.toggle} role="switch" aria-checked={hints} onClick={() => api.setHints(!hints)}>
            <span>{UI.hints[lang]}</span>
            <b>{hints ? UI.on[lang] : UI.off[lang]}</b>
          </button>
          <button type="button" className={s.item} onClick={onIntro}>
            <span>🎬 {INTRO_UI.watch[lang]}</span>
          </button>
        </div>
        <div className={s.bookList}>
          {CATEGORIES.map((c) => {
            const items = list.filter((t) => t.category === c.id);
            if (!items.length) return null;
            return (
              <section key={c.id}>
                <h3>{c.title[lang]}</h3>
                <div className={s.cards}>
                  {items.map((t) => (
                    <button key={t.id} type="button" className={`${s.item} ${done.includes(t.id) ? s.passed : ""}`} onClick={() => { api.replay(t.id); onClose(); }}>
                      <span>{t.title[lang]}</span>
                      <small>{done.includes(t.id) ? `✓ ${UI.done[lang]}` : skipped.includes(t.id) ? UI.skipped[lang] : ""}</small>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
          {list.length === 0 ? <p>{UI.empty[lang]}</p> : null}
          <ControlsGuide />
        </div>
      </div>
    </div>
  );
}
