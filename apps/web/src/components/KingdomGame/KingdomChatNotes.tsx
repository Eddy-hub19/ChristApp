"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import SkinPreview from "./kingdomSkins";
import { NOTE_MS, NOTE_OUT_MS, type ChatNote } from "./kingdomNotify";
import s from "./KingdomChatNotes.module.scss";

function Note({ note, onDone }: { note: ChatNote; onDone: (id: number) => void }) {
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
      <SkinPreview skinId={note.skin} size={34} />
      <span className={s.body}>
        <b>{note.name}</b>
        <span>{note.text}</span>
      </span>
    </div>
  );
}

/**
 * Всплывающие сообщения напарника вверху экрана. Ничего не перехватывают: без кнопок, фокуса и нажатий.
 * На узком экране встают в ленту под задачами, чтобы не закрывать HUD.
 */
export default function KingdomChatNotes({ notes, onDone, feed }: { notes: readonly ChatNote[]; onDone: (id: number) => void; feed: HTMLElement | null }) {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 760px)");
    const set = () => setNarrow(q.matches);
    set();
    q.addEventListener("change", set);
    return () => q.removeEventListener("change", set);
  }, []);
  const list = (
    <div className={narrow && feed ? s.inFeed : s.top} role="status" aria-live="polite">
      {notes.map((n) => (
        <Note key={n.id} note={n} onDone={onDone} />
      ))}
    </div>
  );
  return narrow && feed ? createPortal(list, feed) : list;
}
