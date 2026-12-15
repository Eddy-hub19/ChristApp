"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { fetchAdminPromoCards, setAdminPromoCards, type PromoCardsConfig } from "@/lib/queries/adminQueries";
import { queryKeys } from "@/lib/queryKeys";
import { PROMO_DEFAULT, PROMO_POSTERS, PROMO_SECTIONS } from "@/components/ChatList/promoPoster";
import styles from "./admin.module.scss";

/** Промо-плашки над чатами: что крутится слева (игры) и справа (разделы). Меняются каждые 30 минут по очереди. */
export default function AdminPromoCards() {
  const t = useTranslations("admin.promoCards");
  const tp = useTranslations("chat.promo");
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: queryKeys.admin.promoCards(), queryFn: fetchAdminPromoCards });
  const save = useMutation({
    mutationFn: (cfg: PromoCardsConfig) => setAdminPromoCards(cfg),
    onSuccess: (res) => {
      queryClient.setQueryData(queryKeys.admin.promoCards(), res);
      void queryClient.invalidateQueries({ queryKey: queryKeys.announcements.promoCards() });
    },
  });
  const cfg: PromoCardsConfig = state.data ?? PROMO_DEFAULT;
  const busy = state.isLoading || save.isPending;

  /** Включить/выключить карточку; последнюю включённую выключить нельзя (плашка не должна пропасть). */
  const toggle = (side: keyof PromoCardsConfig, id: string, order: readonly string[]) => {
    const on = cfg[side].includes(id);
    if (on && cfg[side].length === 1) return;
    const next = on ? cfg[side].filter((x) => x !== id) : order.filter((x) => x === id || cfg[side].includes(x));
    save.mutate({ ...cfg, [side]: next });
  };

  const group = (title: string, side: keyof PromoCardsConfig, items: { id: string; label: string }[]) => {
    const order = items.map((i) => i.id);
    return (
      <div>
        <p className={styles.meta}>{title}</p>
        <div className={styles.row} style={{ flexWrap: "wrap", gap: 8 }}>
          {items.map((i) => {
            const on = cfg[side].includes(i.id);
            return (
              <button
                key={i.id}
                type="button"
                role="switch"
                aria-checked={on}
                className={`${styles.filterPill} ${on ? styles.filterPillActive : ""}`}
                disabled={busy}
                onClick={() => toggle(side, i.id, order)}
              >
                {on ? "✓ " : ""}
                {i.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{t("title")}</h3>
      <p className={styles.meta}>{t("hint")}</p>
      {group(
        t("left"),
        "left",
        PROMO_POSTERS.map((p) => ({ id: p.id, label: p.id === "snow" ? t("snow") : tp(p.titleKey) })),
      )}
      {group(
        t("right"),
        "right",
        PROMO_SECTIONS.map((s) => ({ id: s.id, label: tp(s.titleKey) })),
      )}
      {save.isError ? <p className={styles.error}>{t("error")}</p> : null}
    </section>
  );
}
