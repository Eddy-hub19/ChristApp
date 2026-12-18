"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Gift, Loader2, X } from "lucide-react";
import { RowChevron } from "@/components/ChatPrefs/PrefsScreen";
import { EmeraldIcon } from "@/components/icons/game";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import base from "@/components/BubbleStyleSettings/BubbleStyleSettings.module.scss";
import { PromoError, redeemPromo, type PromoReward } from "@/lib/promoApi";
import { queryKeys } from "@/lib/queryKeys";
import type { Wallet } from "@/lib/walletApi";
import styles from "./PromoRedeem.module.scss";

/** Строка «Активировать промокод» в настройках профиля. */
export function PromoRedeemRow({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("promoRedeem");
  return (
    <button type="button" className={base.row} onClick={onOpen} aria-haspopup="dialog">
      <span className={base.rowIcon} aria-hidden>
        <Gift size={22} strokeWidth={1.8} />
      </span>
      <span className={base.rowTitle}>{t("row")}</span>
      <RowChevron />
    </button>
  );
}

const ERROR_KEYS = new Set(["promo_not_found", "promo_expired", "promo_inactive", "promo_exhausted", "promo_already_used", "emerald_cap", "rate_limited", "network"]);

/** Компактное окно активации: поле, кнопка, индикатор загрузки, красивая награда. Баланс в общем кэше обновляется сразу после успеха. */
export default function PromoRedeemModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations("promoRedeem");
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reward, setReward] = useState<PromoReward | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = code.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await redeemPromo(value);
      queryClient.setQueryData<Wallet>(queryKeys.wallet.me(), (prev) => ({
        giftedToday: prev?.giftedToday ?? false,
        giftedTo: prev?.giftedTo ?? [],
        rubies: res.rubies ?? prev?.rubies ?? 0,
        emeralds: res.emeralds ?? prev?.emeralds ?? 0,
      }));
      void queryClient.invalidateQueries({ queryKey: queryKeys.wallet.me() });
      setReward(res);
    } catch (err) {
      const c = err instanceof PromoError ? err.code : "unknown";
      setError(ERROR_KEYS.has(c) ? c : "unknown");
    } finally {
      setBusy(false);
    }
  };

  const Icon = reward?.rewardType === "emeralds" ? EmeraldIcon : RubyIcon;
  return createPortal(
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="promo-redeem-title">
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
          <X size={18} aria-hidden />
        </button>
        {reward ? (
          <div className={styles.success} role="status">
            <div className={styles.burst} aria-hidden>
              <Icon size={44} />
            </div>
            <h2 className={styles.title} id="promo-redeem-title">{t("success")}</h2>
            <div className={styles.amount}>
              +{reward.amount.toLocaleString()} <Icon size={26} />
            </div>
            <p className={styles.hint}>
              {t(reward.rewardType === "emeralds" ? "emeralds" : "rubies", { count: reward.amount })}
              {" · "}
              {t("balance", { count: (reward.rewardType === "emeralds" ? reward.emeralds : reward.rubies) ?? 0 })}
            </p>
            <button type="button" className={styles.primary} onClick={onClose}>{t("done")}</button>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} noValidate>
            <h2 className={styles.title} id="promo-redeem-title">
              <Gift size={20} aria-hidden /> {t("title")}
            </h2>
            <input
              ref={inputRef}
              className={styles.input}
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setError(null);
              }}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "promo-redeem-error" : undefined}
              maxLength={32}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              disabled={busy}
            />
            <p className={styles.error} id="promo-redeem-error" role="alert" aria-live="assertive">{error ? t(`errors.${error}`) : ""}</p>
            <button type="submit" className={styles.primary} disabled={busy || !code.trim()}>
              {busy ? <Loader2 size={18} className={styles.spin} aria-hidden /> : null}
              {t("submit")}
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
