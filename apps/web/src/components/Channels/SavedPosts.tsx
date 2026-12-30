import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@/i18n/navigation";
import { channelKeys, channelsFetch, type SavedPost } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import PostCard from "./PostCard";
import s from "./Channels.module.scss";

const noop = () => {};

/** Сохранённые публикации из всех каналов. */
export default function SavedPosts() {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const list = useQuery({ queryKey: channelKeys.saved, queryFn: () => channelsFetch<SavedPost[]>("/saved") });
  return (
    <div className={s.feed}>
      {list.isLoading ? <p className={s.hint}>{t("loading")}</p> : null}
      {list.isError ? <p className={s.error}>{errorText(list.error)}</p> : null}
      {list.data && !list.data.length ? <p className={s.empty}>{t("noSaved")}</p> : null}
      {list.data?.map(({ post, channel }) => (
        <div key={post.id} className={s.savedItem} style={{ "--channel": channel.accent } as React.CSSProperties}>
          <Link href={`/channels/${channel.username}`} className={s.linkButton} prefetch={false}>
            {channel.title}
          </Link>
          <PostCard post={post} channelId={channel.id} channelTitle={channel.title} username={channel.username} member staff={false} onSeen={noop} />
        </div>
      ))}
    </div>
  );
}
