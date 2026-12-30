"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Bell, MessageCircle, Gamepad2, X } from "lucide-react";
import { usePathname } from "@/i18n/navigation";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import { requestNotificationPermissionIfNeeded } from "@/lib/notifications";
import { isPushSupportedInBrowser, syncBrowserPushSubscription } from "@/lib/push";
import { useAnnouncementGate } from "@/components/OtaraAnnouncement/announcementGate";
import { useOnboardingBusy } from "@/components/Onboarding/onboardingBus";
import styles from "./PushEnablePrompt.module.scss";

/** Главные экраны (не комнаты, не чтение, не игра, не вход). */
const MAIN_PATHS = new Set(["/", "/chat", "/bible", "/cinema", "/movie", "/profile", "/dashboard", "/games"]);
/** Если браузерный запрос закрыли, не выбрав ответ, больше не навязываем до конца сессии. */
const SESSION_KEY = "christapp:pushPrompt:asked";

/**
 * Окно «Подключите уведомления» при входе: «Да», «Нет» и крестик. Показывается залогиненным, когда push поддерживается,
 * разрешение ещё не выбрано (default) и нет другого окна (объявление «Отари» идёт первым). «Нет», крестик и Escape
 * закрывают окно до конца сессии; после «Да» браузер сам спрашивает разрешение, при согласии подписка сразу регистрируется на сервере.
 */
export default function PushEnablePrompt() {
  const t = useTranslations("pushPrompt");
  const pathname = usePathname();
  const gate = useAnnouncementGate();
  const onboardingBusy = useOnboardingBusy();
  const [token, setToken] = useState<string | null>(null);
  const [eligible, setEligible] = useState(false);
  const [busy, setBusy] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => setToken(getAuthToken());
    sync();
    window.addEventListener(AUTH_CHANGED_EVENT, sync);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    let asked = false;
    try {
      asked = window.sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {}
    setEligible(
      Boolean(token) && !asked && isPushSupportedInBrowser() && Notification.permission === "default" && MAIN_PATHS.has(pathname),
    );
  }, [token, pathname]);

  const open = eligible && gate !== "pending" && gate !== "show" && !onboardingBusy;

  const dismiss = useCallback(() => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}
    setEligible(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    buttonRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss();
      }
      if (e.key === "Tab") {
        // Фокус не уходит за пределы окна.
        e.preventDefault();
        const buttons = Array.from(cardRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
        if (!buttons.length) return;
        const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = current < 0 ? 0 : (current + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next].focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, dismiss]);

  if (!open) return null;

  const onYes = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const permission = await requestNotificationPermissionIfNeeded();
      if (permission === "granted" && token) await syncBrowserPushSubscription(token);
    } catch {
      /* ошибки подключения видны в профиле («Уведомления») */
    } finally {
      dismiss();
      setBusy(false);
    }
  };

  return (
    <div className={styles.wrap} data-testid="push-enable-prompt">
      <div ref={cardRef} className={styles.card} role="dialog" aria-modal="true" aria-labelledby="push-prompt-title" aria-describedby="push-prompt-sub">
        <button type="button" className={styles.close} onClick={dismiss} disabled={busy} aria-label={t("close")}>
          <X size={20} aria-hidden />
        </button>
        <div className={styles.hero}>
          <span className={styles.bell} aria-hidden>
            <span className={styles.ring} />
            <Bell size={38} strokeWidth={1.9} />
            <span className={styles.dot} />
          </span>
          <h2 id="push-prompt-title" className={styles.title}>
            {t("title")}
          </h2>
          <p id="push-prompt-sub" className={styles.sub}>
            {t("subtitle")}
          </p>
        </div>
        <ul className={styles.list}>
          <li className={styles.item}>
            <span className={styles.itemIcon} aria-hidden>
              <MessageCircle size={20} />
            </span>
            {t("itemMessages")}
          </li>
          <li className={styles.item}>
            <span className={styles.itemIcon} aria-hidden>
              <Gamepad2 size={20} />
            </span>
            {t("itemGame")}
          </li>
        </ul>
        <div className={styles.actions}>
          <button ref={buttonRef} type="button" className={styles.cta} onClick={() => void onYes()} disabled={busy} data-primary>
            {t("yes")}
          </button>
          <button type="button" className={styles.no} onClick={dismiss} disabled={busy}>
            {t("no")}
          </button>
        </div>
      </div>
    </div>
  );
}
