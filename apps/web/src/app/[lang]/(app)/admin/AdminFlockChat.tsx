"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { adminFlockSaysQueryKey, fetchAdminFlockSays, setAdminFlockMute, type AdminFlockSay } from "@/lib/queries/adminQueries";
import styles from "./admin.module.scss";

const POLL_MS = 3000;
/** Сколько сообщений держим в ленте на экране (сервер помнит только последние 100, лента копит дальше, пока вкладка открыта). */
const KEEP = 500;

const keyOf = (s: AdminFlockSay) => `${s.at}|${s.userId}|${s.text}`;

/** Вкладка «Отара»: тексты игроков из матчей; новые подтягиваются сами и добавляются сверху, старые остаются. */
export default function AdminFlockChat({ active }: { active: boolean }) {
  const t = useTranslations("admin");
  const [items, setItems] = useState<AdminFlockSay[]>([]);
  const seen = useRef(new Set<string>());
  const [muted, setMuted] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const query = useQuery({
    queryKey: adminFlockSaysQueryKey(),
    queryFn: fetchAdminFlockSays,
    enabled: active,
    refetchInterval: active ? POLL_MS : false,
  });

  useEffect(() => {
    const fresh = (query.data?.says ?? []).filter((s) => !seen.current.has(keyOf(s)));
    if (!fresh.length) return;
    for (const s of fresh) seen.current.add(keyOf(s));
    setItems((prev) => [...fresh, ...prev].slice(0, KEEP));
  }, [query.data]);

  const mute = async (userId: string) => {
    setBusy(userId);
    try {
      await setAdminFlockMute(userId, 15);
      setMuted((s) => new Set(s).add(userId));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={styles.usersPanel}>
      <h3 className={styles.procSubheading}>{t("flockChatTitle")}</h3>
      <p className={styles.metaSmall}>{t("flockChatHint", { count: items.length })}</p>
      {items.length === 0 ? (
        <p className={styles.metaSmall}>{t("procFlockSaysNone")}</p>
      ) : (
        <ul className={styles.metaSmall}>
          {items.map((s) => (
            <li key={keyOf(s)}>
              {new Date(s.at).toLocaleTimeString()} · <strong>{s.name}</strong>: {s.text}{" "}
              {s.mutedUntil || muted.has(s.userId) ? (
                <em>{t("procFlockSayMuted")}</em>
              ) : (
                <button type="button" disabled={busy === s.userId} onClick={() => void mute(s.userId)}>
                  {t("procFlockSayMute")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
