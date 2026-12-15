"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { fetchAdminPromoCards, setAdminPromoCards, type PromoCardsConfig } from "@/lib/queries/adminQueries";
import { queryKeys } from "@/lib/queryKeys";
import { PROMO_POSTERS, PROMO_SECTIONS } from "@/components/ChatList/promoPoster";
import styles from "./admin.module.scss";

/** Промо-плашки над чатами: что крутится слева (игры) и справа (разделы). Меняются каждые 30 минут по очереди. */
export default function AdminPromoCards() {
  const t = useTranslations("admin.promoCards");
  const tp = useTranslations("chat.promo");
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: queryKeys.admin.promoCards(), queryFn: fetchAdminPromoCards });
  const save = useMutation({
    mutationFn: (cfg: PromoCardsConfig) => setAdminPromoCards(cfg),
    onMutate: () => queryClient.cancelQueries({ queryKey: queryKeys.admin.promoCards() }),
    onSuccess: (res) => {
      queryClient.setQueryData(queryKeys.admin.promoCards(), res);
      void queryClient.invalidateQueries({ queryKey: queryKeys.announcements.promoCards() });
    },
  });
  const cfg = state.data;

  const groups = [
    { side: "left", cards: PROMO_POSTERS },
    { side: "right", cards: PROMO_SECTIONS },
  ] as const;

  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{t("title")}</h3>
      <p className={styles.meta}>{t("hint")}</p>
      {cfg ? groups.map(({ side, cards }) => (
        <fieldset key={side} className={styles.promoFieldset} disabled={save.isPending}>
          <legend>{t(side)}</legend>
          <div className={styles.promoOptions}>
            {cards.map(({ id, banner, titleKey }) => {
              const on = cfg[side].includes(id);
              const isOnlyCard = on && cfg[side].length === 1;
              const toggle = () => {
                const next = cards.filter((card) => card.id === id ? !on : cfg[side].includes(card.id)).map((card) => card.id);
                save.mutate({ ...cfg, [side]: next });
              };
              return (
                <label key={id} className={styles.promoOption}>
                  <span className={styles.promoPreview} style={{ backgroundImage: `url("${banner}")` }} aria-hidden />
                  <span className={styles.promoOptionLabel}>
                    <input type="checkbox" checked={on} disabled={isOnlyCard} onChange={toggle} />
                    {id === "snow" ? t("snow") : tp(titleKey)}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )) : state.isError ? (
        <div className={styles.row}>
          <p className={styles.error} role="alert">{t("loadError")}</p>
          <button type="button" className={styles.filterPill} onClick={() => void state.refetch()}>{t("retry")}</button>
        </div>
      ) : <p className={styles.meta} role="status">{t("loading")}</p>}
      {save.isError ? <p className={styles.error} role="alert">{t("error")}</p> : null}
      {save.isSuccess ? <p className={styles.meta} role="status">{t("saved")}</p> : null}
    </section>
  );
}
