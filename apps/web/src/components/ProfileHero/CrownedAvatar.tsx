import { Crown } from "lucide-react";
import styles from "./ProfileHero.module.scss";

/** Аватар в кольце; у VIP кольцо золотое и с короной. */
export default function CrownedAvatar({ vip, label, children }: { vip: boolean; label: string; children: React.ReactNode }) {
  return (
    <span className={`${styles.ring} ${vip ? styles.ringVip : ""}`}>
      {children}
      {vip ? (
        <span className={styles.crown} role="img" aria-label={label}>
          <Crown size={17} strokeWidth={2.4} aria-hidden />
        </span>
      ) : null}
    </span>
  );
}
