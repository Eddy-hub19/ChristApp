"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "@/i18n/navigation";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import { fetchOnboarding, onboardingKey, sendOnboarding, type OnboardingAction } from "./onboardingApi";
import { hintForPath } from "./hintIds";
import { ONBOARDING_HINT_EVENT, ONBOARDING_REPLAY_EVENT, setOnboardingBusy } from "./onboardingBus";

// Тяжёлое (плашка, тур, талисман, подсказки) грузится лениво и только когда нужно.
const OnboardingFlow = dynamic(() => import("./OnboardingFlow"), { ssr: false });
const HintHost = dynamic(() => import("./HintHost"), { ssr: false });

/** Экраны, где онбординг уместен (не вход, не выбор ника, не админка, не офлайн). */
const MAIN_PREFIXES = ["/chat", "/bible", "/cinema", "/music", "/profile", "/games", "/movie", "/dashboard"];
const isMainPath = (p: string) => MAIN_PREFIXES.some((x) => p === x || p.startsWith(`${x}/`));

type Pending = { id: string; force: boolean } | null;

/**
 * Загрузчик онбординга: после входа спрашивает у сервера прогресс (один раз за сессию) и решает, что показать:
 * плашку и тур (новому), мягкое предложение (существующему) или подсказку раздела. Сам лёгкий; не грузится без входа
 * и на публичных страницах (в (site) его нет). Пока идёт плашка/тур, другие всплывающие окна ждут (onboardingBus).
 */
export default function OnboardingGate() {
  const pathname = usePathname();
  const qc = useQueryClient();
  const [authed, setAuthed] = useState(false);
  const [flowOpen, setFlowOpen] = useState(false);
  const [wake, setWake] = useState<Pending>(null);
  const dismissedRef = useRef(false);

  useEffect(() => {
    const sync = () => {
      const signedIn = Boolean(getAuthToken());
      setAuthed(signedIn);
      if (!signedIn) {
        dismissedRef.current = false;
        setFlowOpen(false);
        setWake(null);
        qc.removeQueries({ queryKey: onboardingKey });
      }
    };
    sync();
    window.addEventListener(AUTH_CHANGED_EVENT, sync);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, sync);
  }, [qc]);

  const allowed = authed && isMainPath(pathname);
  const q = useQuery({ queryKey: onboardingKey, queryFn: fetchOnboarding, enabled: allowed, staleTime: Infinity, retry: false });
  const view = q.data;
  const hintsEnabledRef = useRef(false);
  const hintsEnabled = Boolean(view?.flags.hintsEnabled);
  useEffect(() => {
    hintsEnabledRef.current = hintsEnabled;
  }, [hintsEnabled]);

  const send = useCallback(
    async (action: OnboardingAction) => {
      const token = getAuthToken();
      const next = await sendOnboarding(action);
      if (!getAuthToken() || token !== getAuthToken()) {
        void qc.invalidateQueries({ queryKey: onboardingKey });
        throw new Error("auth_changed");
      }
      qc.setQueryData(onboardingKey, next);
      return next;
    },
    [qc],
  );

  // что показать: плашка/тур/предложение (один раз, пока не закрыто)
  useEffect(() => {
    if (!view || dismissedRef.current) return;
    if (view.flags.showWelcome || view.flags.showTour ||
        ((view.flags.showUpdates || view.flags.showLegacyOffer) && view.config.updates?.length)) {
      setFlowOpen(true);
    }
  }, [view]);

  // «Пройти знакомство заново» из настроек
  useEffect(() => {
    const onReplay = () => {
      dismissedRef.current = false;
      void send({ type: "replay" })
        .then(() => setFlowOpen(true))
        .catch(() => undefined);
    };
    window.addEventListener(ONBOARDING_REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(ONBOARDING_REPLAY_EVENT, onReplay);
  }, [send]);

  // подсказка из игры / настроек: подгружаем чанк, если он ещё не нужен
  useEffect(() => {
    const onHint = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; force?: boolean }>).detail;
      // отказавшемуся (или ещё не согласившемуся) ничего не показываем и даже не грузим чанк; явный запрос (force) - можно
      if (!d.force && !hintsEnabledRef.current) return;
      setWake((prev) => prev ?? { id: d.id, force: Boolean(d.force) });
    };
    window.addEventListener(ONBOARDING_HINT_EVENT, onHint);
    return () => window.removeEventListener(ONBOARDING_HINT_EVENT, onHint);
  }, []);

  useEffect(() => {
    setOnboardingBusy(allowed && (q.isLoading || flowOpen));
    return () => setOnboardingBusy(false);
  }, [allowed, q.isLoading, flowOpen]);

  const closeFlow = useCallback(() => {
    dismissedRef.current = true;
    setFlowOpen(false);
  }, []);

  const markHint = useCallback((id: string) => void send({ type: "hint_seen", id }).catch(() => undefined), [send]);

  if (!allowed || !view) return null;

  const hintsActive = !flowOpen && (view.flags.hintsEnabled || Boolean(wake?.force)) && (Boolean(hintForPath(pathname, view.state.hintsSeen)) || wake !== null);

  return (
    <>
      {flowOpen ? <OnboardingFlow view={view} send={send} onClose={closeFlow} /> : null}
      {hintsActive ? <HintHost pathname={pathname} seen={view.state.hintsSeen} enabled={view.flags.hintsEnabled} onSeen={markHint} pending={wake} /> : null}
    </>
  );
}
