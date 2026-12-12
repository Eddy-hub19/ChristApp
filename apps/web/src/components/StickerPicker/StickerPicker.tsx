"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cutStickerSheet, StickerSheetError } from "@/lib/stickerSheet";
import { deleteMySticker, fetchMyStickers, StickerApiError, uploadMySticker } from "@/lib/stickersApi";
import styles from "./StickerPicker.module.scss";

const MINE_PACK_ID = "mine";
const MINE_QUERY_KEY = ["stickers", "mine"] as const;

export type StickerItem = {
  id: string;
  path: string;
  label: string;
};

const makeStickers = (
  idPrefix: string,
  pathPrefix: string,
  ext: string,
  count: number,
): StickerItem[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${idPrefix}_${index + 1}`,
    path: `${pathPrefix}${index + 1}.${ext}`,
    label: `Стикер ${index + 1}`,
  }));

export type StickerPack = {
  id: string;
  label: string;
  stickers: StickerItem[];
};

/** Перший пак — оригінальний (id/шляхи лишаються, бо їх зберігають старі повідомлення). */
export const STICKER_PACKS: StickerPack[] = [
  {
    id: "classic",
    label: "Класика",
    stickers: makeStickers("jesus", "/stickers/jesus", "webp", 12),
  },
  {
    id: "kawaii",
    label: "Мілі",
    stickers: makeStickers("kawaii", "/stickers/kawaii/kawaii", "svg", 12),
  },
  {
    id: "dino",
    label: "Діно",
    stickers: makeStickers("dino", "/stickers/dino/dino", "webp", 24),
  },
  {
    id: "ginger",
    label: "Пряники",
    stickers: makeStickers("ginger", "/stickers/ginger/ginger", "webp", 12),
  },
  {
    id: "minions",
    label: "Міньйони",
    stickers: makeStickers("minions", "/stickers/minions/minions", "svg", 12),
  },
];

export const STICKERS: StickerItem[] = STICKER_PACKS.flatMap(
  (pack) => pack.stickers,
);

type StickerPickerProps = {
  onSelect: (sticker: StickerItem) => void;
};

export default function StickerPicker({ onSelect }: StickerPickerProps) {
  const t = useTranslations("stickers");
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [activePackId, setActivePackId] = useState(STICKER_PACKS[0].id);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const isMine = activePackId === MINE_PACK_ID;
  const activePack =
    STICKER_PACKS.find((pack) => pack.id === activePackId) ?? STICKER_PACKS[0];
  const mine = useQuery({ queryKey: MINE_QUERY_KEY, queryFn: fetchMyStickers, enabled: isMine, staleTime: 60_000 });
  const mineStickers = mine.data?.stickers ?? [];
  const mineFull = mineStickers.length >= (mine.data?.max ?? 80);

  /** Лист со стикерами -> нарезка в браузере -> загрузка по одному. Пользователь видит только проценты. */
  const handleFile = async (file: File) => {
    setMessage(null);
    setProgress(0);
    try {
      const blobs = await cutStickerSheet(file, (p) => setProgress(Math.round(p * 50)));
      const room = Math.max(0, (mine.data?.max ?? 80) - mineStickers.length);
      const take = blobs.slice(0, room);
      let added = 0;
      for (let i = 0; i < take.length; i++) {
        await uploadMySticker(take[i]);
        added += 1;
        setProgress(50 + Math.round(((i + 1) / take.length) * 50));
      }
      await queryClient.invalidateQueries({ queryKey: MINE_QUERY_KEY });
      setMessage(t("added", { count: added }));
    } catch (err) {
      const code = err instanceof StickerSheetError || err instanceof StickerApiError ? err.code : null;
      setMessage(t(code === "no_stickers" ? "errNone" : code === "pack_full" ? "errFull" : "errGeneric"));
      await queryClient.invalidateQueries({ queryKey: MINE_QUERY_KEY });
    } finally {
      setProgress(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removeSticker = async (id: string) => {
    try {
      await deleteMySticker(id);
      await queryClient.invalidateQueries({ queryKey: MINE_QUERY_KEY });
    } catch {
      setMessage(t("errGeneric"));
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.tabs} role="tablist" aria-label="Набори стикерів">
        {STICKER_PACKS.map((pack) => (
          <button
            key={pack.id}
            type="button"
            role="tab"
            aria-selected={pack.id === activePack.id}
            aria-label={pack.label}
            title={pack.label}
            className={`${styles.tab} ${pack.id === activePack.id ? styles.tabActive : ""}`}
            onClick={() => setActivePackId(pack.id)}
          >
            <Image
              src={pack.stickers[0].path}
              alt=""
              width={22}
              height={22}
              className={styles.tabImage}
            />
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={isMine}
          aria-label={t("mine")}
          title={t("mine")}
          className={`${styles.tab} ${isMine ? styles.tabActive : ""}`}
          onClick={() => setActivePackId(MINE_PACK_ID)}
        >
          <span aria-hidden>⭐</span>
        </button>
      </div>
      {isMine ? (
        progress !== null ? (
          <div className={styles.progressBox} role="status" aria-live="polite">
            <span className={styles.progressText}>{t("processing", { percent: progress })}</span>
            <span className={styles.progressBar}>
              <span className={styles.progressFill} style={{ width: `${progress}%` }} />
            </span>
          </div>
        ) : (
          <>
            <div className={styles.grid}>
              {!mineFull ? (
                <button type="button" className={`${styles.item} ${styles.addTile}`} onClick={() => fileRef.current?.click()} aria-label={t("add")} title={t("add")}>
                  +
                </button>
              ) : null}
              {mineStickers.map((sticker) => (
                <div key={sticker.id} className={styles.mineCell}>
                  <button
                    type="button"
                    className={styles.item}
                    onClick={() => (deleting ? void removeSticker(sticker.id) : onSelect({ id: `my_${sticker.id}`, path: sticker.url, label: t("mine") }))}
                    aria-label={deleting ? t("remove") : t("send")}
                  >
                    <Image src={sticker.url} alt="" width={40} height={40} className={styles.stickerImage} unoptimized />
                  </button>
                  {deleting ? <span className={styles.removeBadge} aria-hidden>×</span> : null}
                </div>
              ))}
            </div>
            {mine.isLoading ? <p className={styles.note}>{t("loading")}</p> : null}
            {!mine.isLoading && mineStickers.length === 0 ? <p className={styles.note}>{t("hint")}</p> : null}
            {message ? <p className={styles.note} role="status">{message}</p> : null}
            {mineStickers.length > 0 ? (
              <button type="button" className={styles.manageBtn} onClick={() => setDeleting((v) => !v)}>
                {deleting ? t("done") : t("edit")}
              </button>
            ) : null}
          </>
        )
      ) : null}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
        }}
      />
      <div className={styles.grid} hidden={isMine}>
        {activePack.stickers.map((sticker) => (
          <button
            key={sticker.id}
            type="button"
            className={styles.item}
            onClick={() => onSelect(sticker)}
            aria-label={`Отправить стикер: ${sticker.label}`}
            title={sticker.label}
          >
            <Image
              src={sticker.path}
              alt={sticker.label}
              width={40}
              height={40}
              className={styles.stickerImage}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
