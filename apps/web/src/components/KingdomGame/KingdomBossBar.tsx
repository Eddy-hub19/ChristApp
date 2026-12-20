import styles from "./KingdomBossBar.module.scss";

interface Props {
  /** 0 - хозяин леса, 1 - король лисиц, 2 - альфа-волк, 3 - пещерный медведь, 4 - Древний страж. */
  type: number;
  hp: number;
  max: number;
  phase: number;
  hit: boolean;
  name: string;
  phaseLabel: string;
  shieldLabel?: string;
}

/** Фазы: отметки на полосе (доли здоровья, где зверь меняет поведение). */
const TICKS: readonly (readonly number[])[] = [[50], [66, 33], [66, 33], [50], [70, 35], [70, 35]];
const ICONS = ["🐻", "👑", "🐺", "🐻", "⚔️", "💎"] as const;

/** Компактная полоса здоровья сюжетного зверя: имя, здоровье и фазы. Живёт в колонке HUD под заданиями, поэтому ничего не перекрывает. */
export default function KingdomBossBar({ type, hp, max, phase, hit, name, phaseLabel, shieldLabel }: Props) {
  const ticks = TICKS[type] ?? TICKS[1];
  const pct = Math.max(0, Math.min(100, (100 * hp) / Math.max(1, max)));
  return (
    <div className={`${styles.boss} ${hit ? styles.hit : ""}`} role="progressbar" aria-label={`${name} · ${phaseLabel}`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={hp}>
      <span className={styles.icon} aria-hidden>
        {ICONS[type] ?? ICONS[1]}
      </span>
      <span className={styles.body}>
        <span className={styles.name}>{name}</span>
        {type === 4 || type === 5 ? <span className={styles.phase}>{shieldLabel ? `${phaseLabel} · ${shieldLabel}` : phaseLabel}</span> : null}
        <span className={styles.track}>
          <span className={styles.fill} style={{ width: `${pct}%` }} />
          {ticks.map((m) => (
            <i key={m} className={styles.tick} style={{ left: `${m}%` }} aria-hidden />
          ))}
        </span>
      </span>
      <span className={styles.pips} aria-hidden>
        {Array.from({ length: ticks.length + 1 }, (_, k) => (
          <i key={k} className={k < phase ? styles.pipOn : ""} />
        ))}
      </span>
    </div>
  );
}
