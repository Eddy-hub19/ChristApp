"use client";

import { queryKeys } from "@/lib/queryKeys";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { Clapperboard, Plus } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/hooks/useAuth";
import CreateWatchRoomSheet from "@/components/Cinema/CreateWatchRoomSheet";
import UpdateIcon from "@/components/AppUpdates/UpdateIcon";
import WatchRoomCard from "@/components/Cinema/WatchRoomCard";
import {
  acceptWatchInvite,
  declineWatchInvite,
  joinPublicWatchRoom,
  CINEMA_LIST_POLL_MS,
  publicWatchRoomsQueryOptions,
  watchRoomsQueryOptions,
} from "@/lib/queries/watchRoomsQueries";
import styles from "@/components/Cinema/Cinema.module.scss";

export default function CinemaPage() {
  const t = useTranslations("cinema");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth({ redirectIfUnauthenticated: "/" });
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const query = useQuery({ ...watchRoomsQueryOptions(user?.id), refetchInterval: CINEMA_LIST_POLL_MS });
  const publicQuery = useQuery({ ...publicWatchRoomsQueryOptions(user?.id), refetchInterval: CINEMA_LIST_POLL_MS });

  const joinPublic = async (roomId: string) => {
    setBusyId(roomId);
    try {
      await joinPublicWatchRoom(roomId);
      router.push(`/cinema/${roomId}`);
    } finally {
      setBusyId(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.cinema.root() });
    }
  };

  const respond = async (roomId: string, accept: boolean) => {
    setBusyId(roomId);
    try {
      if (accept) {
        await acceptWatchInvite(roomId);
        router.push(`/cinema/${roomId}`);
      } else {
        await declineWatchInvite(roomId);
      }
    } finally {
      setBusyId(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.cinema.root() });
    }
  };

  const rooms = query.data?.rooms ?? [];
  const invitations = query.data?.invitations ?? [];
  // Публичные комнаты, в которых пользователь ещё не состоит: свои уже есть в «Мои комнаты».
  const publicRooms = (publicQuery.data ?? []).filter((room) => !room.joined);

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <span className={styles.pageIcon} aria-hidden>
          <Clapperboard size={22} />
        </span>
        <Image
          src="/christ-app-sheep-outline.svg"
          alt=""
          width={44}
          height={44}
          className={styles.sheepLogo}
          aria-hidden
        />
        <div>
          <h1 className={styles.pageTitle}>{t("title")}</h1>
          <p className={styles.pageSubtitle}>{t("subtitle")}</p>
        </div>
        <button type="button" className={styles.createButton} data-onboard="cinema-create" onClick={() => setCreateOpen(true)}>
          <Plus size={18} aria-hidden />
          <span>{t("createRoom")}</span>
        </button>
      </header>

      <div className={styles.pageScroll}>
        {invitations.length > 0 ? (
          <>
            <h2 className={styles.sectionTitle}>
              {t("invitations")} <span className={styles.sectionCount}>{invitations.length}</span>
            </h2>
            <ul className={styles.cards}>
              {invitations.map((room, index) => (
                <WatchRoomCard
                  key={room.id}
                  room={room}
                  index={index}
                  invitation={{
                    busy: busyId === room.id,
                    onAccept: () => void respond(room.id, true),
                    onDecline: () => void respond(room.id, false),
                  }}
                />
              ))}
            </ul>
          </>
        ) : null}

        <h2 className={styles.sectionTitle}>{t("myRooms")}</h2>
        {query.isLoading ? (
          <ul className={styles.cards}>
            {[0, 1].map((i) => (
              <li key={i} className={`${styles.card} ${styles.cardSkeleton}`} />
            ))}
          </ul>
        ) : query.isError ? (
          <div className={styles.empty}>
            <p>{t("loadError")}</p>
            <button type="button" className={styles.ghostButton} onClick={() => void query.refetch()}>
              {t("retry")}
            </button>
          </div>
        ) : rooms.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon} aria-hidden>
              <UpdateIcon name="clapper" bare size={64} />
            </span>
            <p>{t("empty")}</p>
            <button type="button" className={styles.primaryButton} onClick={() => setCreateOpen(true)}>
              {t("createRoom")}
            </button>
          </div>
        ) : (
          <ul className={styles.cards}>
            {rooms.map((room, index) => (
              <WatchRoomCard key={room.id} room={room} index={index} />
            ))}
          </ul>
        )}

        {publicRooms.length > 0 ? (
          <>
            <h2 className={styles.sectionTitle}>
              {t("publicRooms")} <span className={styles.sectionCount}>{publicRooms.length}</span>
            </h2>
            <ul className={styles.cards}>
              {publicRooms.map((room, index) => (
                <WatchRoomCard
                  key={room.id}
                  room={room}
                  index={index}
                  publicJoin={{ busy: busyId === room.id, onJoin: () => void joinPublic(room.id) }}
                />
              ))}
            </ul>
          </>
        ) : null}
      </div>

      <CreateWatchRoomSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        currentUserId={user?.id}
      />
    </section>
  );
}
