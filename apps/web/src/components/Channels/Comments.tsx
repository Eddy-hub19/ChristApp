import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CornerDownRight, Send, Trash2, X } from "lucide-react";
import { channelKeys, channelsFetch, type Comment, type CommentThread } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import s from "./Channels.module.scss";
import PresenceDot from "@/components/Presence/PresenceDot";
import presence from "@/components/Presence/PresenceDot.module.scss";

type Page = { nextCursor: string | null; comments: CommentThread[] };

/** Комментарии публикации с ответами в один уровень. Загружаются только когда их открыли. */
export default function Comments({ postId, member }: { postId: string; member: boolean }) {
  const t = useTranslations("channels");
  const locale = useLocale();
  const errorText = useChannelError();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [reply, setReply] = useState<{ id: string; name: string } | null>(null);
  const list = useInfiniteQuery({
    queryKey: channelKeys.comments(postId),
    queryFn: ({ pageParam }) => channelsFetch<Page>(`/posts/${postId}/comments${pageParam ? `?cursor=${pageParam}` : ""}`),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const refresh = () =>
    Promise.all([queryClient.invalidateQueries({ queryKey: channelKeys.comments(postId) }), queryClient.invalidateQueries({ queryKey: ["channels", "posts"] })]);
  const send = useMutation({
    mutationFn: () => channelsFetch(`/posts/${postId}/comments`, "POST", { text, parentId: reply?.id }),
    onSuccess: async () => {
      setText("");
      setReply(null);
      await refresh();
    },
  });
  const remove = useMutation({ mutationFn: (id: string) => channelsFetch(`/comments/${id}`, "DELETE"), onSettled: refresh });
  const date = new Intl.DateTimeFormat(locale === "ua" ? "uk" : locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const threads = list.data?.pages.flatMap((p) => p.comments) ?? [];

  const item = (c: Comment, rootId: string) => {
    const name = c.author.nickname || c.author.username;
    const avatar = resolvePublicAvatarUrl(c.author.avatarUrl);
    return (
      <div className={s.comment}>
        <span className={presence.wrap} data-avatar>
        <span className={s.commentAvatar}>
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" loading="lazy" />
          ) : (
            name.slice(0, 1).toUpperCase()
          )}
        </span>
          <PresenceDot userId={c.author.id} />
        </span>
        <div>
          <strong>{name}</strong> <time dateTime={c.createdAt}>{date.format(new Date(c.createdAt))}</time>
          <p>{c.text}</p>
          {member ? (
            <button type="button" className={s.linkButton} onClick={() => setReply({ id: rootId, name })}>
              {t("reply")}
            </button>
          ) : null}
        </div>
        {c.canDelete ? (
          <button type="button" className={s.iconButton} onClick={() => window.confirm(t("confirmDeleteComment")) && remove.mutate(c.id)} aria-label={t("remove")}>
            <Trash2 size={14} aria-hidden />
          </button>
        ) : null}
      </div>
    );
  };

  return (
    <div className={s.comments}>
      {member ? (
        <form
          className={s.commentForm}
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim() && !send.isPending) send.mutate();
          }}
        >
          {reply ? (
            <span className={s.replyTo}>
              <CornerDownRight size={13} aria-hidden /> {reply.name}
              <button type="button" className={s.iconButton} onClick={() => setReply(null)} aria-label={t("remove")}>
                <X size={13} aria-hidden />
              </button>
            </span>
          ) : null}
          <input className={s.input} value={text} maxLength={1000} placeholder={t("commentPlaceholder")} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className={s.round} disabled={!text.trim() || send.isPending} aria-label={t("send")}>
            <Send size={16} aria-hidden />
          </button>
        </form>
      ) : (
        <p className={s.hint}>{t("subscribeToComment")}</p>
      )}
      {send.isError ? <p className={s.error} role="alert">{errorText(send.error)}</p> : null}
      {list.isError ? <p className={s.error}>{errorText(list.error)}</p> : null}
      {list.isLoading ? <p className={s.hint}>{t("loading")}</p> : null}
      {threads.map((thread) => (
        <div key={thread.id}>
          {item(thread, thread.id)}
          {thread.replies.length ? (
            <div className={s.replies}>
              {thread.replies.map((r) => (
                <div key={r.id}>{item(r, thread.id)}</div>
              ))}
            </div>
          ) : null}
        </div>
      ))}
      {list.hasNextPage ? (
        <button type="button" className={s.linkButton} disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {t("moreComments")}
        </button>
      ) : null}
    </div>
  );
}
