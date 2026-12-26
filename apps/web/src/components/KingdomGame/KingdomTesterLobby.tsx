"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Trash2, X } from "lucide-react";
import { subLabel } from "./campaign/campaignArcs";
import { parseKingdomCode } from "./kingdomApi";
import { removeTestKingdom, type TesterState } from "./kingdomTester";
import type { TestCreate } from "./kingdomClient";
import TesterScenarioPicker, { type ScenarioChoice } from "./KingdomTesterPicker";
import styles from "./KingdomTester.module.scss";

/** Лобби режима тестировщика: тестовые королевства отдельно от обычных и не занимают их лимит. */
export default function KingdomTesterLobby({ state, onClose, onCreate, onOpen, onJoin, onChanged }: {
  state: TesterState;
  onClose: () => void;
  onCreate: (o: TestCreate) => void;
  onOpen: (code: string) => void;
  onJoin: (code: string) => void;
  onChanged: () => void;
}) {
  const t = useTranslations("kingdom");
  const [mode, setMode] = useState<"solo" | "coop">("solo");
  const [choice, setChoice] = useState<ScenarioChoice>({ chapter: 1 });
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const rooms = state.rooms ?? [];

  return (
    <div className={styles.overlay} onPointerDown={(e) => e.stopPropagation()}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={t("tester.title")}>
        <div className={styles.head}>
          <h2>{t("tester.title")}</h2>
          <button type="button" onClick={onClose} aria-label={t("close")}>
            <X size={16} aria-hidden />
          </button>
        </div>
        <div className={styles.body}>
          <p className={styles.label}>{t("tester.rooms", { n: rooms.length, max: state.limit ?? 0 })}</p>
          <ul className={styles.list}>
            {rooms.map((r) => (
              <li key={r.code}>
                <span>
                  <b>{r.name || r.code}</b> · {r.code} · {t(`mode.${r.mode}`)} · {t("tester.chapterN", { n: subLabel(r.chapter) })}
                </span>
                <button type="button" onClick={() => onOpen(r.code)}>{t("lobby.continue")}</button>
                <button type="button" aria-label={t("menu.delete")} onClick={() => (confirm === r.code ? void removeTestKingdom(r.code).then(onChanged) : setConfirm(r.code))}>
                  {confirm === r.code ? t("tester.sure") : <Trash2 size={14} aria-hidden />}
                </button>
              </li>
            ))}
          </ul>

          <p className={styles.label}>{t("tester.newRoom")}</p>
          <div className={styles.row}>
            {(["solo", "coop"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{t(`mode.${m}`)}</button>
            ))}
          </div>
          <TesterScenarioPicker last={state.last ?? 1} events={state.events ?? []} value={choice} onChange={setChoice} />
          <div className={styles.row}>
            <button type="button" disabled={rooms.length >= (state.limit ?? 0)} onClick={() => onCreate({ mode, name: "", ...choice })}>{t("tester.start")}</button>
          </div>

          <p className={styles.label}>{t("tester.joinHint")}</p>
          <div className={styles.row}>
            <input value={code} maxLength={6} autoCapitalize="characters" placeholder={t("lobby.codePlaceholder")} aria-label={t("lobby.codePlaceholder")} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button type="button" disabled={!parseKingdomCode(code)} onClick={() => onJoin(parseKingdomCode(code)!)}>{t("lobby.join")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
