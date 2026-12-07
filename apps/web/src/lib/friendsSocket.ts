import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { usersDirectoryQueryKey } from "@/lib/queries/usersQueries";

type Sock = { on: (e: string, cb: () => void) => unknown; off: (e: string, cb: () => void) => unknown };

/** Сервер сообщил, что дружба изменилась (новая заявка, принятие, удаление): обновляем списки и отношения. */
export function attachFriendsListener(socket: Sock, queryClient: QueryClient): () => void {
  const handler = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.friends.list() });
    void queryClient.invalidateQueries({ queryKey: ["friends", "relation"] });
    void queryClient.invalidateQueries({ queryKey: usersDirectoryQueryKey() });
  };
  socket.on("friends:changed", handler);
  return () => {
    socket.off("friends:changed", handler);
  };
}
