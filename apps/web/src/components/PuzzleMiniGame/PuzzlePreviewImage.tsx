"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import styles from "./PuzzleMiniGame.module.scss";

type Props = {
  src: string;
  alt: string;
  /** Подпись заглушки, если картинка не загрузилась (например, «Картинка недоступна»). */
  fallbackLabel: string;
  onLoaded?: (src: string) => void;
  onFailed?: (src: string) => void;
};

/** Превью картины: если файл удалили или CDN не ответил, вместо сломанного значка показывается аккуратная заглушка. */
export default function PuzzlePreviewImage({ src, alt, fallbackLabel, onLoaded, onFailed }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) {
    return (
      <div className={styles.previewFallback} role="img" aria-label={fallbackLabel}>
        <ImageOff size={26} aria-hidden />
        <span>{fallbackLabel}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- прев'ю власного WebP: оптимізатор next/image тут зайвий
    <img
      src={src}
      alt={alt}
      className={styles.previewImage}
      onLoad={() => onLoaded?.(src)}
      onError={() => {
        setFailedSrc(src);
        onFailed?.(src);
      }}
    />
  );
}
