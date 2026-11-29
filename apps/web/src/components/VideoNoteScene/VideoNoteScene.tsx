"use client";

import { useRef } from "react";
import styles from "./VideoNoteScene.module.scss";

type VideoNoteSceneProps = {
  open: boolean;
  isRecording: boolean;
  isUploading: boolean;
  elapsedSeconds: number;
  maxDurationSeconds: number;
  facingMode: "user" | "environment";
  isSwitchingCamera?: boolean;
  previewVideoRef: React.MutableRefObject<HTMLVideoElement | null>;
  onSwitchCamera: () => void | Promise<void>;
  onStop: () => void | Promise<void>;
  onClose: () => void | Promise<void>;
};

function formatSeconds(seconds: number) {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function VideoNoteScene({
  open,
  isRecording,
  isUploading,
  elapsedSeconds,
  maxDurationSeconds,
  facingMode,
  isSwitchingCamera = false,
  previewVideoRef,
  onSwitchCamera,
  onStop,
  onClose,
}: VideoNoteSceneProps) {
  const lastTapRef = useRef(0);

  if (!open) return null;

  /** Двойной тап по кружку переключает камеру (как в Telegram); тап по кнопкам не считается. */
  const handleFrameClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest("button")) return;
    const now = Date.now();
    const isDouble = now - lastTapRef.current < 300;
    lastTapRef.current = isDouble ? 0 : now;
    if (isDouble && !isUploading && !isSwitchingCamera) void onSwitchCamera();
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Запись видео-овечки"
    >
      <div className={styles.backdrop} onClick={() => void onClose()} />
      <div className={styles.stage}>
        <div
          onClick={handleFrameClick}
          className={`${styles.sheepFrame}${isRecording ? ` ${styles.sheepFrameRecording}` : ""}`}
        >
          <video
            ref={previewVideoRef}
            className={`${styles.preview}${facingMode === "user" ? ` ${styles.previewMirrored}` : ""}`}
            autoPlay
            muted
            playsInline
          />
          <button
            type="button"
            className={styles.switchCameraButton}
            onClick={() => void onSwitchCamera()}
            disabled={isUploading || isSwitchingCamera}
            aria-label="Переворот камеры"
            title={
              facingMode === "user" ? "Фронтальная камера" : "Задняя камера"
            }
          >
            ↺
          </button>
          <div className={styles.timerBar} aria-live="polite">
            <span
              className={`${styles.recordDot}${isRecording ? ` ${styles.recordDotPulse}` : ""}`}
              aria-hidden
            />
            <span>{formatSeconds(elapsedSeconds)}</span>
            <span className={styles.timerDivider}>/</span>
            <span>{formatSeconds(maxDurationSeconds)}</span>
          </div>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => void onClose()}
            disabled={isUploading}
          >
            Отмена
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => void onStop()}
            disabled={isUploading || !isRecording}
          >
            {isUploading ? "Отправка..." : "Отправить"}
          </button>
        </div>
      </div>
    </div>
  );
}
