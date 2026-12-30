import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ListMusic, Lock, Pause, Pencil, Play, Plus, Trash2, X } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { channelKeys, channelsFetch, mediaUrl, type Channel, type Collection } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import { usePlayer, type AudioTrack } from "@/providers/playerContext";
import Uploader from "./Uploader";
import s from "./Channels.module.scss";

type Props = { channel: Channel; staff: boolean; invite: string };
type Source = { postId: string; assetId: string; title: string; artist: string; createdAt: string };

/** Альбомы, серии и выпуски: очередь общего плеера из уже загруженных аудио. */
export default function Collections({ channel, staff, invite }: Props) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const player = usePlayer();
  const [editing, setEditing] = useState<Collection | "new" | null>(null);
  const list = useQuery({
    queryKey: channelKeys.collections(channel.username),
    queryFn: () => channelsFetch<Collection[]>(`/${channel.username}/collections${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`),
  });

  // свой id у каждого трека коллекции: иначе плеер взял бы тот же файл из очереди ленты
  const queueOf = (c: Collection): AudioTrack[] =>
    c.tracks.flatMap((track) =>
      track.url
        ? [{ id: `${c.id}:${track.assetId}`, audioUrl: mediaUrl(track.url)!, title: track.title || c.title, artist: track.artist || channel.title, cover: mediaUrl(track.coverUrl ?? c.coverUrl), roomId: `collection:${c.id}` }]
        : [],
    );
  const play = (c: Collection, id?: string) => {
    const queue = queueOf(c);
    const track = id ? queue.find((q) => q.id === id) : queue[0];
    if (!track) return;
    player.setRoomQueue(`collection:${c.id}`, queue);
    player.toggleTrack(player.currentTrack?.id === track.id ? player.currentTrack : track);
  };

  return (
    <div className={s.feed}>
      {staff ? (
        <button type="button" className={s.compose} onClick={() => setEditing("new")}>
          <Plus size={18} aria-hidden /> {t("newCollection")}
        </button>
      ) : null}
      {list.isLoading ? <p className={s.hint}>{t("loading")}</p> : null}
      {list.isError ? <p className={s.error}>{errorText(list.error)}</p> : null}
      {list.data && !list.data.length ? <p className={s.empty}>{t("noCollections")}</p> : null}
      {list.data?.map((c) => (
        <article key={c.id} className={s.post}>
          <div className={s.collectionHead}>
            <span className={s.collectionCover}>
              {c.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(c.coverUrl)} alt="" loading="lazy" />
              ) : (
                <ListMusic size={28} aria-hidden />
              )}
            </span>
            <div>
              <strong>{c.title}</strong>
              <small>{t("tracksCount", { count: c.tracks.length })}</small>
              {c.description ? <p>{c.description}</p> : null}
            </div>
            {staff ? (
              <button type="button" className={s.iconButton} onClick={() => setEditing(c)} aria-label={t("editCollection")}>
                <Pencil size={15} aria-hidden />
              </button>
            ) : null}
          </div>
          {queueOf(c).length ? (
            <button type="button" className={s.primary} onClick={() => play(c)}>
              <Play size={16} aria-hidden /> {t("playAll")}
            </button>
          ) : null}
          <ol className={s.trackList}>
            {c.tracks.map((track, index) => {
              const id = `${c.id}:${track.assetId}`;
              const playing = player.isPlaying && player.currentTrack?.id === id;
              return (
                <li key={`${track.postId}:${track.assetId}`}>
                  <button type="button" disabled={track.locked} onClick={() => play(c, id)}>
                    <span>{track.locked ? <Lock size={14} aria-hidden /> : playing ? <Pause size={14} aria-hidden /> : index + 1}</span>
                    <span>
                      {track.locked ? t("lockedPost") : track.title || t("audio")}
                      {track.artist ? <small>{track.artist}</small> : null}
                    </span>
                    <time>{track.durationSec ? `${Math.floor(track.durationSec / 60)}:${String(track.durationSec % 60).padStart(2, "0")}` : ""}</time>
                  </button>
                </li>
              );
            })}
          </ol>
        </article>
      ))}
      {editing ? <CollectionEditor channel={channel} collection={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function CollectionEditor({ channel, collection, onClose }: { channel: Channel; collection: Collection | null; onClose: () => void }) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(collection?.title ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [cover, setCover] = useState({ id: collection?.coverAssetId ?? null, preview: mediaUrl(collection?.coverUrl) });
  const [picked, setPicked] = useState(() => (collection?.tracks ?? []).map(({ postId, assetId }) => ({ postId, assetId })));
  const sources = useQuery({ queryKey: channelKeys.tracks(channel.username), queryFn: () => channelsFetch<Source[]>(`/${channel.id}/tracks`) });
  const keyOf = (x: { postId: string; assetId: string }) => `${x.postId}:${x.assetId}`;
  const byKey = new Map((sources.data ?? []).map((x) => [keyOf(x), x]));
  const chosen = new Set(picked.map(keyOf));
  const name = (x?: Source) => (x ? x.title || new Date(x.createdAt).toLocaleDateString() : t("audio"));
  const move = (index: number, step: 1 | -1) =>
    setPicked((prev) => {
      const next = [...prev];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });
  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: channelKeys.all });
    onClose();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = { title, description, coverAssetId: cover.id, tracks: picked };
      return collection ? channelsFetch(`/${channel.id}/collections/${collection.id}`, "PATCH", body) : channelsFetch(`/${channel.id}/collections`, "POST", body);
    },
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: () => channelsFetch(`/${channel.id}/collections/${collection?.id}`, "DELETE"), onSuccess: done });

  return (
    <Sheet
      open
      fullscreenOnMobile
      title={collection ? t("editCollection") : t("newCollection")}
      onClose={onClose}
      footer={
        <button type="button" className={s.primary} disabled={!title.trim() || save.isPending} onClick={() => save.mutate()}>
          {t("save")}
        </button>
      }
    >
      <div className={s.form}>
        <input className={s.input} value={title} maxLength={120} placeholder={t("name")} onChange={(e) => setTitle(e.target.value)} />
        <textarea className={s.input} rows={2} value={description} maxLength={1000} placeholder={t("description")} onChange={(e) => setDescription(e.target.value)} />
        <Uploader
          channel={channel.id}
          kind="cover"
          label={t("cover")}
          preview={cover.preview}
          onDone={(u, _f, localUrl) => setCover({ id: u.assetId, preview: localUrl })}
          onClear={() => setCover({ id: null, preview: undefined })}
        />
        {picked.map((item, index) => (
          <div key={keyOf(item)} className={s.cardEditTools}>
            <span>
              {index + 1}. {name(byKey.get(keyOf(item)))}
            </span>
            <button type="button" className={s.iconButton} disabled={index === 0} onClick={() => move(index, -1)} aria-label={t("moveUp")}>
              <ArrowUp size={16} aria-hidden />
            </button>
            <button type="button" className={s.iconButton} disabled={index === picked.length - 1} onClick={() => move(index, 1)} aria-label={t("moveDown")}>
              <ArrowDown size={16} aria-hidden />
            </button>
            <button type="button" className={s.iconButton} onClick={() => setPicked((prev) => prev.filter((x) => keyOf(x) !== keyOf(item)))} aria-label={t("remove")}>
              <X size={16} aria-hidden />
            </button>
          </div>
        ))}
        <strong>{t("addTracks")}</strong>
        {sources.data && !sources.data.length ? <p className={s.hint}>{t("noTracks")}</p> : null}
        <div className={s.swatches}>
          {sources.data
            ?.filter((x) => !chosen.has(keyOf(x)))
            .map((x) => (
              <button key={keyOf(x)} type="button" className={s.chip} onClick={() => setPicked((prev) => [...prev, { postId: x.postId, assetId: x.assetId }])}>
                + {name(x)}
              </button>
            ))}
        </div>
        {collection ? (
          <button type="button" className={s.secondary} onClick={() => window.confirm(t("confirmDeleteCollection")) && remove.mutate()}>
            <Trash2 size={16} aria-hidden /> {t("deleteCollection")}
          </button>
        ) : null}
        {save.isError ? <p className={s.error} role="alert">{errorText(save.error)}</p> : null}
      </div>
    </Sheet>
  );
}
