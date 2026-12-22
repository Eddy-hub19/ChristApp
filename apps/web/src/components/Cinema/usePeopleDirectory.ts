"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePresenceSocket } from "@/components/PresenceSocket/PresenceSocket";
import { getDirectTargetUserId, type RoomSocketItem } from "@/lib/chatRooms";
import { usersDirectoryQueryOptions } from "@/lib/queries/usersQueries";
import { useEnsureUsers } from "@/hooks/useEnsureUsers";
import { useUserSearch } from "@/hooks/useUserSearch";
import { usePresenceOnline } from "@/hooks/usePresenceOnline";
import { laterIso } from "@/lib/memberActivity";
import { filterTesterUsers } from "@/lib/testerUsers";

export type DirectoryPerson = {
  id: string;
  username: string;
  nickname: string | null;
  avatarUrl: string | null;
  /** Є особистий чат із цією людиною — показуємо першою. */
  isChatPartner: boolean;
  isOnline: boolean;
  lastSeenAt: string | null;
};

/**
 * Люди для запрошення: співрозмовники з особистих чатів + перша сторінка довідника;
 * пошук за ніком іде на сервер (`setSearch`), а не по повному списку на клієнті.
 */
export function usePeopleDirectory(currentUserId: string | undefined) {
  const [search, setSearch] = useState("");
  const { socket } = usePresenceSocket();
  const { onlineIds, lastSeenById } = usePresenceOnline(Boolean(currentUserId));
  const [partnerIds, setPartnerIds] = useState<Set<string>>(() => new Set());

  const directory = useQuery({
    ...usersDirectoryQueryOptions(),
    enabled: Boolean(currentUserId),
    staleTime: 60_000,
  });
  // лист закрыт (id не передан) — строка поиска сбрасывается вместе с полем ввода
  useEffect(() => {
    if (!currentUserId) setSearch("");
  }, [currentUserId]);
  const searchState = useUserSearch(search, Boolean(currentUserId));
  // співрозмовники можуть бути за межами першої сторінки — підтягуємо їх за id
  useEnsureUsers([...partnerIds], Boolean(currentUserId));

  useEffect(() => {
    if (!socket || !currentUserId) return;
    const onMyRooms = (payload: { rooms?: RoomSocketItem[] }) => {
      const ids = new Set<string>();
      for (const room of payload?.rooms ?? []) {
        const peer = getDirectTargetUserId(room.title, currentUserId);
        if (peer) ids.add(peer);
      }
      setPartnerIds(ids);
    };
    socket.on("myRooms", onMyRooms);
    socket.emit("getMyRooms");
    return () => {
      socket.off("myRooms", onMyRooms);
    };
  }, [socket, currentUserId]);

  const people = useMemo<DirectoryPerson[]>(() => {
    const base = (directory.data ?? []) as Array<{
        id: string;
        username?: string;
        nickname?: string | null;
        avatarUrl?: string | null;
        isActive?: boolean;
        lastSeenAt?: string | null;
      }>;
    // коли відповідь сервера готова — показуємо її; поки йде запит, PeoplePicker фільтрує вже відомих локально; інакше — відомих людей (перша сторінка + партнери)
    const source = searchState.hasQuery && !searchState.isSearching
      ? (searchState.results as unknown as typeof base)
      : base;
    const rows = filterTesterUsers(
      source as Array<{
        id: string;
        username?: string;
        nickname?: string | null;
        avatarUrl?: string | null;
        isActive?: boolean;
        lastSeenAt?: string | null;
      }>,
    );
    return rows
      .filter((u) => u.id !== currentUserId && u.isActive !== false)
      .map((u) => ({
        id: u.id,
        username: u.username ?? "",
        nickname: u.nickname ?? null,
        avatarUrl: u.avatarUrl ?? null,
        isChatPartner: partnerIds.has(u.id),
        isOnline: onlineIds.has(u.id),
        lastSeenAt: laterIso(u.lastSeenAt, lastSeenById.get(u.id)),
      }));
  }, [directory.data, searchState.hasQuery, searchState.isSearching, searchState.results, currentUserId, partnerIds, onlineIds, lastSeenById]);

  return {
    people,
    isLoading: directory.isLoading,
    isSearching: searchState.isSearching,
    setSearch,
  };
}
