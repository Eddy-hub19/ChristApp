"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Lock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ChannelError, channelsFetch, mediaUrl, type Channel } from "@/lib/channels/api";
import s from "./ChannelLinkCard.module.scss";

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

/** Данные канала для карточки. Сервер сам решает, что показывать: чужой закрытый канал без приглашения - 404. */
function useLinkedChannel({ username, search }: ChannelLink) {
  const invite = new URLSearchParams(search).get("invite");
  return useQuery({
    queryKey: ["channels", "card", username, invite ?? ""],
    queryFn: () => channelsFetch<Channel>(`/${username}${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`),
    staleTime: 60_000,
    retry: (failures, error) => !(error instanceof ChannelError && error.status === 404) && failures < 2,
  });
}

/** Подпись «Поделиться каналом» - это только название: под карточкой оно было бы повтором. Свой текст остаётся. */
export function HideChannelTitle({ link, text, children }: { link: ChannelLink; text: string; children: React.ReactNode }) {
  const { data } = useLinkedChannel(link);
  return data && text.trim() === data.title.trim() ? null : children;
}

/** Фон без обложки: цвета оформления канала, иначе его акцент. */
function fallbackCover(channel: Channel) {
  const { background, colors, angle, accent2 } = channel.design;
  if (background === "gradient" && colors.length > 1) return `linear-gradient(${angle}deg, ${colors.join(", ")})`;
  const base = background === "color" && colors[0] ? colors[0] : channel.accent;
  const second = accent2 ?? `color-mix(in srgb, ${base} 45%, #14101f)`;
  return `radial-gradient(120% 90% at 15% 0%, color-mix(in srgb, ${base} 70%, #fff), transparent 60%), linear-gradient(135deg, ${base}, ${second})`;
}

/** Медиакарточка канала в сообщении: вся кликабельна и открывает канал внутри приложения. */
export default function ChannelLinkCard({ username, search }: ChannelLink) {
  const t = useTranslations("channels");
  const { data, isPending } = useLinkedChannel({ username, search });
  const cover = mediaUrl(data?.coverUrl);
  const avatar = mediaUrl(data?.avatarUrl);

  return (
    <Link
      href={`/channels/${username}${search}`}
      className={s.card}
      style={{ "--channel": data?.accent } as React.CSSProperties}
      onClick={(e) => e.stopPropagation()}
      prefetch={false}
      draggable={false}
      data-bubble-control
      data-bubble-menu
      data-channel-card
    >
      <span className={s.cover} style={data && !cover ? { background: fallbackCover(data) } : undefined}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" loading="lazy" draggable={false} />
        ) : null}
        <span className={s.badge}>
          {data && !data.isPublic ? <Lock size={10} aria-hidden /> : null}
          {t("cardLabel")}
        </span>
      </span>

      <span className={s.body}>
        <span className={s.head}>
          <span className={s.avatar}>
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" loading="lazy" draggable={false} />
            ) : data ? (
              data.title.slice(0, 1).toUpperCase()
            ) : isPending ? null : (
              <Lock size={20} aria-hidden />
            )}
          </span>
        </span>
        {data ? (
          <>
            <strong className={s.title}>{data.title}</strong>
            <span className={s.meta}>
              @{data.username} · {t("subscribersCount", { count: data.subscribers })}
            </span>
            {data.description ? <span className={s.description}>{data.description}</span> : null}
          </>
        ) : isPending ? (
          <>
            <span className={s.skeleton} />
            <span className={`${s.skeleton} ${s.skeletonShort}`} />
          </>
        ) : (
          <>
            <strong className={s.title}>{t("cardUnavailable")}</strong>
            <span className={s.description}>{t("cardUnavailableHint")}</span>
          </>
        )}
        <span className={s.button}>{t("openChannel")}</span>
      </span>
    </Link>
  );
}
