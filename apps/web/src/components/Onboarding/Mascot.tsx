import styles from "./Mascot.module.scss";

export type MascotMood = "joy" | "wow" | "wink";

/**
 * Талисман онбординга - та же овечка-облако, что и в плеере (SheepFigure): шерсть из кругов и тёмная мордочка,
 * но крупнее, с толстым контуром и тремя выражениями. Только SVG и CSS (transform/opacity); при «уменьшить движение» не двигается.
 */
export default function Mascot({ mood = "joy", size = 120, animate = true }: { mood?: MascotMood; size?: number; animate?: boolean }) {
  return (
    <svg className={`${styles.mascot} ${animate ? styles.animate : ""}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false" data-mood={mood}>
      <g className={styles.bob}>
        {/* ноги */}
        <path className={styles.legs} d="M44 92v13M72 92v13" />
        {/* шерсть */}
        <g className={styles.wool}>
          <circle cx="30" cy="62" r="17" />
          <circle cx="46" cy="42" r="19" />
          <circle cx="72" cy="42" r="19" />
          <circle cx="90" cy="62" r="17" />
          <circle cx="82" cy="80" r="16" />
          <circle cx="38" cy="80" r="16" />
          <circle cx="60" cy="74" r="22" />
        </g>
        {/* ушки */}
        <ellipse className={styles.ear} cx="31" cy="66" rx="9" ry="5" transform="rotate(-28 31 66)" />
        <ellipse className={styles.ear} cx="89" cy="66" rx="9" ry="5" transform="rotate(28 89 66)" />
        {/* мордочка */}
        <ellipse className={styles.face} cx="60" cy="68" rx="24" ry="22" />
        <ellipse className={styles.cheek} cx="43" cy="75" rx="5" ry="3.2" />
        <ellipse className={styles.cheek} cx="77" cy="75" rx="5" ry="3.2" />
        {mood === "joy" ? (
          <>
            <path className={styles.lash} d="M44 64q5-7 10 0M66 64q5-7 10 0" />
            <path className={styles.mouth} d="M52 77q8 9 16 0z" />
          </>
        ) : null}
        {mood === "wow" ? (
          <>
            <circle className={styles.eye} cx="50" cy="64" r="5.2" />
            <circle className={styles.eye} cx="70" cy="64" r="5.2" />
            <circle className={styles.glint} cx="51.8" cy="62" r="1.8" />
            <circle className={styles.glint} cx="71.8" cy="62" r="1.8" />
            <ellipse className={styles.mouthO} cx="60" cy="79" rx="4" ry="5" />
          </>
        ) : null}
        {mood === "wink" ? (
          <>
            <circle className={styles.eye} cx="50" cy="64" r="4.6" />
            <circle className={styles.glint} cx="51.6" cy="62.4" r="1.6" />
            <path className={styles.lash} d="M66 65q5-6 10 0" />
            <path className={styles.smile} d="M52 76q8 7 16 0" />
          </>
        ) : null}
        {/* кудряшка на лбу */}
        <circle className={styles.curl} cx="60" cy="43" r="6" />
      </g>
    </svg>
  );
}
