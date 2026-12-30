"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Minus, Pause, Play, Plus, X } from "lucide-react";
import { useFullscreenMode } from "@/contexts/TabBarOverlayContext";
import type { Song } from "@/lib/songs/model";
import SongToolbar from "./SongToolbar";
import SongView, { useSectionName } from "./SongView";
import type { SongControls } from "./useSongControls";
import s from "./Songs.module.scss";

const SIZE_KEY = "christapp:songs:size";
const SPEED_KEY = "christapp:songs:speed";

function stored(key: string, fallback: number) {
  try {
    return Number(window.localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}
function remember(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // приватный режим: не запоминаем
  }
}

/** Экран не гаснет, пока открыт режим; после возврата в приложение блокировку берём заново. */
function useWakeLock() {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const acquire = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock
        .request("screen")
        .then((next) => (gone ? void next.release() : void (lock = next)))
        .catch(() => {});
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release().catch(() => {});
    };
  }, []);
}

export default function MusicianMode({ song, controls, onClose }: { song: Song; controls: SongControls; onClose: () => void }) {
  const t = useTranslations("songs");
  const nameOf = useSectionName();
  const body = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(() => stored(SIZE_KEY, 20));
  const [speed, setSpeed] = useState(() => stored(SPEED_KEY, 4));
  const [scrolling, setScrolling] = useState(false);
  useFullscreenMode(true);
  useWakeLock();

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    const node = body.current;
    if (!scrolling || !node) return;
    let frame = 0;
    let last = performance.now();
    let rest = 0;
    const tick = (now: number) => {
      // копим доли пикселя: браузер округляет scrollTop
      rest += ((now - last) / 1000) * speed * 6;
      last = now;
      const whole = Math.floor(rest);
      if (whole) {
        rest -= whole;
        node.scrollTop += whole;
      }
      if (node.scrollTop + node.clientHeight >= node.scrollHeight - 1) setScrolling(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [scrolling, speed]);

  const resize = (by: number) => {
    const next = Math.min(40, Math.max(14, size + by));
    setSize(next);
    remember(SIZE_KEY, next);
  };

  return createPortal(
    <div className={s.musician} role="dialog" aria-modal="true" aria-label={t("musicianMode")}>
      <header className={s.musicianBar}>
        <strong>{song.title}</strong>
        <button type="button" className={s.tool} onClick={() => resize(-2)} aria-label={t("smaller")}>
          A−
        </button>
        <button type="button" className={s.tool} onClick={() => resize(2)} aria-label={t("bigger")}>
          A+
        </button>
        <button type="button" className={s.tool} onClick={onClose} aria-label={t("close")}>
          <X size={18} aria-hidden />
        </button>
        <SongToolbar songKey={song.songKey} controls={controls} />
      </header>
      <nav className={s.jumps} aria-label={t("sectionsNav")}>
        {song.sections.map((_, index) => (
          <button key={index} type="button" className={s.tool} onClick={() => body.current?.querySelector(`[data-section="${index}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            {nameOf(song.sections, index)}
          </button>
        ))}
      </nav>
      <div ref={body} className={s.musicianBody}>
        <div style={{ "--song-size": `${size}px` } as React.CSSProperties}>
          <SongView sections={song.sections} songKey={song.songKey} controls={controls} />
        </div>
      </div>
      <footer className={s.musicianFoot}>
        <button type="button" className={s.tool} onClick={() => setScrolling((v) => !v)} aria-pressed={scrolling}>
          {scrolling ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />} {t("autoscroll")}
        </button>
        <Minus size={14} aria-hidden />
        <input
          type="range"
          min={1}
          max={12}
          value={speed}
          aria-label={t("speed")}
          onChange={(e) => {
            setSpeed(Number(e.target.value));
            remember(SPEED_KEY, Number(e.target.value));
          }}
        />
        <Plus size={14} aria-hidden />
      </footer>
    </div>,
    document.body,
  );
}
