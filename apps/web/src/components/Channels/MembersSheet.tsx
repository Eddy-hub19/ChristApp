import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shield, ShieldOff, UserMinus } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { channelKeys, channelsFetch, type Channel, type ChannelMember } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import s from "./Channels.module.scss";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import { getInitials } from "@/lib/utils";
import PresenceDot from "@/components/Presence/PresenceDot";
import presence from "@/components/Presence/PresenceDot.module.scss";

/** Подписчики видны только владельцу и администраторам. */
export default function MembersSheet({ channel, onClose }: { channel: Channel; onClose: () => void }) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const queryClient = useQueryClient();
  const members = useQuery({ queryKey: channelKeys.members(channel.id), queryFn: () => channelsFetch<ChannelMember[]>(`/${channel.id}/members`) });
  const change = useMutation({
    mutationFn: ({ id, role }: { id: string; role: "ADMIN" | "SUBSCRIBER" | "REMOVE" }) =>
      role === "REMOVE" ? channelsFetch(`/${channel.id}/members/${id}`, "DELETE") : channelsFetch(`/${channel.id}/members/${id}/role`, "POST", { role }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: channelKeys.all }),
  });

  return (
    <Sheet open title={t("subscribers")} onClose={onClose}>
      <ul className={s.members}>
        {(members.data ?? []).map((m) => (
          <li key={m.id}>
            <span className={presence.wrap} data-avatar>
              <AvatarWithFallback src={resolvePublicAvatarUrl(m.avatarUrl)} initials={getInitials(m.nickname || m.username)} colorSeed={m.id} width={38} height={38} imageClassName={s.reactorAvatar} fallbackClassName={s.reactorInitials} />
              <PresenceDot userId={m.id} />
            </span>
            <span>
              <strong>{m.nickname || m.username}</strong>
              <small>
                @{m.username} · {t(`roles.${m.role}`)}
              </small>
            </span>
            {channel.role === "OWNER" && m.role !== "OWNER" ? (
              <button type="button" className={s.iconButton} onClick={() => change.mutate({ id: m.id, role: m.role === "ADMIN" ? "SUBSCRIBER" : "ADMIN" })} aria-label={m.role === "ADMIN" ? t("removeAdmin") : t("makeAdmin")} title={m.role === "ADMIN" ? t("removeAdmin") : t("makeAdmin")}>
                {m.role === "ADMIN" ? <ShieldOff size={16} aria-hidden /> : <Shield size={16} aria-hidden />}
              </button>
            ) : null}
            {m.role === "SUBSCRIBER" || (channel.role === "OWNER" && m.role === "ADMIN") ? (
              <button type="button" className={s.iconButton} onClick={() => window.confirm(t("confirmRemoveMember")) && change.mutate({ id: m.id, role: "REMOVE" })} aria-label={t("remove")}>
                <UserMinus size={16} aria-hidden />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {members.isError || change.isError ? <p className={s.error}>{errorText(members.error ?? change.error)}</p> : null}
    </Sheet>
  );
}
