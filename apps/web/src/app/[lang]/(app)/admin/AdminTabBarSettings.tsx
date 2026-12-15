"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { fetchAdminTabBar, setAdminTabBar, type TabBarConfig } from "@/lib/queries/adminQueries";
import { queryKeys } from "@/lib/queryKeys";
import styles from "./admin.module.scss";

/** Вид нижнего таб-бара для всех: подписи под иконками и «пузырёк» у активной вкладки. */
export default function AdminTabBarSettings() {
  const t = useTranslations("admin.tabBar");
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: queryKeys.admin.tabBar(), queryFn: fetchAdminTabBar });
  const save = useMutation({
    mutationFn: (cfg: TabBarConfig) => setAdminTabBar(cfg),
    onSuccess: (res) => {
      queryClient.setQueryData(queryKeys.admin.tabBar(), res);
      void queryClient.invalidateQueries({ queryKey: queryKeys.announcements.tabBar() });
    },
  });
  const cfg: TabBarConfig = state.data ?? { labels: true, activeBubble: false };
  const busy = state.isLoading || save.isPending;

  const row = (label: string, key: keyof TabBarConfig) => (
    <div className={styles.row}>
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={cfg[key]}
        className={`${styles.filterPill} ${cfg[key] ? styles.filterPillActive : ""}`}
        disabled={busy}
        onClick={() => save.mutate({ ...cfg, [key]: !cfg[key] })}
      >
        {cfg[key] ? t("on") : t("off")}
      </button>
    </div>
  );

  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{t("title")}</h3>
      <p className={styles.meta}>{t("hint")}</p>
      {row(t("labels"), "labels")}
      {row(t("activeBubble"), "activeBubble")}
      {save.isError ? <p className={styles.error}>{t("error")}</p> : null}
    </section>
  );
}
