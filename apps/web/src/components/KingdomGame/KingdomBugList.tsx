"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import { fetchMyBugs, markBugsSeen, type MyBug } from "./kingdomBugs";
import styles from "./KingdomBugReport.module.scss";

/**
 * «Мои баг-репорты»: все репорты игрока, новые исправленные сверху с красной точкой. Открытие и успешная загрузка списка
 * считаются просмотром уведомлений (счётчик сбрасывается, сами репорты остаются). `tick` растёт, когда сервер сообщил об
 * изменении статуса (WebSocket): список перечитывается сразу.
 */
export default function KingdomBugList({ onClose, onUnread, tick }: { onClose: () => void; onUnread: (n: number) => void; tick: number }) {
  const t = useTranslations("kingdom");
  const locale = useLocale();
  const [items, setItems] = useState<MyBug[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (live: () => boolean) => {
    const d = await fetchMyBugs();
    if (!live()) return;
    if (!d) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setItems((prev) => {
      // точка «новое» не пропадает, пока окно открыто, даже если уведомление уже помечено просмотренным
      const keep = new Set((prev ?? []).filter((b) => b.unseen).map((b) => b.id));
      return d.items.map((b) => (keep.has(b.id) ? { ...b, unseen: true } : b));
    });
    onUnread(d.unread);
    if (d.unread > 0) {
      const left = await markBugsSeen();
      if (live() && left !== null) onUnread(left);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let alive = true;
    void load(() => alive);
    return () => {
      alive = false;
    };
  }, [load, tick]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const loc = locale === "ua" ? "uk-UA" : locale === "en" ? "en-GB" : "ru-RU";
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(loc, { day: "2-digit", month: "2-digit", year: "numeric" });
  const statusClass = (s: MyBug["status"]) => (s === "fixed" ? styles.stFixed : s === "work" ? styles.stWork : styles.stNew);

  return (
    <div className={`${styles.overlay} ${styles.overlayOpaque}`} onPointerDown={(e) => e.stopPropagation()}>
      <div className={`${styles.panel} ${styles.listPanel}`} role="dialog" aria-modal="true" aria-labelledby="kingdom-mybugs-title">
        <div className={styles.head}>
          <h2 id="kingdom-mybugs-title">{t("bugs.mine")}</h2>
          <button type="button" className={styles.x} onClick={onClose} aria-label={t("bugs.close")}>
            <X size={18} />
          </button>
        </div>
        <div className={styles.listScroll}>
          {failed ? <p className={styles.err} role="alert">{t("bugs.mineFailed")}</p> : null}
          {items === null && !failed ? <p className={styles.hint}>…</p> : null}
          {items && items.length === 0 ? <p className={styles.hint}>{t("bugs.mineEmpty")}</p> : null}
          <ul className={styles.myList}>
            {(items ?? []).map((b) => (
              <li key={b.id} className={`${styles.myItem} ${b.status === "fixed" ? styles.myFixed : ""}`} data-testid="my-bug">
                <div className={styles.myTop}>
                  <span className={`${styles.stBadge} ${statusClass(b.status)}`}>
                    {b.status === "fixed" ? <Check size={12} aria-hidden /> : null}
                    {t(`bugs.status.${b.status}`)}
                  </span>
                  {b.unseen ? <i className={styles.newDot} aria-label={t("bugs.newFix")} /> : null}
                </div>
                <p className={styles.myText}>{b.text.trim() || t("bugs.noText")}</p>
                {b.images.length > 0 ? (
                  <div className={styles.myShots}>
                    {b.images.map((u) => (
                      <a key={u} href={u} target="_blank" rel="noopener noreferrer" aria-label={t("bugs.attached")}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u} alt="" loading="lazy" decoding="async" />
                      </a>
                    ))}
                  </div>
                ) : null}
                {b.status === "fixed" ? <p className={styles.myFixedMsg}>{t("bugs.fixedOne")}</p> : null}
                <div className={styles.myDates}>
                  <span>{t("bugs.sentOn", { date: fmt(b.createdAt) })}</span>
                  {b.status === "fixed" && b.fixedAt ? <span>{t("bugs.fixedOn", { date: fmt(b.fixedAt) })}</span> : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
