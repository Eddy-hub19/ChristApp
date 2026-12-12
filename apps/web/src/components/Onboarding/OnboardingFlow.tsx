"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import Mascot from "./Mascot";
import { TOUR_STEPS, WELCOME_CHIPS } from "./onboardingData";
import { claimOnboardingReward, type OnboardingAction, type OnboardingView } from "./onboardingApi";
import styles from "./OnboardingFlow.module.scss";

type Props = {
  view: OnboardingView;
  /** Отправить действие на сервер (результат кладёт в кэш хозяин). */
  send: (action: OnboardingAction) => Promise<unknown>;
  onClose: () => void;
};

type Phase = "welcome" | "tour" | "win" | "offer";

function initialPhase(view: OnboardingView): Phase {
  if (view.flags.showWelcome) return "welcome";
  if (view.flags.showTour) return "tour";
  return "offer";
}

/** Плашка «Вас приветствует Christ App», тур на весь экран, экран победы с наградой и мягкое предложение для существующих. */
export default function OnboardingFlow({ view, send, onClose }: Props) {
  const t = useTranslations("onboarding");
  const [phase, setPhase] = useState<Phase>(() => initialPhase(view));
  const [step, setStep] = useState(() => Math.min(view.state.tourStep, TOUR_STEPS.length - 1));
  const [reward, setReward] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const claimedRef = useRef(false);
  const total = TOUR_STEPS.length;

  const skip = useCallback(() => {
    void send({ type: "skip" }).catch(() => undefined);
    onClose();
  }, [send, onClose]);

  const startTour = () => {
    void send({ type: "welcome_done" }).catch(() => undefined);
    setStep(0);
    setPhase("tour");
  };

  const next = () => {
    if (step + 1 >= total) {
      void send({ type: "tour_done" }).catch(() => undefined);
      setPhase("win");
      return;
    }
    void send({ type: "tour_step", step: step + 1 }).catch(() => undefined);
    setStep(step + 1);
  };

  // экран победы: награда выдаётся сервером ровно один раз, повторные вызовы безвредны
  useEffect(() => {
    if (phase !== "win" || claimedRef.current) return;
    claimedRef.current = true;
    if (view.config.rewardRubies <= 0 || view.state.rewardClaimed) return;
    void claimOnboardingReward()
      .then((r) => {
        if (r.granted) setReward(r.amount);
      })
      .catch(() => undefined);
  }, [phase, view.config.rewardRubies, view.state.rewardClaimed]);

  const closeOffer = (accept: boolean) => {
    if (accept) {
      void send({ type: "legacy_offer_shown" }).catch(() => undefined);
      void send({ type: "replay" }).then(() => {
        setPhase("welcome");
      }).catch(() => onClose());
    } else {
      // отказ от предложения = отказ от всех инструкций (сервер ставит флаг и считает предложение показанным)
      void send({ type: "skip" }).catch(() => undefined);
      onClose();
    }
  };

  // фокус внутрь, ловушка Tab, Escape = пропустить (на победе и предложении - просто закрыть)
  useEffect(() => {
    primaryRef.current?.focus();
  }, [phase, step]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (phase === "win") onClose();
        else if (phase === "offer") closeOffer(false);
        else skip();
        return;
      }
      if (e.key !== "Tab") return;
      const nodes = rootRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])");
      if (!nodes || nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, skip, onClose]);

  if (phase === "offer") {
    return (
      <div className={styles.offer} role="dialog" aria-label={t("offer.cta")} ref={rootRef}>
        <Mascot mood="wink" size={56} animate={false} />
        <p className={styles.offerText}>{t("offer.text")}</p>
        <div className={styles.offerActions}>
          <button type="button" className={styles.offerCta} ref={primaryRef} onClick={() => closeOffer(true)}>
            {t("offer.cta")}
          </button>
          <button type="button" className={styles.offerLater} onClick={() => closeOffer(false)}>
            {t("offer.later")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root} role="dialog" aria-modal="true" aria-label={phase === "welcome" ? t("welcome.title") : t("tour.aria")} ref={rootRef}>
      {phase === "welcome" ? (
        <div className={styles.welcomeWrap}>
          <div className={styles.welcomeCard}>
            <Mascot mood="joy" size={132} />
            <h1 className={styles.welcomeTitle}>{t("welcome.title")}</h1>
            <p className={styles.welcomeText}>{t("welcome.text")}</p>
            <ul className={styles.chips} aria-label={t("welcome.chipsAria")}>
              {WELCOME_CHIPS.map((c) => (
                <li key={c.id} className={styles.chip} style={{ ["--chip" as string]: c.color }}>
                  <c.icon size={16} strokeWidth={2.4} aria-hidden />
                  <span>{t(`welcome.chips.${c.id}`)}</span>
                </li>
              ))}
            </ul>
            <button type="button" className={styles.primary} ref={primaryRef} onClick={startTour}>
              {t("welcome.start")}
            </button>
            <button type="button" className={styles.ghost} onClick={skip}>
              {t("welcome.skip")}
            </button>
          </div>
        </div>
      ) : null}

      {phase === "tour" ? (
        <div className={styles.tour}>
          <div className={styles.topBar}>
            <div className={styles.progress} role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-valuetext={t("tour.step", { current: step + 1, total })}>
              {TOUR_STEPS.map((s, i) => (
                <i key={s.id} className={i <= step ? styles.segOn : styles.seg} />
              ))}
            </div>
            <button type="button" className={styles.skipTop} onClick={skip}>
              {t("tour.skip")}
            </button>
          </div>
          {(() => {
            const s = TOUR_STEPS[step];
            return (
              <div className={styles.stepBody} key={s.id} style={{ ["--step" as string]: s.color }}>
                <div className={styles.stepArt}>
                  <Mascot mood={s.mood} size={150} />
                  <span className={styles.stepBadge}>
                    <s.icon size={30} strokeWidth={2.4} aria-hidden />
                  </span>
                </div>
                <h2 className={styles.stepTitle}>{t(`tour.steps.${s.id}.title`)}</h2>
                <p className={styles.stepText}>{t(`tour.steps.${s.id}.text`)}</p>
              </div>
            );
          })()}
          <div className={styles.bottom}>
            <button type="button" className={styles.primary} ref={primaryRef} onClick={next}>
              {t("tour.next")}
            </button>
          </div>
          <p className={styles.sr} role="status" aria-live="polite">
            {t("tour.step", { current: step + 1, total })}. {t(`tour.steps.${TOUR_STEPS[step].id}.title`)}
          </p>
        </div>
      ) : null}

      {phase === "win" ? (
        <div className={styles.winWrap}>
          <div className={styles.winCard}>
            <Mascot mood="wow" size={140} />
            <h2 className={styles.welcomeTitle}>{t("win.title")}</h2>
            <p className={styles.welcomeText}>{t("win.text")}</p>
            {reward !== null || (view.config.rewardRubies > 0 && !view.state.rewardClaimed) ? (
              <p className={styles.reward} role="status" aria-live="polite">
                <Check size={18} strokeWidth={3} aria-hidden /> {t("win.reward", { count: reward ?? view.config.rewardRubies })}
              </p>
            ) : null}
            <button type="button" className={styles.primary} ref={primaryRef} onClick={onClose}>
              {t("win.button")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
