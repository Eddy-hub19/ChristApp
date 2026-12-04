"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Sheet from "@/components/Cinema/Sheet";
import { Headphones, Heart, SmilePlus } from "lucide-react";
import { CHAT_REACTIONS } from "@/components/ChatShared/chatReactions";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import { fetchRadioTracks, likeRadioTrack, reactRadioTrack, type RadioQueueTrack, type RadioTrackStats } from "@/lib/radioApi";
import { formatTime } from "@/components/SheepPlayer/SheepPlayerSheet";
import { useRadio } from "@/providers/radioContext";
import styles from "./Radio.module.scss";

/** «Список треков»: вся очередь эфира, доступна всем (удалять и переключать треки может только админ в «Добавить трек»). */
export default function RadioQueueSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("radio");
  const radio = useRadio();
  const currentId = radio.state?.track?.id ?? null;
  const [tracks, setTracks] = useState<RadioQueueTrack[] | null>(null);
  const [pickerId, setPickerId] = useState<string | null>(null);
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

  /** Лайк/реакция: ответ сервера - свежая статистика одного трека, подставляем её без перезагрузки очереди. */
  const applyStats = (id: string, call: () => Promise<RadioTrackStats>) => {
    call()
      .then((stats) => setTracks((rows) => rows?.map((r) => (r.id === id ? { ...r, ...stats } : r)) ?? rows))
      .catch(() => undefined);
  };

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
                  <span className={styles.queueStats}>
                    <span className={styles.statListens} title={t("listensTitle")}>
                      <Headphones size={13} aria-hidden /> {row.listens}
                    </span>
                    <span className={styles.statChips}>
                      {row.likers?.length ? (
                        <span className={styles.likers} aria-hidden>
                          {row.likers.map((u) => (
                            <span key={u.id} className={styles.liker} title={u.label}>
                              <AvatarWithFallback
                                src={u.avatarUrl}
                                initials={u.label.slice(0, 1).toUpperCase()}
                                colorSeed={u.id}
                                width={18}
                                height={18}
                                imageClassName={styles.likerImg}
                                fallbackClassName={styles.likerFallback}
                                fallbackTag="span"
                                fallbackTint="always"
                              />
                            </span>
                          ))}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        className={`${styles.statChip} ${row.liked ? styles.statChipMine : ""}`}
                        aria-pressed={row.liked}
                        aria-label={t("likeAria")}
                        onClick={() => applyStats(row.id, () => likeRadioTrack(row.id))}
                      >
                        <Heart size={13} fill={row.liked ? "currentColor" : "none"} aria-hidden /> {row.likes}
                      </button>
                      {row.reactions.map((r) => (
                        <button
                          key={r.type}
                          type="button"
                          className={`${styles.statChip} ${r.mine ? styles.statChipMine : ""}`}
                          aria-pressed={r.mine}
                          onClick={() => applyStats(row.id, () => reactRadioTrack(row.id, r.type))}
                        >
                          {r.type} {r.count}
                        </button>
                      ))}
                      <button
                        type="button"
                        className={styles.statChip}
                        aria-label={t("reactAria")}
                        aria-expanded={pickerId === row.id}
                        onClick={() => setPickerId((cur) => (cur === row.id ? null : row.id))}
                      >
                        <SmilePlus size={14} aria-hidden />
                      </button>
                    </span>
                  </span>
                  {pickerId === row.id ? (
                    <span className={styles.reactPicker} role="group" aria-label={t("reactAria")}>
                      {CHAT_REACTIONS.filter((e) => e !== "❤️").map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          className={styles.reactPickerBtn}
                          onClick={() => {
                            setPickerId(null);
                            applyStats(row.id, () => reactRadioTrack(row.id, emoji));
                          }}
                        >
                          {emoji}
                        </button>
                      ))}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Sheet>
  );
}
