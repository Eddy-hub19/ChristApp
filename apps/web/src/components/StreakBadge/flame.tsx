import styles from "./StreakBadge.module.scss";

/** Огонёк из трёх слоёв: языки колышутся каждый в своём ритме. Не засчитан сегодня - серый и неподвижный. */
export default function Flame({ id, active }: { id: string; active: boolean }) {
  const stop = (on: string, off: string) => (active ? on : off);
  return (
    <svg className={styles.flame} viewBox="0 0 32 40" width="26" height="32" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={stop("#ffb21f", "#b9bdc6")} />
          <stop offset="0.55" stopColor={stop("#ff6a13", "#8b909b")} />
          <stop offset="1" stopColor={stop("#e32414", "#656a75")} />
        </linearGradient>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={stop("#ffd93b", "#d3d6dd")} />
          <stop offset="1" stopColor={stop("#ff8a12", "#9a9fa9")} />
        </linearGradient>
      </defs>
      <path className={styles.outer} fill={`url(#${id}o)`} d="M17.5 1c1 6-1.5 8.5 3.5 13 2-1.5 2.6-3.6 2.4-6 4.2 4.2 7 9.6 7 15.6C30.4 32.4 24.2 39 16 39S1.6 32.6 1.6 24.2c0-5.4 2.6-9 5.4-12 .1 3.2 1.3 5.4 3.6 6.4C9.4 11 12.4 5.4 17.5 1z" />
      <path className={styles.middle} fill={`url(#${id}m)`} d="M16.6 13c.4 4.4 2.2 6 4.6 8.8 1.8 2 2.8 4.2 2.8 6.8 0 5-3.5 8.6-8 8.6s-8-3.5-8-8.4c0-3 1.4-5.4 3.2-7 .2 2.2 1 3.4 2.4 4.2-.5-5 .6-9.4 3-13z" />
      <path className={styles.core} fill={stop("#fff6c4", "#eceef2")} d="M16 24.5c2.2 2.8 4.2 4.6 4.2 7.6 0 2.7-1.9 4.6-4.2 4.6s-4.2-1.9-4.2-4.6c0-3 2-4.8 4.2-7.6z" />
    </svg>
  );
}
