"use client";

import { useState } from "react";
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

/** «Друзья» в своём профиле: входящие заявки, друзья со статусом (в сети / чем заняты), исходящие заявки. */
export default function FriendsSection() {
  const t = useTranslations("friends");
  const { data } = useFriendsList();
  const { isOnline, statusLine } = useFriendPresence();
  const [open, setOpen] = useState(false);

  const friends = data?.friends ?? [];
  const incoming = data?.incoming ?? [];
  const outgoing = data?.outgoing ?? [];
  const onlineCount = friends.filter((f) => isOnline(f.id)).length;
  const empty = friends.length + incoming.length + outgoing.length === 0;

  return (
    <section className={styles.root} aria-label={t("title")}>
      <button type="button" className={styles.head} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className={styles.title}>{t("title")}</span>
        <span className={styles.count}>{friends.length}</span>
        {onlineCount > 0 ? <span className={styles.online}>{t("onlineCount", { count: onlineCount })}</span> : null}
        {incoming.length > 0 ? <span className={styles.pill}>{incoming.length}</span> : null}
        <span className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`} aria-hidden>
          ›
        </span>
      </button>
      {open ? (
        <div className={styles.body}>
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
            <ul className={styles.list}>
              {friends.map((u) => (
                <Row key={u.id} user={u} online={isOnline(u.id)} sub={statusLine(u.id, u.lastSeenAt)} />
              ))}
            </ul>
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
      ) : null}
    </section>
  );
}
