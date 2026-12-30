"use client";

import { useEffect, type CSSProperties, type PointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Gem } from "lucide-react";
import { kingdomTitleFont } from "@/components/KingdomGame/kingdomFonts";
import Atmosphere from "./visual/Atmosphere";
import LivingSheep from "./visual/LivingSheep";
import { SCENES } from "./visual/scenes";
import type { OnboardingVisualProps } from "./OnboardingVisualProps";
import styles from "./OnboardingVisual.module.scss";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Визуальный слой онбординга по контракту OnboardingVisualProps. Заполняет диалог контроллера;
 * состояние, клавиатура, свайпы и тексты - снаружи. `current` считается с 1.
 */
export default function OnboardingVisual(props: OnboardingVisualProps) {
  const { mode, screen, direction, current, total, progressLabel, title, text, reward, error, busy } = props;
  const { primaryRef, primaryLabel, backLabel, skipLabel, destinations, onNext, onBack, onSkip, onOpen } = props;
  const reduce = useReducedMotion();
  const dir = direction === "back" ? -1 : 1;

  // соседние фоны грузим заранее, чтобы переход не мигал
  useEffect(() => {
    if (mode === "offer") return;
    const tall = window.matchMedia("(max-aspect-ratio: 4/5)").matches;
    for (const { backdrop } of Object.values(SCENES)) {
      if (backdrop) new window.Image().src = (tall && backdrop.tall) || backdrop.wide;
    }
  }, [mode]);

  // параллакс пишем прямо в CSS-переменные, без перерисовок
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const el = e.currentTarget;
    el.style.setProperty("--px", ((e.clientX / el.clientWidth) * 2 - 1).toFixed(3));
    el.style.setProperty("--py", ((e.clientY / el.clientHeight) * 2 - 1).toFixed(3));
  };

  const slide = (distance: number) => ({
    enter: (d: number) => ({ opacity: 0, x: reduce ? 0 : d * distance, scale: reduce ? 1 : 0.96 }),
    shown: { opacity: 1, x: 0, scale: 1 },
    leave: (d: number) => ({ opacity: 0, x: reduce ? 0 : d * -distance, scale: reduce ? 1 : 0.98 }),
  });

  const notes = (
    <>
      {reward ? (
        <p className={styles.note} role="status">
          <Gem size={16} strokeWidth={2.4} aria-hidden /> {reward}
        </p>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </>
  );

  const actions = (
    <div className={styles.actions}>
      {backLabel ? (
        <button type="button" className={styles.back} onClick={onBack} disabled={busy} aria-label={backLabel}>
          <ArrowLeft size={20} aria-hidden />
        </button>
      ) : null}
      <button type="button" className={styles.primary} ref={primaryRef} onClick={onNext} disabled={busy} style={{ "--shine": screen === "finish" ? "2.8s" : "5s" } as CSSProperties}>
        <span>{primaryLabel}</span>
        <ArrowRight size={19} strokeWidth={2.4} aria-hidden />
      </button>
    </div>
  );

  if (mode === "offer") {
    return (
      <div className={`${styles.stage} ${kingdomTitleFont.variable}`} data-mode="offer" data-scene={screen}>
        <div className={styles.panel}>
          <LivingSheep className={styles.offerSheep} accessory="scarf" />
          <div className={styles.copy}>
            <h2 className={styles.title}>{title}</h2>
            <p className={styles.text}>{text}</p>
            {notes}
          </div>
          {actions}
          {skipLabel ? (
            <button type="button" className={styles.later} onClick={onSkip} disabled={busy}>
              {skipLabel}
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const { Art, backdrop, particles } = SCENES[screen];

  return (
    <div className={`${styles.stage} ${kingdomTitleFont.variable}`} data-mode={mode} data-scene={screen} onPointerMove={onPointerMove}>
      {/* фон: перетекание с «наездом камеры» */}
      <AnimatePresence initial={false}>
        <motion.div
          key={screen}
          className={styles.backdrop}
          data-scene={screen}
          aria-hidden="true"
          initial={{ opacity: 0, scale: reduce ? 1 : 1.12 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.2 : 1.1, ease: EASE }}
        >
          {backdrop ? (
            <picture className={styles.photo}>
              {backdrop.tall ? <source media="(max-aspect-ratio: 4/5)" srcSet={backdrop.tall} /> : null}
              {/* eslint-disable-next-line @next/next/no-img-element -- art direction через <picture> */}
              <img src={backdrop.wide} alt="" style={{ objectPosition: backdrop.position }} />
            </picture>
          ) : (
            <span className={styles.sky} />
          )}
          <span className={styles.scrim} />
          <Atmosphere kind={particles} />
        </motion.div>
      </AnimatePresence>

      <header className={styles.header}>
        <div className={styles.progress} role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current} aria-valuetext={progressLabel}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={styles.segment} data-state={i + 1 < current ? "done" : i + 1 === current ? "now" : "next"} />
          ))}
        </div>
        {skipLabel ? (
          <button type="button" className={styles.skip} onClick={onSkip} disabled={busy}>
            {skipLabel}
          </button>
        ) : null}
      </header>

      <div className={styles.artArea} aria-hidden="true">
        <AnimatePresence mode="popLayout" custom={dir}>
          <motion.div key={screen} className={styles.artSlide} custom={dir} variants={slide(90)} initial="enter" animate="shown" exit="leave" transition={{ duration: reduce ? 0.2 : 0.7, ease: EASE }}>
            <Art />
          </motion.div>
        </AnimatePresence>
      </div>

      <div className={styles.panel}>
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div key={screen} className={styles.copy} custom={dir} variants={slide(28)} initial="enter" animate="shown" exit="leave" transition={{ duration: reduce ? 0.15 : 0.32, ease: EASE }}>
            <h2 className={styles.title}>{title}</h2>
            <p className={styles.text}>{text}</p>
            {notes}
          </motion.div>
        </AnimatePresence>

        {destinations.length > 0 ? (
          <div className={styles.destinations}>
            {destinations.map((d) => (
              <button key={d.path} type="button" className={styles.destination} onClick={() => onOpen(d.path)} disabled={busy}>
                {d.label}
                <ArrowUpRight size={15} strokeWidth={2.6} aria-hidden />
              </button>
            ))}
          </div>
        ) : null}

        {actions}
      </div>

      <p className={styles.sr} role="status" aria-live="polite">
        {progressLabel}. {title}
      </p>
    </div>
  );
}
