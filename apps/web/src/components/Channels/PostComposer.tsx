import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { channelKeys, channelsFetch, mediaUrl, type Attachment, type ChannelAccess, type ChannelPost, type ChannelSection } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import SongCard from "@/components/Songs/SongCard";
import SongEditor from "@/components/Songs/SongEditor";
import { emptySong, type Song } from "@/lib/songs/model";
import Uploader from "./Uploader";
import s from "./Channels.module.scss";

const MAX_ATTACHMENTS = 10;
type Draft = Pick<Attachment, "type" | "assetId" | "coverAssetId" | "title" | "artist" | "description"> & { preview?: string; coverPreview?: string };

/** Новая публикация и редактирование: текст, картинки и аудио в любом сочетании. */
export default function PostComposer({ channel, post, onClose, sections, defaultSection }: { channel: string; post?: ChannelPost; onClose: () => void; sections: ChannelSection[]; defaultSection: string }) {
  const t = useTranslations("channels");
  const tSongs = useTranslations("songs");
  const errorText = useChannelError();
  const queryClient = useQueryClient();
  const [text, setText] = useState(post?.text ?? "");
  const [access, setAccess] = useState<ChannelAccess>(post?.access ?? "PUBLIC");
  const [sectionId, setSectionId] = useState(post ? (post.sectionId ?? "") : defaultSection);
  const [comments, setComments] = useState(post?.commentsEnabled ?? true);
  const [poll, setPoll] = useState(() => (post?.poll ? { question: post.poll.question, options: post.poll.options, multiple: post.poll.multiple } : null));
  const pollLocked = Boolean(post?.poll?.locked);
  const pollReady = Boolean(poll && poll.question.trim() && poll.options.filter((o) => o.trim()).length > 1);
  const [items, setItems] = useState<Draft[]>(() => (post?.attachments ?? []).map((a) => ({ ...a, preview: mediaUrl(a.url), coverPreview: mediaUrl(a.coverUrl) })));

  const [isSong, setSong] = useState(Boolean(post?.song));
  const [song, setSongData] = useState<Song>(post?.song ?? emptySong);
  const [preview, setPreview] = useState(false);
  const songReady = isSong && Boolean(song.title.trim());
  const firstAudio = items.find((a) => a.type === "audio");
  const firstImage = items.find((a) => a.type === "image");

  const patch = (assetId: string, data: Partial<Draft>) => setItems((prev) => prev.map((a) => (a.assetId === assetId ? { ...a, ...data } : a)));

  const save = useMutation({
    mutationFn: () => {
      const body = {
        text,
        access,
        sectionId: sectionId || null,
        commentsEnabled: comments,
        // опрос с голосами не пересылаем: менять его варианты нельзя
        ...(pollLocked && poll ? {} : { poll }),
        attachments: items.map(({ type, assetId, coverAssetId, title, artist, description }) => ({
          type,
          assetId,
          coverAssetId,
          // запись песни подписана самой песней: так она называется и в плеере, и в коллекциях
          ...(isSong && assetId === firstAudio?.assetId ? { title: song.title, artist: song.artist } : { title, artist }),
          description,
        })),
        ...(isSong ? { song } : post?.song ? { song: null } : {}),
      };
      return post ? channelsFetch(`/posts/${post.id}`, "PATCH", body) : channelsFetch(`/${channel}/posts`, "POST", body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: channelKeys.all });
      onClose();
    },
  });

  const add = (type: Draft["type"], assetId: string, extra: Partial<Draft>) =>
    setItems((prev) => (prev.length >= MAX_ATTACHMENTS ? prev : [...prev, { type, assetId, coverAssetId: null, title: "", artist: "", description: "", ...extra }]));

  return (
    <Sheet
      open
      fullscreenOnMobile
      title={post ? t("editPost") : t("newPost")}
      onClose={onClose}
      footer={
        <button type="button" className={s.primary} disabled={(isSong ? !songReady : !text.trim() && !items.length && !pollReady) || (poll !== null && !pollReady) || save.isPending} onClick={() => save.mutate()}>
          {post ? t("save") : t("publish")}
        </button>
      }
    >
      <div className={s.form}>
        <div className={s.tabsRow} role="group">
          <button type="button" className={s.chip} aria-pressed={!isSong} onClick={() => setSong(false)}>
            {tSongs("typePost")}
          </button>
          <button type="button" className={s.chip} aria-pressed={isSong} onClick={() => setSong(true)}>
            {tSongs("typeSong")}
          </button>
        </div>
        {isSong ? <SongEditor value={song} onChange={setSongData} /> : null}
        <textarea className={s.input} rows={isSong ? 3 : 6} maxLength={8000} placeholder={isSong ? tSongs("description") : t("postPlaceholder")} value={text} onChange={(e) => setText(e.target.value)} />
        <label className={s.field}>
          <span>{t("access")}</span>
          <select className={s.input} value={access} onChange={(e) => setAccess(e.target.value as ChannelAccess)}>
            <option value="PUBLIC">{t("accessPublic")}</option>
            <option value="SUBSCRIBERS">{t("accessSubscribers")}</option>
          </select>
        </label>

        {sections.length ? (
          <label className={s.field}>
            <span>{t("section")}</span>
            <select className={s.input} value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              <option value="">{t("noSection")}</option>
              {sections.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className={s.check}>
          <input type="checkbox" checked={comments} onChange={(e) => setComments(e.target.checked)} />
          <span>{t("allowComments")}</span>
        </label>

        {poll ? (
          <fieldset className={s.cardEdit}>
            <div className={s.cardEditTools}>
              <strong>{t("poll")}</strong>
              <button type="button" className={s.iconButton} onClick={() => setPoll(null)} aria-label={t("remove")}>
                <Trash2 size={16} aria-hidden />
              </button>
            </div>
            {pollLocked ? <p className={s.hint}>{t("pollLocked")}</p> : null}
            <input className={s.input} placeholder={t("pollQuestion")} maxLength={200} value={poll.question} disabled={pollLocked} onChange={(e) => setPoll({ ...poll, question: e.target.value })} />
            {poll.options.map((option, index) => (
              <input
                key={index}
                className={s.input}
                placeholder={t("pollOption", { n: index + 1 })}
                maxLength={100}
                value={option}
                disabled={pollLocked}
                onChange={(e) => setPoll({ ...poll, options: poll.options.map((o, i) => (i === index ? e.target.value : o)) })}
              />
            ))}
            {!pollLocked && poll.options.length < 10 ? (
              <button type="button" className={s.linkButton} onClick={() => setPoll({ ...poll, options: [...poll.options, ""] })}>
                {t("addOption")}
              </button>
            ) : null}
            <label className={s.check}>
              <input type="checkbox" checked={poll.multiple} disabled={pollLocked} onChange={(e) => setPoll({ ...poll, multiple: e.target.checked })} />
              <span>{t("pollMultiple")}</span>
            </label>
          </fieldset>
        ) : (
          <button type="button" className={s.secondary} onClick={() => setPoll({ question: "", options: ["", ""], multiple: false })}>
            {t("addPoll")}
          </button>
        )}

        {items.map((item) => (
          <fieldset key={item.assetId} className={s.cardEdit}>
            <div className={s.cardEditTools}>
              {item.type === "image" && item.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.preview} alt="" className={s.thumbPreview} />
              ) : (
                <strong>{t("audio")}</strong>
              )}
              <button type="button" className={s.iconButton} onClick={() => setItems((prev) => prev.filter((a) => a.assetId !== item.assetId))} aria-label={t("remove")}>
                <Trash2 size={16} aria-hidden />
              </button>
            </div>
            {item.type === "audio" && !(isSong && item.assetId === firstAudio?.assetId) ? (
              <>
                <input className={s.input} placeholder={t("trackTitle")} maxLength={160} value={item.title} onChange={(e) => patch(item.assetId, { title: e.target.value })} />
                <input className={s.input} placeholder={t("artist")} maxLength={160} value={item.artist} onChange={(e) => patch(item.assetId, { artist: e.target.value })} />
                <textarea className={s.input} placeholder={t("description")} rows={2} maxLength={1000} value={item.description} onChange={(e) => patch(item.assetId, { description: e.target.value })} />
                <Uploader
                  channel={channel}
                  kind="image"
                  access={access}
                  label={t("trackCover")}
                  preview={item.coverPreview}
                  onDone={(u, _f, localUrl) => patch(item.assetId, { coverAssetId: u.assetId, coverPreview: localUrl })}
                  onClear={() => patch(item.assetId, { coverAssetId: null, coverPreview: undefined })}
                />
              </>
            ) : null}
          </fieldset>
        ))}

        <Uploader channel={channel} kind="image" access={access} multiple label={t("addImages")} onDone={(u, _f, localUrl) => add("image", u.assetId, { preview: localUrl })} />
        <Uploader channel={channel} kind="audio" access={access} label={t("addAudio")} onDone={(u, file) => add("audio", u.assetId, { title: file.name.replace(/\.[^.]+$/, "").slice(0, 160) })} />
        {isSong ? (
          <>
            <button type="button" className={s.secondary} aria-pressed={preview} onClick={() => setPreview((v) => !v)}>
              {tSongs("preview")}
            </button>
            {preview ? <SongCard preview song={song} cover={firstImage?.preview ?? firstAudio?.coverPreview} /> : null}
          </>
        ) : null}
        {save.isError ? <p className={s.error} role="alert">{errorText(save.error)}</p> : null}
      </div>
    </Sheet>
  );
}
