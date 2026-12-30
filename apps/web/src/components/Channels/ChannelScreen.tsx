"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bell, BellOff, Flag, Images, Link2, Lock, PenSquare, Settings, Trash2, Users } from "lucide-react";
import ShareButton from "@/components/ShareButton/ShareButton";
import { useAuth } from "@/hooks/useAuth";
import { forgetPostLoginPath, rememberPostLoginPath } from "@/lib/postLoginRedirect";
import { Link, useRouter } from "@/i18n/navigation";
import { channelKeys, channelsFetch, isStaff, mediaUrl, type Channel, type ChannelPost } from "@/lib/channels/api";
import { useChannelError, useMyChannels } from "@/lib/channels/hooks";
import { usePlayer } from "@/providers/playerContext";
import CardsEditor from "./CardsEditor";
import ChannelForm from "./ChannelForm";
import MembersSheet from "./MembersSheet";
import PostCard from "./PostCard";
import PostComposer from "./PostComposer";
import Slider from "./Slider";
import s from "./Channels.module.scss";

type Feed = { nextCursor: string | null; posts: ChannelPost[] };
type Panel = "settings" | "cards" | "members" | "compose" | null;

export default function ChannelScreen({ username }: { username: string }) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const router = useRouter();
  const params = useSearchParams();
  const invite = params.get("invite") ?? "";
  const single = params.get("post") ?? "";
  const queryClient = useQueryClient();
  const { user } = useAuth({ redirectIfUnauthenticated: "/" });
  const { setRoomQueue } = usePlayer();
  useMyChannels();
  // ссылку открыл не вошедший: после входа вернёмся к каналу
  useEffect(() => {
    if (user) forgetPostLoginPath();
    else rememberPostLoginPath(`/channels/${username}${invite ? `?invite=${invite}` : single ? `?post=${single}` : ""}`);
  }, [user, username, invite, single]);
  const [panel, setPanel] = useState<Panel>(null);
  const [editing, setEditing] = useState<ChannelPost | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const query = invite ? `?invite=${encodeURIComponent(invite)}` : "";

  const channelQuery = useQuery({ queryKey: channelKeys.one(username), queryFn: () => channelsFetch<Channel>(`/${username}${query}`), enabled: Boolean(user), retry: false });
  const channel = channelQuery.data;

  const feed = useInfiniteQuery({
    queryKey: channelKeys.posts(username, single),
    queryFn: ({ pageParam }) => {
      const search = new URLSearchParams();
      if (pageParam) search.set("cursor", pageParam);
      if (invite) search.set("invite", invite);
      if (single) search.set("post", single);
      return channelsFetch<Feed>(`/${username}/posts?${search}`);
    },
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: Boolean(channel),
  });
  const posts = feed.data?.pages.flatMap((p) => p.posts) ?? [];

  const refresh = () => queryClient.invalidateQueries({ queryKey: channelKeys.all });
  const subscribe = useMutation({
    mutationFn: () => channelsFetch(`/${username}/subscribe`, channel?.role ? "DELETE" : "POST", channel?.role ? undefined : { invite }),
    onSettled: refresh,
  });
  const notify = useMutation({ mutationFn: () => channelsFetch(`/${username}/notify`, "POST", { notify: !channel?.notify }), onSettled: refresh });
  const remove = useMutation({
    mutationFn: () => channelsFetch(`/${channel?.id}`, "DELETE"),
    onSuccess: async () => {
      await refresh();
      router.push("/chat?tab=channels");
    },
  });
  const report = useMutation({
    mutationFn: (body: { postId?: string; reason: string }) => channelsFetch(`/${username}/report`, "POST", body),
    onSuccess: () => setNote(t("reported")),
    onError: (e) => setNote(errorText(e)),
  });
  const askReport = (postId?: string) => {
    const reason = window.prompt(t("reportPrompt"));
    if (reason !== null) report.mutate({ postId, reason });
  };

  // открыли канал - новые публикации прочитаны
  const subscribed = Boolean(channel?.role);
  const channelId = channel?.id;
  useEffect(() => {
    if (!subscribed || !channelId) return;
    void channelsFetch(`/${channelId}/seen`, "POST").then(() => queryClient.invalidateQueries({ queryKey: channelKeys.mine }));
  }, [subscribed, channelId, queryClient, feed.dataUpdatedAt]);

  // аудио ленты - очередь общего плеера
  useEffect(() => {
    if (!channel) return;
    const tracks = (feed.data?.pages.flatMap((p) => p.posts) ?? []).flatMap((p) =>
      p.attachments.flatMap((a) =>
        a.type === "audio" && a.url ? [{ id: a.assetId, audioUrl: mediaUrl(a.url)!, title: a.title || channel.title, artist: a.artist || channel.title, cover: mediaUrl(a.coverUrl), roomId: `channel:${channel.id}` }] : [],
      ),
    );
    setRoomQueue(`channel:${channel.id}`, tracks.length ? tracks : null);
  }, [channel, feed.data, setRoomQueue]);

  // просмотры отправляем пачкой
  const seen = useRef(new Set<string>());
  const pending = useRef<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSeen = useCallback((postId: string) => {
    if (seen.current.has(postId)) return;
    seen.current.add(postId);
    pending.current.push(postId);
    timer.current ??= setTimeout(() => {
      timer.current = null;
      void channelsFetch("/views", "POST", { postIds: pending.current.splice(0) }).catch(() => {});
    }, 1500);
  }, []);

  const more = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed;
  useEffect(() => {
    const node = more.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (channelQuery.isError) {
    return (
      <section className={s.page}>
        <p className={s.empty}>{errorText(channelQuery.error)}</p>
        <Link href="/chat?tab=channels" className={s.secondary}>
          {t("back")}
        </Link>
      </section>
    );
  }
  if (!channel) return <section className={s.page}><p className={s.hint}>{t("loading")}</p></section>;

  const staff = isStaff(channel.role);
  const owner = channel.role === "OWNER";

  return (
    <section className={s.page} style={{ "--channel": channel.accent } as React.CSSProperties}>
      <header className={s.hero}>
        <div className={s.cover}>
          {channel.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(channel.coverUrl)} alt="" />
          ) : null}
          <Link href="/chat?tab=channels" className={s.back} aria-label={t("back")}>
            <ArrowLeft size={20} aria-hidden />
          </Link>
        </div>
        <span className={s.heroAvatar}>
          {channel.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(channel.avatarUrl)} alt="" />
          ) : (
            channel.title.slice(0, 1).toUpperCase()
          )}
        </span>
        <h1>
          {channel.title} {channel.isPublic ? null : <Lock size={16} aria-label={t("private")} />}
        </h1>
        <p className={s.meta}>
          @{channel.username} · {t("subscribersCount", { count: channel.subscribers })}
        </p>
        {channel.description ? <p className={s.description}>{channel.description}</p> : null}
        <div className={s.actions}>
          {!owner ? (
            <button type="button" className={channel.role ? s.secondary : s.primary} disabled={subscribe.isPending} onClick={() => subscribe.mutate()}>
              {channel.role ? t("unsubscribe") : t("subscribe")}
            </button>
          ) : null}
          {channel.role ? (
            <button type="button" className={s.round} onClick={() => notify.mutate()} aria-pressed={channel.notify} aria-label={t("notifications")} title={t("notifications")}>
              {channel.notify ? <Bell size={18} aria-hidden /> : <BellOff size={18} aria-hidden />}
            </button>
          ) : null}
          {channel.isPublic || channel.inviteToken ? (
            <ShareButton path={channel.isPublic ? `/channels/${channel.username}` : `/channels/${channel.username}?invite=${channel.inviteToken}`} title={channel.title} />
          ) : null}
          {staff ? (
            <button type="button" className={s.round} onClick={() => setPanel("members")} aria-label={t("subscribers")} title={t("subscribers")}>
              <Users size={18} aria-hidden />
            </button>
          ) : (
            <button type="button" className={s.round} onClick={() => askReport()} aria-label={t("report")} title={t("report")}>
              <Flag size={18} aria-hidden />
            </button>
          )}
          {owner ? (
            <>
              <button type="button" className={s.round} onClick={() => setPanel("cards")} aria-label={t("slider")} title={t("slider")}>
                <Images size={18} aria-hidden />
              </button>
              <button type="button" className={s.round} onClick={() => setPanel("settings")} aria-label={t("settings")} title={t("settings")}>
                <Settings size={18} aria-hidden />
              </button>
              {!channel.isPublic ? (
                <button type="button" className={s.round} onClick={() => window.confirm(t("confirmResetInvite")) && void channelsFetch(`/${channel.id}`, "PATCH", { resetInvite: true }).then(refresh)} aria-label={t("resetInvite")} title={t("resetInvite")}>
                  <Link2 size={18} aria-hidden />
                </button>
              ) : null}
              <button type="button" className={s.round} onClick={() => window.confirm(t("confirmDelete")) && remove.mutate()} aria-label={t("deleteChannel")} title={t("deleteChannel")}>
                <Trash2 size={18} aria-hidden />
              </button>
            </>
          ) : null}
        </div>
        {note ? <p className={s.hint} role="status">{note}</p> : null}
      </header>

      {channel.sliderEnabled ? <Slider cards={channel.cards} channelTitle={channel.title} onOpenPost={(id) => router.push(`/channels/${channel.username}?post=${id}`)} /> : null}

      {staff ? (
        <button type="button" className={s.compose} onClick={() => setPanel("compose")}>
          <PenSquare size={18} aria-hidden /> {t("newPost")}
        </button>
      ) : null}
      {single ? (
        <Link href={`/channels/${channel.username}`} className={s.secondary}>
          {t("allPosts")}
        </Link>
      ) : null}

      <div className={s.feed}>
        {posts.map((post) => (
          <PostCard key={post.id} post={post} channelTitle={channel.title} username={channel.username} staff={staff} onEdit={() => setEditing(post)} onReport={() => askReport(post.id)} onSeen={onSeen} />
        ))}
        {feed.isSuccess && !posts.length ? <p className={s.empty}>{t("noPosts")}</p> : null}
        {feed.isError ? <p className={s.error}>{errorText(feed.error)}</p> : null}
        <div ref={more} className={s.sentinel} />
      </div>

      {panel === "settings" ? (
        <ChannelForm
          channel={channel}
          onClose={() => setPanel(null)}
          onSaved={(next) => {
            setPanel(null);
            if (next !== username) router.replace(`/channels/${next}`);
          }}
        />
      ) : null}
      {panel === "cards" ? <CardsEditor channel={channel} posts={posts} onClose={() => setPanel(null)} /> : null}
      {panel === "members" ? <MembersSheet channel={channel} onClose={() => setPanel(null)} /> : null}
      {panel === "compose" || editing ? (
        <PostComposer
          channel={channel.id}
          post={editing ?? undefined}
          onClose={() => {
            setPanel(null);
            setEditing(null);
          }}
        />
      ) : null}
    </section>
  );
}
