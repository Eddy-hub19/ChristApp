"use client";

import { useTranslations } from "next-intl";
import { useIsOnline } from "@/lib/presenceStore";
import styles from "./PresenceDot.module.scss";

/** Зелёная точка на аватарке: родитель - `position: relative`. Перерисовывается только при смене статуса этого человека. */
export default function PresenceDot({ userId }: { userId: string }) {
  const t = useTranslations("chat");
  const online = useIsOnline(userId);
  return online ? <span className={styles.dot} data-avatar role="img" aria-label={t("onlineShort")} title={t("onlineShort")} /> : null;
}
