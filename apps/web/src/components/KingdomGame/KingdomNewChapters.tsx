"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import styles from "./KingdomNewChapters.module.scss";

/** Плашка при входе в мир о новых главах: один раз на устройство. Для следующего выпуска смените `KEY` и тексты. */
const KEY = "christapp:kingdom:chapters:1-13";

const TEXT = {
  ru: { title: "Что нового", cards: ["Добавлены новые главы", "Добавлены достижения"], ok: "Вперёд!" },
  ua: { title: "Що нового", cards: ["Додано нові глави", "Додано досягнення"], ok: "Уперед!" },
  en: { title: "What's new", cards: ["New chapters added", "Achievements added"], ok: "Let's go!" },
};

const seen = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true; // без хранилища не показываем на каждом входе
  }
};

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
        <h2 className={styles.title}>{t.title}</h2>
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
