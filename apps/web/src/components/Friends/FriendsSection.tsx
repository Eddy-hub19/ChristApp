"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Users, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import { getInitials } from "@/lib/utils";
import { useFriendAction, useFriendsList } from "@/hooks/useFriends";
import type { FriendUser } from "@/lib/friendsApi";
import { useFriendPresence } from "./useFriendPresence";
import styles from "./Friends.module.scss";

const nameOf = (u: FriendUser) => u.nickname?.trim() || u.username;

function Row({ user, sub, online, children }: { user: FriendUser; sub?: string; online?: boolean; children?: React.ReactNode }) {
  const name = nameOf(user);
  return (
    <li className={styles.row}>
      <Link href={`/profile/${user.id}`} className={styles.rowLink}>
        <span className={styles.avatarWrap}>
          <AvatarWithFallback
            src={resolvePublicAvatarUrl(user.avatarUrl)}
            initials={getInitials(name)}
            colorSeed={user.id}
            width={40}
            height={40}
            imageClassName={styles.avatar}
            fallbackClassName={styles.avatar}
            fallbackTag="span"
            fallbackTint="always"
          />
          {online ? <span className={styles.dot} aria-hidden /> : null}
        </span>
        <span className={styles.rowText}>
          <span className={styles.rowName}>{name}</span>
          {sub ? <span className={`${styles.rowSub} ${online ? styles.rowSubOn : ""}`}>{sub}</span> : null}
        </span>
      </Link>
      {children}
    </li>
  );
}

function RequestRow({ user }: { user: FriendUser }) {
  const t = useTranslations("friends");
  const action = useFriendAction(user.id);
  return (
    <Row user={user}>
      <div className={styles.rowActions}>
        <button type="button" className={styles.primary} disabled={action.isPending} onClick={() => action.mutate("accept")}>
          {t("accept")}
        </button>
        <button type="button" className={styles.ghost} disabled={action.isPending} onClick={() => action.mutate("remove")}>
          {t("decline")}
        </button>
      </div>
    </Row>
  );
}

function OutgoingRow({ user }: { user: FriendUser }) {
  const t = useTranslations("friends");
  const action = useFriendAction(user.id);
  return (
    <Row user={user} sub={t("requestSent")}>
      <button type="button" className={styles.ghost} disabled={action.isPending} onClick={() => action.mutate("remove")}>
        {t("cancel")}
      </button>
    </Row>
  );
}

/** Кнопка «Друзья» в шапке профиля (счётчик + точка заявок) и шторка со списками: заявки, друзья со статусом, отправленные. */
export default function FriendsSection({ className }: { className?: string }) {
  const t = useTranslations("friends");
  const { data } = useFriendsList();
  const { isOnline, statusLine } = useFriendPresence();
  const [open, setOpen] = useState(false);

  const friends = data?.friends ?? [];
  const incoming = data?.incoming ?? [];
  const outgoing = data?.outgoing ?? [];
  const onlineCount = friends.filter((f) => isOnline(f.id)).length;
  const empty = friends.length + incoming.length + outgoing.length === 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={`${styles.trigger} ${className ?? ""}`}
        aria-label={incoming.length > 0 ? `${t("title")}: ${friends.length}, ${t("incoming")}: ${incoming.length}` : `${t("title")}: ${friends.length}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t("title")}
        onClick={() => setOpen(true)}
      >
        <Users size={22} strokeWidth={2} aria-hidden />
        {incoming.length > 0 ? (
          <span className={styles.triggerPill}>{incoming.length}</span>
        ) : friends.length > 0 ? (
          <span className={styles.triggerCount}>{friends.length}</span>
        ) : null}
      </button>
      {open
        ? createPortal(
            <div className={styles.sheetLayer} role="presentation">
              <button type="button" className={styles.sheetScrim} aria-label={t("close")} onClick={() => setOpen(false)} />
              <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={t("title")}>
                <header className={styles.sheetHead}>
                  <h2 className={styles.sheetTitle}>
                    {t("title")}
                    <span className={styles.count}>{friends.length}</span>
                    {onlineCount > 0 ? <span className={styles.online}>{t("onlineCount", { count: onlineCount })}</span> : null}
                  </h2>
                  <button type="button" className={styles.sheetClose} aria-label={t("close")} onClick={() => setOpen(false)}>
                    <X size={20} aria-hidden />
                  </button>
                </header>
                <div className={styles.sheetBody}>
                  {empty ? <p className={styles.empty}>{t("empty")}</p> : null}
                  {incoming.length > 0 ? (
                    <>
                      <h3 className={styles.sub}>{t("incoming")}</h3>
                      <ul className={styles.list}>
                        {incoming.map((u) => (
                          <RequestRow key={u.id} user={u} />
                        ))}
                      </ul>
                    </>
                  ) : null}
                  {friends.length > 0 ? (
                    <>
                      {incoming.length > 0 || outgoing.length > 0 ? <h3 className={styles.sub}>{t("friends")}</h3> : null}
                      <ul className={styles.list}>
                        {friends.map((u) => (
                          <Row key={u.id} user={u} online={isOnline(u.id)} sub={statusLine(u.id, u.lastSeenAt)} />
                        ))}
                      </ul>
                    </>
                  ) : null}
                  {outgoing.length > 0 ? (
                    <>
                      <h3 className={styles.sub}>{t("outgoing")}</h3>
                      <ul className={styles.list}>
                        {outgoing.map((u) => (
                          <OutgoingRow key={u.id} user={u} />
                        ))}
                      </ul>
                    </>
                  ) : null}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
