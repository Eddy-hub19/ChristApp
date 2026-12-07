"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { fetchAdminWhatsNewPopup, setAdminWhatsNewPopup } from "@/lib/queries/adminQueries";
import { queryKeys } from "@/lib/queryKeys";
import styles from "./admin.module.scss";

/** Переключатель: показывать ли пользователям окно «Что нового» на главном экране при запуске. */
export default function AdminWhatsNewToggle() {
  const t = useTranslations("admin.whatsNewPopup");
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: queryKeys.admin.whatsNewPopup(), queryFn: fetchAdminWhatsNewPopup });
  const toggle = useMutation({
    mutationFn: (enabled: boolean) => setAdminWhatsNewPopup(enabled),
    onSuccess: (res) => {
      queryClient.setQueryData(queryKeys.admin.whatsNewPopup(), res);
      void queryClient.invalidateQueries({ queryKey: queryKeys.announcements.whatsNewPopup() });
    },
  });
  const enabled = state.data?.enabled ?? true;
  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{t("title")}</h3>
      <p className={styles.meta}>{t("hint")}</p>
      <div className={styles.row}>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          className={`${styles.filterPill} ${enabled ? styles.filterPillActive : ""}`}
          disabled={state.isLoading || toggle.isPending}
          onClick={() => toggle.mutate(!enabled)}
        >
          {enabled ? t("on") : t("off")}
        </button>
      </div>
      {toggle.isError ? <p className={styles.error}>{t("error")}</p> : null}
    </section>
  );
}
