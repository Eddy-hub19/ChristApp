"use client";

/** Локальное меню по START: игровой мир не останавливается. Настройки - те же, что в лобби. */
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { SettingsTab } from "../KingdomLobbySettings";
import s from "./PadMenus.module.scss";

export interface PauseExtra {
  key: string;
  label: string;
  run: () => void;
}
type View = "main" | SettingsTab | "lobby" | "exit";

interface Props {
  initial: "main" | SettingsTab;
  settings: (tab: SettingsTab) => ReactNode;
  extra: PauseExtra[];
  onClose: () => void;
  onFullscreen: () => void;
  onLobby: () => void;
  onExit: () => void;
}

export default function PauseMenu({ initial, settings, extra, onClose, onFullscreen, onLobby, onExit }: Props) {
  const t = useTranslations("kingdom.pad.pause");
  const [view, setView] = useState<View>(initial);
  const item = (key: string, label: string, run: () => void, back = false, danger = false) => (
    <button key={key} type="button" className={danger ? s.danger : undefined} data-pad-back={back || undefined} onClick={run}>
      {label}
    </button>
  );
  const ask = view === "lobby" || view === "exit";
  return (
    <div className={s.backdrop}>
      {/* key: при смене раздела фокус геймпада встаёт на первый элемент */}
      <div key={view} className={s.pause} role="dialog" aria-modal="true" data-kg-own-zoom aria-label={t("title")} onPointerDown={(e) => e.stopPropagation()}>
        {view === "main" ? (
          <>
            <h2>{t("title")}</h2>
            {item("resume", t("resume"), onClose, true)}
            {item("sound", t("sound"), () => setView("sound"))}
            {item("control", t("control"), () => setView("control"))}
            {item("settings", t("settings"), () => setView("game"))}
            {item("fullscreen", t("fullscreen"), onFullscreen)}
            {extra.map((x) => item(x.key, x.label, x.run))}
            {item("lobby", t("lobby"), () => setView("lobby"), false, true)}
            {item("exit", t("exit"), () => setView("exit"), false, true)}
          </>
        ) : ask ? (
          <>
            <p>{t(view === "lobby" ? "askLobby" : "askExit")}</p>
            {item("no", t("no"), () => setView("main"), true)}
            {item("yes", t("yes"), view === "lobby" ? onLobby : onExit, false, true)}
          </>
        ) : (
          <>
            {settings(view)}
            {item("back", t("back"), () => (initial === "main" ? setView("main") : onClose()), true)}
          </>
        )}
      </div>
    </div>
  );
}
