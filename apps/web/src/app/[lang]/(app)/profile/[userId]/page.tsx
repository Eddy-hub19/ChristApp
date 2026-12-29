"use client";

import { use, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";
import { getHttpApiBase } from "@/lib/apiBase";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import { getInitials } from "@/lib/utils";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import CreatorBadge from "@/components/ProfileHero/CreatorBadge";
import CrownedAvatar from "@/components/ProfileHero/CrownedAvatar";
import ProfileStats from "@/components/ProfileStats/ProfileStats";
import ProfileCollection from "@/components/ProfileCollection/ProfileCollection";
import GiftRubyButton from "@/components/RubyGift/GiftRubyButton";
import FriendButton from "@/components/Friends/FriendButton";
import { useFriendPresence } from "@/components/Friends/useFriendPresence";
import { useFriendRelation } from "@/hooks/useFriends";
import friendStyles from "@/components/Friends/Friends.module.scss";
import styles from "./userProfile.module.scss";

type PublicProfile = {
  id: string;
  username: string;
  nickname: string | null;
  avatarUrl: string | null;
  bio: string | null;
  createdAt: string;
  isVip?: boolean;
  isCreator?: boolean;
  /** Только если вы друзья (иначе сервер отдаёт null). */
  lastSeenAt?: string | null;
};

async function fetchPublicProfile(id: string): Promise<PublicProfile> {
  const res = await apiFetch(`${getHttpApiBase()}/users/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${getAuthToken() ?? ""}` },
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** Профиль другого человека: аватар, о себе и то, что он добавил себе (стихи и заметки). */
export default function UserProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const t = useTranslations("profileCollection");
  const router = useRouter();
  const { user } = useAuth({ redirectIfUnauthenticated: "/" });

  useEffect(() => {
    if (user && user.id === userId) router.replace("/profile");
  }, [user, userId, router]);

  const { data, isError, isLoading } = useQuery({
    queryKey: ["users", "public-profile", userId],
    queryFn: () => fetchPublicProfile(userId),
    enabled: Boolean(user) && user?.id !== userId,
    staleTime: 60_000,
    retry: false,
  });

  const { data: relation } = useFriendRelation(userId, Boolean(user) && user?.id !== userId);
  const { isOnline, statusLine } = useFriendPresence();
  // «в сети» и чем занят человек видят друзья и админ
  const seesPresence = useAdminAccess().can("users.view");
  const status = (relation === "friends" || seesPresence) && data ? statusLine(data.id, data.lastSeenAt) : "";
  const name = data?.nickname ?? data?.username ?? "";
  return (
    <section className={styles.page}>
      <header className={styles.bar}>
        <button type="button" className={styles.back} onClick={() => router.back()} aria-label={t("back")}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <h1 className={styles.barTitle}>{t("viewTitle")}</h1>
      </header>

      {isError ? <p className={styles.state}>{t("notFound")}</p> : null}
      {isLoading ? null : data ? (
        <>
          <div className={styles.card}>
            <CrownedAvatar vip={Boolean(data.isVip)} label="VIP">
              <AvatarWithFallback
                src={resolvePublicAvatarUrl(data.avatarUrl)}
                initials={getInitials(name)}
                colorSeed={data.id}
                width={96}
                height={96}
                imageClassName={styles.avatar}
                fallbackClassName={styles.avatarFallback}
                fallbackTag="span"
                fallbackTint="always"
              />
            </CrownedAvatar>
            <div className={styles.info}>
              <span className={styles.name}>{name}</span>
              <span className={styles.handle}>@{data.username}</span>
              {data.isCreator ? <CreatorBadge /> : null}
              {status ? (
                <span className={`${friendStyles.status} ${isOnline(data.id) ? friendStyles.statusOn : ""}`}>{status}</span>
              ) : null}
              {data.bio?.trim() ? <p className={styles.bio}>{data.bio.trim()}</p> : null}
              <FriendButton userId={data.id} />
              {relation === "friends" ? <GiftRubyButton userId={data.id} /> : null}
            </div>
          </div>
          <ProfileStats userId={data.id} />
          <ProfileCollection userId={data.id} />
        </>
      ) : null}
    </section>
  );
}
