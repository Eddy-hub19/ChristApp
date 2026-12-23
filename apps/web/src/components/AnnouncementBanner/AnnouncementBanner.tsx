"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { useAfterFirstPaint } from "@/hooks/useAfterFirstPaint";
import { useTranslations } from "next-intl";
import { ChevronDown, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";
import { getHttpApiBase } from "@/lib/apiBase";
import { useHydrated } from "@/hooks/useHydrated";
import { queryKeys } from "@/lib/queryKeys";
import { actionKind, cleanTitle, internalHref, readDismissed, shouldShow, writeDismissed, type ActiveAnnouncement } from "./announcementBannerLogic";
import styles from "./AnnouncementBanner.module.scss";

async function fetchActive(): Promise<ActiveAnnouncement | null> {
  const token = getAuthToken();
  if (!token) return null;
  const res = await apiFetch(`${getHttpApiBase()}/announcements/active`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const text = await res.text();
  return text ? (JSON.parse(text) as ActiveAnnouncement | null) : null;
}

/**
 * Плашка-объявление от админа под шапкой списка чатов (в обычном потоке, ничего не перекрывает).
 * Свёрнута до одной строки текста (без заголовка - до двух); по нажатию раскрывается. Закрытие запоминается по id в localStorage.
 * Одновременно активно одно объявление: новое при создании снимает предыдущее на сервере.
 */
export default function AnnouncementBanner() {
  const t = useTranslations("announcementBanner");
  const hydrated = useHydrated();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const textRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- читаем localStorage только после монтирования (гидрация)
    setDismissed(readDismissed(window.localStorage));
  }, []);

  const afterFirstPaint = useAfterFirstPaint();
  const { data } = useQuery({
    queryKey: queryKeys.announcements.active(),
    queryFn: fetchActive,
    enabled: hydrated && afterFirstPaint && Boolean(getAuthToken()),
    staleTime: 5 * 60_000, // админ меняет редко; фокус перезапрашивает только устаревшее
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const visible = hydrated && shouldShow(data, dismissed);
  const title = visible ? cleanTitle(data.title) : null;
  const href = visible ? internalHref(data.actionHref) : null;

  // Есть ли что раскрывать: текст обрезан многоточием. Пересчитываем при смене текста и ширины.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!visible || !el) return;
    const measure = () => setTruncated(expanded || el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [visible, data?.text, title, expanded]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- новое объявление всегда показываем свёрнутым
    setExpanded(false);
  }, [data?.id]);

  if (!visible) return null;

  const close = () => {
    setDismissed(data.id);
    writeDismissed(window.localStorage, data.id);
  };

  const canToggle = truncated || expanded;

  return (
    <div className={styles.wrap} role="status" aria-live="polite" data-weather-ignore>
      <div className={`${styles.banner} ${expanded ? styles.bannerOpen : ""}`}>
        <span className={styles.icon} aria-hidden>
          <Image src="/christ-app-sheep-logo.svg" alt="" width={28} height={28} />
        </span>
        <button
          type="button"
          className={styles.body}
          onClick={() => canToggle && setExpanded((v) => !v)}
          aria-expanded={canToggle ? expanded : undefined}
          aria-label={canToggle ? t(expanded ? "collapse" : "expand") : undefined}
          data-static={canToggle ? undefined : ""}
        >
          {title ? <span className={styles.title}>{title}</span> : null}
          <span ref={textRef} className={`${styles.text} ${title ? styles.textOne : styles.textTwo} ${expanded ? styles.textFull : ""}`}>
            {data.text}
          </span>
        </button>
        {canToggle && !href ? <ChevronDown size={16} aria-hidden className={`${styles.chevron} ${expanded ? styles.chevronOpen : ""}`} /> : null}
        {href ? (
          <Link href={href} className={styles.action} onClick={close}>
            {t(actionKind(href) === "play" ? "actionPlay" : "actionOpen")}
          </Link>
        ) : null}
        <button type="button" className={styles.close} onClick={close} aria-label={t("close")}>
          <X size={14} aria-hidden />
        </button>
      </div>
    </div>
  );
}
