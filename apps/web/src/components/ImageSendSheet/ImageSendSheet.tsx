"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { ImagePlus, SendHorizontal, Trash2, X } from "lucide-react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { classifyAttachment, IMAGE_ATTACHMENT_TYPES, MAX_ATTACHMENT_SIZE_BYTES, MAX_FILES_PER_PICK } from "@/lib/chatMedia";
import styles from "./ImageSendSheet.module.scss";

type Props = {
  files: File[];
  onFilesChange: (files: File[]) => void;
  onClose: () => void;
  onSend: (files: File[], caption: string) => void;
};

const ACCEPT = IMAGE_ATTACHMENT_TYPES.flatMap((type) => [type.mime, ...type.exts.map((ext) => `.${ext}`)]).join(",");

/** Видимая область без клавиатуры: на iOS окно `fixed` само под неё не сжимается. */
function useVisualViewport() {
  const [box, setBox] = useState<CSSProperties>({});
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setBox({ top: viewport.offsetTop, height: viewport.height });
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);
  return box;
}

/** Предпросмотр выбранных фото перед отправкой: ничего не уходит, пока не нажата кнопка. */
export default function ImageSendSheet({ files, onFilesChange, onClose, onSend }: Props) {
  const t = useTranslations("chat.imageSend");
  const desktop = useMediaQuery("(hover: hover) and (pointer: fine)", false);
  const [caption, setCaption] = useState("");
  const [picked, setPicked] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const sentRef = useRef(false);
  const box = useVisualViewport();
  const index = Math.min(picked, files.length - 1);

  const urls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => urls.forEach((url) => URL.revokeObjectURL(url)), [urls]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // на ПК можно сразу печатать; на телефоне клавиатура не должна выскакивать сама и закрывать фото
  useEffect(() => {
    if (desktop) textRef.current?.focus();
  }, [desktop]);

  useEffect(() => {
    const node = textRef.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 120)}px`;
  }, [caption]);

  const send = () => {
    if (sentRef.current || !files.length) return;
    sentRef.current = true;
    onSend(files, caption.trim());
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (desktop && event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  };

  const addFiles = (list: FileList | null) => {
    const extra = Array.from(list ?? []).filter((file) => classifyAttachment(file) === "image" && file.size <= MAX_ATTACHMENT_SIZE_BYTES);
    if (extra.length) onFilesChange([...files, ...extra].slice(0, MAX_FILES_PER_PICK));
  };

  const removeCurrent = () => {
    if (files.length === 1) onClose();
    else onFilesChange(files.filter((_, i) => i !== index));
  };

  return createPortal(
    <div className={styles.overlay} style={box} onClick={onClose}>
      <div className={styles.panel} role="dialog" aria-modal="true" aria-label={t("title", { count: files.length })} onClick={(event) => event.stopPropagation()}>
        <header className={styles.head}>
          <button type="button" className={styles.round} onClick={onClose} aria-label={t("close")}>
            <X size={18} aria-hidden />
          </button>
          <strong>{t("title", { count: files.length })}</strong>
          <button type="button" className={styles.round} onClick={removeCurrent} aria-label={t("remove")} title={t("remove")}>
            <Trash2 size={17} aria-hidden />
          </button>
        </header>

        <div className={styles.stage}>
          {/* eslint-disable-next-line @next/next/no-img-element -- локальный blob */}
          <img key={urls[index]} src={urls[index]} alt={files[index]?.name ?? ""} />
        </div>

        <div className={styles.thumbs}>
          {files.map((file, i) => (
            <button
              key={urls[i]}
              type="button"
              className={styles.thumb}
              aria-pressed={i === index}
              aria-label={t("select", { index: i + 1 })}
              onClick={() => setPicked(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- локальный blob */}
              <img src={urls[i]} alt="" />
            </button>
          ))}
          {files.length < MAX_FILES_PER_PICK ? (
            <button type="button" className={`${styles.thumb} ${styles.add}`} onClick={() => inputRef.current?.click()} aria-label={t("add")} title={t("add")}>
              <ImagePlus size={20} aria-hidden />
            </button>
          ) : null}
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            hidden
            onChange={(event) => {
              addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </div>

        <div className={styles.composer}>
          <textarea
            ref={textRef}
            rows={1}
            maxLength={2000}
            value={caption}
            placeholder={t("caption")}
            aria-label={t("caption")}
            onChange={(event) => setCaption(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <button type="button" className={styles.send} onClick={send} aria-label={t("send")} title={t("send")}>
            <SendHorizontal size={19} aria-hidden />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
