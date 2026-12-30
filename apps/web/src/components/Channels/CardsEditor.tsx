import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { channelKeys, channelsFetch, mediaUrl, type Channel, type ChannelCard, type ChannelPost } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import Uploader from "./Uploader";
import s from "./Channels.module.scss";

const MAX_CARDS = 12;
const EMPTY: ChannelCard = { title: "", description: "", text: "", postId: null, imageUrl: null, audioUrl: null, audioTitle: "", imageAssetId: null, audioAssetId: null, wide: false };

/** Карточки верхнего слайдера: добавить, изменить, переставить, удалить, выключить слайдер целиком. */
export default function CardsEditor({ channel, posts, onClose }: { channel: Channel; posts: ChannelPost[]; onClose: () => void }) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const queryClient = useQueryClient();
  const [cards, setCards] = useState(() => channel.cards.map((c, i) => ({ ...c, key: c.id ?? String(i) })));
  const [enabled, setEnabled] = useState(channel.sliderEnabled);
  const [size, setSize] = useState(channel.sliderSize);
  const [auto, setAuto] = useState(channel.sliderAuto);

  const patch = (key: string, data: Partial<ChannelCard>) => setCards((prev) => prev.map((c) => (c.key === key ? { ...c, ...data } : c)));
  const move = (index: number, step: 1 | -1) =>
    setCards((prev) => {
      const next = [...prev];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });

  const save = useMutation({
    mutationFn: async () => {
      await channelsFetch(`/${channel.id}/cards`, "PUT", {
        cards: cards.map(({ title, description, text, postId, imageAssetId, audioAssetId, audioTitle, wide }) => ({ title, description, text, postId, imageAssetId, audioAssetId, audioTitle, wide })),
      });
      await channelsFetch(`/${channel.id}`, "PATCH", { sliderEnabled: enabled, sliderSize: size, sliderAuto: auto });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: channelKeys.all });
      onClose();
    },
  });

  return (
    <Sheet
      open
      fullscreenOnMobile
      title={t("slider")}
      onClose={onClose}
      footer={
        <button type="button" className={s.primary} disabled={save.isPending} onClick={() => save.mutate()}>
          {t("save")}
        </button>
      }
    >
      <div className={s.form}>
        <label className={s.check}>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          <span>{t("sliderEnabled")}</span>
        </label>
        <label className={s.check}>
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
          <span>{t("sliderAuto")}</span>
        </label>
        <label className={s.field}>
          <span>{t("sliderSize")}</span>
          <select className={s.input} value={size} onChange={(e) => setSize(e.target.value as typeof size)}>
            <option value="small">{t("sizes.small")}</option>
            <option value="medium">{t("sizes.medium")}</option>
            <option value="large">{t("sizes.large")}</option>
          </select>
        </label>
        {cards.map((card, index) => (
          <fieldset key={card.key} className={s.cardEdit}>
            <div className={s.cardEditTools}>
              <strong>{t("card", { n: index + 1 })}</strong>
              <button type="button" className={s.iconButton} disabled={index === 0} onClick={() => move(index, -1)} aria-label={t("moveUp")}>
                <ArrowUp size={16} aria-hidden />
              </button>
              <button type="button" className={s.iconButton} disabled={index === cards.length - 1} onClick={() => move(index, 1)} aria-label={t("moveDown")}>
                <ArrowDown size={16} aria-hidden />
              </button>
              <button type="button" className={s.iconButton} onClick={() => setCards((prev) => prev.filter((c) => c.key !== card.key))} aria-label={t("remove")}>
                <Trash2 size={16} aria-hidden />
              </button>
            </div>
            <label className={s.check}>
              <input type="checkbox" checked={card.wide} onChange={(e) => patch(card.key, { wide: e.target.checked })} />
              <span>{t("wideCard")}</span>
            </label>
            <input className={s.input} placeholder={t("cardTitle")} maxLength={120} value={card.title} onChange={(e) => patch(card.key, { title: e.target.value })} />
            <input className={s.input} placeholder={t("description")} maxLength={300} value={card.description} onChange={(e) => patch(card.key, { description: e.target.value })} />
            <textarea className={s.input} placeholder={t("text")} rows={2} maxLength={2000} value={card.text} onChange={(e) => patch(card.key, { text: e.target.value })} />
            <select className={s.input} value={card.postId ?? ""} onChange={(e) => patch(card.key, { postId: e.target.value || null })} aria-label={t("linkPost")}>
              <option value="">{t("noLink")}</option>
              {posts.map((p) => (
                <option key={p.id} value={p.id}>
                  {(p.text || p.attachments[0]?.title || new Date(p.createdAt).toLocaleDateString()).slice(0, 50)}
                </option>
              ))}
            </select>
            <Uploader
              channel={channel.id}
              kind="image"
              purpose={channel.isPublic ? "decor" : undefined}
              label={t("image")}
              preview={card.imageUrl?.startsWith("blob:") ? card.imageUrl : mediaUrl(card.imageUrl)}
              onDone={(u, _f, localUrl) => patch(card.key, { imageAssetId: u.assetId, imageUrl: localUrl })}
              onClear={() => patch(card.key, { imageAssetId: null, imageUrl: null })}
            />
            <Uploader
              channel={channel.id}
              kind="audio"
              purpose={channel.isPublic ? "decor" : undefined}
              label={card.audioAssetId ? t("audioAdded") : t("audio")}
              onDone={(u, file) => patch(card.key, { audioAssetId: u.assetId, audioTitle: card.audioTitle || file.name.replace(/\.[^.]+$/, "") })}
            />
            {card.audioAssetId ? (
              <div className={s.cardEditTools}>
                <input className={s.input} maxLength={160} value={card.audioTitle} onChange={(e) => patch(card.key, { audioTitle: e.target.value })} aria-label={t("trackTitle")} />
                <button type="button" className={s.iconButton} onClick={() => patch(card.key, { audioAssetId: null, audioUrl: null })} aria-label={t("remove")}>
                  <Trash2 size={16} aria-hidden />
                </button>
              </div>
            ) : null}
          </fieldset>
        ))}
        <button type="button" className={s.secondary} disabled={cards.length >= MAX_CARDS} onClick={() => setCards((prev) => [...prev, { ...EMPTY, key: crypto.randomUUID() }])}>
          <Plus size={16} aria-hidden /> {t("addCard")}
        </button>
        {save.isError ? <p className={s.error} role="alert">{errorText(save.error)}</p> : null}
      </div>
    </Sheet>
  );
}
