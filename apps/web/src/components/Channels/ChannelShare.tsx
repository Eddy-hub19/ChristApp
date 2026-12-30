"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Share2 } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import ShareButton from "@/components/ShareButton/ShareButton";
import { getAuthToken } from "@/lib/auth";
import { ensureAccessToken } from "@/lib/authSession";
import { openQuickChat, userIdFromToken, type QuickChat } from "@/lib/chatQuickSend";
import { createShareTargetsFromRooms, type ShareTarget } from "@/lib/chatRooms";
import { shareUrl } from "@/lib/share/links";
import s from "./Channels.module.scss";

type Props = { path: string; title: string };
type ButtonProps = Props & { className?: string; iconSize?: number };

/** «Поделиться» каналом или его публикацией: отправка другу или в группу внутри приложения, ниже - обычная ссылка наружу. */
export default function ChannelShare({ path, title, className = s.round, iconSize = 18 }: ButtonProps) {
  const t = useTranslations("channels");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label={t("shareAction")} title={t("shareAction")}>
        <Share2 size={iconSize} aria-hidden />
      </button>
      {open ? (
        <Sheet open title={t("shareTo")} onClose={() => setOpen(false)}>
          <ChatPicker path={path} title={title} />
        </Sheet>
      ) : null}
    </>
  );
}

function ChatPicker({ path, title }: Props) {
  const t = useTranslations("channels");
  const tChat = useTranslations("chat");
  const locale = useLocale();
  const [targets, setTargets] = useState<ShareTarget[] | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [sent, setSent] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const chatRef = useRef<QuickChat | null>(null);
  const labels = useRef({ globalChatTitle: tChat("globalChatTitle"), shareWithJesusTitle: tChat("shareWithJesusTitle"), directChatFallback: tChat("chatFallback") });

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const token = getAuthToken() || (await ensureAccessToken());
        if (!alive || !token) return;
        const chat = openQuickChat(token);
        chatRef.current = chat;
        const rooms = await chat.rooms();
        const all = createShareTargetsFromRooms({
          rooms,
          currentUserId: userIdFromToken(token),
          users: rooms.flatMap((r) => (r.directPeer ? [{ ...r.directPeer, nickname: r.directPeer.nickname?.trim() || undefined }] : [])),
          labels: labels.current,
          includeShareWithJesus: false,
        });
        if (alive) setTargets(all.filter((x) => x.kind === "direct" || x.kind === "group"));
      } catch {
        if (alive) setTargets([]);
      }
    })();
    return () => {
      alive = false;
      chatRef.current?.close();
      chatRef.current = null;
    };
  }, []);

  const pick = async (target: ShareTarget) => {
    if (!chatRef.current || sending) return;
    setSending(target.roomId);
    setFailed(false);
    const result = await chatRef.current.send(target.roomId, `${title}\n${shareUrl(window.location.origin, locale, path)}`);
    setSending(null);
    if (result.ok) setSent((list) => [...list, target.roomId]);
    else setFailed(true);
  };

  return (
    <div className={s.form}>
      {targets === null ? <p className={s.hint}>{t("shareLoading")}</p> : null}
      {targets?.length === 0 ? <p className={s.hint}>{t("shareNoChats")}</p> : null}
      <ul className={s.shareList}>
        {targets?.map((target) => (
          <li key={target.roomId} className={s.shareRow}>
            <span className={s.shareName}>{target.title}</span>
            <button
              type="button"
              className={s.secondary}
              disabled={sending !== null || sent.includes(target.roomId)}
              onClick={() => void pick(target)}
              aria-label={`${sent.includes(target.roomId) ? t("shareSent") : t("shareSend")}: ${target.title}`}
            >
              {sent.includes(target.roomId) ? t("shareSent") : sending === target.roomId ? "…" : t("shareSend")}
            </button>
          </li>
        ))}
      </ul>
      {failed ? (
        <p className={s.error} role="alert">
          {t("shareFailed")}
        </p>
      ) : null}
      <ShareButton path={path} title={title} label={t("shareLink")} />
    </div>
  );
}
