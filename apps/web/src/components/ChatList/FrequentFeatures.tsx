import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FEATURES } from "@/lib/features";
import styles from "./ChatTabs.module.scss";

/** Горизонтальная лента частых функций над списком людей. */
export default function FrequentFeatures({ ids }: { ids: readonly string[] }) {
  const t = useTranslations("chat.features");
  // незнакомый ключ (старый клиент, убранная функция) просто не показываем
  const known = ids.filter((id) => Object.hasOwn(FEATURES, id));
  if (!known.length) return null;
  return (
    <nav className={styles.features} aria-label={t("aria")}>
      {known.map((id) => {
        const { href, icon: Icon, color } = FEATURES[id];
        return (
          <Link key={id} href={href} className={styles.feature} prefetch={false}>
            <span className={styles.featureIcon} style={{ background: `linear-gradient(145deg, ${color}, color-mix(in srgb, ${color} 62%, #000))` }}>
              <Icon size={22} aria-hidden />
            </span>
            <span className={styles.featureName}>{t(id)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
