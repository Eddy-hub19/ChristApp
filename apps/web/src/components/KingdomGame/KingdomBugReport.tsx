"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Bug, ImagePlus, Trash2, X } from "lucide-react";
import { BUG_MAX_IMAGES, BUG_MAX_TEXT, BugSendError, compressImage, sendBug } from "./kingdomBugs";
import styles from "./KingdomBugReport.module.scss";

type Img = { id: number; blob: Blob; url: string; auto: boolean };

/** Простая панель баг-репорта: текст, превью автоскриншота, доп. изображения, одна кнопка «Отправить». */
export default function KingdomBugReport({ shot, code, onClose, onSent }: { shot: Blob | null; code: string; onClose: () => void; onSent: () => void }) {
  const t = useTranslations("kingdom");
  const [text, setText] = useState("");
  const [imgs, setImgs] = useState<Img[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const idRef = useRef(0);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const urls = useRef<string[]>([]);

  const make = (blob: Blob, auto: boolean): Img => {
    const url = URL.createObjectURL(blob);
    urls.current.push(url);
    return { id: ++idRef.current, blob, url, auto };
  };
  useEffect(() => {
    if (shot) setImgs([make(shot, true)]);
    const all = urls.current;
    return () => all.forEach((u) => URL.revokeObjectURL(u));
    // автоскриншот берётся один раз при открытии
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    setErr("");
    const room = BUG_MAX_IMAGES - imgs.length;
    const next: Img[] = [];
    let failed = false;
    for (const f of Array.from(list).slice(0, Math.max(0, room))) {
      const b = await compressImage(f);
      if (b) next.push(make(b, false));
      else failed = true;
    }
    if (next.length) setImgs((v) => [...v, ...next]);
    if (failed) setErr(t("bugs.badImage"));
    if (fileRef.current) fileRef.current.value = "";
  };

  const canSend = !busy && (text.trim().length > 0 || imgs.length > 0);
  const send = async () => {
    if (!canSend) return;
    setBusy(true);
    setErr("");
    try {
      await sendBug({ text: text.trim(), images: imgs.map((i) => i.blob), code });
      onSent();
    } catch (e) {
      setErr(t(e instanceof BugSendError && e.message === "rate" ? "bugs.rate" : "bugs.failed"));
      setBusy(false);
    }
  };

  return (
    <div className={styles.overlay} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="kingdom-bug-title">
        <div className={styles.head}>
          <Bug size={18} aria-hidden />
          <h2 id="kingdom-bug-title">{t("bugs.title")}</h2>
          <button type="button" className={styles.x} onClick={onClose} disabled={busy} aria-label={t("bugs.close")}>
            <X size={18} />
          </button>
        </div>
        <label className={styles.label} htmlFor="kingdom-bug-text">{t("bugs.question")}</label>
        <textarea id="kingdom-bug-text" className={styles.text} value={text} maxLength={BUG_MAX_TEXT} onChange={(e) => setText(e.target.value)} placeholder={t("bugs.placeholder")} disabled={busy} />
        <div className={styles.thumbs}>
          {imgs.map((i) => (
            <figure key={i.id} className={styles.thumb}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.url} alt={i.auto ? t("bugs.autoShot") : t("bugs.attached")} />
              <button type="button" onClick={() => setImgs((v) => v.filter((x) => x.id !== i.id))} disabled={busy} aria-label={t("bugs.remove")}>
                <Trash2 size={14} />
              </button>
              {i.auto ? <figcaption>{t("bugs.autoShot")}</figcaption> : null}
            </figure>
          ))}
          {imgs.length < BUG_MAX_IMAGES ? (
            <button type="button" className={styles.add} onClick={() => fileRef.current?.click()} disabled={busy}>
              <ImagePlus size={20} aria-hidden />
              <span>{t("bugs.add")}</span>
            </button>
          ) : null}
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => void addFiles(e.target.files)} />
        {!shot ? <p className={styles.hint}>{t("bugs.noShot")}</p> : null}
        {err ? <p className={styles.err} role="alert">{err}</p> : null}
        <button type="button" className={styles.send} onClick={() => void send()} disabled={!canSend}>
          {busy ? t("bugs.sending") : t("bugs.send")}
        </button>
      </div>
    </div>
  );
}
