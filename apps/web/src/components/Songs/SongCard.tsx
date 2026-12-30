"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Maximize2, Music, Pause, Play } from "lucide-react";
import { usePlayer, usePlayerTime, type AudioTrack } from "@/providers/playerContext";
import { useChannelAudio } from "@/lib/channels/hooks";
import type { Song } from "@/lib/songs/model";
import MusicianMode from "./MusicianMode";
import SongToolbar from "./SongToolbar";
import SongView from "./SongView";
import { useSongControls } from "./useSongControls";
import s from "./Songs.module.scss";

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
const PREVIEW_SECTIONS = 2;

/** Перемотка есть только у играющего трека; тики времени перерисовывают одну эту строку. */
function Progress({ length }: { length: number }) {
  const t = useTranslations("songs");
  const { seek } = usePlayer();
  const { currentTime, duration } = usePlayerTime();
  const total = duration || length;
  return (
    <>
      <input type="range" min={0} max={total || 1} step={1} value={Math.min(currentTime, total)} onChange={(e) => seek(Number(e.target.value))} aria-label={t("seek")} />
      <span>{clock(currentTime)}</span>
    </>
  );
}

function SongPlayer({ track, length }: { track: AudioTrack; length: number }) {
  const t = useTranslations("songs");
  const audio = useChannelAudio();
  const { currentTrack } = usePlayer();
  const playing = audio.isPlaying(track.id);
  return (
    <div className={s.player}>
      <button type="button" className={s.playButton} onClick={() => audio.toggle(track)} aria-label={playing ? t("pause") : t("play")}>
        {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
      </button>
      {currentTrack?.id === track.id ? <Progress length={length} /> : <input type="range" value={0} disabled readOnly aria-label={t("seek")} />}
      {currentTrack?.id === track.id ? null : <span>{length ? clock(length) : ""}</span>}
    </div>
  );
}

type Props = { song: Song; cover?: string; track?: AudioTrack; length?: number; preview?: boolean };

/** Музыкальная карточка публикации: обложка, плеер, параметры, текст с аккордами. */
export default function SongCard({ song, cover, track, length = 0, preview }: Props) {
  const t = useTranslations("songs");
  const controls = useSongControls();
  const [expanded, setExpanded] = useState(Boolean(preview));
  const [stage, setStage] = useState(false);
  const chords = song.sections.some((x) => x.lines.some((l) => l.chords.length));
  const params = [
    [t("key"), song.songKey],
    [t("bpm"), song.bpm],
    [t("signature"), song.timeSignature],
    [t("capo"), song.capo],
  ].filter(([, value]) => value !== null && value !== "" && value !== 0);

  return (
    <div className={s.card}>
      <div className={s.hero}>
        <span className={s.cover}>
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" loading="lazy" />
          ) : (
            <Music size={34} aria-hidden />
          )}
        </span>
        <div>
          <h3>{song.title || t("untitled")}</h3>
          {song.artist ? <p>{song.artist}</p> : null}
          {song.authors ? <p>{t("authorsLine", { authors: song.authors })}</p> : null}
          {song.album ? <p>{t("albumLine", { album: song.album })}</p> : null}
        </div>
      </div>
      {track ? <SongPlayer track={track} length={length} /> : null}
      {params.length ? (
        <ul className={s.params}>
          {params.map(([label, value]) => (
            <li key={String(label)}>
              {label}
              <b>{value}</b>
            </li>
          ))}
        </ul>
      ) : null}
      {song.sections.length ? (
        <>
          <div className={s.toolbar}>
            {chords ? <SongToolbar songKey={song.songKey} controls={controls} /> : null}
            <button type="button" className={s.tool} onClick={() => setStage(true)}>
              <Maximize2 size={14} aria-hidden /> {t("musicianMode")}
            </button>
          </div>
          <SongView sections={song.sections} songKey={song.songKey} controls={controls} limit={expanded ? undefined : PREVIEW_SECTIONS} />
          {!preview && song.sections.length > PREVIEW_SECTIONS ? (
            <button type="button" className={s.more} onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              {expanded ? t("showLess") : t("showAll")}
            </button>
          ) : null}
        </>
      ) : null}
      {stage ? <MusicianMode song={song} controls={controls} onClose={() => setStage(false)} /> : null}
    </div>
  );
}
