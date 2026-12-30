"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bell, BellOff, EyeOff, Flag, Images, LayoutList, Link2, Lock, Palette, PenSquare, Settings, Trash2, Users } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { forgetPostLoginPath, rememberPostLoginPath } from "@/lib/postLoginRedirect";
import { Link, useRouter } from "@/i18n/navigation";
import { channelKeys, channelsFetch, isStaff, mediaUrl, type Channel, type ChannelPost } from "@/lib/channels/api";
import { useChannelError, useMyChannels } from "@/lib/channels/hooks";
import { usePlayer } from "@/providers/playerContext";
import { backdropOf, channelVars } from "@/lib/channels/design";
import CardsEditor from "./CardsEditor";
import ChannelShare from "./ChannelShare";
import ChannelMenu, { type MenuItem } from "./ChannelMenu";
import Collections from "./Collections";
import { LiveEffectsStage } from "@/components/LiveEffects/LiveEffectsStage";
import { holdGlobalStage } from "@/lib/liveEffects";
import Songbook from "@/components/Songs/Songbook";
import DesignEditor from "./DesignEditor";
import SectionsEditor from "./SectionsEditor";
import ChannelForm from "./ChannelForm";
import MembersSheet from "./MembersSheet";
import PostCard from "./PostCard";
import PostComposer from "./PostComposer";
import Slider from "./Slider";
import s from "./Channels.module.scss";

type Feed = { nextCursor: string | null; posts: ChannelPost[] };
type Panel = "settings" | "design" | "sections" | "cards" | "members" | "compose" | null;
const COLLECTIONS = "collections";
const SONGS = "songs";

export default function ChannelScreen({ username }: { username: string }) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const router = useRouter();
  const params = useSearchParams();
  const invite = params.get("invite") ?? "";
  const single = params.get("post") ?? "";
  const queryClient = useQueryClient();
  const { user } = useAuth({ redirectIfUnauthenticated: "/" });
  const { setRoomQueue, currentTrack } = usePlayer();
  const playingCollection = Boolean(currentTrack?.roomId?.startsWith("collection:"));
  const [tab, setTab] = useState("");
  const [expanded, setExpanded] = useState(false);
  const section = tab === COLLECTIONS || tab === SONGS ? "" : tab;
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
  const effects = channel?.effectsActive ? (channel.design.effects ?? []) : [];
  const hasEffects = effects.length > 0;
  // у канала свои эффекты: личные на это время ставим на паузу, чтобы не накладывались
  useEffect(() => (hasEffects ? holdGlobalStage() : undefined), [hasEffects]);

  const feed = useInfiniteQuery({
    queryKey: channelKeys.posts(username, single, section),
    queryFn: ({ pageParam }) => {
      const search = new URLSearchParams();
      if (pageParam) search.set("cursor", pageParam);
      if (invite) search.set("invite", invite);
      if (single) search.set("post", single);
      if (section) search.set("section", section);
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
    // идёт «Слушать всё» - очередь коллекции не подменяем лентой
    if (!channel || playingCollection) return;
    const tracks = (feed.data?.pages.flatMap((p) => p.posts) ?? []).flatMap((p) =>
      p.attachments.flatMap((a) =>
        a.type === "audio" && a.url ? [{ id: a.assetId, audioUrl: mediaUrl(a.url)!, title: a.title || channel.title, artist: a.artist || channel.title, cover: mediaUrl(a.coverUrl), roomId: `channel:${channel.id}` }] : [],
      ),
    );
    setRoomQueue(`channel:${channel.id}`, tracks.length ? tracks : null);
  }, [channel, feed.data, setRoomQueue, playingCollection]);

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
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, tab]);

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
  const backdrop = backdropOf(channel.design);
  const showCollections = channel.collections > 0 || staff;
  const showSongs = channel.songs > 0;
  const menu: MenuItem[] = [
    ...(owner
      ? [
          { key: "settings", label: t("settings"), icon: Settings, run: () => setPanel("settings") },
          { key: "design", label: t("design"), icon: Palette, run: () => setPanel("design") },
          { key: "sections", label: t("sections"), icon: LayoutList, run: () => setPanel("sections") },
          { key: "cards", label: t("slider"), icon: Images, run: () => setPanel("cards") },
        ]
      : []),
    { key: "members", label: t("subscribers"), icon: Users, run: () => setPanel("members") },
    ...(owner && !channel.isPublic
      ? [{ key: "invite", label: t("resetInvite"), icon: Link2, run: () => void (window.confirm(t("confirmResetInvite")) && channelsFetch(`/${channel.id}`, "PATCH", { resetInvite: true }).then(refresh)) }]
      : []),
    ...(owner ? [{ key: "delete", label: t("deleteChannel"), icon: Trash2, danger: true, run: () => void (window.confirm(t("confirmDelete")) && remove.mutate()) }] : []),
  ];

  return (
    <section className={s.page} style={channelVars(channel.accent, channel.design)} data-custom={backdrop ? true : undefined}>
      {backdrop ? <div className={s.backdrop} style={backdrop} aria-hidden /> : null}
      {hasEffects ? <LiveEffectsStage effects={effects} scope="screen" /> : null}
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
        <div className={s.heroRow}>
          <span className={s.heroAvatar}>
            {channel.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaUrl(channel.avatarUrl)} alt="" />
            ) : (
              channel.title.slice(0, 1).toUpperCase()
            )}
          </span>
          <div>
            <h1>
              {channel.title} {channel.isPublic ? null : <Lock size={14} aria-label={t("private")} />}
            </h1>
            <p className={s.meta}>
              @{channel.username} · {t("subscribersCount", { count: channel.subscribers })}
            </p>
          </div>
        </div>
        {channel.description ? (
          <button type="button" className={s.description} data-expanded={expanded || undefined} aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
            {channel.description}
          </button>
        ) : null}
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
            <ChannelShare path={channel.isPublic ? `/channels/${channel.username}` : `/channels/${channel.username}?invite=${channel.inviteToken}`} title={channel.title} />
          ) : null}
          <span className={s.spacer} />
          {staff ? (
            <ChannelMenu items={menu} />
          ) : (
            <button type="button" className={s.round} onClick={() => askReport()} aria-label={t("report")} title={t("report")}>
              <Flag size={18} aria-hidden />
            </button>
          )}
        </div>
        {note ? <p className={s.hint} role="status">{note}</p> : null}
      </header>

      {channel.sliderEnabled ? <Slider cards={channel.cards} channelTitle={channel.title} size={channel.sliderSize} auto={channel.sliderAuto} onOpenPost={(id) => router.push(`/channels/${channel.username}?post=${id}`)} /> : null}

      {!single && (channel.sections.length || showCollections || showSongs) ? (
        <nav className={s.tabsRow} aria-label={t("sections")}>
          <button type="button" className={s.chip} aria-pressed={tab === ""} onClick={() => setTab("")}>
            {t("home")}
          </button>
          {channel.sections.map((x) => (
            <button key={x.id} type="button" className={s.chip} aria-pressed={tab === x.id} onClick={() => setTab(x.id)}>
              {x.visible ? null : <EyeOff size={13} aria-label={t("hidden")} />}
              {x.title}
            </button>
          ))}
          {showSongs ? (
            <button type="button" className={s.chip} aria-pressed={tab === SONGS} onClick={() => setTab(SONGS)}>
              {t("songsTab")}
            </button>
          ) : null}
          {showCollections ? (
            <button type="button" className={s.chip} aria-pressed={tab === COLLECTIONS} onClick={() => setTab(COLLECTIONS)}>
              {t("collections")}
            </button>
          ) : null}
        </nav>
      ) : null}

      {tab === COLLECTIONS && !single ? (
        <Collections channel={channel} staff={staff} invite={invite} />
      ) : tab === SONGS && !single ? (
        <Songbook channel={channel} invite={invite} />
      ) : (
        <>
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
              <PostCard
                key={post.id}
                post={post}
                channelId={channel.id}
                owner={channel.role === "OWNER"}
                invite={channel.isPublic ? null : channel.inviteToken}
                channelTitle={channel.title}
                username={channel.username}
                member={Boolean(channel.role)}
                staff={staff}
                onEdit={() => setEditing(post)}
                onReport={() => askReport(post.id)}
                onSeen={onSeen}
              />
            ))}
            {feed.isSuccess && !posts.length ? <p className={s.empty}>{t("noPosts")}</p> : null}
            {feed.isError ? <p className={s.error}>{errorText(feed.error)}</p> : null}
            <div ref={more} className={s.sentinel} />
          </div>
        </>
      )}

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
      {panel === "design" ? <DesignEditor channel={channel} onClose={() => setPanel(null)} /> : null}
      {panel === "sections" ? <SectionsEditor channel={channel} onClose={() => setPanel(null)} /> : null}
      {panel === "cards" ? <CardsEditor channel={channel} posts={posts} onClose={() => setPanel(null)} /> : null}
      {panel === "members" ? <MembersSheet channel={channel} onClose={() => setPanel(null)} /> : null}
      {panel === "compose" || editing ? (
        <PostComposer
          channel={channel.id}
          sections={channel.sections}
          defaultSection={section}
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
