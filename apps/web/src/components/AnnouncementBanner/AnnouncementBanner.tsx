"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";
import { getHttpApiBase } from "@/lib/apiBase";
import { useHydrated } from "@/hooks/useHydrated";
import { queryKeys } from "@/lib/queryKeys";
import styles from "./AnnouncementBanner.module.scss";

type Active = { id: string; text: string; expiresAt: string } | null;

const DISMISSED_KEY = "christapp:dismissedAnnouncement";

async function fetchActive(): Promise<Active> {
  const token = getAuthToken();
  if (!token) return null;
  const res = await apiFetch(`${getHttpApiBase()}/announcements/active`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const text = await res.text();
  return text ? (JSON.parse(text) as Active) : null;
}

/** Баннер-объявление от админа вверху приложения: виден, пока не истёк срок и пока человек его не закрыл. */
export default function AnnouncementBanner() {
  const t = useTranslations("announcementBanner");
  const hydrated = useHydrated();
  const [dismissed, setDismissed] = useState<string | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- читаем localStorage только после монтирования (гидрация)
      setDismissed(window.localStorage.getItem(DISMISSED_KEY));
    } catch {}
  }, []);

  const { data } = useQuery({
    queryKey: queryKeys.announcements.active(),
    queryFn: fetchActive,
    enabled: hydrated && Boolean(getAuthToken()),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  if (!hydrated || !data || data.id === dismissed) return null;

  const close = () => {
    setDismissed(data.id);
    try {
      window.localStorage.setItem(DISMISSED_KEY, data.id);
    } catch {}
  };

  return (
    <div className={styles.wrap} role="status" aria-live="polite" data-weather-ignore>
      <div className={styles.banner}>
        <span className={styles.icon} aria-hidden>
          📣
        </span>
        <p className={styles.text}>{data.text}</p>
        <button type="button" className={styles.close} onClick={close} aria-label={t("close")}>
          <X size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}
