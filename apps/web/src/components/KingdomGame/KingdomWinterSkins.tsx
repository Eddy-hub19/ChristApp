"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import SkinPreview from "../FlockMiniGame/FlockSkinPreview";
import styles from "./KingdomShop.module.scss";

interface Props {
  skins: { id: number; price: number; owned: boolean }[];
  wear: number;
  rubies: number;
  busy: boolean;
  price: (n: number) => ReactNode;
  onWear: (id: number) => void;
  onBuy: (id: number, price: number) => void;
}

/** «Зимняя сказка 2027» в магазине королевства: сначала примерка с анимацией, потом покупка. */
export default function KingdomWinterSkins({ skins, wear, rubies, busy, price, onWear, onBuy }: Props) {
  const t = useTranslations("kingdom.shop");
  const flock = useTranslations("flock");
  const [tried, setTried] = useState<number | null>(null);
  if (!skins.length) return null;
  const pick = skins.find((k) => k.id === tried) ?? skins.find((k) => k.id === wear) ?? skins[0];
  return (
    <section className={styles.sec}>
      <h4>{t("winterSkins")}</h4>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <SkinPreview key={pick.id} skinId={pick.id} size={116} />
        <div style={{ display: "grid", gap: 6, flex: "1 1 180px" }}>
          <strong>{flock(`skins.${pick.id}`)}</strong>
          <span className={styles.note}>{flock(`skinDesc.${pick.id}`)}</span>
          <button type="button" className={styles.skinCard} disabled={busy || wear === pick.id || (!pick.owned && rubies < pick.price)} onClick={() => (pick.owned ? onWear(pick.id) : onBuy(pick.id, pick.price))}>
            {wear === pick.id ? t("worn") : pick.owned ? t("wear") : price(pick.price)}
          </button>
        </div>
      </div>
      <div className={styles.skins}>
        {skins.map((k) => (
          <button key={k.id} type="button" className={`${styles.skinCard} ${pick.id === k.id ? styles.skinOn : ""}`} aria-pressed={pick.id === k.id} aria-label={flock(`skins.${k.id}`)} onClick={() => setTried(k.id)}>
            <SkinPreview skinId={k.id} size={52} />
            <small>{wear === k.id ? t("worn") : k.owned ? t("wear") : price(k.price)}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
