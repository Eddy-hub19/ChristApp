"use client";

import styles from "./KingdomPanel.module.scss";

/** Цена с тем, что есть: всего из нужного и разбивка «рюкзак · склад». Используется всеми панелями построек. */
export default function CostChips({ costs, emoji, bag, store, name }: {
  costs: readonly (readonly [string, number])[];
  emoji: Record<string, string>;
  bag: (code: string) => number;
  store: (code: string) => number;
  name?: (code: string) => string;
}) {
  return (
    <span className={styles.costs}>
      {costs.map(([c, n]) => {
        const own = bag(c);
        const kept = store(c);
        return (
          <span key={c} className={`${styles.cost} ${own + kept >= n ? styles.costOk : styles.costLack}`}>
            {emoji[c]} {name ? `${name(c)} ` : ""}{own + kept}/{n}
            <small> (🎒{own} · 📦{kept})</small>
          </span>
        );
      })}
    </span>
  );
}
