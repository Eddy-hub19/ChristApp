"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { channelsFetch, mediaUrl, type Channel } from "@/lib/channels/api";
import s from "./Channels.module.scss";

export type ChannelLink = { username: string; search: string };

/** Ссылка на канал этого же приложения (с локалью или без); чужие адреса - null. */
export function parseChannelLink(href: string): ChannelLink | null {
  if (typeof window === "undefined") return null;
  try {
    const url = new URL(href);
    if (url.origin !== window.location.origin) return null;
    const match = /^(?:\/[a-z]{2})?\/channels\/(\w+)\/?$/.exec(url.pathname);
    return match ? { username: match[1], search: url.search } : null;
  } catch {
    return null;
  }
}

/** Карточка канала в сообщении: открывается внутри приложения. */
export default function ChannelLinkCard({ username, search }: ChannelLink) {
  const t = useTranslations("channels");
  const invite = new URLSearchParams(search).get("invite");
  const { data } = useQuery({
    queryKey: ["channels", "card", username, invite ?? ""],
    queryFn: () => channelsFetch<Channel>(`/${username}${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`),
    staleTime: 5 * 60_000,
    retry: false,
  });

  return (
    <Link
      href={`/channels/${username}${search}`}
      className={s.linkCard}
      style={{ "--channel": data?.accent } as React.CSSProperties}
      onClick={(e) => e.stopPropagation()}
      prefetch={false}
      data-bubble-control
    >
      <span className={s.channelAvatar}>
        {data?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(data.avatarUrl)} alt="" loading="lazy" />
        ) : (
          (data?.title ?? username).slice(0, 1).toUpperCase()
        )}
      </span>
      <span className={s.channelInfo}>
        <strong>{data?.title ?? `@${username}`}</strong>
        <small>{data ? t("subscribersCount", { count: data.subscribers }) : t("openChannel")}</small>
      </span>
    </Link>
  );
}
