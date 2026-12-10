"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  AdminHttpError,
  fetchAdminAnnouncements,
  sendAdminAnnouncement,
  stopAdminAnnouncement,
} from "@/lib/queries/adminQueries";
import { queryKeys } from "@/lib/queryKeys";
import styles from "./admin.module.scss";

const TEXT_MAX = 500;
const HOURS = [1, 6, 24, 72, 168] as const;
const TITLE_MAX = 60;
/** Внутренние маршруты для кнопки на плашке (подписи - в messages: admin.announce.action*). */
const ACTIONS = [
  { href: "", key: "actionNone" },
  { href: "/games/flock", key: "actionFlock" },
  { href: "/bible", key: "actionBible" },
  { href: "/music", key: "actionMusic" },
] as const;

/** Объявление для всех: баннер вверху приложения (на выбранный срок) и/или сообщение в общий чат от имени админа. */
export default function AdminAnnouncements() {
  const t = useTranslations("admin.announce");
  const lang = useLocale();
  const queryClient = useQueryClient();
  const [text, setText] = useState(t("defaultText"));
  const [title, setTitle] = useState("");
  const [actionHref, setActionHref] = useState("");
  const [banner, setBanner] = useState(true);
  const [chat, setChat] = useState(false);
  const [hours, setHours] = useState<number>(24);
  const [done, setDone] = useState(false);

  const list = useQuery({ queryKey: queryKeys.admin.announcements(), queryFn: fetchAdminAnnouncements });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.admin.announcements() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.announcements.active() });
  };

  const send = useMutation({
    mutationFn: () => sendAdminAnnouncement({ text: text.trim(), banner, chat, hours, ...(banner && title.trim() ? { title: title.trim() } : {}), ...(banner && actionHref ? { actionHref } : {}) }),
    onSuccess: () => {
      setDone(true);
      refresh();
    },
  });
  const stop = useMutation({ mutationFn: (id: string) => stopAdminAnnouncement(id), onSuccess: refresh });

  const canSend = text.trim().length > 0 && (banner || chat) && !send.isPending;
  const timeFmt = (iso: string) =>
    new Date(iso).toLocaleString(lang === "ua" ? "uk-UA" : lang === "en" ? "en-US" : "ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const errorText = send.error ? (send.error instanceof AdminHttpError && send.error.status === 429 ? t("errorCooldown") : t("errorGeneric")) : null;

  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{t("title")}</h3>
      <p className={styles.meta}>{t("hint")}</p>

      <label className={styles.section}>
        <span className={styles.sectionState}>{t("titleLabel")}</span>
        <input
          className={styles.field}
          style={{ padding: "0 12px", minHeight: 44 }}
          value={title}
          maxLength={TITLE_MAX}
          onChange={(e) => {
            setTitle(e.target.value);
            setDone(false);
          }}
        />
      </label>

      <label className={styles.section}>
        <span className={styles.sectionState}>{t("text")}</span>
        <textarea
          className={styles.field}
          style={{ padding: "10px 12px", minHeight: 96, resize: "vertical" }}
          value={text}
          maxLength={TEXT_MAX}
          onChange={(e) => {
            setText(e.target.value);
            setDone(false);
          }}
        />
        <span className={styles.sectionStateOff}>
          {text.length}/{TEXT_MAX}
        </span>
      </label>

      <div className={styles.pills} role="group">
        <button type="button" aria-pressed={banner} className={`${styles.filterPill} ${banner ? styles.filterPillActive : ""}`} onClick={() => setBanner((v) => !v)}>
          {t("channelBanner")}
        </button>
        <button type="button" aria-pressed={chat} className={`${styles.filterPill} ${chat ? styles.filterPillActive : ""}`} onClick={() => setChat((v) => !v)}>
          {t("channelChat")}
        </button>
      </div>

      {banner ? (
        <div className={styles.pills} role="group" aria-label={t("actionLabel")}>
          <span className={styles.sectionState}>{t("actionLabel")}:</span>
          {ACTIONS.map((a) => (
            <button key={a.key} type="button" aria-pressed={actionHref === a.href} className={`${styles.filterPill} ${actionHref === a.href ? styles.filterPillActive : ""}`} onClick={() => setActionHref(a.href)}>
              {t(a.key)}
            </button>
          ))}
        </div>
      ) : null}

      {banner ? (
        <div className={styles.pills} role="group" aria-label={t("hours")}>
          <span className={styles.sectionState}>{t("hours")}:</span>
          {HOURS.map((h) => (
            <button key={h} type="button" aria-pressed={hours === h} className={`${styles.filterPill} ${hours === h ? styles.filterPillActive : ""}`} onClick={() => setHours(h)}>
              {t("hoursValue", { n: h })}
            </button>
          ))}
        </div>
      ) : null}

      <div className={styles.row}>
        <button
          type="button"
          className={styles.btn}
          disabled={!canSend}
          onClick={() => {
            if (window.confirm(t("confirm"))) {
              setDone(false);
              send.mutate();
            }
          }}
        >
          {send.isPending ? t("sending") : t("send")}
        </button>
      </div>
      {errorText ? <p className={styles.error}>{errorText}</p> : null}
      {done ? (
        <p className={styles.meta} role="status">
          {t("sent")}
        </p>
      ) : null}

      <h4 className={styles.procSubheading}>{t("recent")}</h4>
      {list.data && list.data.length === 0 ? <p className={styles.metaSmall}>{t("none")}</p> : null}
      <ul className={styles.topList}>
        {(list.data ?? []).map((a) => (
          <li key={a.id} className={styles.topRow}>
            <span className={styles.topLabel}>{a.title ? `${a.title}: ` : ""}{a.text}</span>
            <span className={styles.topValue}>
              {a.active ? `${t("activeNow")} · ${t("until", { time: timeFmt(a.expiresAt) })}` : timeFmt(a.createdAt)}
              {a.active ? (
                <>
                  {" "}
                  <button type="button" className={styles.btnSmall} disabled={stop.isPending} onClick={() => stop.mutate(a.id)}>
                    {t("stop")}
                  </button>
                </>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
