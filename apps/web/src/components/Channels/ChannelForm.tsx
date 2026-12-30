import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Sheet from "@/components/Cinema/Sheet";
import { channelKeys, channelsFetch, mediaUrl, type Channel } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import Uploader from "./Uploader";
import ChannelRules from "./ChannelRules";
import s from "./Channels.module.scss";

const ACCENTS = ["#8b6cf0", "#4f8fe0", "#3aa6a0", "#5caf5c", "#e2a53a", "#e0655a", "#d06aa8", "#8a7a66"];

/** Создание канала и настройки оформления. Картинки добавляются после создания: им нужен сам канал. */
export default function ChannelForm({ channel, onClose, onSaved }: { channel?: Channel; onClose: () => void; onSaved: (username: string) => void }) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(channel?.title ?? "");
  const [username, setUsername] = useState(channel?.username ?? "");
  const [description, setDescription] = useState(channel?.description ?? "");
  const [accent, setAccent] = useState(channel?.accent ?? ACCENTS[0]);
  const [isPublic, setPublic] = useState(channel?.isPublic ?? true);
  const [commentsEnabled, setComments] = useState(channel?.commentsEnabled ?? true);
  const [images, setImages] = useState<{ avatar?: string | null; cover?: string | null }>({});
  const [previews, setPreviews] = useState({ avatar: mediaUrl(channel?.avatarUrl), cover: mediaUrl(channel?.coverUrl) });

  const save = useMutation({
    mutationFn: () => {
      const body = {
        title,
        username,
        description,
        ...(channel ? { commentsEnabled } : { accent }),
        isPublic,
        ...(images.avatar !== undefined ? { avatarAssetId: images.avatar } : {}),
        ...(images.cover !== undefined ? { coverAssetId: images.cover } : {}),
      };
      return channelsFetch<{ username: string }>(channel ? `/${channel.id}` : "", channel ? "PATCH" : "POST", body);
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: channelKeys.all });
      onSaved(result.username);
    },
  });

  return (
    <Sheet
      open
      fullscreenOnMobile
      title={channel ? t("settings") : t("create")}
      onClose={onClose}
      footer={
        <button type="button" className={s.primary} disabled={!title.trim() || username.length < 4 || save.isPending} onClick={() => save.mutate()}>
          {channel ? t("save") : t("create")}
        </button>
      }
    >
      <div className={s.form}>
        <label className={s.field}>
          <span>{t("name")}</span>
          <input className={s.input} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className={s.field}>
          <span>{t("username")}</span>
          <input className={s.input} value={username} maxLength={32} autoCapitalize="none" onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} />
          <small>{t("usernameHint")}</small>
        </label>
        <label className={s.field}>
          <span>{t("description")}</span>
          <textarea className={s.input} rows={3} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {channel ? (
          <label className={s.check}>
            <input type="checkbox" checked={commentsEnabled} onChange={(e) => setComments(e.target.checked)} />
            <span>{t("channelComments")}</span>
          </label>
        ) : (
          <div className={s.field}>
            <span>{t("accent")}</span>
            <div className={s.swatches}>
              {ACCENTS.map((color) => (
                <button key={color} type="button" className={s.swatch} style={{ background: color }} aria-label={color} aria-pressed={accent === color} onClick={() => setAccent(color)} />
              ))}
              <input type="color" className={s.colorInput} value={accent} onChange={(e) => setAccent(e.target.value)} aria-label={t("accent")} />
            </div>
          </div>
        )}
        <label className={s.check}>
          <input type="checkbox" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} />
          <span>
            {t("public")}
            <small>{isPublic ? t("publicHint") : t("privateHint")}</small>
          </span>
        </label>
        {channel ? (
          <>
            {(["avatar", "cover"] as const).map((kind) => (
              <Uploader
                key={kind}
                channel={channel.id}
                kind={kind}
                label={t(kind)}
                preview={previews[kind]}
                onDone={(uploaded, _file, localUrl) => {
                  setImages((prev) => ({ ...prev, [kind]: uploaded.assetId }));
                  setPreviews((prev) => ({ ...prev, [kind]: localUrl }));
                }}
                onClear={() => {
                  setImages((prev) => ({ ...prev, [kind]: null }));
                  setPreviews((prev) => ({ ...prev, [kind]: undefined }));
                }}
              />
            ))}
          </>
        ) : (
          <p className={s.hint}>{t("imagesLater")}</p>
        )}
        <ChannelRules />
        {save.isError ? <p className={s.error} role="alert">{errorText(save.error)}</p> : null}
      </div>
    </Sheet>
  );
}
