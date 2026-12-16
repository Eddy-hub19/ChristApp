"use client";

import { Crown } from "lucide-react";
import { useTranslations } from "next-intl";
import styles from "./VipBadge.module.scss";

/** Информационная плашка «Вы VIP» для шапки мессенджера: не кнопка, показывается только активному VIP. */
export default function VipBadge({ vip }: { vip: boolean | undefined }) {
  const t = useTranslations("vipBadge");
  if (!vip) return null;
  return (
    <div className={styles.badge} role="status" data-vip-badge>
      <Crown className={styles.icon} size={15} strokeWidth={2.2} aria-hidden />
      <span className={styles.text}>{t("label")}</span>
    </div>
  );
}
