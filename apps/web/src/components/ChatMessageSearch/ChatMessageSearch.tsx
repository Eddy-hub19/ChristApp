"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Search } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { getAuthToken } from "@/lib/auth";
import { searchRoomMessages, type RoomSearchHit } from "@/lib/chatMessagesApi";
import styles from "./ChatMessageSearch.module.scss";

const MIN_CHARS = 2;
const DEBOUNCE_MS = 300;

type Props = {
  open: boolean;
  roomId: string;
  onClose: () => void;
  /** Перейти к найденному сообщению в переписке (подгружает историю, если его ещё нет в списке). */
  onPick: (messageId: string) => void;
};

/** Фрагмент вокруг первого совпадения, чтобы было видно, что нашлось в длинном сообщении. */
function snippet(text: string, query: string): { before: string; match: string; after: string } {
  const flat = text.replace(/\s+/g, " ").trim();
  const idx = flat.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return { before: flat.slice(0, 140), match: "", after: "" };
  const start = Math.max(0, idx - 40);
  const end = Math.min(flat.length, idx + query.length + 100);
  return {
    before: `${start > 0 ? "…" : ""}${flat.slice(start, idx)}`,
    match: flat.slice(idx, idx + query.length),
    after: `${flat.slice(idx + query.length, end)}${end < flat.length ? "…" : ""}`,
  };
}

export default function ChatMessageSearch({ open, roomId, onClose, onPick }: Props) {
  const t = useTranslations("chat.messageSearch");
  const locale = useLocale();
  const [input, setInput] = useState("");
  const [hits, setHits] = useState<RoomSearchHit[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [searched, setSearched] = useState("");
  const requestId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const query = input.trim();

  useEffect(() => {
    if (!open) return;
    setInput("");
    setHits([]);
    setHasMore(false);
    setSearched("");
    setFailed(false);
    const id = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(id);
  }, [open, roomId]);

  const run = async (q: string, beforeId?: string) => {
    const token = getAuthToken();
    if (!token) return;
    const myId = ++requestId.current;
    setLoading(true);
    setFailed(false);
    try {
      const res = await searchRoomMessages({ token, roomId, query: q, beforeId });
      if (myId !== requestId.current) return;
      setHits((prev) => (beforeId ? [...prev, ...res.messages] : res.messages));
      setHasMore(res.hasMore);
      setSearched(q);
    } catch {
      if (myId === requestId.current) setFailed(true);
    } finally {
      if (myId === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (query.length < MIN_CHARS) {
      requestId.current++;
      setHits([]);
      setHasMore(false);
      setSearched("");
      setLoading(false);
      return;
    }
    const id = window.setTimeout(() => void run(query), DEBOUNCE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open, roomId]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("title")}
      fullscreenOnMobile
      pinned={
        <label className={styles.field}>
          <Search size={16} aria-hidden />
          <input
            ref={inputRef}
            type="search"
            className={styles.input}
            value={input}
            placeholder={t("placeholder")}
            onChange={(e) => setInput(e.target.value)}
            enterKeyHint="search"
            autoComplete="off"
            maxLength={100}
          />
        </label>
      }
    >
      <div className={styles.results}>
        {query.length < MIN_CHARS ? <p className={styles.hint}>{t("hint")}</p> : null}
        {failed ? (
          <p className={styles.hint} role="alert">
            {t("error")}{" "}
            <button type="button" className={styles.link} onClick={() => void run(query)}>
              {t("retry")}
            </button>
          </p>
        ) : null}
        {!failed && !loading && query.length >= MIN_CHARS && searched === query && hits.length === 0 ? (
          <p className={styles.hint}>{t("empty")}</p>
        ) : null}
        <ul className={styles.list}>
          {hits.map((hit) => {
            const s = snippet(hit.content, searched || query);
            return (
              <li key={hit.id}>
                <button
                  type="button"
                  className={styles.hit}
                  onClick={() => {
                    onClose();
                    window.setTimeout(() => onPick(hit.id), 220);
                  }}
                >
                  <span className={styles.meta}>
                    <span className={styles.sender}>{hit.senderName}</span>
                    <span className={styles.date}>{formatDate(hit.createdAt)}</span>
                  </span>
                  <span className={styles.text}>
                    {s.before}
                    {s.match ? <mark>{s.match}</mark> : null}
                    {s.after}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {loading ? <p className={styles.hint}>{t("loading")}</p> : null}
        {hasMore && !loading ? (
          <button type="button" className={styles.more} onClick={() => void run(searched, hits[hits.length - 1]?.id)}>
            {t("more")}
          </button>
        ) : null}
      </div>
    </Sheet>
  );
}
