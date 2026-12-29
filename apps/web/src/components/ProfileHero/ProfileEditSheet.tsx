"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import styles from "./ProfileHero.module.scss";

type Props = {
  nick: string;
  handle: string;
  bio: string;
  saving: boolean;
  onNick: (v: string) => void;
  onHandle: (v: string) => void;
  onBio: (v: string) => void;
  onSave: () => void;
  onClose: () => void;
};

/** Быстрая правка из профиля: имя, @username и «о себе». */
export default function ProfileEditSheet({ nick, handle, bio, saving, onNick, onHandle, onBio, onSave, onClose }: Props) {
  const t = useTranslations("profile");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className={styles.layer} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={t("editProfile")}
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
      >
        <h2>{t("editProfile")}</h2>
        <label>
          {t("nick")}
          <input value={nick} onChange={(e) => onNick(e.target.value)} maxLength={40} autoComplete="nickname" autoFocus />
        </label>
        <label>
          {t("username")}
          <input value={handle} onChange={(e) => onHandle(e.target.value)} maxLength={20} autoComplete="username" spellCheck={false} />
        </label>
        <label>
          {t("bio")}
          <textarea value={bio} onChange={(e) => onBio(e.target.value)} maxLength={500} rows={4} placeholder={t("bioPlaceholder")} />
        </label>
        <div className={styles.sheetActions}>
          <button type="button" onClick={onClose} disabled={saving}>
            {t("cancel")}
          </button>
          <button type="submit" className={styles.save} disabled={saving}>
            {saving ? t("saving") : t("save")}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
