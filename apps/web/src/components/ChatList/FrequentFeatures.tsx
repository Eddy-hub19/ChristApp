import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FEATURES } from "@/lib/features";
import styles from "./ChatTabs.module.scss";

/** Горизонтальная лента карточек частых функций над списком людей. */
export default function FrequentFeatures({ ids }: { ids: readonly string[] }) {
  const t = useTranslations("chat.features");
  // незнакомый ключ (старый клиент, убранная функция) просто не показываем; у каналов есть своя вкладка
  const known = ids.filter((id) => id !== "channels" && Object.hasOwn(FEATURES, id));
  if (!known.length) return null;
  return (
    <nav className={styles.features} aria-label={t("aria")}>
      {known.map((id) => {
        const { href, cover, focus } = FEATURES[id];
        return (
          <Link key={id} href={href} className={styles.feature} prefetch={false} draggable={false}>
            <Image className={styles.featureCover} src={cover} alt="" fill sizes="(max-width: 600px) 300px, 450px" style={{ objectPosition: focus }} draggable={false} />
            <span className={styles.featureName}>{t(id)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
