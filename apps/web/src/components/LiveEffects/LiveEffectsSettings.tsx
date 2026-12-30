"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Crown, Eye } from "lucide-react";
import PrefsScreen from "@/components/ChatPrefs/PrefsScreen";
import CurrencyShop from "@/components/CurrencyShop/CurrencyShop";
import {
  activeEffects,
  disableAllEffects,
  holdGlobalStage,
  LIVE_EFFECTS,
  updateEffect,
  useIsVip,
  useLiveEffects,
  type EffectSettings,
  type LiveEffectId,
} from "@/lib/liveEffects";
import { renderStill } from "./engine";
import { LiveEffectsStage } from "./LiveEffectsStage";
import styles from "./LiveEffectsSettings.module.scss";

const PREVIEW_MS = 10_000;

const SLIDERS = [
  { key: "intensity", min: 20, max: 100 },
  { key: "speed", min: 50, max: 200 },
  { key: "opacity", min: 20, max: 100 },
] as const;

function Thumb({ id }: { id: LiveEffectId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) renderStill(ref.current, id);
  }, [id]);
  return <canvas ref={ref} className={styles.thumbCanvas} aria-hidden />;
}

export default function LiveEffectsSettings({ onClose }: { onClose: () => void }) {
  const t = useTranslations("liveEffects");
  const tBg = useTranslations("chatBackground");
  const vip = useIsVip();
  const state = useLiveEffects();
  const [preview, setPreview] = useState<LiveEffectId | null>(null);
  const [offer, setOffer] = useState(false);

  useEffect(() => holdGlobalStage(), []);
  useEffect(() => {
    if (!preview) return;
    const timer = window.setTimeout(() => setPreview(null), PREVIEW_MS);
    return () => window.clearTimeout(timer);
  }, [preview]);

  const stage = vip ? activeEffects(state) : [];
  if (preview && !stage.some((e) => e.id === preview)) {
    const { intensity, speed, opacity } = state[preview];
    stage.push({ id: preview, intensity, speed, opacity });
  }
  const anyOn = LIVE_EFFECTS.some((id) => state[id].on);

  const toggle = (id: LiveEffectId) => {
    if (vip) updateEffect(id, { on: !state[id].on });
    else setOffer(true);
  };

  return (
    <PrefsScreen title={t("title")} backLabel={tBg("back")} onClose={offer ? () => {} : onClose} appBackground>
      <LiveEffectsStage effects={stage} scope="screen" />
      <p className={styles.hint}>{t(vip ? "hint" : "hintFree")}</p>
      <p className={styles.reduced}>{t("reducedMotion")}</p>
      {vip ? (
        <button type="button" className={styles.disableAll} onClick={disableAllEffects} disabled={!anyOn}>
          {t("disableAll")}
        </button>
      ) : null}
      <ul className={styles.list}>
        {LIVE_EFFECTS.map((id) => {
          const s: EffectSettings = state[id];
          const on = vip && s.on;
          const name = t(`items.${id}`);
          return (
            <li key={id} className={`${styles.card} ${on ? styles.cardOn : ""}`}>
              <div className={styles.row}>
                <button type="button" className={styles.thumb} data-fx={id} onClick={() => setPreview(id)} aria-label={t("previewOf", { name })}>
                  <Thumb id={id} />
                  <Eye className={styles.eye} size={14} aria-hidden />
                </button>
                <span className={styles.info}>
                  <span className={styles.name}>{name}</span>
                  {!vip ? (
                    <span className={styles.badge}>
                      <Crown size={11} aria-hidden /> VIP
                    </span>
                  ) : null}
                  {preview === id ? <span className={styles.previewing}>{t("previewing")}</span> : null}
                </span>
                <button type="button" role="switch" aria-checked={on} aria-label={name} className={styles.switch} onClick={() => toggle(id)}>
                  <span />
                </button>
              </div>
              {on ? (
                <div className={styles.sliders}>
                  {SLIDERS.map(({ key, min, max }) => (
                    <label key={key} className={styles.slider}>
                      <span>{t(key)}</span>
                      <input type="range" min={min} max={max} step={5} value={s[key]} onChange={(e) => updateEffect(id, { [key]: Number(e.target.value) })} />
                      <output>{s[key]}%</output>
                    </label>
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {offer ? <CurrencyShop initialTab="bonuses" onClose={() => setOffer(false)} /> : null}
    </PrefsScreen>
  );
}
