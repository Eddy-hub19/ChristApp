"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import styles from "./RubyEarnSheet.module.scss";

const ITEM_COUNT = 7;

/** Плашка «Как заработать рубины»: открывается по нажатию на рубины в профиле. */
export default function RubyEarnSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslations("rubyEarn");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className={styles.layer} role="presentation">
      <button type="button" className={styles.scrim} aria-label={t("close")} onClick={onClose} />
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={t("title")}>
        <header className={styles.head}>
          <h2 className={styles.title}>
            <RubyIcon size={20} /> {t("title")}
          </h2>
          <button type="button" className={styles.close} aria-label={t("close")} onClick={onClose}>
            <X size={20} aria-hidden />
          </button>
        </header>
        <div className={styles.body}>
          <p className={styles.intro}>{t("intro")}</p>
          <ul className={styles.list}>
            {Array.from({ length: ITEM_COUNT }, (_, i) => (
              <li key={i} className={styles.item}>
                <span className={styles.num}>{i + 1}</span>
                {t(`items.${i}`)}
              </li>
            ))}
          </ul>
          <p className={styles.spend}>{t("spend")}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
