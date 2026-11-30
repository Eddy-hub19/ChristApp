"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Bell, MessageCircle, Phone, Gamepad2 } from "lucide-react";
import { usePathname } from "@/i18n/navigation";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import { requestNotificationPermissionIfNeeded } from "@/lib/notifications";
import { isPushSupportedInBrowser, syncBrowserPushSubscription } from "@/lib/push";
import { useAnnouncementGate } from "@/components/OtaraAnnouncement/announcementGate";
import styles from "./PushEnablePrompt.module.scss";

/** Главные экраны (не комнаты, не чтение, не игра, не вход). */
const MAIN_PATHS = new Set(["/", "/chat", "/bible", "/cinema", "/movie", "/profile", "/dashboard", "/games"]);
/** Если браузерный запрос закрыли, не выбрав ответ, больше не навязываем до конца сессии. */
const SESSION_KEY = "christapp:pushPrompt:asked";

/**
 * Окно «Подключите уведомления» при входе: одна кнопка «Да». Показывается залогиненным, когда push поддерживается,
 * разрешение ещё не выбрано (default) и нет другого окна (объявление «Отари» идёт первым). Закрыть без ответа нельзя;
 * после «Да» браузер сам спрашивает разрешение, при согласии подписка сразу регистрируется на сервере.
 */
export default function PushEnablePrompt() {
  const t = useTranslations("pushPrompt");
  const pathname = usePathname();
  const gate = useAnnouncementGate();
  const [token, setToken] = useState<string | null>(null);
  const [eligible, setEligible] = useState(false);
  const [busy, setBusy] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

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

  const open = eligible && gate !== "pending" && gate !== "show";

  useEffect(() => {
    if (!open) return;
    buttonRef.current?.focus();
    // Окно нельзя закрыть Escape: единственный выход - «Да».
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") e.preventDefault();
      if (e.key === "Tab") {
        e.preventDefault();
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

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
      try {
        window.sessionStorage.setItem(SESSION_KEY, "1");
      } catch {}
      setEligible(false);
      setBusy(false);
    }
  };

  return (
    <div className={styles.wrap} data-testid="push-enable-prompt">
      <div className={styles.card} role="dialog" aria-modal="true" aria-labelledby="push-prompt-title" aria-describedby="push-prompt-sub">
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
              <Phone size={20} />
            </span>
            {t("itemCalls")}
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
        </div>
      </div>
    </div>
  );
}
