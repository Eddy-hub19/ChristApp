"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { CalendarPlus, Crown, Gift, HeartPulse, Shirt, Sparkles, X, Zap } from "lucide-react";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { EmeraldIcon } from "@/components/icons/game";
import { useWallet } from "@/hooks/useWallet";
import styles from "./CurrencyShop.module.scss";

export type ShopTab = "rubies" | "emeralds" | "bonuses";

const TABS: ShopTab[] = ["rubies", "emeralds", "bonuses"];

/** Паки валюты: количество и «подарочная» добавка сверху. Оплаты пока нет, цены появятся вместе с ней. */
const PACKS = {
  rubies: [
    { amount: 50, extra: 0 },
    { amount: 150, extra: 15 },
    { amount: 400, extra: 60, tag: "popular" },
    { amount: 1000, extra: 200, tag: "best" },
  ],
  emeralds: [
    { amount: 10, extra: 0 },
    { amount: 30, extra: 3 },
    { amount: 80, extra: 12, tag: "popular" },
    { amount: 200, extra: 40, tag: "best" },
  ],
} as const;

const BONUSES = [
  { id: "starter", Icon: Gift },
  { id: "vip", Icon: Crown },
  { id: "double", Icon: Zap },
  { id: "secondChance", Icon: HeartPulse },
  { id: "quest", Icon: CalendarPlus },
  { id: "skins", Icon: Shirt },
] as const;

type Props = {
  initialTab?: ShopTab;
  /** Баланс, если он уже известен вызывающему; иначе берётся из общего кэша кошелька. */
  rubies?: number;
  emeralds?: number;
  onClose: () => void;
};

export default function CurrencyShop({ initialTab = "rubies", rubies, emeralds, onClose }: Props) {
  const t = useTranslations("currencyShop");
  const { data } = useWallet(rubies === undefined || emeralds === undefined);
  const [tab, setTab] = useState<ShopTab>(initialTab);
  const [soon, setSoon] = useState<Set<string>>(() => new Set());
  const titleId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Esc закрывает только магазин, а не окно под ним
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const buy = (key: string) => setSoon((prev) => new Set(prev).add(key));
  const buyButton = (key: string) => (
    <button type="button" className={`${styles.buy} ${soon.has(key) ? styles.buySoon : ""}`} onClick={() => buy(key)} aria-live="polite">
      {soon.has(key) ? t("soon") : t("buy")}
    </button>
  );

  return createPortal(
    // события портала всплывают по React-дереву: не даём им дойти до игры и окон под магазином
    <div
      className={styles.overlay}
      data-weather-ignore
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()}>
        <header className={styles.head}>
          <h2 id={titleId} className={styles.title}>
            {t("title")}
          </h2>
          <span className={styles.balance}>
            <RubyIcon size={16} />
            {rubies ?? data?.rubies ?? 0}
          </span>
          <span className={styles.balance}>
            <EmeraldIcon size={16} />
            {emeralds ?? data?.emeralds ?? 0}
          </span>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")} autoFocus>
            <X size={20} aria-hidden />
          </button>
        </header>

        <div className={styles.tabs} role="tablist">
          {TABS.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={`${styles.tab} ${tab === id ? styles.tabOn : ""}`} onClick={() => setTab(id)}>
              {t(`tabs.${id}`)}
            </button>
          ))}
        </div>

        <div className={styles.body} role="tabpanel">
          {tab === "bonuses" ? (
            <ul className={styles.bonuses}>
              {BONUSES.map(({ id, Icon }) => (
                <li key={id} className={styles.bonus}>
                  <span className={styles.bonusIcon} aria-hidden>
                    <Icon size={22} />
                  </span>
                  <span className={styles.bonusText}>
                    <b>{t(`bonuses.${id}.name`)}</b>
                    <span>{t(`bonuses.${id}.text`)}</span>
                  </span>
                  {buyButton(id)}
                </li>
              ))}
            </ul>
          ) : (
            <ul className={styles.packs}>
              {PACKS[tab].map((pack, i) => {
                const Icon = tab === "rubies" ? RubyIcon : EmeraldIcon;
                const tag = "tag" in pack ? pack.tag : null;
                return (
                  <li key={pack.amount} className={`${styles.pack} ${tag ? styles.packTagged : ""}`}>
                    {tag ? <span className={styles.tag}>{t(tag)}</span> : null}
                    <span className={styles.packArt} aria-hidden>
                      {Array.from({ length: Math.min(i + 1, 3) }, (_, n) => (
                        <Icon key={n} size={34} />
                      ))}
                    </span>
                    <b className={styles.amount}>{pack.amount}</b>
                    <span className={styles.extra}>
                      {pack.extra ? (
                        <>
                          <Sparkles size={12} aria-hidden /> {t("extra", { n: pack.extra })}
                        </>
                      ) : null}
                    </span>
                    {buyButton(`${tab}-${pack.amount}`)}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
