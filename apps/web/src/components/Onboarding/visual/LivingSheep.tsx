import styles from "./LivingSheep.module.scss";

type Props = {
  className?: string;
  /** idle - дышит и моргает; hop - радостно подпрыгивает. */
  action?: "idle" | "hop";
  accessory?: "crown" | "headphones" | "scarf";
};

/**
 * Крупная «живая» овечка (палитра талисмана Mascot): дышит, моргает, шевелит ушами и хвостиком,
 * зрачки следят за указателем через --px/--py сцены. Только SVG и CSS.
 */
export default function LivingSheep({ className = "", action = "idle", accessory }: Props) {
  return (
    <svg className={`${styles.sheep} ${action === "hop" ? styles.hop : ""} ${className}`} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <ellipse className={styles.shadow} cx="100" cy="184" rx="58" ry="9" />
      <g className={styles.body}>
        <path className={styles.legs} d="M74 150v28M96 156v24M112 156v24M132 150v28" />
        <circle className={`${styles.wool} ${styles.tail}`} cx="164" cy="118" r="16" />
        <g className={styles.breathe}>
          {[
            [52, 112, 28],
            [70, 78, 31],
            [112, 70, 33],
            [148, 100, 29],
            [138, 138, 28],
            [66, 140, 28],
            [102, 128, 42],
          ].map(([x, y, r]) => (
            <circle key={`${x}-${y}`} className={styles.wool} cx={x} cy={y} r={r} />
          ))}
          {/* внутренний слой прячет контуры между «облачками» */}
          <ellipse className={styles.fill} cx="102" cy="108" rx="50" ry="40" />
        </g>
        <g className={styles.head}>
          <ellipse className={`${styles.ear} ${styles.earLeft}`} cx="54" cy="104" rx="17" ry="9" />
          <ellipse className={`${styles.ear} ${styles.earRight}`} cx="138" cy="104" rx="17" ry="9" />
          <ellipse className={styles.face} cx="96" cy="110" rx="39" ry="36" />
          <ellipse className={styles.cheek} cx="69" cy="122" rx="8" ry="5" />
          <ellipse className={styles.cheek} cx="123" cy="122" rx="8" ry="5" />
          <g className={styles.eyes}>
            <g className={styles.look}>
              <ellipse className={styles.eye} cx="80" cy="106" rx="6.5" ry="8" />
              <ellipse className={styles.eye} cx="112" cy="106" rx="6.5" ry="8" />
              <circle className={styles.glint} cx="82.4" cy="102.6" r="2.6" />
              <circle className={styles.glint} cx="114.4" cy="102.6" r="2.6" />
            </g>
          </g>
          <path className={styles.smile} d="M85 126q11 11 22 0" />
          <path className={styles.curl} d="M76 76a12 12 0 0 1 20-9a12 12 0 0 1 20 9q-20 12-40 0z" />
          {accessory === "crown" ? (
            <g className={styles.crown}>
              <path d="M74 66l-4-32 16 13 10-21 10 21 16-13-4 32z" />
              <circle cx="96" cy="55" r="4.5" />
            </g>
          ) : null}
          {accessory === "headphones" ? (
            <g className={styles.phones}>
              <path d="M54 108C48 46 144 46 138 108" />
              <rect x="42" y="94" width="18" height="32" rx="9" />
              <rect x="132" y="94" width="18" height="32" rx="9" />
            </g>
          ) : null}
        </g>
        {accessory === "scarf" ? <path className={styles.scarf} d="M62 140q34 20 68 0l4 13q-18 11-34 11l6 22-17 2-6-24q-13-3-25-11z" /> : null}
      </g>
    </svg>
  );
}
