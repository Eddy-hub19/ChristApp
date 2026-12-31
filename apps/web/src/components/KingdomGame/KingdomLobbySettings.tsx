"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { FlaskConical } from "lucide-react";
import KingdomVolume, { Slider } from "./KingdomVolume";
import ControlsGuide from "./controls/ControlsGuide";
import ControlsSettings, { HintsSwitch } from "./controls/ControlsSettings";
import { useHintDevice } from "./controls/useControls";
import PadSettings from "./gamepad/PadSettings";
import { fetchKingdomShop } from "./kingdomApi";
import type { GraphicsMode } from "./kingdomGraphics";
import { hushParrot } from "./kingdomParrotVoice";
import type { SoundSettings, VoiceSettings } from "./kingdomSound";
import s from "./KingdomSettings.module.scss";

export type SettingsTab = "sound" | "game" | "control" | "test";
type Tab = SettingsTab;

interface Props {
  mix: SoundSettings;
  onMix: (change: Partial<SoundSettings>) => void;
  voice: VoiceSettings;
  onVoice: (change: Partial<VoiceSettings>) => void;
  graphics: GraphicsMode;
  onGraphics: (mode: GraphicsMode) => void;
  snowfall: boolean;
  onSnowfall: (on: boolean) => void;
  aurora: boolean;
  onAurora: (on: boolean) => void;
  hudLabels: boolean;
  onHudLabels: (on: boolean) => void;
  hudHidden: boolean;
  onHudHidden: (on: boolean) => void;
  /** Всплывающие сообщения напарника. */
  chatNotes: boolean;
  onChatNotes: (on: boolean) => void;
  hints: boolean;
  hintsLabel: string;
  onHints: (on: boolean) => void;
  /** Права тестировщика с сервера: без них вкладки «Тест» нет. */
  canTest: boolean;
  tester: boolean;
  onTester: (on: boolean) => void;
  onTestLobby: () => void;
  onBugs: () => void;
  bugUnread: number;
  initialTab?: Tab;
}

function Switch({ label, on, disabled, onClick }: { label: string; on: boolean; disabled?: boolean; onClick: () => void }) {
  const t = useTranslations("kingdom");
  return (
    <button type="button" className={s.row} role="switch" aria-checked={on} disabled={disabled} onClick={onClick}>
      <span>{label}</span>
      <b>{on ? t("sound.on3") : t("sound.off3")}</b>
    </button>
  );
}

export default function KingdomLobbySettings(p: Props) {
  const t = useTranslations("kingdom");
  const [tab, setTab] = useState<Tab>(p.initialTab ?? "sound");
  const [parrot, setParrot] = useState(false);
  const device = useHintDevice();
  const active: Tab = tab === "test" && !p.canTest ? "sound" : tab;
  // голос попугая показываем только его владельцу
  useEffect(() => {
    let live = true;
    void fetchKingdomShop()
      .then((shop) => live && setParrot(!!shop?.parrotOwned))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const muted = p.mix.muted;
  return (
    <div className={s.lobby}>
      <div className={s.tabs} role="tablist">
        {(p.canTest ? (["sound", "game", "control", "test"] as const) : (["sound", "game", "control"] as const)).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={active === k} onClick={() => setTab(k)}>
            {t(`settingsTabs.${k}`)}
            {k === "test" && p.bugUnread > 0 ? <i>{Math.min(9, p.bugUnread)}</i> : null}
          </button>
        ))}
      </div>
      {active === "sound" ? (
        <>
          <KingdomVolume mix={p.mix} onChange={p.onMix} />
          <Switch label={t("sound.spatial")} on={p.mix.spatial} disabled={muted} onClick={() => p.onMix({ spatial: !p.mix.spatial })} />
          {parrot ? (
            <Switch label={t("parrot.voiceSetting")} on={p.mix.parrot} disabled={muted} onClick={() => { hushParrot(); p.onMix({ parrot: !p.mix.parrot }); }} />
          ) : null}
          <Switch label={t("sound.chat")} on={p.mix.chat} disabled={muted} onClick={() => p.onMix({ chat: !p.mix.chat })} />
          <Switch label={t("sound.muteAll")} on={muted} onClick={() => p.onMix({ muted: !muted })} />
          <Slider label={t("voice.settings.volume")} value={p.voice.volume} onChange={(volume) => p.onVoice({ volume })} />
        </>
      ) : null}
      {active === "game" ? (
        <>
          <label className={s.field}>
            <span>{t("graphics.title")}</span>
            <select value={p.graphics} onChange={(e) => p.onGraphics(e.target.value as GraphicsMode)}>
              {(["auto", "high", "balanced", "saver"] as const).map((mode) => (
                <option key={mode} value={mode}>
                  {t(`graphics.${mode}`)}
                </option>
              ))}
            </select>
          </label>
          <Switch label={t("graphics.snowfall")} on={p.snowfall} onClick={() => p.onSnowfall(!p.snowfall)} />
          <Switch label={t("graphics.aurora")} on={p.aurora} onClick={() => p.onAurora(!p.aurora)} />
          <Switch label={t("hud.labels")} on={p.hudLabels} onClick={() => p.onHudLabels(!p.hudLabels)} />
          <Switch label={t("hud.hideAll")} on={p.hudHidden} onClick={() => p.onHudHidden(!p.hudHidden)} />
          {p.hudHidden ? <small>{t("hud.hideAllNote")}</small> : null}
          <Switch label={p.hintsLabel} on={p.hints} onClick={() => p.onHints(!p.hints)} />
          <Switch label={t("chat.notes")} on={p.chatNotes} onClick={() => p.onChatNotes(!p.chatNotes)} />
        </>
      ) : null}
      {active === "control" ? (
        device === "keys" ? (
          <ControlsSettings />
        ) : device === "pad" ? (
          <div data-kg-keep-mode style={{ display: "contents" }}>
            <HintsSwitch pad />
            <PadSettings />
          </div>
        ) : (
          // своих настроек у сенсорного управления нет: показываем, как им играть
          <ControlsGuide />
        )
      ) : null}
      {active === "test" ? (
        <>
          <Switch label={t("bugs.tester")} on={p.tester} onClick={() => p.onTester(!p.tester)} />
          <button type="button" className={s.row} onClick={p.onTestLobby}>
            <span>{t("tester.title")}</span>
            <FlaskConical size={15} aria-hidden />
          </button>
          <button type="button" className={s.row} onClick={p.onBugs}>
            <span>{t("bugs.mine")}</span>
            {p.bugUnread > 0 ? <i>{Math.min(9, p.bugUnread)}</i> : null}
          </button>
        </>
      ) : null}
    </div>
  );
}
