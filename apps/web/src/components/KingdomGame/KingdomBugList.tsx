"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import { fetchMyBugs, markBugsSeen, type MyBug } from "./kingdomBugs";
import styles from "./KingdomBugReport.module.scss";

/** «Мои баг-репорты»: компактный список со статусами; исправленные - зелёным. Открытие считается просмотром уведомлений. */
export default function KingdomBugList({ onClose, onUnread }: { onClose: () => void; onUnread: (n: number) => void }) {
  const t = useTranslations("kingdom");
  const locale = useLocale();
  const [items, setItems] = useState<MyBug[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      const d = await fetchMyBugs();
      if (!live) return;
      if (!d) {
        setFailed(true);
        return;
      }
      setItems(d.items);
      onUnread(d.unread);
      if (d.unread > 0) {
        const left = await markBugsSeen();
        if (live && left !== null) onUnread(left);
      }
    })();
    return () => {
      live = false;
    };
    // один запрос при открытии
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const fmt = (iso: string) => new Date(iso).toLocaleDateString(locale === "ua" ? "uk-UA" : locale === "en" ? "en-GB" : "ru-RU", { day: "2-digit", month: "2-digit", year: "2-digit" });

  return (
    <div className={styles.overlay} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="kingdom-mybugs-title">
        <div className={styles.head}>
          <h2 id="kingdom-mybugs-title">{t("bugs.mine")}</h2>
          <button type="button" className={styles.x} onClick={onClose} aria-label={t("bugs.close")}>
            <X size={18} />
          </button>
        </div>
        {failed ? <p className={styles.err} role="alert">{t("bugs.mineFailed")}</p> : null}
        {items && items.length === 0 ? <p className={styles.hint}>{t("bugs.mineEmpty")}</p> : null}
        {items?.some((b) => b.unseen) ? <p className={styles.thanks} role="status">{t("bugs.fixedThanks")}</p> : null}
        <ul className={styles.myList}>
          {(items ?? []).map((b) => (
            <li key={b.id} className={`${styles.myItem} ${b.status === "fixed" ? styles.myFixed : ""}`}>
              <p>{b.text.trim() || t("bugs.noText")}</p>
              <span>
                {fmt(b.createdAt)} · {b.status === "fixed" ? <Check size={12} aria-hidden /> : null}
                {t(`bugs.status.${b.status}`)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
