"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { DESTINATIONS, TOUR_STEPS } from "./onboardingData";
import { claimOnboardingReward, type OnboardingAction, type OnboardingView } from "./onboardingApi";
import OnboardingVisual from "./OnboardingVisual";
import type { OnboardingVisualProps } from "./OnboardingVisualProps";
import styles from "./OnboardingFlow.module.scss";

type Props = {
  view: OnboardingView;
  send: (action: OnboardingAction) => Promise<OnboardingView>;
  onClose: () => void;
  /** Повторное прохождение при включённых подсказках: «Пропустить» только закрывает. */
  keepHints?: boolean;
};

function initialStep(view: OnboardingView) {
  if (view.flags.showUpdates) return view.state.updateStep;
  if (!view.state.welcomeDone) return 0;
  // Позиции до v3 относились к другим разделам. Продолжаем с ближайшего аналога.
  const previous = [2, 1, 4, 4, 5, 6];
  return view.state.version < 3 ? previous[view.state.tourStep] ?? 1 : view.state.tourStep + 1;
}

export default function OnboardingFlow({ view, send, onClose, keepHints = false }: Props) {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const [updates] = useState(() => (view.config.updates ?? []).flatMap((id) => TOUR_STEPS.filter((s) => s.id === id)));
  const [mode, setMode] = useState<OnboardingVisualProps["mode"]>(() =>
    view.flags.showLegacyOffer ? "offer" : view.flags.showUpdates ? "updates" : "full",
  );
  const [position, setPosition] = useState(() => initialStep(view));
  const [direction, setDirection] = useState<OnboardingVisualProps["direction"]>("forward");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const pending = useRef(false);
  const version = view.config.tutorialVersion;
  const full = mode === "full";
  const offer = mode === "offer";
  const total = full ? TOUR_STEPS.length + 1 : updates.length;
  const index = Math.min(position, total - 1);
  const step = full ? TOUR_STEPS[index - 1] : updates[index];
  const screen = step?.id ?? "welcome";
  const last = index === total - 1;
  const title = offer ? t("offer.title") : step ? t(`tour.steps.${step.id}.title`) : t("welcome.title");
  const text = offer ? t("offer.text") : step ? t(`tour.steps.${step.id}.text`) : t("welcome.text");

  useEffect(() => {
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    if (busy) rootRef.current?.focus();
    else primaryRef.current?.focus();
  }, [busy, index, mode]);

  async function commit(action: OnboardingAction, after: (result: OnboardingView) => void) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const result = await send(action);
      after(result);
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function move(target: number) {
    if (target < 0 || target >= total || offer) return;
    const action = { type: full ? "position" : "update_position", step: target, version } as const;
    void commit(action, (result) => {
      if (full ? !result.flags.showTour && !result.flags.showWelcome : !result.flags.showUpdates) {
        onClose();
        return;
      }
      setDirection(target < index ? "back" : "forward");
      setPosition(target);
    });
  }

  function finish(path?: string) {
    void commit(full ? { type: "tour_done" } : { type: "updates_seen", version }, (result) => {
      if (full && result.flags.rewardAvailable) void claimOnboardingReward().catch(() => undefined);
      onClose();
      if (path) router.push(path);
    });
  }

  function next() {
    if (offer) {
      void commit({ type: "legacy_offer_shown" }, () => {
        setMode("updates");
        setPosition(0);
      });
    } else if (last) finish();
    else move(index + 1);
  }

  function skip() {
    if (keepHints && full) {
      void commit({ type: "tour_done" }, onClose);
      return;
    }
    void commit(full || offer ? { type: "skip" } : { type: "updates_seen", version }, onClose);
  }

  function open(path: string) {
    if (pending.current || !step?.paths.some((route) => route === path)) return;
    if (last) {
      finish(path);
      return;
    }
    onClose();
    router.push(path);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      skip();
    } else if (!offer && !event.repeat && event.key === "ArrowRight") {
      event.preventDefault();
      next();
    } else if (!offer && event.key === "ArrowLeft") {
      event.preventDefault();
      move(index - 1);
    } else if (event.key === "Tab") {
      const nodes = event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex="0"]');
      const first = nodes[0];
      const end = nodes[nodes.length - 1];
      if (!first || document.activeElement === event.currentTarget || (event.shiftKey ? document.activeElement === first : document.activeElement === end)) {
        event.preventDefault();
        (event.shiftKey ? end : first)?.focus();
      }
    }
  }

  return (
    <div
      className={styles.root}
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      aria-busy={busy}
      onKeyDown={onKeyDown}
      onTouchStart={(event) => {
        const point = event.touches[0];
        touch.current = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchCancel={() => { touch.current = null; }}
      onTouchEnd={(event) => {
        const start = touch.current;
        touch.current = null;
        if (!start || offer || busy) return;
        const point = event.changedTouches[0];
        const dx = point.clientX - start.x;
        if (Math.abs(dx) < 55 || Math.abs(dx) < 1.5 * Math.abs(point.clientY - start.y)) return;
        if (dx < 0) next();
        else move(index - 1);
      }}
    >
      <OnboardingVisual
        mode={mode}
        screen={screen}
        direction={direction}
        current={index + 1}
        total={total}
        progressLabel={offer ? "" : t("tour.step", { current: index + 1, total })}
        title={title}
        text={text}
        reward={full && last && !view.state.rewardClaimed && view.config.rewardRubies > 0
          ? t("tour.reward", { count: view.config.rewardRubies }) : null}
        error={failed ? t("tour.error") : null}
        busy={busy}
        primaryRef={primaryRef}
        primaryLabel={offer ? t("offer.cta") : !step ? t("welcome.start") : last ? t("tour.finish") : t("tour.next")}
        backLabel={!offer && index > 0 ? t("tour.back") : null}
        skipLabel={offer ? t("offer.later") : !step ? t("welcome.skip") : t("tour.skip")}
        destinations={offer ? [] : step?.paths.map((path) => ({ path, label: t(`tour.destinations.${DESTINATIONS[path]}`) })) ?? []}
        onNext={next}
        onBack={() => move(index - 1)}
        onSkip={skip}
        onOpen={open}
      />
    </div>
  );
}
