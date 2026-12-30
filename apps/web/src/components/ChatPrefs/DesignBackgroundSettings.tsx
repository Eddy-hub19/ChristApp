"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Image as ImageIcon, Sparkles } from "lucide-react";
import LiveEffectsSettings from "@/components/LiveEffects/LiveEffectsSettings";
import { EmeraldIcon } from "@/components/icons/game";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { BackgroundsError } from "@/lib/backgrounds";
import { canUseBackground } from "@/lib/backgroundAccess";
import { useBackgroundsState, useBuyBackground } from "@/lib/queries/backgroundsQueries";
import {
  BG_BLUR_DEFAULT,
  BG_BLUR_MAX,
  BG_BLUR_MIN,
  BG_BRIGHTNESS_DEFAULT,
  BG_BRIGHTNESS_MAX,
  BG_BRIGHTNESS_MIN,
  DEFAULT_DESIGN_BACKGROUND,
  getBgBlur,
  getBgBrightness,
  setBgBlur,
  setBgBrightness,
  DESIGN_BACKGROUNDS,
  GRADIENT_BACKGROUNDS,
  LIVE_BACKGROUNDS,
  SCENE_BACKGROUNDS,
  getDesignBackground,
  setDesignBackground,
  type DesignBackgroundId,
} from "@/lib/designBackground";
import { useAdminAccess } from "@/lib/queries/adminAccess";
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

/** Экран выбора фона приложения: сетка карточек с превью; ниже «Специальные фоны» за смарагды (у админа бесплатно). */
/** «Специальные фоны» временно скрыты из выбора (вернуть - поставить true). Уже выбранный фон продолжает работать. */
const SHOW_SCENE_BACKGROUNDS = false;

export default function DesignBackgroundSettings({ onClose }: { onClose: () => void; username?: string | null }) {
  const t = useTranslations("designBackground");
  const tBg = useTranslations("chatBackground");
  const tFx = useTranslations("liveEffects");
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [current, choose] = useDesignBackground();
  const { data: bg } = useBackgroundsState();
  const buy = useBuyBackground();
  const superAdmin = useAdminAccess().role === "super_admin";
  const admin = bg?.admin ?? superAdmin;
  const owned = bg?.owned ?? [];
  const [pending, setPending] = useState<DesignBackgroundId | null>(null);
  /* Градиенты продаются за рубины, иллюстрированные - за смарагды. */
  const byRubies = (id: DesignBackgroundId | null) => (GRADIENT_BACKGROUNDS as readonly string[]).includes(id ?? "");
  const priceOf = (id: DesignBackgroundId | null) => (byRubies(id) ? (bg?.rubyPrice ?? 200) : (bg?.price ?? 10));
  const price = priceOf(pending);
  const balance = (byRubies(pending) ? bg?.rubies : bg?.emeralds) ?? 0;
  const CurrencyIcon = byRubies(pending) ? RubyIcon : EmeraldIcon;
  const notEnoughKey = byRubies(pending) ? "notEnoughRubies" : "notEnough";
  const [buyError, setBuyError] = useState<string | null>(null);
  const [brightness, setBrightness] = useState(BG_BRIGHTNESS_DEFAULT);
  useEffect(() => setBrightness(getBgBrightness()), []);
  const changeBrightness = (v: number) => {
    setBrightness(v);
    setBgBrightness(v);
  };
  const [blur, setBlur] = useState(BG_BLUR_DEFAULT);
  useEffect(() => setBlur(getBgBlur()), []);
  const changeBlur = (v: number) => {
    setBlur(v);
    setBgBlur(v);
  };
  const notEnough = Boolean(bg) && balance < price;
  const closeConfirm = () => {
    if (buy.isPending) return;
    setPending(null);
    setBuyError(null);
  };
  const confirmBuy = async () => {
    if (!pending || buy.isPending) return;
    setBuyError(null);
    try {
      await buy.mutateAsync(pending);
      choose(pending);
      setPending(null);
    } catch (error) {
      const code = error instanceof BackgroundsError ? error.code : null;
      if (code === "already_owned") {
        choose(pending);
        setPending(null);
      } else {
        setBuyError(code === "not_enough" ? t(notEnoughKey, { missing: price - balance > 0 ? price - balance : price }) : t("buyFailed"));
      }
    }
  };
  /** Специальные фоны: куплен или админ - включается как обычный, иначе на карточке цена, нажатие открывает покупку. */
  const card = (id: DesignBackgroundId) => {
    const locked = !canUseBackground(id, owned, admin);
    return (
      <button
        key={id}
        type="button"
        role="radio"
        aria-checked={current === id}
        className={`${styles.card} ${current === id ? styles.cardActive : ""} ${locked ? styles.cardLocked : ""}`}
        onClick={() => (locked ? (setBuyError(null), setPending(id)) : choose(id))}
      >
        <span className={styles.preview} data-design-thumb={id} aria-hidden>
          {locked ? (
            <span className={`${styles.price} ${byRubies(id) ? styles.priceRuby : ""}`}>
              {byRubies(id) ? <RubyIcon size={13} /> : <EmeraldIcon size={13} />}
              {priceOf(id)}
            </span>
          ) : null}
        </span>
        <span className={styles.name}>{t(`items.${id}`)}</span>
      </button>
    );
  };
  return (
    <PrefsScreen title={t("title")} backLabel={tBg("back")} onClose={effectsOpen ? () => {} : onClose} appBackground>
      <p className={styles.hint}>{t("hint")}</p>
      <button type="button" className={`${base.row} ${styles.effectsRow}`} onClick={() => setEffectsOpen(true)} aria-haspopup="dialog">
        <span className={base.rowIcon} aria-hidden>
          <Sparkles size={22} strokeWidth={1.8} />
        </span>
        <span className={base.rowTitle}>{tFx("title")}</span>
        <RowChevron />
      </button>
      {effectsOpen ? <LiveEffectsSettings onClose={() => setEffectsOpen(false)} /> : null}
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
      <div className={styles.brightness}>
        <div className={styles.brightnessHead}>
          <label htmlFor="design-bg-blur">{t("blur")}</label>
          <span className={styles.brightnessValue}>{blur}</span>
          {blur !== BG_BLUR_DEFAULT ? (
            <button type="button" className={styles.brightnessReset} onClick={() => changeBlur(BG_BLUR_DEFAULT)}>
              {t("brightnessReset")}
            </button>
          ) : null}
        </div>
        <input
          id="design-bg-blur"
          type="range"
          className={styles.slider}
          min={BG_BLUR_MIN}
          max={BG_BLUR_MAX}
          step={2}
          value={blur}
          onChange={(e) => changeBlur(Number(e.target.value))}
        />
      </div>
      <div className={styles.grid} role="radiogroup" aria-label={t("title")}>
        {DESIGN_BACKGROUNDS.map((id) => card(id))}
      </div>
      <h3 className={styles.sectionTitle}>{t("liveTitle")}</h3>
      <div className={styles.grid} role="radiogroup" aria-label={t("liveTitle")}>
        {LIVE_BACKGROUNDS.map((id) => card(id))}
      </div>
      {SHOW_SCENE_BACKGROUNDS ? (
        <>
          <h3 className={styles.sectionTitle}>{t("scenesTitle")}</h3>
          <div className={styles.grid} role="radiogroup" aria-label={t("scenesTitle")}>
            {SCENE_BACKGROUNDS.map((id) => card(id))}
          </div>
        </>
      ) : null}
      {pending ? (
        <div className={styles.confirmWrap} onClick={closeConfirm}>
          <div className={styles.confirm} role="dialog" aria-modal="true" aria-label={t("buyTitle")} onClick={(e) => e.stopPropagation()}>
            <span className={styles.confirmThumb} data-design-thumb={pending} aria-hidden />
            <h3 className={styles.confirmTitle}>{t("buyTitle")}</h3>
            <p className={styles.confirmText}>{t(byRubies(pending) ? "buyTextRubies" : "buyText", { name: t(`items.${pending}`), price })}</p>
            <p className={styles.confirmBalance}>
              <CurrencyIcon size={16} /> {t("balance", { count: balance })}
            </p>
            {notEnough || buyError ? <p className={styles.confirmError}>{buyError ?? t(notEnoughKey, { missing: price - balance })}</p> : null}
            <div className={styles.confirmActions}>
              <button type="button" className={styles.confirmCancel} onClick={closeConfirm} disabled={buy.isPending}>
                {t("cancel")}
              </button>
              <button type="button" className={styles.confirmBuy} onClick={() => void confirmBuy()} disabled={buy.isPending || notEnough || !bg}>
                {buy.isPending ? t("buying") : t("buy")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </PrefsScreen>
  );
}
