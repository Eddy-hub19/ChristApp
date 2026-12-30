"use client";

import { useDeferredValue, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Music, Pause, Play, Search } from "lucide-react";
import ChannelShare from "@/components/Channels/ChannelShare";
import { Link } from "@/i18n/navigation";
import { channelKeys, channelsFetch, mediaUrl, type Channel, type SongListItem } from "@/lib/channels/api";
import { useChannelAudio, useChannelError } from "@/lib/channels/hooks";
import s from "./Songs.module.scss";
import c from "@/components/Channels/Channels.module.scss";

type Sort = "new" | "title" | "artist";

/** Вкладка «Песни»: поиск по названию, исполнителю и словам, сортировка, избранное и альбомы. */
export default function Songbook({ channel, invite }: { channel: Channel; invite: string }) {
  const t = useTranslations("songs");
  const errorText = useChannelError();
  const audio = useChannelAudio();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("new");
  const [favorites, setFavorites] = useState(false);
  const [albums, setAlbums] = useState(false);
  const q = useDeferredValue(search.trim());

  const query = useQuery({
    queryKey: ["channels", "songs", channel.username, q, sort],
    queryFn: () => {
      const params = new URLSearchParams({ sort, ...(q ? { q } : {}), ...(invite ? { invite } : {}) });
      return channelsFetch<SongListItem[]>(`/${channel.username}/songs?${params}`);
    },
    placeholderData: (previous) => previous,
  });
  const favorite = useMutation({
    mutationFn: (song: SongListItem) => channelsFetch(`/posts/${song.postId}/save`, "POST", { saved: !song.saved }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: channelKeys.all }),
  });

  const songs = (query.data ?? []).filter((x) => !favorites || x.saved);
  // альбомы - это коллекции канала; у песни без коллекции берём подписанный в ней альбом
  const groups = new Map<string, SongListItem[]>();
  for (const song of songs) {
    const names = !albums ? [""] : song.collections.length ? song.collections : [song.album || t("noAlbum")];
    for (const name of names) groups.set(name, [...(groups.get(name) ?? []), song]);
  }

  const row = (song: SongListItem) => {
    const file = song.audio?.url ? song.audio : null;
    const playing = file ? audio.isPlaying(file.assetId) : false;
    return (
      <li key={song.postId} className={s.row}>
        <button
          type="button"
          className={s.rowCover}
          disabled={!file}
          aria-label={playing ? t("pause") : t("play")}
          onClick={() =>
            file && audio.toggle({ id: file.assetId, audioUrl: mediaUrl(file.url)!, title: song.title, artist: song.artist || channel.title, cover: mediaUrl(song.coverUrl), roomId: `channel:${channel.id}` })
          }
        >
          {song.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(song.coverUrl)} alt="" loading="lazy" />
          ) : (
            <Music size={20} aria-hidden />
          )}
          {file ? <span>{playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}</span> : null}
        </button>
        <Link href={`/channels/${channel.username}?post=${song.postId}`} className={s.rowText}>
          <strong>{song.title}</strong>
          <small>{[song.artist, song.songKey, song.bpm ? `${song.bpm} BPM` : ""].filter(Boolean).join(" · ")}</small>
        </Link>
        <button type="button" className={c.iconButton} onClick={() => favorite.mutate(song)} aria-pressed={song.saved} aria-label={t("favorite")}>
          <Heart size={17} aria-hidden fill={song.saved ? "currentColor" : "none"} />
        </button>
        <ChannelShare
          path={`/channels/${channel.username}?post=${song.postId}${!channel.isPublic && channel.inviteToken ? `&invite=${channel.inviteToken}` : ""}`}
          title={channel.title}
          className={c.iconButton}
          iconSize={16}
        />
      </li>
    );
  };

  return (
    <div className={s.book}>
      <label className={c.search}>
        <Search size={16} aria-hidden />
        <input type="search" value={search} maxLength={80} placeholder={t("search")} aria-label={t("search")} onChange={(e) => setSearch(e.target.value)} />
      </label>
      <div className={s.toolbar}>
        <select className={s.tool} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t("sort")}>
          <option value="new">{t("sortNew")}</option>
          <option value="title">{t("sortTitle")}</option>
          <option value="artist">{t("sortArtist")}</option>
        </select>
        <button type="button" className={s.tool} aria-pressed={favorites} onClick={() => setFavorites((v) => !v)}>
          <Heart size={14} aria-hidden /> {t("favorites")}
        </button>
        <button type="button" className={s.tool} aria-pressed={albums} onClick={() => setAlbums((v) => !v)}>
          {t("byAlbums")}
        </button>
      </div>
      {[...groups].map(([name, list]) => (
        <section key={name}>
          {name ? <h3 className={s.album}>{name}</h3> : null}
          <ul className={s.list}>{list.map(row)}</ul>
        </section>
      ))}
      {query.isPending ? <p className={s.hint}>{t("loading")}</p> : null}
      {query.isError ? <p className={c.error}>{errorText(query.error)}</p> : null}
      {query.isSuccess && !songs.length ? <p className={s.hint}>{t("empty")}</p> : null}
    </div>
  );
}
