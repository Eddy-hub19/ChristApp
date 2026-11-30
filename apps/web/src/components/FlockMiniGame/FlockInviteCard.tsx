"use client";

import { Gamepad2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { flockInvitePath } from "@/lib/flockInviteMessage";
import SkinPreview from "./FlockSkinPreview";
import styles from "./FlockInviteCard.module.scss";

/** Овечка-«Новый год» (премиум-ряд 2) для новогодней карточки. */
const NEW_YEAR_SKIN = 44;

type Props = {
  senderName: string;
  arenaId: number | null;
  isOwn: boolean;
};

/** Карточка-приглашение в чате: новогодняя овечка на красной панели со снегом и гирляндой, «Ед зовёт в Отару» и «Играть» (открывает игру на этой арене). */
export default function FlockInviteCard({ senderName, arenaId, isOwn }: Props) {
  const t = useTranslations("flock.card");
  // Язык нужен браузеру для переноса слов с дефисом («дру-зей»); у нас код украинского «ua», а в HTML он «uk».
  const locale = useLocale();
  const lang = locale === "ua" ? "uk" : locale;
  return (
    <div className={styles.card}>
      <div className={styles.panel}>
        <span className={styles.snow} aria-hidden />
        <span className={styles.art} aria-hidden>
          <SkinPreview skinId={NEW_YEAR_SKIN} size={104} />
        </span>
        <span className={styles.body}>
          <span className={styles.title} lang={lang}>{isOwn ? t("titleOwn") : t("title", { name: senderName })}</span>
          <span className={styles.sub}>{t("sub")}</span>
        </span>
        <Link href={flockInvitePath(arenaId)} prefetch={false} className={styles.play}>
          <Gamepad2 size={24} strokeWidth={2} aria-hidden />
          <span>{t("play")}</span>
        </Link>
      </div>
    </div>
  );
}
