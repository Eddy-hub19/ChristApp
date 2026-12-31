import styles from "./KingdomGame.module.scss";

/** Зимние эффекты лобби: два слоя снега и огоньки по верхнему краю. Только CSS (transform и opacity). */
export default function KingdomWinterFx({ snow, lights }: { snow: boolean; lights: boolean }) {
  return (
    <>
      {snow ? <div className={styles.snowFx} aria-hidden="true"><i /><i /></div> : null}
      {lights ? <div className={styles.lightsFx} aria-hidden="true"><i /><i /></div> : null}
    </>
  );
}
