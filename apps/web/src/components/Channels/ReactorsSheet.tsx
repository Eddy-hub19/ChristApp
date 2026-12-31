import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import Sheet from "@/components/Cinema/Sheet";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import { channelsFetch, type CommentAuthor } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import { getInitials } from "@/lib/utils";
import s from "./Channels.module.scss";
import PresenceDot from "@/components/Presence/PresenceDot";
import presence from "@/components/Presence/PresenceDot.module.scss";

type Reactor = CommentAuthor & { emojis: string[] };

/** Кто отреагировал на публикацию. Открывает только владелец канала, сервер это проверяет. */
export default function ReactorsSheet({ postId, onClose }: { postId: string; onClose: () => void }) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const people = useQuery({ queryKey: ["channels", "reactors", postId], queryFn: () => channelsFetch<Reactor[]>(`/posts/${postId}/reactions`), staleTime: 0 });

  return (
    <Sheet open title={t("reactors")} onClose={onClose}>
      <ul className={s.members}>
        {(people.data ?? []).map((person) => {
          const name = person.nickname || person.username;
          return (
            <li key={person.id}>
              <span className={presence.wrap} data-avatar>
                <AvatarWithFallback src={resolvePublicAvatarUrl(person.avatarUrl)} initials={getInitials(name)} colorSeed={person.id} width={38} height={38} imageClassName={s.reactorAvatar} fallbackClassName={s.reactorInitials} />
                <PresenceDot userId={person.id} />
              </span>
              <span>
                <strong>{name}</strong>
                <small>@{person.username}</small>
              </span>
              <b className={s.reactorEmojis}>{person.emojis.join(" ")}</b>
            </li>
          );
        })}
      </ul>
      {people.isPending ? <p className={s.hint}>…</p> : null}
      {people.data?.length === 0 ? <p className={s.hint}>{t("reactorsEmpty")}</p> : null}
      {people.isError ? <p className={s.error}>{errorText(people.error)}</p> : null}
    </Sheet>
  );
}
