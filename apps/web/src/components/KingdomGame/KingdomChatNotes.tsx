"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import SkinPreview from "./kingdomSkins";
import { NOTE_MS, NOTE_OUT_MS, type ChatNote } from "./kingdomNotify";
import s from "./KingdomChatNotes.module.scss";

/** Телефон в любой ориентации: в ландшафте центр сверху занят заданиями, поэтому решает ещё и высота. */
const PHONE = "(pointer: coarse) and (max-width: 760px), (pointer: coarse) and (max-height: 500px)";
const TOUCH = "(pointer: coarse)";

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const q = window.matchMedia(query);
    const set = () => setMatches(q.matches);
    set();
    q.addEventListener("change", set);
    return () => q.removeEventListener("change", set);
  }, [query]);
  return matches;
}

function Note({ note, onDone, avatar }: { note: ChatNote; onDone: (id: number) => void; avatar: number }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const out = setTimeout(() => setLeaving(true), NOTE_MS);
    const gone = setTimeout(() => onDone(note.id), NOTE_MS + NOTE_OUT_MS);
    return () => {
      clearTimeout(out);
      clearTimeout(gone);
    };
  }, [note.id, onDone]);
  return (
    <div className={`${s.note} ${leaving ? s.leaving : ""}`}>
      <SkinPreview skinId={note.skin} size={avatar} />
      <span className={s.body}>
        <b>{note.name}</b>
        <span>{note.text}</span>
      </span>
    </div>
  );
}

/**
 * Всплывающие сообщения напарника, одни на все способы управления: вверху по центру, на телефоне - меньше и в ленте
 * под задачами, чтобы не закрывать кнопки, овечку и HUD. Ничего не перехватывают: без кнопок, фокуса и нажатий.
 */
export default function KingdomChatNotes({ notes, onDone, feed }: { notes: readonly ChatNote[]; onDone: (id: number) => void; feed: HTMLElement | null }) {
  const phone = useMedia(PHONE);
  const touch = useMedia(TOUCH);
  const inFeed = phone && feed;
  const list = (
    <div className={inFeed ? s.inFeed : s.top} role="status" aria-live="polite">
      {notes.map((n) => (
        <Note key={n.id} note={n} onDone={onDone} avatar={touch ? 27 : 34} />
      ))}
    </div>
  );
  return inFeed ? createPortal(list, inFeed) : list;
}
