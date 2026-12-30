import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, RotateCcw, X } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { LiveEffectsStage } from "@/components/LiveEffects/LiveEffectsStage";
import { DEFAULT_EFFECT, LIVE_EFFECTS, useIsVip, type ActiveEffect, type LiveEffectId } from "@/lib/liveEffects";
import { channelKeys, channelsFetch, type Channel, type ChannelDesign } from "@/lib/channels/api";
import { backdropOf, channelVars, DEFAULT_ACCENT, DEFAULT_DESIGN } from "@/lib/channels/design";
import { useChannelError } from "@/lib/channels/hooks";
import Uploader from "./Uploader";
import s from "./Channels.module.scss";

const TYPES = ["default", "image", "color", "gradient"] as const;
const START_COLORS = ["#1d2b64", "#f8cdda"];
const MAX_EFFECTS = 3;

/** Раздел «Оформление»: фон, карточки и акцент канала с предпросмотром. */
export default function DesignEditor({ channel, onClose }: { channel: Channel; onClose: () => void }) {
  const t = useTranslations("channels");
  const tFx = useTranslations("liveEffects");
  const vip = useIsVip();
  const errorText = useChannelError();
  const queryClient = useQueryClient();
  const [design, setDesign] = useState<ChannelDesign>(channel.design);
  const [accent, setAccent] = useState(channel.accent);
  const patch = (data: Partial<ChannelDesign>) => setDesign((prev) => ({ ...prev, ...data }));
  const setColor = (index: number, value: string) => patch({ colors: design.colors.map((c, i) => (i === index ? value : c)) });
  const setType = (background: ChannelDesign["background"]) => {
    const needed = background === "gradient" ? 2 : background === "color" ? 1 : 0;
    patch({ background, colors: design.colors.length >= needed ? design.colors : [...design.colors, ...START_COLORS].slice(0, needed) });
  };

  const effects = design.effects ?? [];
  const toggleEffect = (id: LiveEffectId) =>
    patch({
      effects: effects.some((e) => e.id === id)
        ? effects.filter((e) => e.id !== id)
        : [...effects, { id, intensity: DEFAULT_EFFECT.intensity, speed: DEFAULT_EFFECT.speed, opacity: DEFAULT_EFFECT.opacity }],
    });
  const tune = (id: LiveEffectId, data: Partial<ActiveEffect>) => patch({ effects: effects.map((e) => (e.id === id ? { ...e, ...data } : e)) });

  const save = useMutation({
    // ссылка на картинку только для предпросмотра: сервер хранит id файла
    mutationFn: () => channelsFetch(`/${channel.id}`, "PATCH", { accent, design: { ...design, imageUrl: undefined } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: channelKeys.all });
      onClose();
    },
  });

  const slider = (label: string, value: number, min: number, max: number, unit: string, onChange: (v: number) => void) => (
    <label key={label} className={s.field}>
      <span>
        {label}: {value}
        {unit}
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
  const colorCount = design.background === "color" ? 1 : design.background === "gradient" ? design.colors.length : 0;

  return (
    <Sheet
      open
      fullscreenOnMobile
      title={t("design")}
      onClose={onClose}
      footer={
        <button type="button" className={s.primary} disabled={save.isPending} onClick={() => save.mutate()}>
          {t("save")}
        </button>
      }
    >
      <div className={s.form} style={channelVars(accent, design)}>
        <div className={s.preview} style={backdropOf(design)} aria-label={t("preview")}>
          {vip && effects.length ? <LiveEffectsStage effects={effects} scope="screen" className={s.previewEffects} /> : null}
          <div className={s.previewCard}>
            <strong>{channel.title}</strong>
            <small>{t("previewText")}</small>
            <span className={s.primary}>{t("subscribe")}</span>
          </div>
        </div>

        <label className={s.field}>
          <span>{t("background")}</span>
          <select className={s.input} value={design.background} onChange={(e) => setType(e.target.value as ChannelDesign["background"])}>
            {TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`backgrounds.${type}`)}
              </option>
            ))}
          </select>
        </label>

        {colorCount ? (
          <div className={s.swatches}>
            {design.colors.slice(0, colorCount).map((color, index) => (
              <input key={index} type="color" className={s.colorInput} value={color} onChange={(e) => setColor(index, e.target.value)} aria-label={t("color")} />
            ))}
            {design.background === "gradient" && design.colors.length < 3 ? (
              <button type="button" className={s.iconButton} onClick={() => patch({ colors: [...design.colors, "#4facfe"] })} aria-label={t("addColor")}>
                <Plus size={16} aria-hidden />
              </button>
            ) : null}
            {design.background === "gradient" && design.colors.length > 2 ? (
              <button type="button" className={s.iconButton} onClick={() => patch({ colors: design.colors.slice(0, 2) })} aria-label={t("remove")}>
                <X size={16} aria-hidden />
              </button>
            ) : null}
          </div>
        ) : null}
        {design.background === "gradient" ? slider(t("angle"), design.angle, 0, 360, "°", (angle) => patch({ angle })) : null}
        {design.background === "image" ? (
          <>
            <Uploader
              channel={channel.id}
              kind="cover"
              label={t("backgroundImage")}
              preview={design.imageUrl?.startsWith("blob:") ? design.imageUrl : undefined}
              onDone={(u, _f, localUrl) => patch({ imageAssetId: u.assetId, imageUrl: localUrl })}
              onClear={() => patch({ imageAssetId: null, imageUrl: null })}
            />
            {slider(t("dim"), design.dim, 0, 80, "%", (dim) => patch({ dim }))}
          </>
        ) : null}
        {slider(t("cardOpacity"), design.cardOpacity, 40, 100, "%", (cardOpacity) => patch({ cardOpacity }))}

        <div className={s.field}>
          <span>{t("liveEffects")}</span>
          <p className={s.hint}>{t(vip ? "liveEffectsHint" : "liveEffectsVip")}</p>
          <div className={s.effectList}>
            {LIVE_EFFECTS.map((id) => {
              const on = effects.some((e) => e.id === id);
              return (
                // без VIP эффект можно только выключить
                <button key={id} type="button" className={s.chip} aria-pressed={on} disabled={!on && (!vip || effects.length >= MAX_EFFECTS)} onClick={() => toggleEffect(id)}>
                  {tFx(`items.${id}`)}
                </button>
              );
            })}
          </div>
        </div>
        {vip
          ? effects.map((e) => (
              <fieldset key={e.id} className={s.cardEdit}>
                <strong>{tFx(`items.${e.id}`)}</strong>
                {slider(tFx("intensity"), e.intensity, 20, 100, "%", (intensity) => tune(e.id, { intensity }))}
                {slider(tFx("speed"), e.speed, 50, 200, "%", (speed) => tune(e.id, { speed }))}
                {slider(tFx("opacity"), e.opacity, 20, 100, "%", (opacity) => tune(e.id, { opacity }))}
              </fieldset>
            ))
          : null}

        <div className={s.field}>
          <span>{t("accent")}</span>
          <div className={s.swatches}>
            <input type="color" className={s.colorInput} value={accent} onChange={(e) => setAccent(e.target.value)} aria-label={t("accent")} />
            {design.accent2 ? <input type="color" className={s.colorInput} value={design.accent2} onChange={(e) => patch({ accent2: e.target.value })} aria-label={t("accent")} /> : null}
          </div>
        </div>
        <label className={s.check}>
          <input type="checkbox" checked={design.accent2 !== null} onChange={(e) => patch({ accent2: e.target.checked ? "#4facfe" : null })} />
          <span>{t("accentGradient")}</span>
        </label>
        <button
          type="button"
          className={s.secondary}
          onClick={() => {
            setDesign(DEFAULT_DESIGN);
            setAccent(DEFAULT_ACCENT);
          }}
        >
          <RotateCcw size={16} aria-hidden /> {t("resetDesign")}
        </button>
        {save.isError ? <p className={s.error} role="alert">{errorText(save.error)}</p> : null}
      </div>
    </Sheet>
  );
}
