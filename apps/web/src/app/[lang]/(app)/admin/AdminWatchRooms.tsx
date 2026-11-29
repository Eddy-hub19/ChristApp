"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  adminWatchRoomsQueryKey,
  deleteAdminWatchRoom,
  fetchAdminWatchRooms,
  joinAdminWatchRoom,
} from "@/lib/queries/adminQueries";
import styles from "./admin.module.scss";

/** Раздел «Киношка»: все созданные комнаты, вход в любую и удаление ненужных. Права проверяет сервер (AdminGuard). */
export default function AdminWatchRooms() {
  const t = useTranslations("admin.watchRooms");
  const router = useRouter();
  const queryClient = useQueryClient();
  const rooms = useQuery({ queryKey: adminWatchRoomsQueryKey(), queryFn: fetchAdminWatchRooms });
  const remove = useMutation({
    mutationFn: deleteAdminWatchRoom,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminWatchRoomsQueryKey() }),
  });
  const join = useMutation({
    mutationFn: joinAdminWatchRoom,
    onSuccess: ({ roomId }) => router.push(`/cinema/${roomId}`),
  });
  const name = (o: { username: string; nickname: string | null }) => o.nickname?.trim() || o.username;
  const fmt = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "short", timeStyle: "short" });

  return (
    <div className={styles.usersPanel}>
      <p className={styles.meta}>{t("hint")}</p>
      {rooms.isError ? <p className={styles.error}>{t("loadFailed")}</p> : null}
      {join.isError || remove.isError ? <p className={styles.error}>{t("actionFailed")}</p> : null}
      {rooms.isLoading ? <p className={styles.meta}>{t("loading")}</p> : null}
      {rooms.data?.length === 0 ? <p className={styles.meta}>{t("empty")}</p> : null}
      {rooms.data ? <p className={styles.meta}>{t("total", { count: rooms.data.length })}</p> : null}
      <ul className={styles.list}>
        {rooms.data?.map((room) => (
          <li key={room.id} className={styles.card}>
            <div className={styles.cardHead} style={{ cursor: "default" }}>
              {room.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- превью видео из внешнего источника
                <img src={room.thumbnailUrl} alt="" width={72} height={40} loading="lazy" style={{ borderRadius: 8, objectFit: "cover", flex: "none" }} />
              ) : null}
              <span className={styles.cardMain}>
                <span className={styles.displayName}>{room.title}</span>
                <span className={styles.cardSub}>
                  {t("host")}: {name(room.host)} (@{room.host.username}) · {fmt(room.createdAt)}
                </span>
                <span className={styles.cardSub}>
                  {room.videoTitle ? `${room.videoTitle} · ` : ""}
                  {room.provider} · {room.isPlaying ? t("playing") : t("paused")}
                </span>
                <span className={styles.cardSub}>
                  {t("stats", { online: room.online, members: room.members, messages: room.messages })} · {t("activity")} {fmt(room.stateUpdatedAt)}
                </span>
              </span>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.row}>
                <button type="button" className={styles.btnGhost} disabled={join.isPending} onClick={() => join.mutate(room.id)}>
                  {t("enter")}
                </button>
                <button
                  type="button"
                  className={styles.btnDanger}
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm(t("deleteConfirm", { title: room.title }))) remove.mutate(room.id);
                  }}
                >
                  {t("delete")}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
