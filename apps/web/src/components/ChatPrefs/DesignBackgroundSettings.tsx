"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Image as ImageIcon } from "lucide-react";
import {
  BG_BRIGHTNESS_DEFAULT,
  BG_BRIGHTNESS_MAX,
  BG_BRIGHTNESS_MIN,
  DEFAULT_DESIGN_BACKGROUND,
  getBgBrightness,
  setBgBrightness,
  DESIGN_BACKGROUNDS,
  SCENE_BACKGROUNDS,
  getDesignBackground,
  setDesignBackground,
  type DesignBackgroundId,
} from "@/lib/designBackground";
import { canSeeAdminPanelNav } from "@/lib/adminDashboardNav";
import PrefsScreen, { RowChevron } from "./PrefsScreen";
import base from "@/components/BubbleStyleSettings/BubbleStyleSettings.module.scss";
import styles from "./DesignBackgroundSettings.module.scss";

/** Текущий выбор (читаем с <html> после монтирования: на сервере его нет). */
function useDesignBackground() {
  const [id, setId] = useState<DesignBackgroundId>(DEFAULT_DESIGN_BACKGROUND);
  useEffect(() => setId(getDesignBackground()), []);
  const choose = (next: DesignBackgroundId) => {
    setDesignBackground(next);
    setId(next);
  };
  return [id, choose] as const;
}

/** Строка «Фон приложения» в «Налаштування». Видна только в новом дизайне (стили: styles/designV2.scss). */
export function DesignBackgroundRow({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("designBackground");
  const [id] = useDesignBackground();
  return (
    <button type="button" className={base.row} data-v2-only onClick={onOpen} aria-haspopup="dialog">
      <span className={base.rowIcon} aria-hidden>
        <ImageIcon size={22} strokeWidth={1.8} />
      </span>
      <span className={base.rowTitle}>{t("title")}</span>
      <span className={base.current}>
        <span className={base.currentName}>{t(`items.${id}`)}</span>
        <span className={styles.thumb} data-design-thumb={id} aria-hidden />
      </span>
      <RowChevron />
    </button>
  );
}

/** Экран выбора фона приложения: сетка карточек с превью; ниже «Специальные фоны» (скоро, пока только админу). */
export default function DesignBackgroundSettings({ onClose, username }: { onClose: () => void; username?: string | null }) {
  const t = useTranslations("designBackground");
  const tBg = useTranslations("chatBackground");
  const [current, choose] = useDesignBackground();
  const isAdmin = canSeeAdminPanelNav(username);
  const [brightness, setBrightness] = useState(BG_BRIGHTNESS_DEFAULT);
  useEffect(() => setBrightness(getBgBrightness()), []);
  const changeBrightness = (v: number) => {
    setBrightness(v);
    setBgBrightness(v);
  };
  /** Иллюстрированные фоны («Скоро»): включать их может только админ, остальным карточка заблокирована. */
  const card = (id: DesignBackgroundId, soon = false) => {
    const locked = soon && !isAdmin;
    return (
      <button
        key={id}
        type="button"
        role="radio"
        aria-checked={current === id}
        aria-disabled={locked}
        disabled={locked}
        className={`${styles.card} ${current === id ? styles.cardActive : ""} ${locked ? styles.cardLocked : ""}`}
        onClick={() => choose(id)}
      >
        <span className={styles.preview} data-design-thumb={id} aria-hidden>
          {soon ? <span className={styles.soon}>{t("soon")}</span> : null}
        </span>
        <span className={styles.name}>{t(`items.${id}`)}</span>
      </button>
    );
  };
  return (
    <PrefsScreen title={t("title")} backLabel={tBg("back")} onClose={onClose} appBackground>
      <p className={styles.hint}>{t("hint")}</p>
      <div className={styles.brightness}>
        <div className={styles.brightnessHead}>
          <label htmlFor="design-bg-brightness">{t("brightness")}</label>
          <span className={styles.brightnessValue}>{brightness}%</span>
          {brightness !== BG_BRIGHTNESS_DEFAULT ? (
            <button type="button" className={styles.brightnessReset} onClick={() => changeBrightness(BG_BRIGHTNESS_DEFAULT)}>
              {t("brightnessReset")}
            </button>
          ) : null}
        </div>
        <input
          id="design-bg-brightness"
          type="range"
          className={styles.slider}
          min={BG_BRIGHTNESS_MIN}
          max={BG_BRIGHTNESS_MAX}
          step={5}
          value={brightness}
          onChange={(e) => changeBrightness(Number(e.target.value))}
        />
      </div>
      <div className={styles.grid} role="radiogroup" aria-label={t("title")}>
        {DESIGN_BACKGROUNDS.map((id) => card(id))}
      </div>
      <h3 className={styles.sectionTitle}>{t("scenesTitle")}</h3>
      <div className={styles.grid} role="radiogroup" aria-label={t("scenesTitle")}>
        {SCENE_BACKGROUNDS.map((id) => card(id, true))}
      </div>
    </PrefsScreen>
  );
}
