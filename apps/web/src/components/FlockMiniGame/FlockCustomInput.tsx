"use client";

import { memo, useState, type Ref } from "react";
import { useTranslations } from "next-intl";
import { CUSTOM_MAX_LEN } from "./flockPhrases";
import styles from "./FlockMiniGame.module.scss";

type Props = {
  inputRef: Ref<HTMLInputElement>;
  cooldown: boolean;
  /** Готовый очищенный текст; родитель шлёт его на сервер и закрывает панель. */
  onSend: (text: string) => void;
  onFocusInput: () => void;
  onBlurInput: () => void;
};

/**
 * Поле «свой текст» с состоянием ввода ВНУТРИ: набор букв перерисовывает только это поле, а не всю игру
 * (раньше каждая буква делала setState в огромном FlockMiniGame).
 */
function FlockCustomInput({ inputRef, cooldown, onSend, onFocusInput, onBlurInput }: Props) {
  const t = useTranslations("flock.phrases");
  const [text, setText] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean || cooldown) return;
    setText("");
    onSend(clean);
  };
  return (
    <>
      <form className={styles.customRow} onSubmit={submit}>
        <input
          ref={inputRef}
          className={styles.customInput}
          value={text}
          maxLength={CUSTOM_MAX_LEN}
          onChange={(e) => setText(e.target.value.slice(0, CUSTOM_MAX_LEN))}
          onFocus={onFocusInput}
          onBlur={onBlurInput}
          placeholder={t("customPlaceholder")}
          aria-label={t("customLabel")}
          enterKeyHint="send"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <button type="submit" className={styles.customSend} disabled={!text.trim() || cooldown} aria-label={t("customSend")} title={t("customSend")}>
          {t("customSend")}
        </button>
      </form>
      <div className={styles.customCount} aria-live="off">
        {text.length}/{CUSTOM_MAX_LEN}
        {cooldown ? ` · ${t("customWait")}` : ""}
      </div>
    </>
  );
}

export default memo(FlockCustomInput);
