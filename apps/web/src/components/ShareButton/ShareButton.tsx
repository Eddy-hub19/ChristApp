"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Share2 } from "lucide-react";
import { shareInvite } from "@/lib/flockInviteShare";
import { shareUrl } from "@/lib/share/links";
import styles from "./ShareButton.module.scss";

type Props = {
  /** Путь без локали из `sharePaths`. */
  path: string;
  title: string;
  /** С подписью рядом со значком; без неё - круглая кнопка. */
  label?: string;
  className?: string;
};

/** Системное «Поделиться», а где его нет - копирование ссылки. Превью ссылки делает `shareMetadata` на странице. */
export default function ShareButton({ path, title, label, className }: Props) {
  const t = useTranslations("share.button");
  const locale = useLocale();
  const [note, setNote] = useState<"copied" | "failed" | null>(null);

  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), 2000);
    return () => clearTimeout(id);
  }, [note]);

  const onClick = async () => {
    const result = await shareInvite({ url: shareUrl(window.location.origin, locale, path), title, text: "" });
    if (result === "copied" || result === "failed") setNote(result);
  };

  return (
    <span className={`${styles.wrap} ${className ?? ""}`}>
      <button type="button" className={label ? styles.labelled : styles.round} onClick={onClick} aria-label={label ? undefined : t("share")} title={t("share")}>
        {note === "copied" ? <Check size={18} aria-hidden /> : <Share2 size={18} aria-hidden />}
        {label ? <span>{label}</span> : null}
      </button>
      {note ? (
        <span className={styles.note} role="status">
          {t(note)}
        </span>
      ) : null}
    </span>
  );
}
