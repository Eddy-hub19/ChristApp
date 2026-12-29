"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Flame from "./flame";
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
        className={`${styles.badge} ${active ? styles.active : styles.idle} ${active && animate ? styles.intro : ""}`}
        onClick={() => setTipOpen((open) => !open)}
        aria-expanded={tipOpen}
        aria-label={tip}
      >
        <Flame id={gradientId} active={active} />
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
