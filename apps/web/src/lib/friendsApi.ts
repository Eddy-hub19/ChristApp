import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

/** none - не знакомы, outgoing - я подал заявку, incoming - мне подали заявку, friends - друзья. */
export type FriendRelation = "none" | "friends" | "outgoing" | "incoming";

export type FriendUser = {
  id: string;
  username: string;
  nickname: string | null;
  avatarUrl: string | null;
  /** Есть только у друзей: сервер не отдаёт «был в сети» никому больше. */
  lastSeenAt?: string | null;
};

export type FriendsList = { friends: FriendUser[]; incoming: FriendUser[]; outgoing: FriendUser[] };
export type FriendAction = "add" | "accept" | "remove";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(`${getHttpApiBase()}/friends${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${getAuthToken() ?? ""}` },
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json() as Promise<T>;
}

export const fetchFriends = () => call<FriendsList>("");

export async function fetchFriendRelation(userId: string): Promise<FriendRelation> {
  return (await call<{ relation: FriendRelation }>(`/relation/${encodeURIComponent(userId)}`)).relation;
}

export async function sendFriendAction(userId: string, action: FriendAction): Promise<FriendRelation> {
  const id = encodeURIComponent(userId);
  const res =
    action === "add"
      ? await call<{ relation: FriendRelation }>(`/${id}`, { method: "POST" })
      : action === "accept"
        ? await call<{ relation: FriendRelation }>(`/${id}/accept`, { method: "POST" })
        : await call<{ relation: FriendRelation }>(`/${id}`, { method: "DELETE" });
  return res.relation;
}
