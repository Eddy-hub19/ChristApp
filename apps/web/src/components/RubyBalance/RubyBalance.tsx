"use client";

import { useTranslations } from "next-intl";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { useWallet } from "@/hooks/useWallet";
import styles from "./RubyBalance.module.scss";

type PillProps = { value: number; size?: "sm" | "md" | "lg"; className?: string };

/** Плашка «рубин + число»: единый вид валюты. Значение передаёт вызывающий (например, рубины другого человека). */
export function RubyPill({ value, size = "md", className }: PillProps) {
  const t = useTranslations("flock");
  return (
    <span className={`${styles.pill} ${styles[size]} ${className ?? ""}`} role="img" aria-label={t("rubies.balance", { count: value })} title={t("rubies.name")}>
      <RubyIcon size="1.15em" />
      <span className={styles.num}>{value.toLocaleString("ru-RU")}</span>
    </span>
  );
}

/** Баланс рубинов текущего человека из общего кэша (до загрузки ничего не показывает, чтобы не мигал «0»). */
export default function RubyBalance(props: Omit<PillProps, "value">) {
  const { data } = useWallet();
  if (!data) return null;
  return <RubyPill value={data.rubies} {...props} />;
}
