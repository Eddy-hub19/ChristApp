"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import styles from "./StreakBadge.module.scss";

const ANIM_SESSION_KEY = "christapp:streak-flame-shown";

type StreakBadgeProps = {
  /** Текущая серия дней (0 - серии нет). */
  streak: number;
  /** Сегодняшний день уже засчитан (человек заходил сегодня). */
  countedToday: boolean;
  className?: string;
};

/**
 * Значок серии дней в углу карточки профиля: огонь + число. Сегодня засчитано - яркий огонь с лёгким свечением
 * (одна мягкая анимация при первом показе за сессию), иначе или при серии 0 - серый приглушённый.
 * По нажатию - короткая подсказка.
 */
export default function StreakBadge({ streak, countedToday, className }: StreakBadgeProps) {
  const t = useTranslations("profile");
  const gradientId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [tipOpen, setTipOpen] = useState(false);
  const [animate, setAnimate] = useState(false);
  const active = countedToday && streak > 0;

  // Одна анимация за сессию: при первом показе яркого огня.
  useEffect(() => {
    if (!active) return;
    try {
      if (window.sessionStorage.getItem(ANIM_SESSION_KEY)) return;
      window.sessionStorage.setItem(ANIM_SESSION_KEY, "1");
    } catch {
      // приватный режим: просто покажем один раз для этого монтирования
    }
    setAnimate(true);
  }, [active]);

  // Подсказка закрывается по клику вне, Escape и через несколько секунд.
  useEffect(() => {
    if (!tipOpen) return;
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setTipOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTipOpen(false);
    };
    const timer = window.setTimeout(() => setTipOpen(false), 4500);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [tipOpen]);

  const tip = t("streakTip", { count: streak });

  return (
    <div ref={rootRef} className={`${styles.root} ${className ?? ""}`}>
      <button
        type="button"
        className={`${styles.badge} ${active ? styles.active : styles.idle}`}
        onClick={() => setTipOpen((open) => !open)}
        aria-expanded={tipOpen}
        aria-label={tip}
      >
        <svg
          className={`${styles.flame} ${active && animate ? styles.flameIntro : ""}`}
          viewBox="0 0 24 24"
          width="28"
          height="28"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradientId} x1="12" y1="2" x2="12" y2="23" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor={active ? "#ffb300" : "#b8b8b8"} />
              <stop offset="0.5" stopColor={active ? "#ff6a00" : "#8f8f8f"} />
              <stop offset="1" stopColor={active ? "#e11d1d" : "#6c6c6c"} />
            </linearGradient>
          </defs>
          {/* Внешнее пламя: классическая «капля» с язычком слева. */}
          <path
            fill={`url(#${gradientId})`}
            d="M12.4 1.6c.3 3.2 2.4 5 4 7.1 1.5 2 2.6 4 2.6 6.6 0 4.2-3.1 7.2-7 7.2s-7-3-7-7.2c0-2.5 1.1-4.3 2.6-5.9.2 1.6.9 2.6 2 3.1-.4-3.9.6-7.6 2.8-10.9z"
          />
          {/* Внутреннее ядро: светлый язычок. */}
          <path
            fill={active ? "#ffe680" : "#d4d4d4"}
            d="M12 12.4c1.6 2 3.2 3.4 3.2 5.6 0 1.9-1.4 3.4-3.2 3.4s-3.2-1.5-3.2-3.4c0-2.2 1.6-3.6 3.2-5.6z"
          />
        </svg>
        <span className={styles.count}>{streak}</span>
      </button>
      {tipOpen ? (
        <p className={styles.tip} role="status">
          {tip}
        </p>
      ) : null}
    </div>
  );
}
