import { Crown } from "lucide-react";
import { useTranslations } from "next-intl";
import styles from "./ProfileHero.module.scss";

export default function CreatorBadge() {
  const t = useTranslations("profile");
  return (
    <span className={styles.creator}>
      <Crown size={15} aria-hidden />
      {t("creatorBadge")}
    </span>
  );
}
