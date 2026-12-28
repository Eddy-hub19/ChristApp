"use client";

import { Castle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import styles from "@/components/FlockMiniGame/InviteCard.module.scss";

type Props = { code: string; senderName: string; isOwn: boolean };

/** Карточка в чате «… приглашает тебя в своё королевство» с кнопкой входа. */
export default function KingdomInviteCard({ code, senderName, isOwn }: Props) {
  const t = useTranslations("chatShared.kingdomInvite");
  return (
    <div className={`${styles.card} ${styles.flock}`}>
      <div className={styles.inner}>
        <span className={styles.icon} aria-hidden>
          <Castle size={26} />
        </span>
        <span className={styles.body}>
          <span className={styles.title}>{isOwn ? t("titleOwn") : t("title", { name: senderName })}</span>
        </span>
        <Link href={`/games/kingdom?room=${code}`} prefetch={false} className={isOwn ? `${styles.play} ${styles.playSecondary}` : styles.play} data-bubble-control>
          {t("join")}
        </Link>
      </div>
    </div>
  );
}
