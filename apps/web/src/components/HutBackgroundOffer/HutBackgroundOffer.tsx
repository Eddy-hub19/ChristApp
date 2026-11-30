"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import {
  DESIGN_BG_STORAGE_KEY,
  isDesignBackgroundId,
  setDesignBackground,
} from "@/lib/designBackground";
import styles from "./HutBackgroundOffer.module.scss";

const OFFER_KEY = "christapp:hutOffer";
const MAIN_PATHS = new Set(["/chat", "/bible", "/cinema", "/movie", "/profile", "/dashboard", "/games"]);

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * «Хижина под снегом» стала фоном по умолчанию. Тем, кто раньше сам выбрал другой фон, один раз предлагаем сменить:
 * «Поставить» или «Оставить мой» (ответ запоминается, больше не спрашиваем). Ждёт, пока закроются другие окна.
 */
export default function HutBackgroundOffer() {
  const t = useTranslations("hutOffer");
  const pathname = usePathname();
  const [token, setToken] = useState<string | null>(null);
  const [eligible, setEligible] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const sync = () => setToken(getAuthToken());
    sync();
    window.addEventListener(AUTH_CHANGED_EVENT, sync);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    const stored = read(DESIGN_BG_STORAGE_KEY);
    setEligible(
      Boolean(token) && read(OFFER_KEY) !== "1" && isDesignBackgroundId(stored) && stored !== "scene-hut" && MAIN_PATHS.has(pathname),
    );
  }, [token, pathname]);

  // Показываем, когда нет других окон (объявление, уведомления и т.п. идут первыми).
  useEffect(() => {
    if (!eligible) {
      setOpen(false);
      return;
    }
    const check = () => setOpen(!document.querySelector('[role="dialog"], dialog[open]:not([data-hut-offer])'));
    check();
    const id = window.setInterval(check, 2000);
    return () => window.clearInterval(id);
  }, [eligible]);

  if (!open) return null;

  const answer = (apply: boolean) => {
    try {
      window.localStorage.setItem(OFFER_KEY, "1");
    } catch {}
    if (apply) setDesignBackground("scene-hut");
    setEligible(false);
    setOpen(false);
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.card} role="region" aria-label={t("title")}>
        <span className={styles.thumb} data-design-thumb="scene-hut" aria-hidden />
        <div className={styles.body}>
          <h2 className={styles.title}>{t("title")}</h2>
          <p className={styles.text}>{t("text")}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={() => answer(true)}>
              {t("apply")}
            </button>
            <button type="button" className={styles.secondary} onClick={() => answer(false)}>
              {t("keep")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
