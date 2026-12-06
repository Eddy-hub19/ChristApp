"use client";

import { useRef, useState } from "react";
import styles from "./VideoSheep.module.scss";

/** Кадр-превью из Cloudinary: без него iOS показывает чёрный круг до старта видео. */
function posterFromUrl(src: string): string | undefined {
  if (!src.includes("res.cloudinary.com") || !src.includes("/video/upload/")) {
    return undefined;
  }
  return src
    .replace("/video/upload/", "/video/upload/so_0,w_400,h_400,c_fill,q_auto/")
    .replace(/\.[a-z0-9]+(\?.*)?$/i, ".jpg");
}

type VideoSheepProps = {
  src: string;
};

export default function VideoSheep({ src }: VideoSheepProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const handleToggle = (event: React.MouseEvent) => {
    event.stopPropagation();
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (isPlaying) {
      video.pause();
      return;
    }
    // Клик - жест пользователя, поэтому звук разрешён сразу.
    void video.play().catch(() => undefined);
  };

  return (
    <button
      type="button"
      className={styles.sheepWrap}
      onClick={handleToggle}
      data-bubble-control
      aria-label={isPlaying ? "Пауза" : "Смотреть"}
    >
      <video
        ref={videoRef}
        className={styles.video}
        src={src}
        poster={posterFromUrl(src)}
        playsInline
        preload="auto"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={(event) => {
          // Досмотрели - останавливаемся на начале, без зацикливания.
          event.currentTarget.currentTime = 0;
          setIsPlaying(false);
        }}
      />
      {isPlaying ? null : (
        <span className={styles.playBadge} aria-hidden>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      )}
    </button>
  );
}
