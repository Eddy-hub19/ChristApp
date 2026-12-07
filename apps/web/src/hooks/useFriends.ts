"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchFriendRelation, fetchFriends, sendFriendAction, type FriendAction, type FriendRelation, type FriendsList } from "@/lib/friendsApi";
import { queryKeys } from "@/lib/queryKeys";
import { usersDirectoryQueryKey } from "@/lib/queries/usersQueries";

/** Друзья и заявки. Живые обновления (`friends:changed`) инвалидируют ключ из PresenceSocket. */
export function useFriendsList(enabled = true) {
  return useQuery({ queryKey: queryKeys.friends.list(), queryFn: fetchFriends, enabled, staleTime: 60_000 });
}

export function useFriendRelation(userId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.friends.relation(userId),
    queryFn: () => fetchFriendRelation(userId),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

/** Добавить / принять / удалить: отношение обновляется сразу из ответа сервера, списки - перезапросом. */
export function useFriendAction(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: FriendAction) => sendFriendAction(userId, action),
    onSuccess: (relation: FriendRelation) => {
      queryClient.setQueryData(queryKeys.friends.relation(userId), relation);
      void queryClient.invalidateQueries({ queryKey: queryKeys.friends.list() });
      // «был в сети» в справочнике зависит от дружбы
      void queryClient.invalidateQueries({ queryKey: usersDirectoryQueryKey() });
    },
  });
}

export type { FriendsList };
