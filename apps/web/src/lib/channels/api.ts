import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import type { ActiveEffect } from "@/lib/liveEffects";
import type { Song } from "@/lib/songs/model";

export type ChannelRole = "OWNER" | "ADMIN" | "SUBSCRIBER" | null;
export type ChannelAccess = "PUBLIC" | "SUBSCRIBERS";

export type ChannelSummary = {
  id: string;
  username: string;
  title: string;
  description: string;
  accent: string;
  isPublic: boolean;
  subscribers: number;
  avatarUrl: string | null;
  role: ChannelRole;
  lastPostAt: string | null;
  unread: boolean;
};

export type ChannelExplore = { recommended: ChannelSummary[]; channels: ChannelSummary[]; nextPage: number | null };

export type ChannelCard = {
  id?: string;
  title: string;
  description: string;
  text: string;
  postId: string | null;
  imageUrl: string | null;
  audioUrl: string | null;
  audioTitle: string;
  imageAssetId: string | null;
  audioAssetId: string | null;
  wide: boolean;
};

export type ChannelDesign = {
  background: "default" | "image" | "color" | "gradient";
  colors: string[];
  angle: number;
  dim: number;
  cardOpacity: number;
  accent2: string | null;
  imageAssetId: string | null;
  imageUrl: string | null;
  effects: ActiveEffect[];
};

export type SliderSize = "small" | "medium" | "large";
export type ChannelSection = { id: string; title: string; visible: boolean };

export type Channel = Omit<ChannelSummary, "lastPostAt" | "unread"> & {
  coverUrl: string | null;
  sliderEnabled: boolean;
  notify: boolean;
  inviteToken: string | null;
  cards: ChannelCard[];
  sliderSize: SliderSize;
  sliderAuto: boolean;
  commentsEnabled: boolean;
  design: ChannelDesign;
  /** VIP у владельца действует - эффекты канала показываются. */
  effectsActive: boolean;
  sections: ChannelSection[];
  collections: number;
  songs: number;
};

export type Attachment = {
  type: "image" | "audio";
  assetId: string;
  coverAssetId: string | null;
  title: string;
  artist: string;
  description: string;
  url: string | null;
  coverUrl: string | null;
  durationSec: number;
};

export type ChannelPost = {
  id: string;
  createdAt: string;
  editedAt: string | null;
  pinned: boolean;
  access: ChannelAccess;
  locked: boolean;
  views: number;
  text: string;
  attachments: Attachment[];
  reactions: { emoji: string; count: number; mine: boolean }[];
  sectionId: string | null;
  saved: boolean;
  /** null - комментарии выключены. */
  comments: number | null;
  commentsEnabled: boolean;
  poll: Poll | null;
  song: Song | null;
};

export type SongListItem = {
  postId: string;
  title: string;
  artist: string;
  album: string;
  songKey: string;
  bpm: number | null;
  saved: boolean;
  collections: string[];
  coverUrl: string | null;
  audio: { assetId: string; url: string | null; durationSec: number } | null;
};

export type Poll = {
  question: string;
  options: string[];
  multiple: boolean;
  mine: number[];
  voters: number;
  /** null - итоги откроются после голоса. */
  counts: number[] | null;
  locked: boolean;
};

export type CommentAuthor = { id: string; username: string; nickname: string | null; avatarUrl: string | null };
export type Comment = { id: string; text: string; createdAt: string; author: CommentAuthor; canDelete: boolean };
export type CommentThread = Comment & { replies: Comment[] };

export type CollectionTrack = {
  postId: string;
  assetId: string;
  locked: boolean;
  title: string;
  artist: string;
  url: string | null;
  coverUrl: string | null;
  durationSec: number;
};
export type Collection = { id: string; title: string; description: string; coverAssetId: string | null; coverUrl: string | null; tracks: CollectionTrack[] };
export type SavedPost = { post: ChannelPost; channel: { id: string; username: string; title: string; accent: string } };

export type ChannelMember = { id: string; username: string; nickname: string | null; avatarUrl: string | null; role: Exclude<ChannelRole, null> };

export const REACTIONS = ["❤️", "🙏", "🔥", "👍", "😊", "😢"];
export const isStaff = (role: ChannelRole | undefined) => role === "OWNER" || role === "ADMIN";

export const channelKeys = {
  all: ["channels"] as const,
  mine: ["channels", "mine"] as const,
  explore: ["channels", "explore"] as const,
  search: (q: string) => ["channels", "search", q] as const,
  one: (ref: string) => ["channels", "one", ref] as const,
  posts: (ref: string, post?: string, section?: string) => ["channels", "posts", ref, post ?? "", section ?? ""] as const,
  collections: (ref: string) => ["channels", "collections", ref] as const,
  tracks: (ref: string) => ["channels", "tracks", ref] as const,
  comments: (postId: string) => ["channels", "comments", postId] as const,
  saved: ["channels", "saved"] as const,
  members: (ref: string) => ["channels", "members", ref] as const,
};

export class ChannelError extends Error {
  constructor(
    public code: string,
    public status: number,
  ) {
    super(code);
  }
}

export async function channelsFetch<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await apiFetch(`${getHttpApiBase()}/channels${path}`, {
    method,
    headers: { Authorization: `Bearer ${getAuthToken()}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = (await res.json().catch(() => null)) as { message?: unknown } | null;
  if (!res.ok) throw new ChannelError(typeof data?.message === "string" ? data.message : "failed", res.status);
  return data as T;
}

/** Открытые файлы приходят ссылкой CDN, закрытые - путём на наш сервер. */
export function mediaUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  return url.startsWith("/") ? `${getHttpApiBase()}${url}` : url;
}

export type UploadKind = "avatar" | "cover" | "image" | "audio";

const ACCEPT: Record<UploadKind, RegExp> = {
  avatar: /\.(jpe?g|png|webp|gif|heic)$/i,
  cover: /\.(jpe?g|png|webp|gif|heic)$/i,
  image: /\.(jpe?g|png|webp|gif|heic)$/i,
  audio: /\.(mp3|m4a|aac|ogg|wav)$/i,
};

type Ticket = { assetId: string; uploadUrl: string; fields: Record<string, string | number>; maxBytes: number };
export type Uploaded = { assetId: string; url: string; durationSec: number };

/** Прямая загрузка в Cloudinary по подписи сервера: подпись → файл с прогрессом → проверка на сервере. */
export async function uploadToChannel(
  ref: string,
  file: File,
  options: { kind: UploadKind; access?: ChannelAccess; purpose?: "decor"; onProgress?: (share: number) => void },
): Promise<Uploaded> {
  if (!ACCEPT[options.kind].test(file.name)) throw new ChannelError("format_invalid", 400);
  const ticket = await channelsFetch<Ticket>(`/${ref}/uploads`, "POST", {
    kind: options.kind,
    access: options.access ?? "PUBLIC",
    purpose: options.purpose,
  });
  if (file.size > ticket.maxBytes) throw new ChannelError("file_too_large", 400);
  const form = new FormData();
  for (const [key, value] of Object.entries(ticket.fields)) form.append(key, String(value));
  form.append("file", file);
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", ticket.uploadUrl);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) options.onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new ChannelError("upload_failed", xhr.status)));
    xhr.onerror = () => reject(new ChannelError("upload_failed", 0));
    xhr.send(form);
  });
  return channelsFetch<Uploaded>(`/uploads/${ticket.assetId}/complete`, "POST");
}
