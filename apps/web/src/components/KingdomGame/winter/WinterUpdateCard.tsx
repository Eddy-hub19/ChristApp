"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Snowflake, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import s from "./WinterUpdateCard.module.scss";

const KEY = "christapp:winterUpdate:closed";
const subscribe = () => () => {};
const wasClosed = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

/** Плашка на главном экране о новом обновлении: зима в Королевстве. Закрытие запоминается. */
export default function WinterUpdateCard() {
  const t = useTranslations("winterUpdate");
  // на сервере считаем закрытой: плашка появляется только после гидрации
  const stored = useSyncExternalStore(subscribe, wasClosed, () => true);
  const [closed, setClosed] = useState(false);
  if (stored || closed) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch { /* приватный режим */ }
    setClosed(true);
  };
  return (
    <div className={s.card}>
      <Link href="/games/kingdom" className={s.link}>
        <Snowflake className={s.icon} aria-hidden />
        <span className={s.text}>
          <span className={s.badge}>{t("badge")}</span>
          <span className={s.title}>{t("title")}</span>
        </span>
      </Link>
      <button type="button" className={s.close} onClick={close} aria-label={t("close")}>
        <X size={16} aria-hidden />
      </button>
    </div>
  );
}
