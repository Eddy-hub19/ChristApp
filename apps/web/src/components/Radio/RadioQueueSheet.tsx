"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Sheet from "@/components/Cinema/Sheet";
import { fetchRadioTracks, type RadioAdminTrack } from "@/lib/radioApi";
import { formatTime } from "@/components/SheepPlayer/SheepPlayerSheet";
import { useRadio } from "@/providers/radioContext";
import styles from "./Radio.module.scss";

/** «Список треков»: вся очередь эфира, доступна всем (удалять и переключать треки может только админ в «Добавить трек»). */
export default function RadioQueueSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("radio");
  const radio = useRadio();
  const currentId = radio.state?.track?.id ?? null;
  const [tracks, setTracks] = useState<RadioAdminTrack[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(() => {
    fetchRadioTracks()
      .then((rows) => {
        setTracks(rows);
        setLoadError(false);
      })
      .catch(() => setLoadError(true));
  }, []);

  // Открыли шторку или эфир переключился: перечитываем очередь (новые треки из импорта тоже подтянутся).
  useEffect(() => {
    if (open) load();
  }, [open, load, currentId]);

  return (
    <Sheet open={open} onClose={onClose} title={t("queueTitle")} fullscreenOnMobile>
      <div className={styles.admin}>
        {loadError ? (
          <p className={styles.msgError} role="alert">
            {t("loadFailed")}{" "}
            <button type="button" className={styles.linkBtn} onClick={load}>
              {t("retry")}
            </button>
          </p>
        ) : tracks === null ? (
          <p className={styles.empty}>{t("loading")}</p>
        ) : tracks.length === 0 ? (
          <p className={styles.empty}>{t("queueEmpty")}</p>
        ) : (
          <ol className={styles.queue}>
            {tracks.map((row) => {
              const current = row.id === currentId;
              return (
                <li key={row.id} className={`${styles.queueRow} ${current ? styles.queueCurrent : ""}`} aria-current={current ? "true" : undefined}>
                  <span className={styles.queueText}>
                    <span className={styles.rowTitle}>
                      {row.title}
                      {current ? <span className={styles.nowTag}>{t("nowTag")}</span> : null}
                    </span>
                    <span className={styles.rowMeta}>
                      {row.artist || t("unknownArtist")} · {formatTime(row.durationSec)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Sheet>
  );
}
