"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import styles from "./KingdomNewChapters.module.scss";

/** Плашка при входе в мир о новых главах: один раз на устройство. Для следующего выпуска смените `KEY` и тексты. */
const KEY = "christapp:kingdom:chapters:1-13";

const TEXT = {
  ru: { title: "Новые главы!", lead: "Приключение продолжается", cards: ["Свой корабль и пираты", "Таинственный остров", "Королевство кроликов и кафе"], ok: "Вперёд!" },
  ua: { title: "Нові глави!", lead: "Пригода триває", cards: ["Власний корабель і пірати", "Таємничий острів", "Королівство кроликів і кафе"], ok: "Уперед!" },
  en: { title: "New chapters!", lead: "The adventure goes on", cards: ["Your own ship and pirates", "A mysterious island", "Rabbit Kingdom and café"], ok: "Let's go!" },
};

const seen = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true; // без хранилища не показываем на каждом входе
  }
};

function Scene() {
  return (
    <svg className={styles.scene} viewBox="0 0 320 130" aria-hidden>
      <circle className={styles.sun} cx="258" cy="34" r="19" fill="#ffd36b" />
      <g className={styles.island}>
        <g className={styles.rabbit} fill="#f6efe2" stroke="#7a4a12" strokeWidth="1.6">
          <ellipse cx="249" cy="62" rx="4" ry="13" transform="rotate(-12 249 62)" />
          <ellipse cx="263" cy="62" rx="4" ry="13" transform="rotate(12 263 62)" />
          <circle cx="256" cy="80" r="10" />
          <circle cx="252.5" cy="78" r="1.4" fill="#2a1a1c" stroke="none" />
          <circle cx="259.5" cy="78" r="1.4" fill="#2a1a1c" stroke="none" />
        </g>
        <path d="M214 104q42-36 86 0z" fill="#5fae4b" stroke="#2f5a2a" strokeWidth="2" />
      </g>
      <g className={styles.ship}>
        <g className={styles.bob} stroke="#7a4a12" strokeWidth="2" strokeLinejoin="round">
          <path d="M92 30v62" fill="none" />
          <path className={styles.sail} d="M94 34q40 12 34 44H94z" fill="#f6e7bd" />
          <path d="M90 40q-26 14-28 38h28z" fill="#f3e2b8" />
          <path d="M92 30l18 5-18 6z" fill="#d8483a" />
          <path d="M46 90h94l-16 20H66z" fill="#a96f3c" />
        </g>
      </g>
      <path className={styles.wave} d="M-40 106q20-10 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0v30H-40z" fill="#2e7f9c" />
      <path className={styles.waveFront} d="M-40 116q20-8 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0v20H-40z" fill="#1f5c7a" />
    </svg>
  );
}

export default function KingdomNewChapters() {
  const locale = useLocale();
  const t = TEXT[locale === "ru" || locale === "en" ? locale : "ua"];
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // чуть позже входа, чтобы мир успел появиться
    const timer = setTimeout(() => setOpen(!seen()), 700);
    return () => clearTimeout(timer);
  }, []);

  if (!open) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* приватный режим */
    }
    setOpen(false);
  };

  return (
    <div className={styles.back} role="dialog" aria-modal="true" aria-label={t.title} data-pad-ctx data-testid="kingdom-new-chapters">
      <div className={styles.card}>
        <Scene />
        <h2 className={styles.title}>{t.title}</h2>
        <p className={styles.lead}>{t.lead}</p>
        <ul className={styles.list}>
          {t.cards.map((text, i) => (
            <li key={text} style={{ animationDelay: `${500 + i * 220}ms` }}>
              {text}
            </li>
          ))}
        </ul>
        <button type="button" className={styles.ok} onClick={close} autoFocus>
          {t.ok}
        </button>
      </div>
    </div>
  );
}
