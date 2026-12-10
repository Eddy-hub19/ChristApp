"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { useWallet, writeWalletRubies } from "@/hooks/useWallet";
import { queryKeys } from "@/lib/queryKeys";
import { GiftError, giftRuby, type Wallet } from "@/lib/walletApi";
import styles from "./RubyGift.module.scss";

/** «Подарить рубин» другу: 1 рубин в день из своего баланса. Показывайте только в профиле друга. */
export default function GiftRubyButton({ userId }: { userId: string }) {
  const t = useTranslations("rubyEarn");
  const queryClient = useQueryClient();
  const { data: wallet } = useWallet();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const gift = useMutation({
    mutationFn: () => giftRuby(userId),
    onSuccess: (res) => {
      writeWalletRubies(queryClient, res.rubies);
      queryClient.setQueryData<Wallet>(queryKeys.wallet.me(), (prev) => (prev ? { ...prev, giftedToday: true } : prev));
      setMessage({ ok: true, text: t("giftOk") });
    },
    onError: (err) => {
      const code = err instanceof GiftError ? err.code : null;
      if (code === "gift_limit") queryClient.setQueryData<Wallet>(queryKeys.wallet.me(), (prev) => (prev ? { ...prev, giftedToday: true } : prev));
      const known = code === "not_enough" || code === "gift_limit" || code === "not_friends";
      setMessage({ ok: false, text: t(`giftErr.${known ? code : "generic"}`) });
    },
  });

  if (!wallet) return null;
  const done = wallet.giftedToday;

  return (
    <div className={styles.wrap}>
      <button type="button" className={styles.btn} disabled={done || gift.isPending} onClick={() => gift.mutate()} title={t("giftHint")}>
        <RubyIcon size={16} />
        {done ? t("gifted") : t("gift")}
      </button>
      {message ? (
        <span className={message.ok ? styles.ok : styles.err} role="status">
          {message.text}
        </span>
      ) : !done ? (
        <span className={styles.hint}>{t("giftHint")}</span>
      ) : null}
    </div>
  );
}
