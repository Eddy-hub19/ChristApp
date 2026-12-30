import { useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { usePresenceSocket } from "@/components/PresenceSocket/PresenceSocket";
import { usePlayer, type AudioTrack } from "@/providers/playerContext";
import { ChannelError, channelKeys, channelsFetch, type ChannelSummary } from "./api";

/** Мои каналы и подписки; новая публикация приходит по сокету. */
export function useMyChannels() {
  const queryClient = useQueryClient();
  const { socket } = usePresenceSocket();
  useEffect(() => {
    if (!socket) return;
    const refresh = () => void queryClient.invalidateQueries({ queryKey: channelKeys.all });
    socket.on("channel:post", refresh);
    return () => {
      socket.off("channel:post", refresh);
    };
  }, [socket, queryClient]);
  return useQuery({ queryKey: channelKeys.mine, queryFn: () => channelsFetch<ChannelSummary[]>(""), staleTime: 60_000 });
}

/** Текст ошибки по коду сервера. */
export function useChannelError() {
  const t = useTranslations("channels.errors");
  return useCallback(
    (error: unknown) => {
      const code = error instanceof ChannelError ? error.code : "failed";
      return t.has(code) ? t(code) : t("failed");
    },
    [t],
  );
}

/** Треки каналов играет общий плеер приложения. */
export function useChannelAudio() {
  const player = usePlayer();
  return {
    isPlaying: (id: string) => player.isPlaying && player.currentTrack?.id === id,
    toggle: (track: AudioTrack) => {
      // у закрытого файла адрес с пропуском меняется при каждом ответе сервера: играющий трек не перезапускаем
      const current = player.currentTrack;
      player.toggleTrack(current?.id === track.id ? current : track);
    },
  };
}
