"use client";

/** Выбор личного чата, куда отправить приглашение в королевство. */
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { getAuthToken } from "@/lib/auth";
import { ensureAccessToken } from "@/lib/authSession";
import { openQuickChat, userIdFromToken, type QuickChat } from "@/lib/chatQuickSend";
import { createShareTargetsFromRooms, type ShareTarget } from "@/lib/chatRooms";
import { buildKingdomInviteMessage } from "@/lib/kingdomInviteMessage";
import styles from "./KingdomGame.module.scss";

type Props = { code: string; onClose: () => void; onSent: (chat: string) => void };

export default function KingdomShareDialog({ code, onClose, onSent }: Props) {
  const t = useTranslations("kingdom.share");
  const tChat = useTranslations("chat");
  const [targets, setTargets] = useState<ShareTarget[] | null>(null);
  const [sendingTo, setSendingTo] = useState<string | null>(null);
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
        if (alive) setTargets(all.filter((x) => x.kind === "direct"));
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
    if (!chatRef.current || sendingTo) return;
    setSendingTo(target.roomId);
    setFailed(false);
    const result = await chatRef.current.send(target.roomId, buildKingdomInviteMessage(code));
    setSendingTo(null);
    if (result.ok) onSent(target.title);
    else setFailed(true);
  };

  return (
    <div className={styles.modalBack} role="dialog" aria-modal="true" aria-label={t("pickChat")}>
      <div className={styles.sheet}>
        <h3>{t("pickChat")}</h3>
        <div className={styles.shareList}>
          {targets === null ? <p>{t("loading")}</p> : null}
          {targets?.length === 0 ? <p>{t("noChats")}</p> : null}
          {targets?.map((target) => (
            <button key={target.roomId} type="button" disabled={sendingTo !== null} onClick={() => void pick(target)}>
              {target.title}
              {sendingTo === target.roomId ? " …" : ""}
            </button>
          ))}
        </div>
        {failed ? <p role="alert">{t("sendFailed")}</p> : null}
        <div className={styles.dlgBtns}>
          <button type="button" data-pad-back className={styles.secondary} onClick={onClose}>
            {t("cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
