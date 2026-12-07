"use client";

import { useSyncExternalStore } from "react";
import { Gamepad2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { flockInvitePath } from "@/lib/flockInviteMessage";
import SkinPreview from "./FlockSkinPreview";
import styles from "./FlockInviteCard.module.scss";

/** Темы карточки: класс на панели и праздничная овечка (премиум «Новый год» 44, ёлка 69, сніговик 81, ангел 78, пряник 71, леденец 72). */
const THEMES = [
  { cls: "", skin: 44 },
  { cls: styles.themePine, skin: 69 },
  { cls: styles.themeFrost, skin: 81 },
  { cls: styles.themeNight, skin: 78 },
  { cls: styles.themeGinger, skin: 71 },
  { cls: styles.themeCandy, skin: 72 },
] as const;

/** Тема выбирается один раз за загрузку страницы (все карточки в чате одинаковые); на сервере и при гидратации - классическая. */
let picked: number | null = null;
const subscribe = () => () => {};
const getThemeIndex = () => (picked ??= Math.floor(Math.random() * THEMES.length));
const getServerThemeIndex = () => 0;

type Props = {
  senderName: string;
  arenaId: number | null;
  isOwn: boolean;
};

/** Карточка-приглашение в чате: праздничная овечка на цветной панели (тема случайная при каждой загрузке) со снегом и гирляндой, «Ед зовёт в Отару» и «Играть» (открывает игру на этой арене). */
export default function FlockInviteCard({ senderName, arenaId, isOwn }: Props) {
  const t = useTranslations("flock.card");
  // Язык нужен браузеру для переноса слов с дефисом («дру-зей»); у нас код украинского «ua», а в HTML он «uk».
  const locale = useLocale();
  const lang = locale === "ua" ? "uk" : locale;
  const theme = THEMES[useSyncExternalStore(subscribe, getThemeIndex, getServerThemeIndex)];
  return (
    <div className={styles.card}>
      <div className={`${styles.panel} ${theme.cls}`}>
        <span className={styles.snow} aria-hidden />
        <span className={styles.art} aria-hidden>
          <SkinPreview skinId={theme.skin} size={104} />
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
