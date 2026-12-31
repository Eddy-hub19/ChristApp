import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Eye, Flag, Lock, MessageCircle, Music, Pause, Pencil, Pin, PinOff, Play, SmilePlus, Trash2, Users } from "lucide-react";
import { channelKeys, channelsFetch, mediaUrl, REACTIONS, type Attachment, type ChannelPost } from "@/lib/channels/api";
import { useChannelAudio } from "@/lib/channels/hooks";
import ImageViewer from "@/components/ImageViewer/ImageViewer";
import SongCard from "@/components/Songs/SongCard";
import Comments from "./Comments";
import ChannelShare from "./ChannelShare";
import PollBlock from "./Poll";
import ReactorsSheet from "./ReactorsSheet";
import s from "./Channels.module.scss";

type Props = {
  post: ChannelPost;
  channelTitle: string;
  username: string;
  staff: boolean;
  /** Владелец канала видит, кто поставил реакции. */
  owner?: boolean;
  /** Приглашение закрытого канала: с ним пересланную публикацию откроют и не подписанные. */
  invite?: string | null;
  channelId: string;
  /** Подписан ли читающий: голосовать и комментировать могут только подписчики. */
  member: boolean;
  onEdit?: () => void;
  onReport?: () => void;
  onSeen: (postId: string) => void;
};

const duration = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

export default function PostCard({ post, channelTitle, username, channelId, member, staff, owner, invite, onEdit, onReport, onSeen }: Props) {
  const t = useTranslations("channels");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const audio = useChannelAudio();
  const ref = useRef<HTMLElement>(null);
  const [picking, setPicking] = useState(false);
  const [talking, setTalking] = useState(false);
  const [showReactors, setShowReactors] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const save = useMutation({
    mutationFn: () => channelsFetch(`/posts/${post.id}/save`, "POST", { saved: !post.saved }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: channelKeys.all }),
  });
  const refresh = () => Promise.all([["channels", "posts"], channelKeys.saved].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  const react = useMutation({ mutationFn: (emoji: string) => channelsFetch(`/posts/${post.id}/reactions`, "POST", { emoji }), onSettled: refresh });
  const pin = useMutation({ mutationFn: () => channelsFetch(`/posts/${post.id}/pin`, "POST", { pinned: !post.pinned }), onSettled: refresh });
  const remove = useMutation({ mutationFn: () => channelsFetch(`/posts/${post.id}`, "DELETE"), onSettled: () => queryClient.invalidateQueries({ queryKey: channelKeys.all }) });

  // просмотр засчитывается, когда публикацию реально увидели
  useEffect(() => {
    const node = ref.current;
    if (!node || post.locked) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onSeen(post.id);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [post.id, post.locked, onSeen]);

  const images = post.attachments.filter((a) => a.type === "image");
  const tracks = post.attachments.filter((a) => a.type === "audio");
  const trackOf = (a: Attachment) => ({ id: a.assetId, audioUrl: mediaUrl(a.url)!, title: a.title || channelTitle, artist: a.artist || channelTitle, cover: mediaUrl(a.coverUrl), roomId: `channel:${channelId}` });

  // у песни первое фото - обложка, первая запись - её плеер; остальное показывается как обычно
  const song = post.song;
  const songCover = song ? (images[0]?.url ?? tracks[0]?.coverUrl) : null;
  const gallery = song ? images.slice(1) : images;
  const extraTracks = song ? tracks.slice(1) : tracks;

  return (
    <article ref={ref} className={s.post} id={`post-${post.id}`}>
      <header className={s.postHead}>
        {post.pinned ? <Pin size={14} aria-label={t("pinned")} /> : null}
        <time dateTime={post.createdAt}>{new Intl.DateTimeFormat(locale === "ua" ? "uk" : locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(post.createdAt))}</time>
        {post.editedAt ? <span>{t("edited")}</span> : null}
        {post.access === "SUBSCRIBERS" ? <Lock size={13} aria-label={t("accessSubscribers")} /> : null}
        <span className={s.spacer} />
        {staff ? (
          <>
            <button type="button" className={s.iconButton} onClick={() => pin.mutate()} aria-label={post.pinned ? t("unpin") : t("pin")}>
              {post.pinned ? <PinOff size={15} aria-hidden /> : <Pin size={15} aria-hidden />}
            </button>
            <button type="button" className={s.iconButton} onClick={onEdit} aria-label={t("editPost")}>
              <Pencil size={15} aria-hidden />
            </button>
            <button type="button" className={s.iconButton} onClick={() => window.confirm(t("confirmDeletePost")) && remove.mutate()} aria-label={t("remove")}>
              <Trash2 size={15} aria-hidden />
            </button>
          </>
        ) : onReport ? (
          <button type="button" className={s.iconButton} onClick={onReport} aria-label={t("report")}>
            <Flag size={15} aria-hidden />
          </button>
        ) : null}
      </header>

      {post.locked ? (
        <p className={s.locked}>
          <Lock size={18} aria-hidden /> {t("lockedPost")}
        </p>
      ) : (
        <>
          {song ? (
            <SongCard song={song} cover={mediaUrl(songCover)} track={tracks[0]?.url ? trackOf(tracks[0]) : undefined} length={tracks[0]?.durationSec} />
          ) : null}
          {gallery.length ? (
            <div className={s.gallery} data-count={Math.min(gallery.length, 4)}>
              {gallery.map((a, i) => (
                <button key={a.assetId} type="button" onClick={() => setViewing(i)} aria-label={t("openPhoto", { n: i + 1 })}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(a.url)} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          ) : null}
          {viewing !== null ? (
            <ImageViewer
              images={gallery.map((a) => ({ id: a.assetId, src: mediaUrl(a.url)!, fileName: `christapp-${a.assetId}.jpg` }))}
              index={viewing}
              onIndexChange={setViewing}
              onClose={() => setViewing(null)}
            />
          ) : null}
          {extraTracks.map((a) => {
            const playing = audio.isPlaying(a.assetId);
            return (
              <div key={a.assetId} className={s.track}>
                <button type="button" className={s.trackCover} onClick={() => audio.toggle(trackOf(a))} aria-label={playing ? t("pause") : t("play")}>
                  {a.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(a.coverUrl)} alt="" loading="lazy" />
                  ) : (
                    <Music size={22} aria-hidden />
                  )}
                  <span>{playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</span>
                </button>
                <div>
                  <strong>{a.title || t("audio")}</strong>
                  <small>
                    {[a.artist, a.durationSec ? duration(a.durationSec) : ""].filter(Boolean).join(" · ")}
                  </small>
                  {a.description ? <p>{a.description}</p> : null}
                </div>
              </div>
            );
          })}
          {post.text ? <p className={s.postText}>{post.text}</p> : null}
          {post.poll ? <PollBlock postId={post.id} poll={post.poll} member={member} /> : null}
        </>
      )}

      <footer className={s.postFoot}>
        {post.reactions.map((r) => (
          <button key={r.emoji} type="button" className={s.reaction} aria-pressed={r.mine} onClick={() => react.mutate(r.emoji)}>
            {r.emoji} {r.count}
          </button>
        ))}
        {owner && post.reactions.length ? (
          <button type="button" className={s.iconButton} onClick={() => setShowReactors(true)} aria-label={t("reactors")} title={t("reactors")}>
            <Users size={16} aria-hidden />
          </button>
        ) : null}
        {!post.locked ? (
          <span className={s.reactionPicker}>
            <button type="button" className={s.iconButton} onClick={() => setPicking((v) => !v)} aria-label={t("react")} aria-expanded={picking}>
              <SmilePlus size={17} aria-hidden />
            </button>
            {picking ? (
              <span className={s.reactionMenu}>
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      setPicking(false);
                      react.mutate(emoji);
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </span>
            ) : null}
          </span>
        ) : null}
        {!post.locked && post.comments !== null ? (
          <button type="button" className={s.reaction} onClick={() => setTalking((v) => !v)} aria-expanded={talking} aria-label={t("comments")}>
            <MessageCircle size={14} aria-hidden /> {post.comments}
          </button>
        ) : null}
        <span className={s.spacer} />
        <button type="button" className={s.iconButton} onClick={() => save.mutate()} aria-pressed={post.saved} aria-label={post.saved ? t("unsave") : t("save_post")}>
          <Bookmark size={16} aria-hidden fill={post.saved ? "currentColor" : "none"} />
        </button>
        <span className={s.views}>
          <Eye size={14} aria-hidden /> {post.views}
        </span>
        <ChannelShare path={`/channels/${username}?post=${post.id}${invite ? `&invite=${invite}` : ""}`} title={channelTitle} className={s.iconButton} iconSize={16} />
      </footer>
      {talking && post.comments !== null ? <Comments postId={post.id} member={member} /> : null}
      {showReactors ? <ReactorsSheet postId={post.id} onClose={() => setShowReactors(false)} /> : null}
    </article>
  );
}
