"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { queryKeys } from "@/lib/queryKeys";
import { useAnnouncementGate } from "@/components/OtaraAnnouncement/announcementGate";
import { useAfterFirstPaint } from "@/hooks/useAfterFirstPaint";
import { useOnboardingBusy } from "@/components/Onboarding/onboardingBus";
import UpdateIcon from "@/components/AppUpdates/UpdateIcon";
import { APP_WHATS_NEW, APP_WHATS_NEW_TEXT, DEFAULT_ICON, MIGRATION_DATE, latestAppVersion, type AppWhatsNewLang } from "./appWhatsNewData";
import { requestFeedbackPrompt, setUpdateWindowOpen } from "@/lib/feedback";
import { markUpdatesOpened } from "@/components/AppUpdates/appUpdatesState";
import styles from "./AppWhatsNew.module.scss";

const SEEN_KEY = "christapp:appWhatsNew:seen";
/** Сколько последних обновлений показываем в окне (если человек давно не заходил). */
const MAX_ENTRIES = 6;

/** Включено ли окно (переключатель в админке); при ошибке запроса окно не показываем. */
async function fetchPopupEnabled(): Promise<boolean> {
  const token = getAuthToken();
  if (!token) return false;
  const res = await apiFetch(`${getHttpApiBase()}/app/whats-new-popup`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return false;
  const data = (await res.json()) as { enabled?: boolean };
  return data.enabled !== false;
}

function loadSeen(): number {
  try {
    const v = Number(localStorage.getItem(SEEN_KEY));
    return Number.isInteger(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

/**
 * Окно «Что нового» при запуске: показывает последние обновления, которых человек ещё не видел (только вошедшим).
 * Админ может выключить окно переключателем в панели (тогда обновления видны лишь в списке — значок в шапке чатов).
 */
export default function AppWhatsNew() {
  const locale = useLocale();
  const lang: AppWhatsNewLang = locale === "ru" || locale === "en" ? locale : "ua";
  const [authed, setAuthed] = useState(false);
  const [closed, setClosed] = useState(false);
  const pathname = usePathname();
  const gate = useAnnouncementGate();
  const onboardingBusy = useOnboardingBusy();
  const afterFirstPaint = useAfterFirstPaint();

  useEffect(() => {
    const check = () => setAuthed(Boolean(getAuthToken()));
    check();
    window.addEventListener(AUTH_CHANGED_EVENT, check);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, check);
  }, []);

  const popup = useQuery({
    queryKey: queryKeys.announcements.whatsNewPopup(),
    queryFn: fetchPopupEnabled,
    enabled: authed && afterFirstPaint, // не нужно для первого экрана
    staleTime: 60_000,
    retry: false,
  });

  const latest = latestAppVersion();
  const seen = loadSeen();
  const entries = APP_WHATS_NEW.filter((e) => e.version > seen && e.date >= MIGRATION_DATE)
    .sort((a, b) => b.version - a.version)
    .slice(0, MAX_ENTRIES);

  // не перекрываем экран выбора ника; объявление «Отари» приоритетнее (не больше одного окна за запуск)
  const visible = !(closed || !authed || popup.data !== true || entries.length === 0 || pathname === "/choose-nickname" || gate !== "none" || onboardingBusy);
  useEffect(() => {
    setUpdateWindowOpen(visible);
    return () => setUpdateWindowOpen(false);
  }, [visible]);
  if (!visible) return null;

  const text = APP_WHATS_NEW_TEXT[lang];

  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, String(latest));
      markUpdatesOpened();
    } catch {
      /* приватный режим */
    }
    setClosed(true);
    requestFeedbackPrompt(latest);
  };

  return (
    <div className={styles.wrap} data-testid="app-whats-new">
      <div className={styles.card} role="dialog" aria-modal="true" aria-label={text.title}>
        <h2 className={styles.title}>{text.title}</h2>
        <ul className={styles.list}>
          {entries.flatMap((e) =>
            e.items.map((item, i) => (
              <li key={`${e.version}-${i}`}>
                <UpdateIcon name={item.icon ?? DEFAULT_ICON} />
                <span>{item[lang]}</span>
              </li>
            )),
          )}
        </ul>
        <button type="button" className={styles.ok} onClick={close} autoFocus>
          {text.ok}
        </button>
      </div>
    </div>
  );
}
