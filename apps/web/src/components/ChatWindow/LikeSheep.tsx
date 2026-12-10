"use client";

import styles from "./ChatWindow.module.scss";

type Props = {
  count: number;
  raised: boolean;
  label: string;
  onOpen: () => void;
};

/**
 * «Лайк-овечка»: одна овечка и бейдж «♥ N». Число растёт, овечка не множится и не пересоздаётся
 * (раньше рисовалось до трёх наложенных овечек); при смене числа бейдж коротко «пульсирует».
 * При нуле реакций не рисуется.
 */
export default function LikeSheep({ count, raised, label, onOpen }: Props) {
  if (count <= 0) return null;
  return (
    <button type="button" className={`${styles.likeSheep} ${raised ? styles.likeSheepRaised : ""}`} onClick={onOpen} aria-label={label} title={label} data-testid="like-sheep">
      <span className={styles.likeSheepStack} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key="sheep" src="/sheep-bubble.webp" alt="" className={styles.likeSheepImg} draggable={false} data-testid="like-sheep-img" />
      </span>
      <span className={styles.likeHeart} aria-hidden>
        ♥<b key={count} className={styles.likeCount}>{count > 99 ? "99+" : count}</b>
      </span>
    </button>
  );
}
