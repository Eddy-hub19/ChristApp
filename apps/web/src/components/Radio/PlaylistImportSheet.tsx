"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { useMusicImport } from "@/providers/MusicImportProvider";
import styles from "./Radio.module.scss";

/** «Импорт плейлиста»: вставить ссылку на альбом/плейлист YouTube; готовые треки сами попадают в очередь плеера. */
export default function PlaylistImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("player");
  const { state, start, dismiss } = useMusicImport();
  const [url, setUrl] = useState("");

  const busy = state.phase === "starting" || state.phase === "running";
  const processed = state.ready + state.failures.length;
  const fraction = state.total > 0 ? Math.min(1, processed / state.total) : 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim() || busy) return;
    void start(url.trim());
  };

  const errorText = (() => {
    if (state.phase !== "error" || !state.errorCode) return null;
    if (state.errorCode.startsWith("http:")) {
      const status = state.errorCode.slice(5);
      return t(`importStart.${["400", "409", "429", "503"].includes(status) ? status : "other"}`);
    }
    return t(`importError.${state.errorCode as "playlist_unavailable" | "empty" | "bot_check" | "internal" | "connection"}`);
  })();

  return (
    <Sheet open={open} onClose={onClose} title={t("importTitle")} fullscreenOnMobile>
      <div className={styles.admin}>
        <p className={styles.rights}>{t("importRights")}</p>

        <form className={styles.form} onSubmit={submit}>
          <label className={styles.field}>
            <span>{t("importUrlLabel")}</span>
            <input
              type="text"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={url}
              maxLength={500}
              placeholder="https://music.youtube.com/playlist?list=…"
              disabled={busy}
              onChange={(e) => {
                setUrl(e.target.value);
                if (state.phase === "error" || state.phase === "done") dismiss();
              }}
            />
          </label>
          <button type="submit" className={styles.primaryBtn} disabled={!url.trim() || busy}>
            <Download size={16} aria-hidden />
            {busy ? t("importRunning") : t("importStartBtn")}
          </button>
        </form>

        {state.phase === "starting" ? (
          <p className={styles.empty} role="status">
            {t("importConnecting")}
          </p>
        ) : null}

        {state.phase === "running" || state.phase === "done" ? (
          <div className={styles.importProgress} role="status" aria-live="polite">
            <div className={styles.importBar} aria-hidden>
              <div className={styles.importBarFill} style={{ transform: `scaleX(${fraction})` }} />
            </div>
            <span>
              {state.total > 0 ? t("importProgress", { ready: state.ready, total: state.total }) : t("importReading")}
              {state.phase === "done" ? ` · ${t("importDone")}` : null}
            </span>
            {state.skipped > 0 ? <span className={styles.empty}>{t("importSkipped", { count: state.skipped })}</span> : null}
          </div>
        ) : null}

        {errorText ? (
          <p className={styles.msgError} role="alert">
            {errorText}
          </p>
        ) : null}

        {state.failures.length > 0 ? (
          <>
            <h3 className={styles.sectionTitle}>{t("importFailedTitle", { count: state.failures.length })}</h3>
            <ul className={styles.failList}>
              {state.failures.map((f) => (
                <li key={f.videoId}>
                  <strong>{f.title}</strong>
                  <span>{t(`importFail.${f.code}`)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </Sheet>
  );
}
