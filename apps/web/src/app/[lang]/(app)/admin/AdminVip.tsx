"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { adminVipQueryKey, fetchAdminVip, setAdminVip } from "@/lib/queries/adminQueries";
import styles from "./admin.module.scss";

/** Блок «VIP» в карточке участника: выдать или снять (эксклюзивные скины «Королевства отары»). */
export default function AdminVip({ memberId }: { memberId: string }) {
  const t = useTranslations("admin.vip");
  const queryClient = useQueryClient();
  const key = adminVipQueryKey(memberId);
  const query = useQuery({ queryKey: key, queryFn: () => fetchAdminVip(memberId) });
  const mutate = useMutation({
    mutationFn: (vip: boolean) => setAdminVip(memberId, vip),
    onSuccess: (data) => queryClient.setQueryData(key, data),
  });
  const vip = query.data?.vip ?? false;
  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>
        {t("title")}
        <span className={vip ? styles.sectionState : styles.sectionStateOff}>{vip ? t("on") : t("off")}</span>
      </h3>
      <div className={styles.row}>
        <button type="button" className={vip ? styles.btnGhost : styles.btn} disabled={query.isLoading || mutate.isPending} onClick={() => mutate.mutate(!vip)}>
          {vip ? t("revoke") : t("grant")}
        </button>
      </div>
    </section>
  );
}
