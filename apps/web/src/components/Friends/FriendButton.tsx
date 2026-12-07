"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useFriendAction, useFriendRelation } from "@/hooks/useFriends";
import styles from "./Friends.module.scss";

/** Кнопки дружбы в чужом профиле: добавить / отменить заявку / принять или отклонить / удалить из друзей. */
export default function FriendButton({ userId }: { userId: string }) {
  const t = useTranslations("friends");
  const { data: relation } = useFriendRelation(userId);
  const action = useFriendAction(userId);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const busy = action.isPending;

  if (!relation) return null;

  const run = (a: "add" | "accept" | "remove") => {
    setConfirmRemove(false);
    action.mutate(a);
  };

  return (
    <div className={styles.actions}>
      {relation === "none" ? (
        <button type="button" className={styles.primary} disabled={busy} onClick={() => run("add")}>
          {t("add")}
        </button>
      ) : null}
      {relation === "outgoing" ? (
        <>
          <span className={styles.note}>{t("requestSent")}</span>
          <button type="button" className={styles.ghost} disabled={busy} onClick={() => run("remove")}>
            {t("cancel")}
          </button>
        </>
      ) : null}
      {relation === "incoming" ? (
        <>
          <button type="button" className={styles.primary} disabled={busy} onClick={() => run("accept")}>
            {t("accept")}
          </button>
          <button type="button" className={styles.ghost} disabled={busy} onClick={() => run("remove")}>
            {t("decline")}
          </button>
        </>
      ) : null}
      {relation === "friends" ? (
        confirmRemove ? (
          <>
            <button type="button" className={styles.danger} disabled={busy} onClick={() => run("remove")}>
              {t("removeConfirm")}
            </button>
            <button type="button" className={styles.ghost} onClick={() => setConfirmRemove(false)}>
              {t("keep")}
            </button>
          </>
        ) : (
          <>
            <span className={styles.badge}>{t("friends")}</span>
            <button type="button" className={styles.ghost} onClick={() => setConfirmRemove(true)}>
              {t("remove")}
            </button>
          </>
        )
      ) : null}
    </div>
  );
}
