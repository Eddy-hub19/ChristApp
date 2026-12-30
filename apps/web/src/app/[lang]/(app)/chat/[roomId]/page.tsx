"use client";

import { trackFeature } from "@/lib/features";
import ChatWindow from "@/components/ChatWindow/ChatWindow";
import styles from "./chatRoom.module.scss";
import MessageInput from "@/components/MessageInput/MessageInput";
import {
  isMessageFromCurrentUser,
  type AppReactionType,
  type Message,
  type MessageReply,
} from "@/types/message";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import createSocket from "socket.io-client";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { getInitials } from "@/lib/utils";
import { resolvePublicAvatarUrl } from "@/lib/avatarUrl";
import { useAuth } from "@/hooks/useAuth";
import { AUTH_CHANGED_EVENT, getAuthToken } from "@/lib/auth";
import { ensureAccessToken } from "@/lib/authSession";
import { dispatchChatUnreadChangedEvent } from "@/lib/chatUnreadEvents";
import { dismissRoomNotificationsLocally } from "@/lib/chatRoomNotifications";
import { clearServerViewState } from "@/lib/viewStateBeacon";
import { attachPresenceReporter } from "@/lib/presenceReporter";
import { applyDelta, applySnapshot, type OnlineState } from "@/lib/onlineDelta";
import { usePresenceSocket } from "@/components/PresenceSocket/PresenceSocket";
import { useChatSplit } from "@/hooks/useChatSplit";
import { useEnsureUsers } from "@/hooks/useEnsureUsers";
import { useUserSearch } from "@/hooks/useUserSearch";
import { useUsersTotal } from "@/hooks/useUsersTotal";
import { useDirectoryPager } from "@/hooks/useDirectoryPager";
import { track } from "@/lib/analytics";
import { trackChatMessageSent } from "@/lib/analyticsEvents";
import { showChatNotification } from "@/lib/notifications";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import { Link } from "@/i18n/navigation";
import Image from "next/image";
import {
  GLOBAL_ROOM_ID,
  GLOBAL_ROOM_SLUG,
  SHARE_WITH_JESUS_ROOM_PREFIX,
  SHARE_WITH_JESUS_SLUG,
} from "@/lib/chatRooms";
import { chatMessagePreview } from "@/lib/chatMessagePreview";
import { onIncomingMessage } from "@/lib/chatIncomingSound";
import PinnedBar from "@/components/ChatShared/PinnedBar";
import ImageSendSheet from "@/components/ImageSendSheet/ImageSendSheet";
import LikeSheep from "@/components/ChatWindow/LikeSheep";
import SheepPlayer from "@/components/SheepPlayer/SheepPlayer";
import type { RoomPin } from "@/types/pin";
import {
  parseLegacyReplyPrefix,
  stripLegacyReplyPrefix,
} from "@/lib/legacyReplyPrefix";
import { buildStickerMessagePayload } from "@/lib/stickerMessage";
import { formatLastSeenExact } from "@/lib/chatLastSeenFormat";
import { isTesterUsername } from "@/lib/testerUsers";
import { type StickerItem } from "@/components/StickerPicker/StickerPicker";
import { fetchOlderRoomMessages } from "@/lib/chatMessagesApi";
import ChatMessageSearch from "@/components/ChatMessageSearch/ChatMessageSearch";
import { loadRoomHistoryWithCache } from "@/lib/chatHistorySync";
import { chatRoomHistoryQueryKey } from "@/lib/chatQueryKeys";
import { reconcileMessages } from "@/lib/chatReconcile";
import {
  readCachedMessages,
  readCachedPins,
  readCachedReadStates,
  writeCachedMessages,
  writeCachedPins,
  writeCachedReadStates,
} from "@/lib/chatMessageCache";
import {
  addRawVoiceListen,
  appendRawMessage,
  patchRawMessage,
  removeRawMessage,
  writeHistoryCache,
} from "@/lib/chatHistoryCache";
import { STALE } from "@/lib/queryPolicy";
import { getUserIdFromJwt, getUsernameFromJwt } from "@/lib/jwtUser";
import { HISTORY_PAGE_SIZE } from "@/lib/chatHistoryPrefetch";

import {
  OutgoingTextQueue,
  createClientMessageId,
  integrateEcho,
  isOptimisticMessageId,
  optimisticMessageId,
  setDeliveryStatus,
} from "@/lib/chatOutgoing";
import { isPairGame } from "@/lib/gameInviteMessage";
import { laterIso } from "@/lib/memberActivity";
import GameMenuIcon from "@/lib/games/GameMenuIcon";
import GlobalGamesMenu from "@/components/GlobalGamesMenu/GlobalGamesMenu";
import { PendingReactions } from "@/lib/chatReactionsPending";
import ReadersSheet from "@/components/ChatShared/ReadersSheet";
import type { MessageReader, ReaderReaction } from "@/lib/chatReaders";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import ChatSkeleton from "@/components/ChatSkeleton/ChatSkeleton";
import { chatMyRoomsQueryKey } from "@/lib/chatRoomsQuery";
import { useChatUploads } from "@/hooks/useChatUploads";
import type { RecordedVoice } from "@/hooks/useVoiceRecorder";
import { voiceDurationFromTimer } from "@/lib/voiceDuration";
import {
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_FILES_PER_PICK,
  classifyAttachment,
  voiceFileName,
} from "@/lib/chatMedia";
import { getDirectApiOrigin, getHttpApiBase, getSocketPath } from "@/lib/apiBase";
import { checkBackendHealth } from "@/lib/backendHealth";
import {
  HISTORY_REQUEST_TIMEOUT_MS,
  HISTORY_STALLED_AFTER_MS,
  createHistoryRefetchGate,
  historyRetryDelay,
  isColdStartHistoryError,
  isTerminalHistoryError,
  shouldRetryHistory,
} from "@/lib/chatHistoryLoad";
import OnlineUsersDrawer from "@/components/OnlineUsersDrawer/OnlineUsersDrawer";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useVideoRecorder } from "@/hooks/useVideoRecorder";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { focusChatComposer } from "@/lib/chatComposerFocus";
import VideoNoteScene from "@/components/VideoNoteScene/VideoNoteScene";
import { Gamepad2, MoreVertical } from "lucide-react";
import { usePublishChatBackgroundKey, useResolvedChatBackground } from "@/components/ChatBackground/ChatBackground";
import DesignBackgroundSettings from "@/components/ChatPrefs/DesignBackgroundSettings";
import BubbleStyleSettings from "@/components/BubbleStyleSettings/BubbleStyleSettings";
import { chatRoomBackgroundKey } from "@/lib/chatBackgrounds";
import dynamic from "next/dynamic";
import type { DoodleRewardInfo, DoodleRuntimeState } from "@/components/DoodleMiniGame/DoodleMiniGame";
import { matchSeed } from "@/components/DoodleMiniGame/doodleLevel";
import {
  useGameActivityBroadcast,
  useGameActivityFeed,
} from "@/hooks/useGameActivity";
import { isGameActivityRoom } from "@/lib/games/gameActivity";
import { useUserActivities } from "@/hooks/useUserActivities";
import { userActivityKey } from "@/lib/userActivity";
import type { GameId } from "@/lib/games/gameRegistry";
/** Мини-игры тянем только при открытии (и монтируем только пока открыты) — чат без них не парсит их код. */
const DoodleMiniGame = dynamic(
  () => import("@/components/DoodleMiniGame/DoodleMiniGame"),
  { ssr: false },
);
const GuessCharacterMiniGame = dynamic(
  () => import("@/components/GuessCharacterMiniGame/GuessCharacterMiniGame"),
  { ssr: false },
);
import { bookDisplayName } from "@/lib/bibleBooks";
import { queryKeys } from "@/lib/queryKeys";
import ProfileProgress from "@/components/ProfileProgress/ProfileProgress";
import { useUserStats } from "@/hooks/useUserStats";
const BibleQuizDuel = dynamic(
  () => import("@/components/BibleQuiz/BibleQuizDuel"),
  { ssr: false },
);
const FlockMiniGame = dynamic(
  () => import("@/components/FlockMiniGame/FlockMiniGame"),
  { ssr: false },
);
const PuzzleMiniGame = dynamic(
  () => import("@/components/PuzzleMiniGame/PuzzleMiniGame"),
  { ssr: false },
);
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { attachBubbleStyleListener, canUseBubbleStyles } from "@/lib/bubbleStyles";

const CHAT_SOCKET_URL = getDirectApiOrigin();
const CHAT_HTTP_API = getHttpApiBase();
const LAST_SENT_PREVIEW_STORAGE_KEY = "chat:last-sent-previews";
const MAX_REPLY_PREVIEW_LENGTH = 180;
type AppSocket = ReturnType<typeof createSocket>;

type IncomingSocketMessage = {
  id?: string | number;
  roomId?: string;
  content?: string;
  type?: string;
  fileUrl?: string;
  voiceDuration?: number | null;
  mediaWidth?: number | null;
  mediaHeight?: number | null;
  albumId?: string | null;
  fileSize?: number | null;
  voiceListens?: Array<{ userId?: string }>;
  createdAt?: string | Date;
  username?: string;
  handle?: string;
  senderId?: string;
  bubbleStyle?: string;
  sender?: {
    id?: string;
    username?: string;
    nickname?: string;
    bubbleStyle?: string;
  };
  reactions?: Array<{
    id?: string;
    userId?: string;
    type?: string;
    createdAt?: string | Date;
  }>;
  isEdited?: boolean;
  clientMessageId?: string;
  replyTo?: {
    id?: string;
    deleted?: boolean;
    username?: string;
    type?: string;
    content?: string;
    fileUrl?: string | null;
    voiceDuration?: number | null;
  } | null;
};

type MyRoomItem = {
  id: string;
  title: string;
  createdAt: string;
  directPeer?: {
    id: string;
    username: string;
    nickname?: string | null;
    avatarUrl?: string | null;
  };
};

type DirectRoomOpenedPayload = {
  roomId: string;
  targetUserId: string;
  title?: string;
  targetUsername?: string;
};

type RoomHistoryPayload = {
  roomId: string;
  messages: IncomingSocketMessage[];
  /** Кто до какого момента дочитал чат: приходит вместе с историей (RoomReadState на сервере). */
  readStates?: Array<{ userId?: string; lastReadAt?: string | Date }>;
  /** Закреплённые сообщения чата. */
  pins?: RoomPin[];
};

type OnlineUsersPayload = {
  userIds: string[];
  count?: number;
};

type UserPresencePayload = {
  userId: string;
  isOnline: boolean;
  lastSeenAt?: string | null;
};

type MessageDeletedSocketEvent = {
  messageId?: string;
  roomId?: string;
};

type DeleteMessageResultSocketEvent = {
  ok?: boolean;
  messageId?: string;
  roomId?: string;
  error?: string;
};

type MessageEditedSocketEvent = {
  messageId?: string;
  roomId?: string;
  content?: string;
  isEdited?: boolean;
};

type EditMessageResultSocketEvent = {
  ok?: boolean;
  messageId?: string;
  roomId?: string;
  error?: string;
};

type ShareWithJesusRoomIdResolvedPayload = {
  ok?: boolean;
  roomId?: string;
  roomTitle?: string;
  error?: string;
};

type UpdateMessageReactionsPayload = {
  messageId?: string;
  reactions?: Array<{
    id?: string;
    userId?: string;
    type?: string;
    createdAt?: string | Date;
  }>;
};

type RoomReadStatesPayload = {
  roomId?: string;
  readStates?: Array<{
    userId?: string;
    lastReadAt?: string | Date;
  }>;
};

type DoodleScoreUpdatedPayload = {
  roomId?: string;
  userId?: string;
  score?: number;
};

/** Авторитетний зріз партії з сервера: рахунки всіх учасників кімнати. */
type GameSessionPayload = {
  roomId?: string;
  game?: string;
  round?: number;
  startedAt?: number;
  scores?: Record<string, number>;
};

type DoodleResetPayload = {
  roomId?: string;
};

type DoodleStateUpdatedPayload = {
  roomId?: string;
  userId?: string;
  state?: DoodleRuntimeState;
};

function persistLastSentPreview(
  roomKey: string,
  message: string,
  directUserId?: string,
) {
  if (typeof window === "undefined") return;

  try {
    const rawValue = window.localStorage.getItem(LAST_SENT_PREVIEW_STORAGE_KEY);
    const parsed = rawValue
      ? (JSON.parse(rawValue) as Record<string, string>)
      : {};

    parsed[roomKey] = message;
    if (directUserId) {
      parsed[directUserId] = message;
    }

    window.localStorage.setItem(
      LAST_SENT_PREVIEW_STORAGE_KEY,
      JSON.stringify(parsed),
    );
  } catch {
    // ігноруємо помилки localStorage
  }
}

function normalizeReplyContent(content: string) {
  return content.replace(/\s+/g, " ").trim().slice(0, MAX_REPLY_PREVIEW_LENGTH);
}

function parseMessageWithReply(rawContent: string) {
  const { text, meta } = parseLegacyReplyPrefix(rawContent);
  return {
    content: text,
    replyTo: meta
      ? ({
          id: meta.id,
          username: meta.username,
          // Цитата теж могла бути збережена "брудною" — чистимо й її.
          content: normalizeReplyContent(stripLegacyReplyPrefix(meta.content)),
        } satisfies MessageReply)
      : (undefined as MessageReply | undefined),
  };
}

function areSetsEqual<T>(left: Set<T>, right: Set<T>) {
  if (left.size !== right.size) return false;

  for (const value of left) {
    if (!right.has(value)) {
      return false;
    }
  }

  return true;
}

function shouldShowBrowserNotification(isOwnMessage: boolean) {
  return (
    !isOwnMessage &&
    (document.visibilityState !== "visible" || !document.hasFocus())
  );
}

function normalizeRoomHistory(
  history: IncomingSocketMessage[] | undefined,
  currentUsername?: string,
) {
  const normalizedHistory = (history ?? []).map((messageItem) =>
    normalizeIncomingMessage(messageItem, currentUsername),
  );

  const nextMessageIds = new Set<string>();
  const uniqueHistory: Message[] = [];

  for (const messageItem of normalizedHistory) {
    if (nextMessageIds.has(messageItem.id)) {
      continue;
    }
    nextMessageIds.add(messageItem.id);
    uniqueHistory.push(messageItem);
  }

  return {
    uniqueHistory,
    nextMessageIds,
  };
}

function normalizeMessageType(raw: unknown): Message["type"] {
  const value = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return value === "TEXT" ||
    value === "VOICE" ||
    value === "IMAGE" ||
    value === "FILE" ||
    value === "VIDEO_NOTE" ||
    value === "SYSTEM"
    ? value
    : undefined;
}

function positiveNumber(value: number | null | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

function normalizeIncomingMessage(
  raw: IncomingSocketMessage | null | undefined,
  currentUsername?: string,
): Message {
  const senderId = raw?.senderId ?? raw?.sender?.id;
  const handle = raw?.handle ?? raw?.sender?.username;
  const displayName =
    raw?.username ??
    raw?.sender?.nickname ??
    raw?.sender?.username ??
    "Unknown";
  const rawContent = String(raw?.content ?? "");
  // Нові відповіді приходять з БД (raw.replyTo); старі зберігали цитату префіксом у тексті.
  const legacy = parseMessageWithReply(rawContent);
  const content = legacy.content;
  const replyTo: MessageReply | undefined = raw?.replyTo?.id
    ? {
        id: String(raw.replyTo.id),
        username: String(raw.replyTo.username ?? ""),
        content: String(raw.replyTo.content ?? ""),
        type: normalizeMessageType(raw.replyTo.type),
        fileUrl: raw.replyTo.fileUrl ?? undefined,
        voiceDuration: raw.replyTo.voiceDuration ?? undefined,
        deleted: Boolean(raw.replyTo.deleted),
      }
    : legacy.replyTo;
  const type = normalizeMessageType(raw?.type);
  const fileUrl = raw?.fileUrl?.trim() ? raw.fileUrl.trim() : undefined;
  const reactions = (raw?.reactions ?? [])
    .map((reaction) => {
      if (!reaction?.id || !reaction.userId) return null;
      if (typeof reaction.type !== "string" || !reaction.type) return null;
      return {
        id: String(reaction.id),
        userId: String(reaction.userId),
        type: reaction.type as AppReactionType,
        createdAt: String(reaction.createdAt ?? new Date().toISOString()),
      };
    })
    .filter(Boolean) as Message["reactions"];

  const legacyMe =
    Boolean(currentUsername) &&
    !senderId &&
    !handle &&
    (displayName === currentUsername ||
      raw?.sender?.username === currentUsername);

  return {
    id: String(raw?.id ?? Date.now()),
    content,
    type,
    fileUrl,
    voiceDuration: positiveNumber(raw?.voiceDuration),
    mediaWidth: positiveNumber(raw?.mediaWidth),
    mediaHeight: positiveNumber(raw?.mediaHeight),
    albumId: typeof raw?.albumId === "string" ? raw.albumId : undefined,
    fileSize: positiveNumber(raw?.fileSize),
    voiceListenedBy: raw?.voiceListens
      ?.map((listen) => listen?.userId)
      .filter((id): id is string => typeof id === "string"),
    createdAt: String(raw?.createdAt ?? new Date().toISOString()),
    username: displayName,
    handle,
    senderId,
    bubbleStyle: raw?.bubbleStyle ?? raw?.sender?.bubbleStyle,
    sender: legacyMe || handle === currentUsername ? "me" : undefined,
    replyTo,
    reactions,
    isEdited: Boolean(raw?.isEdited),
    clientMessageId:
      typeof raw?.clientMessageId === "string" && raw.clientMessageId
        ? raw.clientMessageId
        : undefined,
  };
}

type ChatRoomTitleLabels = {
  globalChatTitle: string;
  shareWithJesusTitle: string;
  directChatWith: (name: string) => string;
  chatFallback: string;
};

function getReadableRoomTitle(
  roomId: string | undefined,
  rawTitle: string | undefined,
  currentUserId: string | undefined,
  users: Array<{ id: string; username: string; nickname?: string }> | undefined,
  directPeer: { username: string; nickname?: string | null } | null | undefined,
  labels: ChatRoomTitleLabels,
) {
  if (roomId === GLOBAL_ROOM_ID) {
    return labels.globalChatTitle;
  }

  if (rawTitle?.startsWith(SHARE_WITH_JESUS_ROOM_PREFIX)) {
    return labels.shareWithJesusTitle;
  }

  if (!rawTitle?.trim()) {
    return directPeer
      ? labels.directChatWith(directPeer.nickname ?? directPeer.username)
      : labels.chatFallback;
  }

  if (rawTitle.startsWith("dm:")) {
    const directIds = rawTitle.split(":").slice(1);
    const otherUserId = directIds.find((id) => id !== currentUserId);
    const otherUser = users?.find(
      (existingUser) => existingUser.id === otherUserId,
    );
    if (otherUser) {
      return labels.directChatWith(otherUser.nickname ?? otherUser.username);
    }
    if (directPeer) {
      return labels.directChatWith(directPeer.nickname ?? directPeer.username);
    }
    return labels.chatFallback;
  }

  return rawTitle;
}

function findDirectRoomByUserId(
  rooms: MyRoomItem[],
  currentUserId: string | undefined,
  targetUserId: string,
) {
  if (!currentUserId || !targetUserId || currentUserId === targetUserId) {
    return undefined;
  }
  const [idA, idB] = [currentUserId, targetUserId].sort();
  const dmTitle = `dm:${idA}:${idB}`;
  return rooms.find((room) => room.title === dmTitle);
}

const REACTION_SHEEP_KEY = "christapp:chat:reactionSheep";

export default function ChatPageDetails() {
  const t = useTranslations("chat");
  const tCollection = useTranslations("profileCollection");
  const tGuess = useTranslations("guessCharacter");
  const tPuzzle = useTranslations("puzzle");
  const tQuiz = useTranslations("quiz");
  const tProgress = useTranslations("profileProgress");
  const tFlock = useTranslations("flock");
  const tGames = useTranslations("games");
  const tShared = useTranslations("chatShared");
  const lang = useLocale();
  const { user, users, loading } = useAuth({ redirectIfUnauthenticated: "/" });
  const queryClient = useQueryClient();
  // Двухколоночный режим: сокет уже открыт провайдером присутствия (список слева) — берём его, а не открываем второй.
  const { socket: presenceSocket } = usePresenceSocket();
  const chatSplit = useChatSplit();
  /** База дельт «кто в сети» (снимок + seq): см. lib/onlineDelta. */
  const onlineStateRef = useRef<OnlineState>({ ids: new Set(), seq: null });
  // Runtime refs потрібні для socket callbacks, щоб уникнути stale state усередині listeners.
  const socketRef = useRef<AppSocket | null>(null);
  const usersRef = useRef(users);
  const currentRoomRef = useRef<string | undefined>(undefined);
  const joinedRoomRef = useRef<string | undefined>(undefined);
  const availableRoomIdsRef = useRef<Set<string>>(new Set());
  /**
   * Личные комнаты, которые сервер только что открыл (`directRoomOpened`), но ещё не показывает в `myRooms`:
   * пустые dm скрыты из списка до первого сообщения. Без этого первый ответ собеседнику блокировался как «комнаты нет».
   */
  const openedDirectRoomIdsRef = useRef<Set<string>>(new Set());
  const openingDirectRoomRef = useRef<Set<string>>(new Set());
  const messageIdsRef = useRef<Set<string>>(new Set());
  const lastMyRoomsEmitAtRef = useRef(0);
  /** true після joinRoom до приходу roomHistory (зокрема при skipLoadingSpinner). */
  const awaitingRoomHistoryRef = useRef(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const jumpToMessageRef = useRef<((messageId: string) => void) | null>(null);
  const [roomTitle, setRoomTitle] = useState<string>("");
  const [roomRawTitle, setRoomRawTitle] = useState<string>("");
  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  /** Свіжа історія вже прийшла (сокетом або запитом): помилка завантаження більше не актуальна. */
  const [historyDelivered, setHistoryDelivered] = useState(false);
  /** Постраничная подгрузка вверх: есть ли ещё более старые сообщения и идёт ли загрузка. */
  const [hasMoreOlder, setHasMoreOlder] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const loadingOlderRef = useRef(false);
  const olderErrorAtRef = useRef(0);
  /** Бекенд не відповідає (мережа / таймаут / 502-504): фоново опитуємо /health, UI при цьому не змінюється. */
  const [historyColdFailing, setHistoryColdFailing] = useState(false);
  /** Минуло ~60 с, а повідомлень немає: під скелетоном з'являється тихий сірий рядок. */
  const [historyStalled, setHistoryStalled] = useState(false);
  /** Остання відповідь 401/403/404: лише для логів і health-опитування, не для UI. */
  const historyTerminalFailureRef = useRef(false);
  const historyErrorLoggedRef = useRef<string | null>(null);
  /** Скелетон з'являється лише якщо завантаження триває довше за ~300 мс: без спалахів на швидкій мережі. */
  const showSkeleton = useDelayedFlag(isHistoryLoading, 300);
  const [skeletonWasShown, setSkeletonWasShown] = useState(false);
  /** Свіжа історія з сервера вже застосована: кеш більше не має права перезаписувати список. */
  const historyAppliedRef = useRef(false);
  /** Лише фатальні випадки (немає токена). Обриви сокета не показуємо замість чату. */
  const [authError, setAuthError] = useState<string | null>(null);
  const [sendNotice, setSendNotice] = useState<string | null>(null);
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  /** Вибрані, але ще не відправлені фото (відкрите вікно перегляду). */
  const [imageDraft, setImageDraft] = useState<File[] | null>(null);
  const [isParticipantsDrawerOpen, setIsParticipantsDrawerOpen] =
    useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  /** Все, кто сейчас в сети (не только друзья): для общего чата. */
  const [globalOnlineIds, setGlobalOnlineIds] = useState<Set<string>>(new Set());
  const [lastSeenByUserId, setLastSeenByUserId] = useState<Map<string, string>>(
    () => new Map(),
  );
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [typingUsers, setTypingUsers] = useState<
    Map<string, { username: string; activity: "text" | "voice" }>
  >(() => new Map());
  const [peerLastReadAt, setPeerLastReadAt] = useState<string | null>(null);
  /** Закреплённые сообщения текущего чата (до 3) и разовые системные строки («X закрепил сообщение»). */
  const [pins, setPins] = useState<RoomPin[]>([]);
  const [systemNotes, setSystemNotes] = useState<Array<{ id: string; text: string }>>([]);
  const [roomReadStatesByUserId, setRoomReadStatesByUserId] = useState<
    Map<string, string>
  >(() => new Map());
  const [isAvatarPreviewOpen, setIsAvatarPreviewOpen] = useState(false);
  const [isUserProfileOpen, setIsUserProfileOpen] = useState(false);
  /** Профіль користувача з аватара/списку (глобальний чат) — без миттєвого переходу в DM. */
  const [peekProfileUserId, setPeekProfileUserId] = useState<string | null>(
    null,
  );
  const [isDoodleOpen, setIsDoodleOpen] = useState(false);
  const [isGuessOpen, setIsGuessOpen] = useState(false);
  const [isPuzzleOpen, setIsPuzzleOpen] = useState(false);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isFlockOpen, setIsFlockOpen] = useState(false);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [myDoodleScore, setMyDoodleScore] = useState(0);
  /** Общий seed карты Дудла: у обоих игроков партии одна и та же карта (из сессии на сервере). */
  const [doodleSeed, setDoodleSeed] = useState<number | null>(null);
  const [doodleReward, setDoodleReward] = useState<DoodleRewardInfo | null>(null);
  const [peerDoodleScore, setPeerDoodleScore] = useState(0);
  const [peerDoodleState, setPeerDoodleState] =
    useState<DoodleRuntimeState | null>(null);
  /** Живая позиция соперника в Дудле: ref, чтобы сообщения ~13 раз/с не перерисовывали всю страницу чата. */
  const peerDoodleStateRef = useRef<DoodleRuntimeState | null>(null);
  const peerDoodleScoreGate = useRef<{ at: number; timer: number | null; latest: number }>({ at: 0, timer: null, latest: 0 });
  /** Счёт соперника в шапке: не чаще ~4 раз/с, последнее значение долетает по таймеру. */
  const pushPeerDoodleScore = useCallback((value: number) => {
    const gate = peerDoodleScoreGate.current;
    gate.latest = value;
    const now = Date.now();
    if (now - gate.at >= 250) {
      gate.at = now;
      if (gate.timer !== null) {
        window.clearTimeout(gate.timer);
        gate.timer = null;
      }
      setPeerDoodleScore(value);
    } else if (gate.timer === null) {
      gate.timer = window.setTimeout(() => {
        gate.timer = null;
        gate.at = Date.now();
        setPeerDoodleScore(gate.latest);
      }, 250 - (now - gate.at));
    }
  }, []);
  /** Реальный RTT до сервера (ack сокета), а не разница часов двух устройств. */
  const [gamePingMs, setGamePingMs] = useState<number | null>(null);
  const [socketAuthEpoch, setSocketAuthEpoch] = useState(0);
  const userIdRef = useRef<string | undefined>(undefined);
  /** Мои сообщения, на которые поставили реакцию, пока я не посмотрел (старые первыми): «лайк-овечка» в шапке чата. */
  const [likeAlerts, setLikeAlerts] = useState<string[]>([]);
  /** Собеседник в личном чате: от его RoomReadState строится отметка «Переглянуто». */
  const directChatTargetUserIdRef = useRef<string | undefined>(undefined);
  /** Применяет данные о прочтении с сервера или из кеша: карта «кто когда дочитал» и, в личном чате, время прочтения собеседником. */
  const applyReadStatesRef = useRef<
    (items: Array<{ userId?: string; lastReadAt?: string | Date }> | undefined) => void
  >(() => undefined);
  applyReadStatesRef.current = (items) => {
    const next = new Map<string, string>();
    for (const item of items ?? []) {
      if (!item?.userId || !item?.lastReadAt) continue;
      next.set(String(item.userId), new Date(item.lastReadAt).toISOString());
    }
    if (next.size === 0) return;
    // Прочитанное только растёт: не откатываем уже известное (живое событие могло прийти раньше кеша).
    setRoomReadStatesByUserId((prev) => {
      const merged = new Map(prev);
      for (const [id, at] of next) {
        const cur = merged.get(id);
        if (!cur || new Date(at).getTime() >= new Date(cur).getTime()) merged.set(id, at);
      }
      return merged;
    });
    const peerId = directChatTargetUserIdRef.current;
    const peerAt = peerId ? next.get(peerId) : undefined;
    if (peerAt) {
      setPeerLastReadAt((prev) =>
        !prev || new Date(peerAt).getTime() >= new Date(prev).getTime() ? peerAt : prev,
      );
    }
  };
  const typingTextEmitRef = useRef(false);
  const typingVoiceEmitRef = useRef(false);

  const titleLabels = useMemo(
    (): ChatRoomTitleLabels => ({
      globalChatTitle: t("globalChatTitle"),
      shareWithJesusTitle: t("shareWithJesusTitle"),
      directChatWith: (name: string) => t("directChatWith", { name }),
      chatFallback: t("chatFallback"),
    }),
    [t],
  );
  const titleLabelsRef = useRef(titleLabels);
  useEffect(() => {
    titleLabelsRef.current = titleLabels;
  }, [titleLabels]);

  const roomI18nRef = useRef({
    noAuthToken: t("noAuthToken"),
    noTokenOrRoom: t("noTokenOrRoom"),
    notificationGlobal: (sender: string) => t("notificationGlobal", { sender }),
    notificationDirect: (name: string) => t("notificationDirect", { name }),
  });
  useEffect(() => {
    roomI18nRef.current = {
      noAuthToken: t("noAuthToken"),
      noTokenOrRoom: t("noTokenOrRoom"),
      notificationGlobal: (sender: string) =>
        t("notificationGlobal", { sender }),
      notificationDirect: (name: string) => t("notificationDirect", { name }),
    };
  }, [t]);

  const requestMyRooms = useCallback(
    (targetSocket: { emit: (event: string) => void } | null | undefined) => {
      if (!targetSocket) return;
      const now = Date.now();
      if (now - lastMyRoomsEmitAtRef.current < 350) {
        return;
      }
      lastMyRoomsEmitAtRef.current = now;
      targetSocket.emit("getMyRooms");
    },
    [],
  );

  // Поле введення має підніматися разом із клавіатурою (iOS не стискає layout viewport сам).
  useKeyboardInset();

  const params = useParams<{ roomId: string }>();
  const router = useRouter();
  const routeRoomId = params?.roomId;
  // в другом чате выбранные фото не остаются
  useEffect(() => setImageDraft(null), [routeRoomId]);
  const roomId =
    routeRoomId === GLOBAL_ROOM_SLUG
      ? GLOBAL_ROOM_ID
      : routeRoomId === SHARE_WITH_JESUS_SLUG
        ? SHARE_WITH_JESUS_SLUG
        : routeRoomId;

  const [resolvedShareJesusRoomId, setResolvedShareJesusRoomId] = useState<
    string | null
  >(null);
  const [directRouteRoomId, setDirectRouteRoomId] = useState<string | null>(
    null,
  );
  const routeRoomIdRef = useRef(routeRoomId);
  useEffect(() => {
    routeRoomIdRef.current = routeRoomId;
  }, [routeRoomId]);
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setDirectRouteRoomId(null);
  }, [routeRoomId]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    document.body.classList.add("chatRoomPage");
    return () => document.body.classList.remove("chatRoomPage");
  }, []);

  useEffect(() => {
    if (!isGameMenuOpen) {
      return;
    }

    const onCloseMenu = () => setIsGameMenuOpen(false);
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsGameMenuOpen(false);
      }
    };

    document.addEventListener("click", onCloseMenu);
    window.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("click", onCloseMenu);
      window.removeEventListener("keydown", onEscape);
    };
  }, [isGameMenuOpen]);

  /**
   * Приватний чат відкривають за id співрозмовника; справжній id кімнати раніше з'являвся лише після сокет-події
   * `myRooms`, і до того історія запитувалась за чужим id (зайвий 4xx-запит, кеш не потрапляв). Беремо його з уже
   * закешованого списку чатів (реактивно, без запиту) — історія з кешу показується з першого кадру.
   */
  const myIdForRoomLookup =
    user?.id ?? getUserIdFromJwt(getAuthToken() ?? "") ?? undefined;
  const { data: cachedDirectRoomId } = useQuery({
    queryKey: chatMyRoomsQueryKey(myIdForRoomLookup),
    queryFn: async () => [] as MyRoomItem[],
    enabled: false,
    staleTime: Infinity,
    placeholderData: undefined,
    select: (rooms: MyRoomItem[]) =>
      routeRoomId &&
      routeRoomId !== GLOBAL_ROOM_SLUG &&
      routeRoomId !== SHARE_WITH_JESUS_SLUG
        ? (findDirectRoomByUserId(rooms, myIdForRoomLookup, routeRoomId)?.id ??
          null)
        : null,
  });

  const effectiveSocketRoomId = useMemo(() => {
    if (!routeRoomId) return null;
    if (routeRoomId === GLOBAL_ROOM_SLUG) return GLOBAL_ROOM_ID;
    if (routeRoomId === SHARE_WITH_JESUS_SLUG) return resolvedShareJesusRoomId;
    return directRouteRoomId ?? cachedDirectRoomId ?? routeRoomId;
  }, [
    directRouteRoomId,
    cachedDirectRoomId,
    routeRoomId,
    resolvedShareJesusRoomId,
  ]);

  const roomHistoryQuery = useQuery({
    queryKey: chatRoomHistoryQueryKey(effectiveSocketRoomId),
    enabled: Boolean(user?.id && effectiveSocketRoomId),
    /** Інакше глобальний placeholderData підставляє історію попередньої кімнати під час зміни чату. */
    placeholderData: undefined,
    queryFn: async () => {
      const token = getAuthToken();
      if (!token || !effectiveSocketRoomId) {
        throw new Error(t("noTokenOrRoom"));
      }
      try {
        // Есть локальный кеш - у сервера спрашиваем только новое после последнего известного сообщения.
        const result = await loadRoomHistoryWithCache({
          token,
          roomId: effectiveSocketRoomId,
          userId: user?.id ?? getUserIdFromJwt(token),
          timeoutMs: HISTORY_REQUEST_TIMEOUT_MS,
        });
        historyTerminalFailureRef.current = false;
        setHistoryColdFailing(false);
        return result;
      } catch (error) {
        historyTerminalFailureRef.current = isTerminalHistoryError(error);
        setHistoryColdFailing(isColdStartHistoryError(error));
        if (historyTerminalFailureRef.current) {
          // Одна зрозуміла помилка в консолі замість серії однакових.
          const status = (error as { status?: number }).status;
          const key = `${effectiveSocketRoomId}:${status}`;
          if (historyErrorLoggedRef.current !== key) {
            historyErrorLoggedRef.current = key;
            console.error(
              `[chat] History request for room ${effectiveSocketRoomId} was rejected (${status}).`,
            );
          }
        }
        throw error;
      }
    },
    /** Повтори й помилки тихі: компонент не перерисовується, поки не з'явились дані. */
    notifyOnChangeProps: ["data", "isPlaceholderData"],
    /** Історію ведуть події сокета (дзеркало в кеші пишемо при виході з кімнати), тож вона довго лишається свіжою. */
    staleTime: STALE.live,
    /** Холодний старт бекенду (30–60 с): довгі повтори з наростаючою паузою замість миттєвої помилки. */
    retry: shouldRetryHistory,
    retryDelay: historyRetryDelay,
    /** Без цього офлайн-запит «паузиться» назавжди й не дає ні даних, ні помилки. */
    networkMode: "always",
  });

  // Пинг игры: круговой путь до сервера через ack сокета; пока измерения нет (или сервер не ответил) — «—».
  const isGameOpen = isDoodleOpen;

  // «Грає в …»: свій статус шлемо, поки відкрита гра; чужі приходять з сервера (у загальному чаті — ні).
  const openGameId: GameId | null = isDoodleOpen
    ? "doodle"
    : isGuessOpen
      ? "guess"
      : isPuzzleOpen
        ? "puzzle"
        : isQuizOpen
          ? "quiz"
        : isFlockOpen
          ? "flock"
          : null;
  // eslint-disable-next-line react-hooks/refs -- як і для ігор нижче: підписуємось на поточний живий сокет кімнати
  const activitySocket = isSocketConnected ? socketRef.current : null;
  useGameActivityBroadcast(
    activitySocket,
    effectiveSocketRoomId,
    openGameId,
  );
  useEffect(() => {
    if (openGameId) trackFeature(openGameId);
  }, [openGameId]);
  const gameActivityByRoom = useGameActivityFeed(activitySocket, user?.id);
  const userActivities = useUserActivities(activitySocket);
  useEffect(() => {
    if (!isGameOpen || !isSocketConnected) {
      setGamePingMs(null);
      return;
    }
    let pending = false;
    let timeout = 0;
    let interval = 0;
    let generation = 0;
    const measure = () => {
      const socket = socketRef.current;
      if (!socket?.connected || document.hidden || pending) return;
      const startedAt = performance.now();
      const request = ++generation;
      pending = true;
      const finish = (result: number | null) => {
        if (generation !== request || !pending) return;
        pending = false;
        window.clearTimeout(timeout);
        setGamePingMs(result);
      };
      timeout = window.setTimeout(() => finish(null), 4000);
      socket.emit("latency-ping", () => finish(Math.max(1, Math.round(performance.now() - startedAt))));
    };
    const stop = () => {
      generation++;
      pending = false;
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
    const sync = () => {
      stop();
      if (document.hidden) return;
      measure();
      interval = window.setInterval(measure, 3000);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [isGameOpen, isSocketConnected]);

  const markRoomAsRead = useCallback(() => {
    const target = effectiveSocketRoomId;
    if (!target) return;

    const socket = socketRef.current;
    if (!socket || !socket.connected) return;

    if (document.visibilityState !== "visible") {
      return;
    }

    socket.emit("markRoomRead", { roomId: target });
    dispatchChatUnreadChangedEvent();
    // Прочитане — сповіщення цієї кімнати більше не потрібні у шторці.
    void dismissRoomNotificationsLocally(target);
  }, [effectiveSocketRoomId]);

  const handleTypingActivity = useCallback((active: boolean) => {
    const socket = socketRef.current;
    const joinedId = joinedRoomRef.current;
    if (!socket?.connected || !joinedId) return;
    if (typingTextEmitRef.current === active) return;
    typingTextEmitRef.current = active;
    socket.emit("roomTyping", {
      roomId: joinedId,
      isTyping: active,
      activity: "text",
    });
  }, []);

  const handleVoiceRecordingActivity = useCallback((active: boolean) => {
    const socket = socketRef.current;
    const joinedId = joinedRoomRef.current;
    if (!socket?.connected || !joinedId) return;
    if (typingVoiceEmitRef.current === active) return;
    typingVoiceEmitRef.current = active;
    socket.emit("roomTyping", {
      roomId: joinedId,
      isTyping: active,
      activity: "voice",
    });
  }, []);

  const joinRoom = useCallback(
    (
      socket: AppSocket,
      targetRoomId: string,
      opts?: { skipLoadingSpinner?: boolean },
    ) => {
      if (joinedRoomRef.current === targetRoomId) {
        return;
      }

      if (!opts?.skipLoadingSpinner) {
        setIsHistoryLoading(true);
      }
      awaitingRoomHistoryRef.current = true;
      socket.emit("joinRoom", {
        roomId: targetRoomId,
        limit: HISTORY_PAGE_SIZE,
        skip: 0,
      });
      joinedRoomRef.current = targetRoomId;
    },
    [],
  );

  const leaveCurrentRoom = useCallback((socket: AppSocket) => {
    const joinedRoomId = joinedRoomRef.current;
    if (!joinedRoomId) {
      return;
    }

    if (typingTextEmitRef.current) {
      typingTextEmitRef.current = false;
      socket.emit("roomTyping", {
        roomId: joinedRoomId,
        isTyping: false,
        activity: "text",
      });
    }
    if (typingVoiceEmitRef.current) {
      typingVoiceEmitRef.current = false;
      socket.emit("roomTyping", {
        roomId: joinedRoomId,
        isTyping: false,
        activity: "voice",
      });
    }

    socket.emit("leaveRoom", joinedRoomId);
    joinedRoomRef.current = undefined;
  }, []);

  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  useEffect(() => {
    userIdRef.current = user?.id;
  }, [user?.id]);

  useEffect(() => {
    const onAuthChanged = () => setSocketAuthEpoch((value) => value + 1);
    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
  }, []);

  /**
   * Сирий список повідомлень кімнати для кешу RQ. Сокет-події застосовуємо до нього через ref (без перемальовування
   * сторінки на кожне повідомлення), а в `setQueryData` пишемо при виході з кімнати — повторний вхід показує
   * актуальну історію з кешу без запиту всієї історії.
   */
  const rawHistoryRef = useRef<IncomingSocketMessage[]>([]);
  /**
   * Надіслані тексти, що чекають ехо сервера: показуємо одразу (тимчасовий id `tmp-<clientMessageId>`). Ехо замінює
   * саме цю «бульбашку» за clientMessageId навіть після таймауту; без ехо за 12 с вона стає «Не надіслано» з
   * «Повторити» (повтор з тим самим id — сервер дубль не створює).
   */
  const [outgoing] = useState(
    () =>
      new OutgoingTextQueue((clientMessageId, status) =>
        setMessages((prev) => setDeliveryStatus(prev, clientMessageId, status)),
      ),
  );
  /**
   * Оптимістичні реакції. Відкат — лише за явною помилкою сервера (`reactionError`) або якщо після перепідключення
   * сервер так і не підтвердив; затримане ехо реакцію не скасовує.
   */
  const [pendingReactions] = useState(
    () =>
      new PendingReactions<NonNullable<Message["reactions"]>>(
        (messageId, previous) => {
          rawHistoryRef.current = patchRawMessage(
            rawHistoryRef.current,
            messageId,
            { reactions: previous },
          );
          setMessages((prev) =>
            prev.map((item) =>
              item.id === messageId ? { ...item, reactions: previous } : item,
            ),
          );
        },
      ),
  );
  useEffect(() => {
    return () => {
      outgoing.clear();
      pendingReactions.clear();
    };
  }, [effectiveSocketRoomId, outgoing, pendingReactions]);

  /**
   * Звіряє показаний список (кеш або попередня версія) зі свіжою історією сервера: видалені зникають,
   * відредаговані й реакції оновлюються, нові додаються — без перемальовування незмінених повідомлень.
   */
  const applyServerHistory = useCallback(
    (fresh: Message[]) => {
    historyAppliedRef.current = true;
    setHistoryDelivered(true);
    // Історія вже містить наші відправки (за clientMessageId) — їх більше не чекаємо.
    for (const item of fresh) {
      if (item.clientMessageId) outgoing.confirm(item.clientMessageId);
    }
    setMessages((prev) => {
      const next = reconcileMessages(prev, fresh);
      messageIdsRef.current = new Set(next.map((item) => item.id));
      return next;
    });
    },
    [outgoing],
  );

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setMessages([]);
    messageIdsRef.current = new Set();
    historyAppliedRef.current = false;
    setHistoryDelivered(false);
    setHasMoreOlder(true);
    setLoadingOlder(false);
    loadingOlderRef.current = false;
    setSkeletonWasShown(false);
    awaitingRoomHistoryRef.current = false;
    setReplyToMessage(null);
    setEditingMessage(null);
    setResolvedShareJesusRoomId(null);
    if (routeRoomId === SHARE_WITH_JESUS_SLUG && user) {
      setRoomTitle(t("shareWithJesusTitle"));
      setRoomRawTitle(`${SHARE_WITH_JESUS_ROOM_PREFIX}${user.id}`);
      setIsHistoryLoading(false);
    } else {
      setRoomTitle("");
      setRoomRawTitle("");
      setIsHistoryLoading(true);
    }
  }, [roomId, routeRoomId, t, user]);

  useEffect(() => {
    if (!roomHistoryQuery.data || !effectiveSocketRoomId) {
      return;
    }
    if (roomHistoryQuery.isPlaceholderData) {
      return;
    }

    rawHistoryRef.current = roomHistoryQuery.data as IncomingSocketMessage[];
    const { uniqueHistory } = normalizeRoomHistory(
      roomHistoryQuery.data as IncomingSocketMessage[],
      user?.username,
    );
    // Окно короче страницы - дальше вверх ничего нет, лишний запрос «ещё старее» не нужен.
    if (roomHistoryQuery.data.length < HISTORY_PAGE_SIZE) setHasMoreOlder(false);

    applyServerHistory(uniqueHistory);
    setIsHistoryLoading(false);
    awaitingRoomHistoryRef.current = false;
  }, [
    pushPeerDoodleScore,
    applyServerHistory,
    effectiveSocketRoomId,
    roomHistoryQuery.data,
    roomHistoryQuery.isPlaceholderData,
    user?.username,
  ]);

  // Миттєвий показ: останні повідомлення з IndexedDB, поки свіжа історія ще в дорозі.
  useEffect(() => {
    // id з JWT доступний одразу, без очікування GET /auth/me: кеш показується на першому ж кадрі.
    const userId = user?.id ?? getUserIdFromJwt(getAuthToken() ?? "");
    if (!userId || !effectiveSocketRoomId) return;
    let cancelled = false;
    void readCachedMessages<IncomingSocketMessage>(userId, effectiveSocketRoomId).then((cached) => {
      if (cancelled || historyAppliedRef.current || !cached?.length) return;
      const username = user?.username ?? getUsernameFromJwt(getAuthToken() ?? "");
      const { uniqueHistory } = normalizeRoomHistory(cached, username);
      rawHistoryRef.current = cached;
      messageIdsRef.current = new Set(uniqueHistory.map((item) => item.id));
      setMessages(uniqueHistory);
      setIsHistoryLoading(false);
    });
    // Закреплённые из кеша: полоска видна сразу (серверные данные потом перезапишут).
    void readCachedPins<RoomPin>(userId, effectiveSocketRoomId).then((cachedPins) => {
      if (cancelled || !cachedPins?.length) return;
      setPins((prev) => (prev.length ? prev : cachedPins));
    });
    // Отметки «Переглянуто» из кеша: видны сразу, до ответа сервера и без сети.
    void readCachedReadStates(userId, effectiveSocketRoomId).then((cachedReads) => {
      if (cancelled || !cachedReads) return;
      applyReadStatesRef.current(
        Object.entries(cachedReads).map(([id, lastReadAt]) => ({ userId: id, lastReadAt })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [roomId, routeRoomId, t, user, effectiveSocketRoomId]);

  // Після звірки з сервером (і далі — при кожній зміні) перезаписуємо кеш останніх повідомлень.
  useEffect(() => {
    const userId = user?.id;
    if (!userId || !effectiveSocketRoomId || !historyAppliedRef.current) return;
    const timer = window.setTimeout(() => {
      // Пишем сырые сообщения сервера (их ведут сокет-события и подгрузка вверх), а не готовый список.
      void writeCachedMessages(userId, effectiveSocketRoomId, rawHistoryRef.current);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [messages, user?.id, effectiveSocketRoomId]);

  // Данные о прочтении тоже в кеш: после перезапуска приложения отметки на месте.
  useEffect(() => {
    const userId = user?.id;
    if (!userId || !effectiveSocketRoomId || roomReadStatesByUserId.size === 0) return;
    const timer = window.setTimeout(() => {
      void writeCachedReadStates(userId, effectiveSocketRoomId, Object.fromEntries(roomReadStatesByUserId));
    }, 800);
    return () => window.clearTimeout(timer);
  }, [roomReadStatesByUserId, user?.id, effectiveSocketRoomId]);

  // Закреплённые тоже в кеш (в т.ч. пустой список: сняли закреп - в кеше он не остаётся).
  useEffect(() => {
    const userId = user?.id;
    if (!userId || !effectiveSocketRoomId || !historyAppliedRef.current) return;
    const timer = window.setTimeout(() => {
      void writeCachedPins(userId, effectiveSocketRoomId, pins);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [pins, user?.id, effectiveSocketRoomId]);

  useEffect(() => {
    if (showSkeleton) setSkeletonWasShown(true);
  }, [showSkeleton]);

  useEffect(() => {
    const cachedRoomId = effectiveSocketRoomId;
    return () => {
      if (cachedRoomId && rawHistoryRef.current.length > 0) {
        writeHistoryCache(queryClient, cachedRoomId, rawHistoryRef.current);
      }
      rawHistoryRef.current = [];
    };
  }, [effectiveSocketRoomId, queryClient]);

  const refetchHistoryRef = useRef(roomHistoryQuery.refetch);
  useEffect(() => {
    refetchHistoryRef.current = roomHistoryQuery.refetch;
  });
  /** Не частіше разу за кілька секунд, скільки б подій (connect/visibility/online) не прийшло. */
  const historyRefetchGateRef = useRef(createHistoryRefetchGate());

  // Бекенд прокидається: поки health-check не проходить, опитуємо його й одразу перезапускаємо історію, щойно він ожив.
  useEffect(() => {
    if (!historyColdFailing || historyDelivered || !effectiveSocketRoomId) return;
    let cancelled = false;
    let timer: number | null = null;
    const poll = async () => {
      const alive = await checkBackendHealth(getHttpApiBase(), 6000);
      if (cancelled) return;
      if (alive) {
        if (!historyAppliedRef.current && historyRefetchGateRef.current()) {
          void refetchHistoryRef.current();
        }
        return;
      }
      timer = window.setTimeout(() => void poll(), 3000);
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [historyColdFailing, historyDelivered, effectiveSocketRoomId]);

  // Мережа повернулась / застосунок знову на екрані / сокет перепідключився — догружаємо історію самі
  // (в тому числі після 401/403/404, але не частіше разу за кілька секунд, без циклу).
  useEffect(() => {
    const retryIfMissing = () => {
      if (document.visibilityState === "hidden") return;
      if (historyAppliedRef.current || !effectiveSocketRoomId || !user?.id) return;
      if (!historyRefetchGateRef.current()) return;
      void refetchHistoryRef.current();
    };
    window.addEventListener("online", retryIfMissing);
    document.addEventListener("visibilitychange", retryIfMissing);
    return () => {
      window.removeEventListener("online", retryIfMissing);
      document.removeEventListener("visibilitychange", retryIfMissing);
    };
  }, [effectiveSocketRoomId, user?.id]);

  useEffect(() => {
    if (!isSocketConnected || historyAppliedRef.current) return;
    if (!effectiveSocketRoomId || !user?.id) return;
    if (!historyRefetchGateRef.current()) return;
    void refetchHistoryRef.current();
  }, [isSocketConnected, effectiveSocketRoomId, user?.id]);

  // ~60 с без повідомлень: під скелетоном з'являється тихий рядок «потягніть вниз або торкніться».
  const hasAnyMessages = messages.length > 0;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistoryStalled(false);
    if (!effectiveSocketRoomId || historyDelivered || hasAnyMessages) return;
    const timer = window.setTimeout(() => setHistoryStalled(true), HISTORY_STALLED_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [effectiveSocketRoomId, historyDelivered, hasAnyMessages]);

  /** Ручне оновлення зі скелетона (тап / pull-down): і HTTP-запит, і повторне приєднання до кімнати сокета. */
  const handleManualHistoryRefresh = useCallback(() => {
    void refetchHistoryRef.current();
    const socket = socketRef.current;
    if (socket?.connected && effectiveSocketRoomId) {
      joinedRoomRef.current = undefined;
      joinRoom(socket, effectiveSocketRoomId, { skipLoadingSpinner: true });
    }
  }, [effectiveSocketRoomId, joinRoom]);

  useEffect(() => {
    setTypingUsers(new Map());
    typingTextEmitRef.current = false;
    typingVoiceEmitRef.current = false;
    setPeerLastReadAt(null);
    setPins([]);
    setSystemNotes([]);
    setLastSeenByUserId(new Map());
    setRoomReadStatesByUserId(new Map());
    setIsAvatarPreviewOpen(false);
    setIsUserProfileOpen(false);
    setIsDoodleOpen(false);
    setIsGuessOpen(false);
    setIsPuzzleOpen(false);
    setIsQuizOpen(false);
    setIsFlockOpen(false);
    setMyDoodleScore(0);
    setPeerDoodleScore(0);
    peerDoodleStateRef.current = null;
    setPeerDoodleState(null);
  }, [roomId, routeRoomId, effectiveSocketRoomId]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    currentRoomRef.current = effectiveSocketRoomId ?? undefined;
  }, [effectiveSocketRoomId]);

  useEffect(() => {
    if (loading || !user || !roomId) return;

    if (roomId === user.id) {
      router.replace(`/chat/${GLOBAL_ROOM_SLUG}`);
    }
  }, [loading, user, roomId, router]);

  // Повний життєвий цикл socket: connect/disconnect, історія, нові повідомлення, presence.
  useEffect(() => {
    if (loading) return;

    if (socketRef.current) {
      return;
    }

    const token = getAuthToken();
    if (!token) {
      void ensureAccessToken()
        .then(() => setSocketAuthEpoch((value) => value + 1))
        .catch(() => {
          setAuthError(roomI18nRef.current.noAuthToken);
          setIsHistoryLoading(false);
        });
      return;
    }

    // Split-режим: одно соединение на вкладку. Сокет принадлежит PresenceSocketProvider (он же держит присутствие,
    // стили пузырей и друзей, закрывает сокет), страница только подписывается на события и входит в комнату.
    if (chatSplit && !presenceSocket) return; // провайдер ещё подключается — эффект перезапустится, когда сокет появится
    const sharedSocket = chatSplit ? presenceSocket : null;
    const socket =
      sharedSocket ??
      createSocket(CHAT_SOCKET_URL, {
        path: getSocketPath(),
        auth: { token, onlineDeltas: true },
        transports: ["websocket"],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 400,
        reconnectionDelayMax: 4000,
        randomizationFactor: 0.35,
      });

    socketRef.current = socket;
    onlineStateRef.current = { ids: new Set(), seq: null };
    // «Онлайн» = застосунок видно, а не «сокет підключений» — див. presenceReporter (у общем сокете это делает провайдер).
    const detachPresence = sharedSocket ? () => undefined : attachPresenceReporter(socket);

    const onConnect = () => {
      onlineStateRef.current = { ids: onlineStateRef.current.ids, seq: null }; // новый снимок пришлёт сервер при подключении
      setIsSocketConnected(true);
      setAuthError(null);
      setSendNotice(null);
      // Реакції, що чекали ехо до обриву: чекаємо свіжу історію / ехо, інакше відкат (див. PendingReactions).
      pendingReactions.onReconnect();

      const rr = routeRoomIdRef.current;
      if (rr === GLOBAL_ROOM_SLUG) {
        joinRoom(socket, GLOBAL_ROOM_ID);
      }

      const cachedRooms = queryClient.getQueryData<MyRoomItem[]>(
        chatMyRoomsQueryKey(user?.id),
      );
      if (
        cachedRooms?.length &&
        rr &&
        rr !== GLOBAL_ROOM_SLUG &&
        rr !== SHARE_WITH_JESUS_SLUG
      ) {
        const directRoom = findDirectRoomByUserId(cachedRooms, user?.id, rr);
        if (directRoom) {
          joinRoom(socket, directRoom.id);
          setRoomRawTitle(directRoom.title);
          setRoomTitle(
            getReadableRoomTitle(
              directRoom.id,
              directRoom.title,
              user?.id,
              usersRef.current,
              directRoom.directPeer,
              titleLabelsRef.current,
            ),
          );
        }
      }

      requestMyRooms(socket);
    };
    socket.on("connect", onConnect);
    // Общий сокет к этому моменту уже подключён и `connect` не повторит — выполняем инициализацию сами.
    if (sharedSocket?.connected) {
      onConnect();
      // Снимок присутствия при подключении сервер отправил ДО нашей подписки — запрашиваем заново (иначе дельты без базы).
      socket.emit("getOnlineUsers");
    }

    const onDisconnect = () => {
      setIsSocketConnected(false);
      setIsHistoryLoading((prev) => awaitingRoomHistoryRef.current || prev);
      setOnlineCount(0);
      onlineStateRef.current = { ids: onlineStateRef.current.ids, seq: null };
      setOnlineUserIds(new Set());
      setLastSeenByUserId(new Map());
      // roomReadStatesByUserId при обрыве связи не стираем: прочитанное только растёт, после переподключения оно обновится.
      setTypingUsers(new Map());
      typingTextEmitRef.current = false;
      typingVoiceEmitRef.current = false;
      joinedRoomRef.current = undefined;
    };
    socket.on("disconnect", onDisconnect);

    const onSocketError = () => {
      setIsHistoryLoading((prev) => awaitingRoomHistoryRef.current || prev);
    };
    socket.on("connect_error", onSocketError);
    socket.on("error", onSocketError);

    const onNewMessage = (msg: IncomingSocketMessage) => {
      const joinedId = joinedRoomRef.current;
      // Сервер шлёт `newMessage` и на личный канал (для списка чатов), поэтому сюда приходят сообщения других
      // переписок: для них только звук, в историю этой комнаты они не попадают. До входа в комнату тоже не принимаем.
      if (!joinedId || (msg.roomId && msg.roomId !== joinedId)) {
        onIncomingMessage(
          msg,
          Boolean((msg.senderId && user?.id && msg.senderId === user.id) || (msg.handle && user?.username && msg.handle === user.username)),
          false,
        );
        return;
      }

      const normalized = normalizeIncomingMessage(msg, user?.username);
      const previewLine = chatMessagePreview(
        {
          content: normalized.content,
          type: normalized.type,
          fileUrl: normalized.fileUrl,
        },
        tShared,
      );
      if (!previewLine.trim()) {
        return;
      }

      if (messageIdsRef.current.has(normalized.id)) {
        return;
      }

      messageIdsRef.current.add(normalized.id);
      rawHistoryRef.current = appendRawMessage(rawHistoryRef.current, msg);

      if (joinedId && previewLine.trim()) {
        persistLastSentPreview(joinedId, previewLine);
      }

      const isOwnMessage = isMessageFromCurrentUser(normalized, user);
      const shouldShowNotification =
        shouldShowBrowserNotification(isOwnMessage);

      if (shouldShowNotification && joinedId) {
        const targetUrl =
          joinedId === GLOBAL_ROOM_ID
            ? `/chat/${GLOBAL_ROOM_SLUG}`
            : `/chat/${joinedId}`;
        const i18n = roomI18nRef.current;
        const notificationTitle =
          joinedId === GLOBAL_ROOM_ID
            ? i18n.notificationGlobal(normalized.username)
            : i18n.notificationDirect(normalized.username);

        void showChatNotification({
          title: notificationTitle,
          body: previewLine,
          targetUrl,
          tag: `room-${joinedId}`,
        });
      }

      setTypingUsers((prev) => {
        const next = new Map(prev);
        if (normalized.senderId) {
          next.delete(normalized.senderId);
        }
        return next;
      });

      // Ехо за clientMessageId замінює саме свою «бульбашку» (навіть запізніле); ехо без id — за текстом.
      const confirmed = outgoing.confirm(
        normalized.clientMessageId,
        isOwnMessage ? normalized.content.trim() : undefined,
      );
      setMessages((prev) =>
        integrateEcho(prev, normalized, confirmed?.clientMessageId),
      );
      dispatchChatUnreadChangedEvent();
    };
    socket.on("newMessage", onNewMessage);

    const onVoiceListened = (payload: {
      messageId?: string;
      userId?: string;
    }) => {
      const { messageId, userId } = payload ?? {};
      if (!messageId || !userId) return;
      rawHistoryRef.current = addRawVoiceListen(
        rawHistoryRef.current,
        messageId,
        userId,
      );
      setMessages((prev) =>
        prev.map((message) =>
          message.id === messageId && !message.voiceListenedBy?.includes(userId)
            ? {
                ...message,
                voiceListenedBy: [...(message.voiceListenedBy ?? []), userId],
              }
            : message,
        ),
      );
    };
    socket.on("voiceListened", onVoiceListened);

    const onMessageDeleted = (payload: MessageDeletedSocketEvent) => {
      const deletedMessageId = payload?.messageId;
      const deletedRoomId = payload?.roomId;
      const joinedId = joinedRoomRef.current;

      if (
        !deletedMessageId ||
        !deletedRoomId ||
        !joinedId ||
        deletedRoomId !== joinedId
      ) {
        return;
      }

      messageIdsRef.current.delete(deletedMessageId);
      rawHistoryRef.current = removeRawMessage(
        rawHistoryRef.current,
        deletedMessageId,
      );

      setMessages((prev) =>
        prev
          .filter((messageItem) => messageItem.id !== deletedMessageId)
          .map((messageItem) =>
            messageItem.replyTo?.id === deletedMessageId
              ? {
                  ...messageItem,
                  replyTo: { ...messageItem.replyTo, deleted: true },
                }
              : messageItem,
          ),
      );

      // Сообщение удалено - сервер каскадно снял закреп, убираем его и в полоске.
      setPins((prev) => prev.filter((pin) => pin.messageId !== deletedMessageId));
      setReplyToMessage((prev) =>
        prev?.id === deletedMessageId ? null : prev,
      );
      setEditingMessage((prev) =>
        prev?.id === deletedMessageId ? null : prev,
      );
      dispatchChatUnreadChangedEvent();
    };
    socket.on("messageDeleted", onMessageDeleted);

    const onDeleteMessageResult = (payload: DeleteMessageResultSocketEvent) => {
      if (!payload || payload.ok !== false || !payload.error) {
        return;
      }

      window.alert(payload.error);
    };
    socket.on("deleteMessageResult", onDeleteMessageResult);

    const onMessageEdited = (payload: MessageEditedSocketEvent) => {
      const editedMessageId = payload?.messageId;
      const editedRoomId = payload?.roomId;
      const nextContent = payload?.content?.trim();
      const joinedId = joinedRoomRef.current;
      if (
        !editedMessageId ||
        !editedRoomId ||
        !joinedId ||
        editedRoomId !== joinedId ||
        !nextContent
      ) {
        return;
      }

      rawHistoryRef.current = patchRawMessage(
        rawHistoryRef.current,
        editedMessageId,
        { content: nextContent, isEdited: payload?.isEdited !== false },
      );
      setMessages((prev) =>
        prev.map((messageItem) =>
          messageItem.id === editedMessageId
            ? {
                ...messageItem,
                content: nextContent,
                isEdited: payload?.isEdited !== false,
              }
            : messageItem,
        ),
      );

      setEditingMessage((prev) =>
        prev?.id === editedMessageId
          ? {
              ...prev,
              content: nextContent,
              isEdited: payload?.isEdited !== false,
            }
          : prev,
      );
    };
    socket.on("messageEdited", onMessageEdited);

    const onRoomHistory = ({
      roomId: historyRoomId,
      messages: history,
      readStates: historyReadStates,
      pins: historyPins,
    }: RoomHistoryPayload) => {
      if (historyRoomId !== joinedRoomRef.current) {
        return;
      }
      applyReadStatesRef.current(historyReadStates);
      if (historyPins) setPins(historyPins);

      awaitingRoomHistoryRef.current = false;

      const { uniqueHistory } = normalizeRoomHistory(history, user?.username);

      const lastMessage = uniqueHistory[uniqueHistory.length - 1];
      if (historyRoomId && lastMessage) {
        const historyPreview = chatMessagePreview(
          {
            content: lastMessage.content,
            type: lastMessage.type,
            fileUrl: lastMessage.fileUrl,
          },
          tShared,
        );
        if (historyPreview.trim()) {
          persistLastSentPreview(historyRoomId, historyPreview);
        }
      }

      // Сокет отдаёт актуальное окно (последние 50): сверяем с тем, что уже в кеше, а старее окна не теряем.
      rawHistoryRef.current = reconcileMessages(
        rawHistoryRef.current as unknown as Array<{ id: string; createdAt: string }>,
        history as unknown as Array<{ id: string; createdAt: string }>,
      ) as unknown as typeof history;
      // Авторитетна історія вже містить справжні реакції — очікування підтвердження знімається без відкату.
      pendingReactions.onHistoryResynced();
      applyServerHistory(uniqueHistory);
      setIsHistoryLoading(false);
      void queryClient.setQueryData(
        chatRoomHistoryQueryKey(historyRoomId),
        rawHistoryRef.current,
      );
    };
    socket.on("roomHistory", onRoomHistory);

    const onMyRooms = ({ rooms }: { rooms: MyRoomItem[] }) => {
      queryClient.setQueryData(chatMyRoomsQueryKey(user?.id), rooms);
      availableRoomIdsRef.current = new Set([
        ...rooms.map((room) => room.id),
        ...openedDirectRoomIdsRef.current,
      ]);

      const rr = routeRoomIdRef.current;
      const uid = user?.id;

      const shareRoom = uid
        ? rooms.find(
            (room) => room.title === `${SHARE_WITH_JESUS_ROOM_PREFIX}${uid}`,
          )
        : undefined;

      if (shareRoom && (rr === SHARE_WITH_JESUS_SLUG || rr === shareRoom.id)) {
        setResolvedShareJesusRoomId(shareRoom.id);
        setRoomRawTitle(shareRoom.title);
        setRoomTitle(titleLabelsRef.current.shareWithJesusTitle);
      }

      let roomForRoute: MyRoomItem | undefined;
      if (rr === GLOBAL_ROOM_SLUG || rr === GLOBAL_ROOM_ID) {
        roomForRoute = rooms.find((room) => room.id === GLOBAL_ROOM_ID);
      } else if (rr === SHARE_WITH_JESUS_SLUG) {
        roomForRoute = shareRoom;
      } else if (rr) {
        roomForRoute = rooms.find((room) => room.id === rr);
        if (!roomForRoute) {
          roomForRoute = findDirectRoomByUserId(rooms, uid, rr);
        }
      }

      if (
        roomForRoute?.title &&
        rr !== SHARE_WITH_JESUS_SLUG &&
        rr !== shareRoom?.id
      ) {
        setRoomRawTitle(roomForRoute.title);
        setRoomTitle(
          getReadableRoomTitle(
            roomForRoute.id,
            roomForRoute.title,
            uid,
            usersRef.current,
            roomForRoute.directPeer,
            titleLabelsRef.current,
          ),
        );
      }

      const routeCandidate = rr;
      if (!roomForRoute && routeCandidate) {
        const isGlobal =
          routeCandidate === GLOBAL_ROOM_ID ||
          routeCandidate === GLOBAL_ROOM_SLUG;
        const isSelfRoute = routeCandidate === uid;
        const isShareSlug = routeCandidate === SHARE_WITH_JESUS_SLUG;
        const alreadyOpening = openingDirectRoomRef.current.has(routeCandidate);

        if (!isGlobal && !isSelfRoute && !isShareSlug && !alreadyOpening) {
          openingDirectRoomRef.current.add(routeCandidate);
          socket.emit("openDirectRoom", { targetUserId: routeCandidate });
        }
      }

      if (roomForRoute) {
        if (
          rr !== GLOBAL_ROOM_SLUG &&
          rr !== GLOBAL_ROOM_ID &&
          rr !== SHARE_WITH_JESUS_SLUG
        ) {
          setDirectRouteRoomId(roomForRoute.id);
        }
        const isShareTitle = Boolean(
          roomForRoute.title?.startsWith(SHARE_WITH_JESUS_ROOM_PREFIX),
        );
        if (rr === SHARE_WITH_JESUS_SLUG && isShareTitle) {
          joinRoom(socket, roomForRoute.id, { skipLoadingSpinner: true });
        } else if (rr !== SHARE_WITH_JESUS_SLUG) {
          joinRoom(
            socket,
            roomForRoute.id,
            isShareTitle ? { skipLoadingSpinner: true } : undefined,
          );
        }
      }
    };
    socket.on("myRooms", onMyRooms);

    const onDirectRoomOpened = (payload: DirectRoomOpenedPayload) => {
      openingDirectRoomRef.current.delete(payload.targetUserId);
      openedDirectRoomIdsRef.current.add(payload.roomId);
      availableRoomIdsRef.current.add(payload.roomId);
      setDirectRouteRoomId(payload.roomId);
      joinRoom(socket, payload.roomId);

      if (payload.targetUsername) {
        setRoomTitle(
          titleLabelsRef.current.directChatWith(payload.targetUsername),
        );
        setRoomRawTitle(payload.title ?? "");
      } else if (payload.title) {
        setRoomRawTitle(payload.title);
        setRoomTitle(
          getReadableRoomTitle(
            payload.roomId,
            payload.title,
            user?.id,
            usersRef.current,
            undefined,
            titleLabelsRef.current,
          ),
        );
      }
    };
    socket.on("directRoomOpened", onDirectRoomOpened);

    const onOnlineCount = (count: number) => {
      if (typeof count === "number") {
        setOnlineCount((prev) => (prev === count ? prev : count));
      }
    };
    socket.on("onlineCount", onOnlineCount);

    const onOnlineUsers = (payload: OnlineUsersPayload) => {
      const nextUserIds = Array.isArray(payload?.userIds)
        ? payload.userIds
        : [];
      const nextUserIdsSet = new Set(nextUserIds);
      setOnlineUserIds((prev) =>
        areSetsEqual(prev, nextUserIdsSet) ? prev : nextUserIdsSet,
      );

      if (typeof payload?.count === "number") {
        const nextCount = payload.count;
        setOnlineCount((prev) => (prev === nextCount ? prev : nextCount));
      }
    };
    socket.on("onlineUsers", onOnlineUsers);

    const onGlobalOnlineIds = (payload: { ids?: unknown; seq?: unknown }) => {
      // Полный снимок: при (пере)подключении, по запросу и для серверов без дельт. Задаёт базу для дельт.
      onlineStateRef.current = applySnapshot(payload);
      const next = onlineStateRef.current.ids;
      setGlobalOnlineIds((prev) => (areSetsEqual(prev, next) ? prev : next));
    };
    socket.on("globalOnlineIds", onGlobalOnlineIds);
    const onGlobalOnlineDelta = (payload: { seq?: unknown; added?: unknown; removed?: unknown }) => {
      const { state, resync } = applyDelta(onlineStateRef.current, payload);
      onlineStateRef.current = state;
      if (resync) {
        socket.emit("getOnlineUsers"); // пропущена дельта — просим полный снимок
        return;
      }
      setGlobalOnlineIds((prev) => (areSetsEqual(prev, state.ids) ? prev : state.ids));
    };
    socket.on("globalOnlineDelta", onGlobalOnlineDelta);

    const onUserPresenceChanged = (payload: UserPresencePayload) => {
      if (!payload?.userId) return;

      setOnlineUserIds((prev) => {
        const alreadyOnline = prev.has(payload.userId);
        if (alreadyOnline === payload.isOnline) {
          return prev;
        }

        const next = new Set(prev);
        if (payload.isOnline) {
          next.add(payload.userId);
        } else {
          next.delete(payload.userId);
        }
        return next;
      });

      if (!payload.isOnline && payload.lastSeenAt) {
        setLastSeenByUserId((prev) => {
          const next = new Map(prev);
          next.set(payload.userId, payload.lastSeenAt as string);
          return next;
        });
      }
    };
    socket.on("userPresenceChanged", onUserPresenceChanged);
    const detachBubbleStyles = sharedSocket ? () => undefined : attachBubbleStyleListener(socket, queryClient);

    const onUserTyping = (payload: {
      roomId?: string;
      userId?: string;
      username?: string;
      isTyping?: boolean;
      activity?: "text" | "voice";
    }) => {
      const joinedId = joinedRoomRef.current;
      if (!joinedId || payload.roomId !== joinedId) return;
      if (!payload.userId || payload.userId === userIdRef.current) return;

      setTypingUsers((prev) => {
        const next = new Map(prev);
        const uid = payload.userId;
        if (!uid) return prev;
        if (payload.isTyping && payload.username) {
          next.set(uid, {
            username: payload.username,
            activity: payload.activity === "voice" ? "voice" : "text",
          });
        } else {
          next.delete(uid);
        }
        return next;
      });
    };
    socket.on("userTyping", onUserTyping);

    const onUserJoinedRoom = (payload: {
      roomId?: string;
      userId?: string;
    }) => {
      const joinedId = joinedRoomRef.current;
      if (!joinedId || payload.roomId !== joinedId) return;
      if (!payload.userId || payload.userId === userIdRef.current) return;
      setPeerLastReadAt(new Date().toISOString());
      setRoomReadStatesByUserId((prev) => {
        const next = new Map(prev);
        next.set(payload.userId as string, new Date().toISOString());
        return next;
      });
    };
    socket.on("userJoinedRoom", onUserJoinedRoom);

    const onRoomReadUpdated = (payload: {
      roomId?: string;
      userId?: string;
      lastReadAt?: string;
    }) => {
      const joinedId = joinedRoomRef.current;
      if (!joinedId || payload.roomId !== joinedId) return;
      if (!payload.userId || payload.userId === userIdRef.current) return;
      if (!payload.lastReadAt) return;
      const nextLastReadAt = payload.lastReadAt;
      setRoomReadStatesByUserId((prev) => {
        const next = new Map(prev);
        const current = next.get(payload.userId as string);
        if (
          !current ||
          new Date(nextLastReadAt).getTime() >= new Date(current).getTime()
        ) {
          next.set(payload.userId as string, nextLastReadAt);
        }
        return next;
      });
      setPeerLastReadAt((prev) => {
        if (!prev) return nextLastReadAt;
        return new Date(nextLastReadAt).getTime() >= new Date(prev).getTime()
          ? nextLastReadAt
          : prev;
      });
    };
    socket.on("roomReadUpdated", onRoomReadUpdated);

    const onRoomReadStates = (payload: RoomReadStatesPayload) => {
      const joinedId = joinedRoomRef.current;
      if (!joinedId || payload.roomId !== joinedId) return;

      applyReadStatesRef.current(payload.readStates);
    };
    socket.on("roomReadStates", onRoomReadStates);

    const onPinsUpdated = (payload: { roomId?: string; pins?: RoomPin[] }) => {
      if (!payload?.roomId || payload.roomId !== joinedRoomRef.current) return;
      setPins(Array.isArray(payload.pins) ? payload.pins : []);
    };
    socket.on("pinsUpdated", onPinsUpdated);

    // Системная строка «X закрепил(а) сообщение»: только в открытом чате, без пуша и без записи в историю.
    const onMessagePinned = (payload: { roomId?: string; name?: string; messageId?: string }) => {
      if (!payload?.roomId || payload.roomId !== joinedRoomRef.current) return;
      const text = tShared("pinnedBySystem", { name: payload.name || "" });
      const note = { id: `pin-${payload.messageId ?? ""}-${Date.now()}`, text };
      setSystemNotes((prev) => [...prev.slice(-4), note]);
    };
    socket.on("messagePinned", onMessagePinned);

    const onPinError = (payload: { reason?: string }) => {
      window.alert(tShared(payload?.reason === "limit" ? "pinLimit" : "pinForbidden"));
    };
    socket.on("pinError", onPinError);

    const onUpdateMessageReactions = (
      payload: UpdateMessageReactionsPayload,
    ) => {
      const joinedId = joinedRoomRef.current;
      if (!joinedId || !payload?.messageId) return;
      const normalizedReactions = (payload.reactions ?? [])
        .map((reaction) => {
          if (!reaction?.id || !reaction.userId) return null;
          if (typeof reaction.type !== "string" || !reaction.type) return null;
          return {
            id: String(reaction.id),
            userId: String(reaction.userId),
            type: reaction.type as AppReactionType,
            createdAt: String(reaction.createdAt ?? new Date().toISOString()),
          };
        })
        .filter(Boolean) as NonNullable<Message["reactions"]>;

      pendingReactions.confirm(payload.messageId);
      // Чужая реакция на моё сообщение: копим «лайк-овечки» (клик по ним ведёт к таким сообщениям)
      const reactedMessage = messagesRef.current.find((m) => m.id === payload.messageId);
      const me = userIdRef.current;
      if (reactedMessage && me && (reactedMessage.senderId === me || reactedMessage.sender === "me")) {
        const before = new Set((reactedMessage.reactions ?? []).map((r) => r.id));
        const fresh = normalizedReactions.some((r) => r.userId !== me && !before.has(r.id));
        const stillLiked = normalizedReactions.some((r) => r.userId !== me);
        const id = payload.messageId;
        setLikeAlerts((prev) =>
          fresh ? (prev.includes(id) ? prev : [...prev, id]) : !stillLiked && prev.includes(id) ? prev.filter((x) => x !== id) : prev,
        );
      }
      rawHistoryRef.current = patchRawMessage(
        rawHistoryRef.current,
        payload.messageId,
        { reactions: normalizedReactions },
      );
      setMessages((prev) =>
        prev.map((messageItem) =>
          messageItem.id === payload.messageId
            ? {
                ...messageItem,
                reactions: normalizedReactions,
              }
            : messageItem,
        ),
      );
    };
    socket.on("update-message-reactions", onUpdateMessageReactions);

    const onReactionError = (payload: { messageId?: string }) => {
      if (payload?.messageId) pendingReactions.fail(payload.messageId);
    };
    socket.on("reactionError", onReactionError);

    const onInvitedToRoom = () => {
      requestMyRooms(socket);
    };
    socket.on("userInvitedToRoom", onInvitedToRoom);

    const onGameSession = (payload: GameSessionPayload) => {
      const joinedId = joinedRoomRef.current;
      if (!joinedId || payload?.roomId !== joinedId) {
        return;
      }

      if (
        (payload.game === undefined || payload.game === "doodle") &&
        typeof payload.round === "number" &&
        typeof payload.startedAt === "number"
      ) {
        setDoodleSeed(matchSeed(joinedId, payload.round, payload.startedAt));
      }

      const myId = userIdRef.current;
      const scores = payload.scores ?? {};
      let mine = 0;
      let peer = 0;
      for (const [userId, rawScore] of Object.entries(scores)) {
        const value = Number(rawScore);
        if (!Number.isFinite(value)) {
          continue;
        }
        const normalized = Math.max(0, Math.floor(value));
        if (userId === myId) {
          mine = normalized;
        } else {
          peer = Math.max(peer, normalized);
        }
      }

      setMyDoodleScore(mine);
      setPeerDoodleScore(peer);
    };
    socket.on("gameSession", onGameSession);

    const onDoodleScoreUpdated = (payload: DoodleScoreUpdatedPayload) => {
      const joinedId = joinedRoomRef.current;
      if (!joinedId || payload?.roomId !== joinedId || !payload?.userId) {
        return;
      }
      const nextScore = Number(payload.score);
      if (!Number.isFinite(nextScore)) {
        return;
      }
      const normalized = Math.max(0, Math.floor(nextScore));
      // Свой счёт ведёт сама игра (иначе страница чата перерисовывается на каждый прыжок).
      if (payload.userId !== userIdRef.current) pushPeerDoodleScore(normalized);
    };
    socket.on("doodle-score-updated", onDoodleScoreUpdated);

    const onDoodleReset = (payload: DoodleResetPayload) => {
      const joinedId = joinedRoomRef.current;
      if (!joinedId || payload?.roomId !== joinedId) {
        return;
      }
      setMyDoodleScore(0);
      setPeerDoodleScore(0);
      peerDoodleStateRef.current = null;
    setPeerDoodleState(null);
    };
    socket.on("doodle-reset", onDoodleReset);

    const onDoodleStateUpdated = (payload: DoodleStateUpdatedPayload) => {
      const joinedId = joinedRoomRef.current;
      if (
        !joinedId ||
        payload?.roomId !== joinedId ||
        !payload?.userId ||
        !payload.state
      ) {
        return;
      }
      const state = payload.state;
      if (
        !Number.isFinite(state.x) ||
        !Number.isFinite(state.y) ||
        !Number.isFinite(state.cameraY) ||
        !Number.isFinite(state.score)
      ) {
        return;
      }

      if (payload.userId === userIdRef.current) return;


      const nextPeerState = {
        x: state.x,
        y: state.y,
        cameraY: state.cameraY,
        score: Math.max(0, Math.floor(state.score)),
        alive: Boolean(state.alive),
        skin: typeof state.skin === "string" ? state.skin : undefined,
        emittedAt: Number.isFinite(state.emittedAt)
          ? Number(state.emittedAt)
          : undefined,
      };
      // Позиция соперника идёт в ref (читается игровым циклом); состояние страницы трогаем лишь при первом сообщении.
      peerDoodleStateRef.current = nextPeerState;
      setPeerDoodleState((prev) => prev ?? nextPeerState);
      pushPeerDoodleScore(Math.max(0, Math.floor(state.score)));
    };
    socket.on("doodle-state-updated", onDoodleStateUpdated);

    const onDoodleReward = (payload: { rubies?: number; emeralds?: number }) => {
      const rubies = Math.max(0, Math.floor(Number(payload?.rubies) || 0));
      const emeralds = Math.max(0, Math.floor(Number(payload?.emeralds) || 0));
      if (rubies + emeralds > 0) {
        setDoodleReward({ key: Date.now(), rubies, emeralds });
        void queryClient.invalidateQueries({ queryKey: queryKeys.wallet.me() });
      }
    };
    socket.on("doodle-reward", onDoodleReward);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onSocketError);
      socket.off("error", onSocketError);
      socket.off("newMessage", onNewMessage);
      socket.off("messageDeleted", onMessageDeleted);
      socket.off("voiceListened", onVoiceListened);
      socket.off("deleteMessageResult", onDeleteMessageResult);
      socket.off("messageEdited", onMessageEdited);
      socket.off("roomHistory", onRoomHistory);
      socket.off("myRooms", onMyRooms);
      socket.off("directRoomOpened", onDirectRoomOpened);
      socket.off("userInvitedToRoom", onInvitedToRoom);
      socket.off("onlineCount", onOnlineCount);
      socket.off("onlineUsers", onOnlineUsers);
      socket.off("globalOnlineIds", onGlobalOnlineIds);
      socket.off("globalOnlineDelta", onGlobalOnlineDelta);
      socket.off("userPresenceChanged", onUserPresenceChanged);
      detachBubbleStyles();
      socket.off("userTyping", onUserTyping);
      socket.off("userJoinedRoom", onUserJoinedRoom);
      socket.off("roomReadUpdated", onRoomReadUpdated);
      socket.off("roomReadStates", onRoomReadStates);
      socket.off("pinsUpdated", onPinsUpdated);
      socket.off("messagePinned", onMessagePinned);
      socket.off("pinError", onPinError);
      socket.off("update-message-reactions", onUpdateMessageReactions);
      socket.off("reactionError", onReactionError);
      socket.off("gameSession", onGameSession);
      socket.off("doodle-score-updated", onDoodleScoreUpdated);
      socket.off("doodle-reset", onDoodleReset);
      socket.off("doodle-state-updated", onDoodleStateUpdated);
      socket.off("doodle-reward", onDoodleReward);
      leaveCurrentRoom(socket);
      detachPresence();
      // Общий сокет закрывает провайдер присутствия, свой — страница.
      if (!sharedSocket) socket.disconnect();
      socketRef.current = null;
    };
  }, [
    chatSplit,
    presenceSocket,
    applyServerHistory,
    outgoing,
    pendingReactions,
    joinRoom,
    leaveCurrentRoom,
    loading,
    queryClient,
    requestMyRooms,
    router,
    t,
    user,
    socketAuthEpoch,
  ]);

  const prevRouteForSocketRef = useRef<string | undefined>(undefined);

  // Синхронізуємо socket-room під час зміни URL (використовуємо routeRoomId: slug «share-with-jesus», global, uuid).
  useEffect(() => {
    if (loading || !routeRoomId) return;

    const socket = socketRef.current;
    if (!socket?.connected) return;

    const prev = prevRouteForSocketRef.current;
    prevRouteForSocketRef.current = routeRoomId;

    if (prev && prev !== routeRoomId && joinedRoomRef.current) {
      leaveCurrentRoom(socket);
    }

    if (routeRoomId === GLOBAL_ROOM_SLUG) {
      joinRoom(socket, GLOBAL_ROOM_ID);
      return;
    }

    if (routeRoomId === SHARE_WITH_JESUS_SLUG) {
      socket.emit("resolveShareWithJesusRoomId");
      return;
    }

    if (availableRoomIdsRef.current.has(routeRoomId)) {
      joinRoom(socket, routeRoomId);
      return;
    }

    const cachedRooms = queryClient.getQueryData<MyRoomItem[]>(
      chatMyRoomsQueryKey(user?.id),
    );
    if (cachedRooms?.length && user?.id) {
      const directRoom = findDirectRoomByUserId(
        cachedRooms,
        user.id,
        routeRoomId,
      );
      if (directRoom) {
        joinRoom(socket, directRoom.id);
        setRoomRawTitle(directRoom.title);
        setRoomTitle(
          getReadableRoomTitle(
            directRoom.id,
            directRoom.title,
            user.id,
            usersRef.current,
            directRoom.directPeer,
            titleLabelsRef.current,
          ),
        );
        return;
      }
    }

    requestMyRooms(socket);
  }, [
    queryClient,
    requestMyRooms,
    routeRoomId,
    loading,
    joinRoom,
    leaveCurrentRoom,
    user?.id,
  ]);

  // Швидке підключення «Поділися з Ісусом» без очікування `myRooms`.
  useEffect(() => {
    if (loading || routeRoomId !== SHARE_WITH_JESUS_SLUG) return;

    const socket = socketRef.current;
    if (!socket) return;

    const onResolved = (payload: ShareWithJesusRoomIdResolvedPayload) => {
      if (!payload?.ok || !payload.roomId) {
        if (payload?.error) {
          window.alert(payload.error);
        }
        return;
      }

      if (!user?.id) return;

      setResolvedShareJesusRoomId(payload.roomId);
      setRoomRawTitle(
        payload.roomTitle ?? `${SHARE_WITH_JESUS_ROOM_PREFIX}${user.id}`,
      );
      setRoomTitle(titleLabelsRef.current.shareWithJesusTitle);
      joinRoom(socket, payload.roomId, { skipLoadingSpinner: true });
    };

    socket.on("shareWithJesusRoomIdResolved", onResolved);
    return () => {
      socket.off("shareWithJesusRoomIdResolved", onResolved);
    };
  }, [routeRoomId, loading, joinRoom, user?.id]);

  useEffect(() => {
    if (isHistoryLoading || authError) {
      return;
    }

    // Щойно історія завантажилась або прилетіло нове повідомлення,
    // і користувач реально дивиться кімнату, позначаємо її прочитаною.
    markRoomAsRead();
  }, [messages.length, isHistoryLoading, authError, markRoomAsRead]);

  useEffect(() => {
    const handleFocus = () => {
      markRoomAsRead();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        markRoomAsRead();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [markRoomAsRead]);

  /**
   * Поки кімната справді на екрані — сервер не шле з неї пуші (пункт «без сповіщень
   * під час живого спілкування»). Згорнули застосунок — прапорець знімається, пуші вертаються.
   */
  useEffect(() => {
    const roomForViewState = effectiveSocketRoomId;
    if (!roomForViewState || !isSocketConnected) {
      return;
    }

    const emitViewState = (active: boolean) => {
      const socket = socketRef.current;
      if (!socket?.connected) {
        return;
      }
      socket.emit("roomViewState", { roomId: roomForViewState, active });
    };

    const syncFromVisibility = () => {
      const visible = document.visibilityState === "visible";
      emitViewState(visible);
      // Сховали застосунок/заблокували екран: знімаємо перегляд негайно, не чекаючи на розрив сокета.
      if (!visible) clearServerViewState(socketRef.current?.id);
    };

    // pagehide/freeze: сторінка йде у фон або закривається — перегляд знімаємо безумовно
    // (visibilityState на цей момент ще може бути "visible").
    const goInactive = () => {
      emitViewState(false);
      clearServerViewState(socketRef.current?.id);
    };

    syncFromVisibility();
    document.addEventListener("visibilitychange", syncFromVisibility);
    window.addEventListener("pagehide", goInactive);
    document.addEventListener("freeze", goInactive);

    return () => {
      document.removeEventListener("visibilitychange", syncFromVisibility);
      window.removeEventListener("pagehide", goInactive);
      document.removeEventListener("freeze", goInactive);
      emitViewState(false);
    };
  }, [effectiveSocketRoomId, isSocketConnected]);

  const isShareWithJesusView =
    routeRoomId === SHARE_WITH_JESUS_SLUG ||
    roomRawTitle.startsWith(SHARE_WITH_JESUS_ROOM_PREFIX);

  const shareJesusParchmentBanner = isShareWithJesusView ? (
    <div className={styles.shareJesusParchment}>
      <span className={styles.shareJesusParchmentEdge} aria-hidden />
      <p className={styles.shareJesusParchmentTitle}>{t("parchmentTitle")}</p>
      <p className={styles.shareJesusParchmentText}>{t("parchmentText")}</p>
    </div>
  ) : null;

  const resolvedTitle =
    roomTitle ||
    getReadableRoomTitle(
      roomId,
      undefined,
      user?.id,
      users,
      undefined,
      titleLabels,
    );
  const routeUser = useMemo(
    () => users.find((existingUser) => existingUser.id === roomId),
    [users, roomId],
  );
  const directRoomUserIdFromTitle = useMemo(() => {
    if (!roomRawTitle.startsWith("dm:")) {
      return undefined;
    }

    return roomRawTitle
      .split(":")
      .slice(1)
      .find((id) => id !== user?.id);
  }, [roomRawTitle, user?.id]);

  const directChatTargetUserId = routeUser?.id ?? directRoomUserIdFromTitle;
  useEffect(() => {
    directChatTargetUserIdRef.current = directChatTargetUserId ?? undefined;
  }, [directChatTargetUserId]);
  // Каталог содержит только первую страницу: недостающие профили (отправители, реакции, собеседник, онлайн) берём по id.
  const messagePeopleIds = useMemo(() => {
    const ids = new Set<string>();
    for (const m of messages) {
      if (m.senderId) ids.add(m.senderId);
      for (const r of m.reactions ?? []) if (r?.userId) ids.add(r.userId);
    }
    return [...ids];
  }, [messages]);
  useEnsureUsers([roomId, directChatTargetUserId, ...messagePeopleIds]);
  const isGlobalRoom = roomId === GLOBAL_ROOM_ID;
  // все, кто сейчас в сети, должны быть в списке участников, даже если они за пределами первой страницы каталога
  useEnsureUsers([...globalOnlineIds], isGlobalRoom);
  const usersTotal = useUsersTotal();
  const [participantSearch, setParticipantSearch] = useState("");
  const participantSearchState = useUserSearch(participantSearch, isGlobalRoom);
  const directoryPager = useDirectoryPager();
  useEffect(() => {
    // панель закрыта — поле поиска в ней сбрасывается, сбрасываем и серверный запрос
    if (!isParticipantsDrawerOpen) setParticipantSearch("");
  }, [isParticipantsDrawerOpen]);
  const directChatTargetUser = useMemo(
    () =>
      users.find((existingUser) => existingUser.id === directChatTargetUserId),
    [users, directChatTargetUserId],
  );

  const hideSenderNamesInMessages = Boolean(
    directChatTargetUser && roomId !== GLOBAL_ROOM_ID && !isShareWithJesusView,
  );
  const useCompactSenderNamesInGlobal = roomId === GLOBAL_ROOM_ID;
  const hideOwnSenderNameInGlobal = roomId === GLOBAL_ROOM_ID;

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (roomId === GLOBAL_ROOM_ID) {
      setRoomTitle(titleLabels.globalChatTitle);
      return;
    }
    if (
      routeRoomId === SHARE_WITH_JESUS_SLUG ||
      roomRawTitle.startsWith(SHARE_WITH_JESUS_ROOM_PREFIX)
    ) {
      setRoomTitle(titleLabels.shareWithJesusTitle);
      return;
    }
    if (roomRawTitle.trim()) {
      const peer =
        directChatTargetUser != null
          ? {
              username: directChatTargetUser.username,
              nickname: directChatTargetUser.nickname ?? null,
            }
          : undefined;
      setRoomTitle(
        getReadableRoomTitle(
          roomId,
          roomRawTitle,
          user?.id,
          users,
          peer,
          titleLabels,
        ),
      );
    }
  }, [
    directChatTargetUser,
    roomId,
    roomRawTitle,
    routeRoomId,
    titleLabels,
    user?.id,
    users,
  ]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const usersById = useMemo(() => {
    const map = new Map<string, (typeof users)[number]>();
    for (const item of users) {
      map.set(item.id, item);
    }
    return map;
  }, [users]);

  // Стабильные функции: иначе новые стрелки на каждом рендере страницы ломают memo у всех пузырей (печать, присутствие, реакции).
  const resolveReactionAvatarUrl = useCallback(
    (senderId: string) => resolvePublicAvatarUrl(usersById.get(senderId)?.avatarUrl),
    [usersById],
  );
  const resolveReactionUserLabel = useCallback(
    (senderId: string) => usersById.get(senderId)?.nickname ?? usersById.get(senderId)?.username,
    [usersById],
  );

  const peekProfileUser = peekProfileUserId
    ? (usersById.get(peekProfileUserId) ?? null)
    : null;

  const participants = useMemo(() => {
    const list: Array<(typeof users)[number]> = [];
    if (roomId === GLOBAL_ROOM_ID) {
      // при поиске — ответ сервера (в каталоге не все участники), иначе известные люди
      const source =
        participantSearchState.hasQuery && !participantSearchState.isSearching
          ? (participantSearchState.results as unknown as typeof users)
          : users;
      return source.map((item) => ({
        ...item,
        // общий чат: в сети все, кто онлайн (не только друзья); сам я - всегда в сети, пока страница открыта
        isOnline:
          onlineUserIds.has(item.id) ||
          globalOnlineIds.has(item.id) ||
          item.id === user?.id,
        lastSeenAt: laterIso(item.lastSeenAt, lastSeenByUserId.get(item.id)),
      }));
    }

    if (user) {
      list.push(user);
    }
    if (
      directChatTargetUser &&
      !list.some((item) => item.id === directChatTargetUser.id)
    ) {
      list.push(directChatTargetUser);
    }

    return list.map((item) => ({
      ...item,
      isOnline: onlineUserIds.has(item.id) || globalOnlineIds.has(item.id),
      lastSeenAt: laterIso(item.lastSeenAt, lastSeenByUserId.get(item.id)),
    }));
  }, [directChatTargetUser, globalOnlineIds, lastSeenByUserId, onlineUserIds, participantSearchState.hasQuery, participantSearchState.isSearching, participantSearchState.results, roomId, user, users]);
  const headerAvatarSrc = useMemo(() => {
    if (isShareWithJesusView) {
      return "/jesus-say.svg";
    }
    if (roomId === GLOBAL_ROOM_ID) {
      return "/ava-chat.jpeg";
    }
    return resolvePublicAvatarUrl(directChatTargetUser?.avatarUrl);
  }, [directChatTargetUser?.avatarUrl, isShareWithJesusView, roomId]);

  const headerAvatarClassName =
    headerAvatarSrc != null && headerAvatarSrc !== ""
      ? isShareWithJesusView
        ? `${styles.avatar} ${styles.avatarJesus}`
        : `${styles.avatar} ${styles.avatarWithPhoto}`
      : styles.avatar;
  const canOpenAvatarPreview =
    Boolean(directChatTargetUserId) &&
    Boolean(headerAvatarSrc) &&
    roomId !== GLOBAL_ROOM_ID &&
    !isShareWithJesusView;
  const canOpenDirectUserProfile =
    Boolean(directChatTargetUser) &&
    roomId !== GLOBAL_ROOM_ID &&
    !isShareWithJesusView;

  const profileModalUser =
    peekProfileUserId != null
      ? peekProfileUser
      : isUserProfileOpen && canOpenDirectUserProfile
        ? (directChatTargetUser ?? null)
        : null;

  const showUserProfileModal =
    Boolean(profileModalUser) &&
    (Boolean(peekProfileUserId) ||
      (isUserProfileOpen && canOpenDirectUserProfile));

  const profileModalJoinedAt = useMemo(() => {
    const createdAt = profileModalUser?.createdAt;
    if (!createdAt) {
      return null;
    }

    const joinedAt = new Date(createdAt);
    if (Number.isNaN(joinedAt.getTime())) {
      return null;
    }

    return new Intl.DateTimeFormat(lang, {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(joinedAt);
  }, [profileModalUser?.createdAt, lang]);

  const profileModalDaysInApp = useMemo(() => {
    const createdAt = profileModalUser?.createdAt;
    if (!createdAt) {
      return null;
    }

    const joinedAtTs = new Date(createdAt).getTime();
    if (Number.isNaN(joinedAtTs)) {
      return null;
    }

    const daysInApp = Math.max(
      1,
      Math.floor((nowTs - joinedAtTs) / (1000 * 60 * 60 * 24)) + 1,
    );
    return t("profileDaysInApp", { count: daysInApp });
  }, [profileModalUser?.createdAt, nowTs, t]);

  const profileStatsQuery = useUserStats(showUserProfileModal ? (profileModalUser?.id ?? null) : null);
  const profileModalLastRead = useMemo(() => {
    const last = profileStatsQuery.data?.bibleLast;
    return last ? tProgress("last", { book: bookDisplayName(last.book, lang), chapter: last.chapter }) : null;
  }, [profileStatsQuery.data?.bibleLast, lang, tProgress]);

  const profileModalTitle =
    profileModalUser?.nickname?.trim() ||
    profileModalUser?.username?.trim() ||
    t("anonymousUser");

  const profileModalAvatarSrc = useMemo(
    () => resolvePublicAvatarUrl(profileModalUser?.avatarUrl),
    [profileModalUser?.avatarUrl],
  );

  const canOpenBigAvatarFromProfile =
    isUserProfileOpen &&
    !peekProfileUserId &&
    canOpenAvatarPreview &&
    Boolean(profileModalUser?.id) &&
    profileModalUser?.id === directChatTargetUserId;

  // В чате показываем «в сети» для любого собеседника (не только друга); точное «был(а)» - только друзьям и админу.
  const isDirectTargetOnline = Boolean(
    directChatTargetUserId &&
      (onlineUserIds.has(directChatTargetUserId) ||
        globalOnlineIds.has(directChatTargetUserId)),
  );
  // «1/120 в сети»: онлайн из всех участников общего чата (без тестовых аккаунтов, как в списке участников)
  // общее число приходит с сервера: в каталоге на клиенте только первая страница
  const globalMembersTotal = usersTotal ?? users.filter((u) => !isTesterUsername(u.username)).length;
  const globalOnlineCount = Math.max(onlineCount, globalOnlineIds.size);
  const directTargetLastSeenAt = directChatTargetUserId
    ? (lastSeenByUserId.get(directChatTargetUserId) ??
      directChatTargetUser?.lastSeenAt ??
      undefined)
    : undefined;
  useEffect(() => {
    if (!directTargetLastSeenAt && !showUserProfileModal) return;
    let timer = 0;
    const lastSeen = Date.parse(directTargetLastSeenAt ?? "");
    const joined = Date.parse(profileModalUser?.createdAt ?? "");
    const update = () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = Date.now();
      setNowTs(now);
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const endOfJustNow = lastSeen + 60_000;
      const day = 86_400_000;
      const nextJoinedDay = showUserProfileModal && Number.isFinite(joined) ? joined + Math.max(1, Math.floor((now - joined) / day) + 1) * day : Infinity;
      const next = Math.min(midnight.getTime(), endOfJustNow > now ? endOfJustNow : Infinity, nextJoinedDay);
      timer = window.setTimeout(update, Math.max(100, next - now + 25));
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [directTargetLastSeenAt, profileModalUser?.createdAt, showUserProfileModal]);

  const roomGameActivities = useMemo(
    () =>
      isGameActivityRoom(effectiveSocketRoomId)
        ? (gameActivityByRoom.get(effectiveSocketRoomId) ?? [])
        : [],
    [gameActivityByRoom, effectiveSocketRoomId],
  );
  // Хто друкує, той уже в чаті, а не в грі: лишаємо один рядок «друкує», а не два суперечливі.
  const visibleGameActivities = useMemo(
    () => roomGameActivities.filter((a) => !typingUsers.has(a.userId)),
    [roomGameActivities, typingUsers],
  );
  const directPeerGameActivity = directChatTargetUserId
    ? visibleGameActivities.find((a) => a.userId === directChatTargetUserId)
    : undefined;
  const directPeerAppActivity = directChatTargetUserId
    ? userActivities.get(directChatTargetUserId)
    : undefined;
  const voiceRecordingStatusLine = (() => {
    for (const value of typingUsers.values()) {
      if (value.activity === "voice") {
        return t("recordingVoice", { name: value.username });
      }
    }
    return null;
  })();

  const formatLastSeenAgo = (lastSeenIso: string | undefined) => {
    // Нет даты: «был в сети» скрыт (не друг) или человека ещё не видели - показываем «был(а) недавно».
    if (!lastSeenIso) {
      return t("lastSeenRecently");
    }

    // личка: друг видит, КОГДА именно собеседник был в сети («сегодня в 14:30»)
    const formatted = formatLastSeenExact(lastSeenIso, nowTs, lang, {
      justNow: () => t("lastSeenJustNow"),
      today: (time) => t("lastSeenExactToday", { time }),
      yesterday: (time) => t("lastSeenExactYesterday", { time }),
      onDate: (date, time) => t("lastSeenExactDate", { date, time }),
    });

    if (!formatted) {
      return t("lastSeenRecently");
    }

    return formatted;
  };

  // Під час завантаження історії в шапці лишається звичайний статус; «Завантаження…» — лише коли іншого статусу немає.
  const statusLine =
    (!isSocketConnected
      ? t("connecting")
      : voiceRecordingStatusLine
        ? voiceRecordingStatusLine
        : roomId === GLOBAL_ROOM_ID
          ? globalMembersTotal > 0
            ? t("usersOnlineOfTotal", { online: Math.min(globalOnlineCount, globalMembersTotal), total: globalMembersTotal })
            : t("usersOnlineCount", { count: globalOnlineCount })
          : routeRoomId === SHARE_WITH_JESUS_SLUG ||
              roomRawTitle.startsWith(SHARE_WITH_JESUS_ROOM_PREFIX)
            ? t("shareJesusNotesHint")
            : directChatTargetUser && directPeerGameActivity
              ? t("gameActivity.statusPlaying", {
                  game: t(`gameActivity.games.${directPeerGameActivity.game}`),
                })
              : directChatTargetUser && directPeerAppActivity
                ? t(`userActivity.${userActivityKey(directPeerAppActivity)}`)
              : directChatTargetUser
              ? isDirectTargetOnline
                ? t("onlineShort")
                : formatLastSeenAgo(directTargetLastSeenAt)
              : "") || (isHistoryLoading ? t("loadingShort") : "");

  const headerPresenceClass =
    directChatTargetUser != null
      ? isDirectTargetOnline
        ? styles.peerOnline
        : styles.peerOffline
      : styles.peerNeutral;

  /** Зелений колір рядка «N користувачів онлайн» у загальному чаті (не для «Завантаження…» / «Підключення…»). */
  const globalOnlineStatusHighlight =
    roomId === GLOBAL_ROOM_ID && !isHistoryLoading && isSocketConnected;

  const typingStatuses = useMemo(
    () => Array.from(typingUsers.values()),
    [typingUsers],
  );

  const readReceiptMessageId = useMemo(() => {
    const isEligibleDirectChat =
      Boolean(directChatTargetUserId) &&
      effectiveSocketRoomId !== GLOBAL_ROOM_ID &&
      !isShareWithJesusView;
    if (!peerLastReadAt || !user || !isEligibleDirectChat) {
      return null;
    }
    const readTs = new Date(peerLastReadAt).getTime();
    let lastOwnReadMessageId: string | null = null;
    for (const messageItem of messages) {
      const isOwn = isMessageFromCurrentUser(messageItem, user);
      if (!isOwn) continue;
      const messageTs = new Date(messageItem.createdAt).getTime();
      if (messageTs <= readTs) {
        lastOwnReadMessageId = messageItem.id;
      }
    }
    return lastOwnReadMessageId;
  }, [
    messages,
    peerLastReadAt,
    user,
    directChatTargetUserId,
    effectiveSocketRoomId,
    isShareWithJesusView,
  ]);

  const readReceiptUsersByMessageId = useMemo(() => {
    if (!user || roomId !== GLOBAL_ROOM_ID) {
      return new Map<
        string,
        Array<{ id: string; avatarSrc?: string; label?: string; readAt?: string }>
      >();
    }

    const otherParticipants = participants.filter(
      (participant) => participant.id !== user.id,
    );
    const result = new Map<
      string,
      Array<{ id: string; avatarSrc?: string; label?: string; readAt?: string }>
    >();

    for (const messageItem of messages) {
      if (!isMessageFromCurrentUser(messageItem, user)) continue;

      const messageTs = new Date(messageItem.createdAt).getTime();
      const readers = otherParticipants
        .filter((participant) => {
          const lastReadAt = roomReadStatesByUserId.get(participant.id);
          if (!lastReadAt) return false;
          return new Date(lastReadAt).getTime() >= messageTs;
        })
        .map((participant) => ({
          id: participant.id,
          avatarSrc: resolvePublicAvatarUrl(participant.avatarUrl),
          label: participant.nickname ?? participant.username,
          readAt: roomReadStatesByUserId.get(participant.id),
        }));

      if (readers.length > 0) {
        result.set(messageItem.id, readers);
      }
    }

    return result;
  }, [messages, participants, roomId, roomReadStatesByUserId, user]);

  // ===== Список «Переглянули» (шторка під відміткою «прочитано») =====
  const [readersMessageId, setReadersMessageId] = useState<string | null>(null);

  const handleOpenReaders = useCallback((message: Message) => {
    setReadersMessageId(message.id);
  }, []);

  const readersSheetData = useMemo(() => {
    if (!readersMessageId) return null;
    const message = messages.find((item) => item.id === readersMessageId);
    if (!message) return null;

    const personOf = (id: string) => {
      const person = usersById.get(id) ?? (user?.id === id ? user : undefined);
      return {
        name: person ? (person.nickname ?? person.username) : "",
        avatarSrc: resolvePublicAvatarUrl(person?.avatarUrl),
      };
    };

    let readers: MessageReader[] = [];
    const roomReaders = readReceiptUsersByMessageId.get(message.id);
    if (roomReaders) {
      readers = roomReaders.flatMap((reader) =>
        reader.readAt
          ? [
              {
                id: reader.id,
                name: reader.label ?? personOf(reader.id).name,
                avatarSrc: reader.avatarSrc,
                readAt: reader.readAt,
              },
            ]
          : [],
      );
    } else if (
      readReceiptMessageId === message.id &&
      directChatTargetUserId &&
      peerLastReadAt
    ) {
      // Особистий чат: один співрозмовник — один час прочитання.
      readers = [
        {
          id: directChatTargetUserId,
          ...personOf(directChatTargetUserId),
          readAt: peerLastReadAt,
        },
      ];
    }

    const reactions: ReaderReaction[] = (message.reactions ?? []).map((reaction) => ({
      userId: reaction.userId,
      emoji: reaction.type,
      ...personOf(reaction.userId),
    }));
    return { readers, reactions };
  }, [
    readersMessageId,
    messages,
    usersById,
    user,
    readReceiptUsersByMessageId,
    readReceiptMessageId,
    directChatTargetUserId,
    peerLastReadAt,
  ]);

  const handleReplyMessage = useCallback((message: Message) => {
    // Ще не підтверджене сервером повідомлення (id тимчасовий) не можна цитувати.
    if (isOptimisticMessageId(message.id)) return;
    setReplyToMessage(message);
    setEditingMessage(null);
    // Синхронно в жесті — інакше iOS не відкриє (або закриє) клавіатуру.
    focusChatComposer();
  }, []);

  /**
   * Оригінал цитати ще не в списку: дозавантажуємо історію до нього і гортаємо.
   * Повторний промах за той самий id (повідомлення немає навіть у БД) — лише повідомляємо.
   */
  const olderLoadAttemptedRef = useRef<Set<string>>(new Set());
  const messagesRef = useRef<Message[]>([]);
  // другая комната - свои «лайки» там не показываем
  useEffect(() => {
    setLikeAlerts([]);
  }, [roomId]);
  /** Клик по сердечку: к самому старому непросмотренному лайку, он снимается со списка (дальше - следующий). */
  const openNextLike = useCallback(() => {
    setLikeAlerts((prev) => {
      const [first, ...rest] = prev;
      if (first) window.setTimeout(() => jumpToMessageRef.current?.(first), 0);
      return rest;
    });
  }, []);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  /** Прокрутка вверх: догружаем страницу (50) старее самого раннего показанного сообщения; результат попадает и в кеш. */
  const handleLoadOlder = useCallback(async () => {
    if (loadingOlderRef.current) return;
    // после ошибки не долбим сервер: следующая попытка - по очередной прокрутке, не раньше чем через 5 с
    if (Date.now() - olderErrorAtRef.current < 5000) return;
    const targetRoomId = joinedRoomRef.current;
    const token = getAuthToken();
    const oldest = messagesRef.current.find((m) => !isOptimisticMessageId(m.id));
    if (!targetRoomId || !token || !oldest) return;

    loadingOlderRef.current = true;
    setLoadingOlder(true);
    try {
      const { messages: older, hasMore } = await fetchOlderRoomMessages({
        token,
        roomId: targetRoomId,
        beforeId: oldest.id,
        limit: HISTORY_PAGE_SIZE,
      });
      if (joinedRoomRef.current !== targetRoomId) return;
      const olderRaw = older as unknown as IncomingSocketMessage[];
      const knownRaw = new Set(rawHistoryRef.current.map((m) => String(m.id)));
      rawHistoryRef.current = [
        ...olderRaw.filter((m) => !knownRaw.has(String(m.id))),
        ...rawHistoryRef.current,
      ];
      const { uniqueHistory } = normalizeRoomHistory(olderRaw, user?.username);
      const fresh = uniqueHistory.filter((item) => !messageIdsRef.current.has(item.id));
      if (fresh.length > 0) {
        for (const item of fresh) messageIdsRef.current.add(item.id);
        setMessages((prev) => [...fresh, ...prev]);
      }
      setHasMoreOlder(hasMore);
    } catch {
      olderErrorAtRef.current = Date.now();
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  }, [user?.username]);

  const handleMissingReferencedMessage = useCallback(
    async (referencedMessageId: string) => {
      const targetRoomId = joinedRoomRef.current;
      const token = getAuthToken();
      const oldest = messagesRef.current[0];
      if (
        !targetRoomId ||
        !token ||
        !oldest ||
        olderLoadAttemptedRef.current.has(referencedMessageId)
      ) {
        setSendNotice(t("replyOriginalMissing"));
        return;
      }
      olderLoadAttemptedRef.current.add(referencedMessageId);

      try {
        const { messages: older } = await fetchOlderRoomMessages({
          token,
          roomId: targetRoomId,
          beforeId: oldest.id,
          untilId: referencedMessageId,
        });
        if (joinedRoomRef.current !== targetRoomId) return;
        const { uniqueHistory } = normalizeRoomHistory(
          older as IncomingSocketMessage[],
          user?.username,
        );
        const fresh = uniqueHistory.filter(
          (item) => !messageIdsRef.current.has(item.id),
        );
        if (fresh.length > 0) {
          for (const item of fresh) messageIdsRef.current.add(item.id);
          setMessages((prev) => [...fresh, ...prev]);
        }
        // Дочекатись рендеру нових рядків, тоді гортати.
        window.setTimeout(() => {
          jumpToMessageRef.current?.(referencedMessageId);
        }, 80);
      } catch {
        setSendNotice(t("replyOriginalMissing"));
      }
    },
    [t, user?.username],
  );

  const handleStartEditMessage = useCallback(
    (message: Message) => {
      if (!isMessageFromCurrentUser(message, user)) return;
      if (isOptimisticMessageId(message.id)) return;
      if (message.type && message.type !== "TEXT" && message.type !== "IMAGE") return;
      setEditingMessage(message);
      setReplyToMessage(null);
      focusChatComposer();
    },
    [user],
  );

  const handleSaveEditedMessage = useCallback(
    async (messageId: string, text: string) => {
      const nextContent = text.trim();
      if (!nextContent) return false;

      const socket = socketRef.current;
      const targetRoomId = joinedRoomRef.current;
      if (!socket?.connected || !targetRoomId) {
        setSendNotice(t("sendWaitConnection"));
        return false;
      }

      return await new Promise<boolean>((resolve) => {
        let done = false;

        const finish = (result: boolean) => {
          if (done) return;
          done = true;
          window.clearTimeout(timeoutId);
          socket.off("editMessageResult", onEditMessageResult);
          resolve(result);
        };

        const onEditMessageResult = (payload: EditMessageResultSocketEvent) => {
          if (!payload || payload.messageId !== messageId) {
            return;
          }
          if (!payload.ok) {
            if (payload.error) {
              window.alert(payload.error);
            }
            finish(false);
            return;
          }
          setEditingMessage(null);
          finish(true);
        };

        const timeoutId = window.setTimeout(() => {
          window.alert(t("serverUnreachable"));
          finish(false);
        }, 6000);

        socket.on("editMessageResult", onEditMessageResult);
        socket.emit("editMessage", {
          messageId,
          content: nextContent,
        });
      });
    },
    [t],
  );

  const canModerateMessages = useAdminAccess().can("chat.moderate");

  /** Прибрати «Не надіслано» без повторної відправки. */
  const handleDismissUnsent = useCallback(
    (message: Message) => {
      if (message.clientMessageId) outgoing.confirm(message.clientMessageId);
      setMessages((prev) => prev.filter((item) => item.id !== message.id));
    },
    [outgoing],
  );

  const handleDeleteMessage = useCallback(
    (message: Message, album?: Message[]) => {
      if (!effectiveSocketRoomId) {
        return;
      }
      // Неотправленное сообщение удаляется локально: на сервере его ещё нет.
      if (isOptimisticMessageId(message.id)) {
        handleDismissUnsent(message);
        return;
      }

      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        window.alert(t("serverUnreachable"));
        return;
      }

      const isOwnMessage = isMessageFromCurrentUser(message, user);
      if (!isOwnMessage && !canModerateMessages) {
        return;
      }

      const isGlobal = effectiveSocketRoomId === GLOBAL_ROOM_ID;
      const confirmed = window.confirm(
        isGlobal ? t("deleteMessageGlobalConfirm") : t("deleteMessageConfirm"),
      );
      if (!confirmed) {
        return;
      }

      // Альбом із підписом - одне повідомлення для людини: видаляється цілком.
      for (const item of album?.length ? album : [message]) {
        socket.emit("deleteMessage", { messageId: item.id });
      }
    },
    [canModerateMessages, effectiveSocketRoomId, handleDismissUnsent, t, user],
  );

  const handleOpenDmFromAvatar = useCallback(
    (message: Message) => {
      if (!message.senderId || message.senderId === user?.id) {
        return;
      }
      setPeekProfileUserId(message.senderId);
    },
    [user?.id],
  );

  const handleParticipantClick = useCallback(
    (participant: { id: string }) => {
      if (!participant?.id || participant.id === user?.id) {
        return;
      }
      setPeekProfileUserId(participant.id);
      setIsParticipantsDrawerOpen(false);
    },
    [user?.id],
  );

  const closeUserProfileModal = useCallback(() => {
    setIsUserProfileOpen(false);
    setPeekProfileUserId(null);
  }, []);

  const handleProfileModalWrite = useCallback(() => {
    const targetId = peekProfileUserId;
    if (!targetId || targetId === user?.id) {
      return;
    }
    const socket = socketRef.current;
    if (socket?.connected) {
      socket.emit("openDirectRoom", { targetUserId: targetId });
    }
    router.push(`/chat/${targetId}`);
    setPeekProfileUserId(null);
  }, [peekProfileUserId, router, user?.id]);

  useEffect(() => {
    setPeekProfileUserId(null);
    setIsUserProfileOpen(false);
  }, [roomId]);

  /**
   * Реакція: інтерфейс реагує одразу (оптимістично), авторитетну відповідь дає `update-message-reactions`.
   * Затримане ехо (повільна мережа, перепідключення) реакцію не скасовує; відкат — лише за `reactionError`
   * або якщо після перепідключення сервер так і не підтвердив (див. `PendingReactions`).
   */
  /** Закрепить / открепить: в личных чатах могут оба, в общем - админ (сервер проверяет права и лимит в 3). */
  const canPinMessages = Boolean(
    effectiveSocketRoomId && (roomId !== GLOBAL_ROOM_ID || canModerateMessages),
  );
  const pinnedMessageIds = useMemo(() => new Set(pins.map((pin) => pin.messageId)), [pins]);
  const handleTogglePin = useCallback(
    (message: Message, pin: boolean) => {
      const socket = socketRef.current;
      if (!socket || !socket.connected || !effectiveSocketRoomId) return;
      if (isOptimisticMessageId(message.id)) return;
      if (pin) track("message_pinned");
      socket.emit(pin ? "pin-message" : "unpin-message", {
        chatId: effectiveSocketRoomId,
        messageId: message.id,
      });
    },
    [effectiveSocketRoomId],
  );

  const handleToggleReaction = useCallback(
    (message: Message, reaction: AppReactionType) => {
      const targetRoomId = effectiveSocketRoomId;
      const socket = socketRef.current;
      if (!socket || !socket.connected || !targetRoomId) {
        return;
      }
      if (isOptimisticMessageId(message.id)) return;
      const myId = user?.id;
      if (myId) {
        const base = message.reactions ?? [];
        pendingReactions.track(message.id, base);
        const mine = base.find(
          (item) => item.userId === myId && item.type === reaction,
        );
        if (!mine) track("reaction_added");
        const optimistic = mine
          ? base.filter((item) => item !== mine)
          : [
              ...base,
              {
                id: `optimistic-${message.id}-${reaction}`,
                userId: myId,
                type: reaction,
                createdAt: new Date().toISOString(),
              },
            ];
        setMessages((prev) =>
          prev.map((item) =>
            item.id === message.id ? { ...item, reactions: optimistic } : item,
          ),
        );
      }
      socket.emit("toggle-reaction", {
        messageId: message.id,
        type: reaction,
        chatId: targetRoomId,
      });
    },
    [effectiveSocketRoomId, user?.id, pendingReactions],
  );

  const handleOpenDoodle = useCallback((options?: { join?: boolean }) => {
    if (!directChatTargetUserId || !effectiveSocketRoomId) {
      return;
    }
    const socket = socketRef.current;
    if (!socket?.connected) {
      return;
    }
    setIsGuessOpen(false);
    setIsPuzzleOpen(false);
    setIsQuizOpen(false);
    setIsFlockOpen(false);
    setIsGameMenuOpen(false);
    setIsDoodleOpen(true);
    setMyDoodleScore(0);
    setPeerDoodleScore(0);
    peerDoodleStateRef.current = null;
    setPeerDoodleState(null);
    // «Приєднатися» не скидає партію, яку співрозмовник уже почав.
    if (!options?.join) {
      socket.emit("doodle-reset", { roomId: effectiveSocketRoomId });
    }
    socket.emit("gameSync", { roomId: effectiveSocketRoomId, game: "doodle" });
  }, [directChatTargetUserId, effectiveSocketRoomId]);

  const handleDoodleScoreChange = useCallback((score: number) => {
    const socket = socketRef.current;
    const joinedId = joinedRoomRef.current;
    if (!socket?.connected || !joinedId) {
      return;
    }
    socket.emit("doodle-score", {
      roomId: joinedId,
      score,
    });
  }, []);

  const doodleStateEmitTsRef = useRef(0);
  const handleDoodleStateChange = useCallback((state: DoodleRuntimeState) => {
    const socket = socketRef.current;
    const joinedId = joinedRoomRef.current;
    if (!socket?.connected || !joinedId) {
      return;
    }

    const now = Date.now();
    if (now - doodleStateEmitTsRef.current < 75 && state.alive) {
      return;
    }
    doodleStateEmitTsRef.current = now;

    socket.emit("doodle-state", {
      roomId: joinedId,
      state: {
        ...state,
        emittedAt: Date.now(),
      },
    });
  }, []);

  /** Стан гри живе на сервері: відкриття нічого не скидає, а повернення продовжує партію. */
  const handleOpenGuess = useCallback(() => {
    // В общем чате «Угадай персонажа» доступна только соло, в личном - вдвоём и соло.
    if (!effectiveSocketRoomId || (!directChatTargetUserId && roomId !== GLOBAL_ROOM_ID)) {
      return;
    }
    setIsDoodleOpen(false);
    setIsGameMenuOpen(false);
    setIsPuzzleOpen(false);
    setIsQuizOpen(false);
    setIsFlockOpen(false);
    setIsGuessOpen(true);
  }, [directChatTargetUserId, effectiveSocketRoomId, roomId]);

  /** Стан пазла живе на сервері: відкриття нічого не скидає, а повернення продовжує збірку. */
  const handleOpenPuzzle = useCallback(() => {
    if (!directChatTargetUserId || !effectiveSocketRoomId) {
      return;
    }
    setIsDoodleOpen(false);
    setIsGuessOpen(false);
    setIsGameMenuOpen(false);
    setIsQuizOpen(false);
    setIsPuzzleOpen(true);
  }, [directChatTargetUserId, effectiveSocketRoomId]);

  /** Дуель вікторини на швидкість: лише в особистому чаті, стан живе на сервері. */
  const handleOpenQuiz = useCallback(() => {
    if (!directChatTargetUserId || !effectiveSocketRoomId) {
      return;
    }
    setIsDoodleOpen(false);
    setIsGuessOpen(false);
    setIsPuzzleOpen(false);
    setIsFlockOpen(false);
    setIsGameMenuOpen(false);
    setIsQuizOpen(true);
  }, [directChatTargetUserId, effectiveSocketRoomId]);

  /** Арена спільна для всіх: стан живе на сервері, відкриття нічого не скидає. */
  const handleOpenFlock = useCallback(() => {
    if (!directChatTargetUserId || !effectiveSocketRoomId) {
      return;
    }
    setIsDoodleOpen(false);
    setIsGuessOpen(false);
    setIsPuzzleOpen(false);
    setIsQuizOpen(false);
    setIsGameMenuOpen(false);
    setIsFlockOpen(true);
  }, [directChatTargetUserId, effectiveSocketRoomId]);

  const handleJoinGame = useCallback(
    (game: GameId) => {
      if (game === "doodle") handleOpenDoodle({ join: true });
      else if (game === "guess") handleOpenGuess();
      else if (game === "puzzle") handleOpenPuzzle();
      else if (game === "quiz") handleOpenQuiz();
      else if (game === "flock") handleOpenFlock();
    },
    [handleOpenDoodle, handleOpenGuess, handleOpenPuzzle, handleOpenQuiz, handleOpenFlock],
  );

  /**
   * Перехід із загального чату («Гра на двох»): `?game=doodle` відкриває цю гру в особистому чаті — тим самим
   * `handleOpen*`, що й меню ігор DM. Параметр знімаємо одразу, щоб оновлення сторінки не перезапускало гру.
   */
  const autoGameHandledRef = useRef(false);
  /** Є `?game=`, але сокет ще не підключився: показуємо «З'єднання…», поки гра не відкриється. */
  const [autoGamePending, setAutoGamePending] = useState(false);
  // Новий чат (інший співрозмовник) — нове «?game=» знову має спрацювати.
  useEffect(() => {
    autoGameHandledRef.current = false;
  }, [roomId, directChatTargetUserId]);
  useEffect(() => {
    if (autoGameHandledRef.current || !directChatTargetUserId) {
      setAutoGamePending(false);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const game = params.get("game");
    if (!isPairGame(game)) {
      setAutoGamePending(false);
      return;
    }
    if (!effectiveSocketRoomId || !isSocketConnected) {
      setAutoGamePending(true);
      return;
    }
    autoGameHandledRef.current = true;
    setAutoGamePending(false);
    params.delete("game");
    const rest = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`,
    );
    if (game === "doodle") handleOpenDoodle();
    else if (game === "guess") handleOpenGuess();
    else if (game === "quiz") handleOpenQuiz();
    else handleOpenPuzzle();
  }, [
    directChatTargetUserId,
    effectiveSocketRoomId,
    isSocketConnected,
    handleOpenDoodle,
    handleOpenGuess,
    handleOpenPuzzle,
    handleOpenQuiz,
  ]);

  async function handleSend(text: string, replyTarget?: Message | null) {
    const targetRoomId = effectiveSocketRoomId;
    if (!socketRef.current || !targetRoomId || !text.trim()) return false;

    if (!socketRef.current.connected) {
      setSendNotice(t("sendWaitConnection"));
      return false;
    }

    if (routeRoomId === user?.id) return false;

    if (routeRoomId === SHARE_WITH_JESUS_SLUG && !resolvedShareJesusRoomId) {
      requestMyRooms(socketRef.current);
      return false;
    }

    if (
      !availableRoomIdsRef.current.has(targetRoomId) &&
      targetRoomId !== GLOBAL_ROOM_ID
    ) {
      if (routeRoomId && !openingDirectRoomRef.current.has(routeRoomId)) {
        openingDirectRoomRef.current.add(routeRoomId);
        socketRef.current.emit("openDirectRoom", { targetUserId: routeRoomId });
      }
      return false;
    }

    const normalizedText = text.trim();
    setSendNotice(null);
    persistLastSentPreview(
      targetRoomId,
      normalizedText,
      directChatTargetUserId,
    );

    const clientMessageId = createClientMessageId();
    socketRef.current.emit("sendMessage", {
      roomId: targetRoomId,
      content: normalizedText,
      replyToId: replyTarget?.id,
      clientMessageId,
    });
    trackChatMessageSent("text", targetRoomId, normalizedText);

    if (user) {
      const optimistic = {
        ...normalizeIncomingMessage(
          {
            id: optimisticMessageId(clientMessageId),
            roomId: targetRoomId,
            content: normalizedText,
            type: "TEXT",
            senderId: user.id,
            username: user.nickname ?? user.username,
            handle: user.username,
            createdAt: new Date().toISOString(),
            reactions: [],
            replyTo: replyTarget
              ? {
                  id: replyTarget.id,
                  username: replyTarget.username,
                  type: replyTarget.type,
                  content: replyTarget.content,
                  fileUrl: replyTarget.fileUrl,
                  voiceDuration: replyTarget.voiceDuration,
                }
              : null,
          },
          user.username,
        ),
        clientMessageId,
        deliveryStatus: "sending" as const,
      };
      outgoing.add({
        clientMessageId,
        roomId: targetRoomId,
        content: normalizedText,
        replyToId: replyTarget?.id,
      });
      setMessages((prev) => [...prev, optimistic]);
    }
    return true;
  }

  /** «Повторити» для «Не надіслано»: той самий clientMessageId — сервер дубль не створить, якщо перша відправка дійшла. */
  const handleRetryUnsent = useCallback(
    (message: Message) => {
      const clientMessageId = message.clientMessageId;
      const socket = socketRef.current;
      if (!clientMessageId || !outgoing.get(clientMessageId)) return;
      if (!socket?.connected) {
        setSendNotice(t("sendWaitConnection"));
        return;
      }
      setSendNotice(null);
      const entry = outgoing.retry(clientMessageId);
      if (!entry) return;
      socket.emit("sendMessage", {
        roomId: entry.roomId,
        content: entry.content,
        replyToId: entry.replyToId,
        clientMessageId: entry.clientMessageId,
      });
    },
    [outgoing, t],
  );

  const handleVideoNoteUploaded = useCallback(
    async (secureUrl: string) => {
      const targetRoomId = effectiveSocketRoomId;
      const socket = socketRef.current;
      if (!targetRoomId || !secureUrl || !socket?.connected) {
        setSendNotice(t("roomNotReady"));
        return;
      }

      if (routeRoomId === SHARE_WITH_JESUS_SLUG && !resolvedShareJesusRoomId) {
        setSendNotice(t("roomConnecting"));
        return;
      }

      if (
        !availableRoomIdsRef.current.has(targetRoomId) &&
        targetRoomId !== GLOBAL_ROOM_ID
      ) {
        if (routeRoomId && !openingDirectRoomRef.current.has(routeRoomId)) {
          openingDirectRoomRef.current.add(routeRoomId);
          socket.emit("openDirectRoom", { targetUserId: routeRoomId });
        }
        setSendNotice(t("roomNotReady"));
        return;
      }

      setSendNotice(null);
      persistLastSentPreview(
        targetRoomId,
        "Видео-овечка",
        directChatTargetUserId,
      );
      socket.emit("sendMessage", {
        roomId: targetRoomId,
        type: "video_note",
        fileUrl: secureUrl,
      });
      trackChatMessageSent("video", targetRoomId);
    },
    [
      directChatTargetUserId,
      effectiveSocketRoomId,
      resolvedShareJesusRoomId,
      routeRoomId,
      t,
    ],
  );

  const {
    start: startVideoRecording,
    stop: stopVideoRecording,
    closeScene: closeVideoRecordingScene,
    switchCamera: switchVideoCamera,
    isRecording: isVideoRecording,
    isUploading: isVideoUploading,
    isSceneOpen: isVideoSceneOpen,
    elapsedSeconds: videoElapsedSeconds,
    maxDurationSeconds: videoMaxDurationSeconds,
    facingMode: videoFacingMode,
    isSwitchingCamera: isSwitchingVideoCamera,
    previewVideoRef,
  } = useVideoRecorder({
    uploadUrl: `${CHAT_HTTP_API}/messages/video-note`,
    getAuthToken: async () =>
      (await ensureAccessToken().catch(() => null)) ?? getAuthToken(),
    onUploaded: handleVideoNoteUploaded,
    onError: (message) => setSendNotice(message),
  });

  /** Перевіряє, що кімната готова, і дає roomId + токен для завантаження медіа. */
  const resolveUploadTarget = useCallback(async () => {
    const targetRoomId = effectiveSocketRoomId;
    if (!targetRoomId || routeRoomId === user?.id) {
      return null;
    }

    if (routeRoomId === SHARE_WITH_JESUS_SLUG && !resolvedShareJesusRoomId) {
      setSendNotice(t("roomConnecting"));
      return null;
    }

    if (
      !availableRoomIdsRef.current.has(targetRoomId) &&
      targetRoomId !== GLOBAL_ROOM_ID
    ) {
      if (routeRoomId && !openingDirectRoomRef.current.has(routeRoomId)) {
        openingDirectRoomRef.current.add(routeRoomId);
        socketRef.current?.emit("openDirectRoom", {
          targetUserId: routeRoomId,
        });
      }
      setSendNotice(t("roomNotReady"));
      return null;
    }

    const token =
      (await ensureAccessToken().catch(() => null)) ?? getAuthToken();
    if (!token) {
      setSendNotice(t("noAuthTokenNotice"));
      return null;
    }

    setSendNotice(null);
    return { roomId: targetRoomId, token };
  }, [effectiveSocketRoomId, resolvedShareJesusRoomId, routeRoomId, t, user?.id]);

  const chatUploads = useChatUploads({
    resolveTarget: resolveUploadTarget,
    apiBase: CHAT_HTTP_API,
  });
  const enqueueUpload = chatUploads.enqueue;

  const handleSendVoice = useCallback(
    async (audioBlob: Blob): Promise<boolean> => {
      if (!audioBlob?.size) {
        return false;
      }
      const recorded = audioBlob as RecordedVoice;
      const replyToId = replyToMessage?.id ?? null;
      if (replyToMessage) setReplyToMessage(null);
      return enqueueUpload({
        kind: "voice",
        file: audioBlob,
        fileName: voiceFileName(audioBlob.type),
        voiceDuration: voiceDurationFromTimer(recorded.durationMs),
        replyToId,
      });
    },
    [enqueueUpload, replyToMessage],
  );

  /**
   * Розбирає вибрані файли за типом і ставить у чергу завантаження.
   * Нові типи вкладень додаються в `lib/chatMedia.ts` (FILE_ATTACHMENT_TYPES) — тут нічого міняти не треба.
   */
  const handleSelectAttachments = useCallback(
    async (pickedFiles: File[]) => {
      const files = pickedFiles.slice(0, MAX_FILES_PER_PICK);
      if (!files.length) return;
      if (pickedFiles.length > files.length) {
        setSendNotice(t("tooManyFiles", { count: MAX_FILES_PER_PICK }));
      }

      const tooLarge = files.find(
        (file) => file.size > MAX_ATTACHMENT_SIZE_BYTES,
      );
      if (tooLarge) {
        setSendNotice(t("fileTooLarge", { name: tooLarge.name }));
        return;
      }

      const unsupportedNames: string[] = [];
      const queued: Array<{ kind: "image" | "file"; file: File }> = [];
      for (const file of files) {
        const kind = classifyAttachment(file);
        if (kind) {
          queued.push({ kind, file });
        } else {
          unsupportedNames.push(file.name);
        }
      }

      if (unsupportedNames.length > 0) {
        const unsupportedPreview = unsupportedNames.slice(0, 2).join(", ");
        const restCount = unsupportedNames.length - 2;
        setSendNotice(
          t("allowedFilesOnly", {
            list: unsupportedPreview,
            more:
              restCount > 0
                ? t("allowedFilesOnlyMore", { count: restCount })
                : "",
          }),
        );
        if (!queued.length) return;
      }

      // Фото не відправляються одразу: спершу вікно перегляду з підписом (там же ставиться відповідь).
      const images = queued.filter((item) => item.kind === "image").map((item) => item.file);
      if (images.length) {
        setImageDraft((prev) => [...(prev ?? []), ...images].slice(0, MAX_FILES_PER_PICK));
      }
      const others = queued.filter((item) => item.kind !== "image");
      if (!others.length) return;

      const replyToId = !images.length ? (replyToMessage?.id ?? null) : null;
      if (replyToId) setReplyToMessage(null);
      // Усі файли одразу з'являються в чаті з прогресом і вантажаться паралельно.
      await Promise.all(
        others.map(({ kind, file }, index) =>
          enqueueUpload({
            kind,
            file,
            replyToId: index === 0 ? replyToId : null,
          }),
        ),
      );
    },
    [enqueueUpload, replyToMessage, t],
  );

  /** Відправлення з вікна перегляду: одне фото - одне повідомлення з підписом, кілька - альбом зі спільним підписом. */
  const handleSendImages = useCallback(
    (files: File[], caption: string) => {
      setImageDraft(null);
      const replyToId = replyToMessage?.id ?? null;
      if (replyToMessage) setReplyToMessage(null);
      const albumId = files.length > 1 ? `album-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}` : undefined;
      let previous: Promise<unknown> | undefined;
      files.forEach((file, index) => {
        previous = enqueueUpload({
          kind: "image",
          file,
          albumId,
          after: previous,
          caption: index === 0 ? caption || undefined : undefined,
          replyToId: index === 0 ? replyToId : null,
        });
      });
    },
    [enqueueUpload, replyToMessage],
  );

  const handleSendImage = useCallback(
    async (imageFile: File): Promise<boolean> => {
      await handleSelectAttachments([imageFile]);
      return true;
    },
    [handleSelectAttachments],
  );

  const handleSendSticker = useCallback(
    async (
      sticker: StickerItem,
      replyTarget?: Message | null,
    ): Promise<boolean> => {
      const targetRoomId = effectiveSocketRoomId;
      const socket = socketRef.current;
      if (!socket || !targetRoomId) {
        return false;
      }
      if (!socket.connected) {
        setSendNotice(t("stickerWaitConnection"));
        return false;
      }
      if (routeRoomId === user?.id) {
        return false;
      }
      if (routeRoomId === SHARE_WITH_JESUS_SLUG && !resolvedShareJesusRoomId) {
        requestMyRooms(socket);
        return false;
      }
      if (
        !availableRoomIdsRef.current.has(targetRoomId) &&
        targetRoomId !== GLOBAL_ROOM_ID
      ) {
        if (routeRoomId && !openingDirectRoomRef.current.has(routeRoomId)) {
          openingDirectRoomRef.current.add(routeRoomId);
          socket.emit("openDirectRoom", { targetUserId: routeRoomId });
        }
        return false;
      }

      const payload = buildStickerMessagePayload(sticker.id, sticker.path);
      setSendNotice(null);
      persistLastSentPreview(
        targetRoomId,
        t("stickerLabel"),
        directChatTargetUserId,
      );
      socket.emit("sendMessage", {
        roomId: targetRoomId,
        content: payload,
        replyToId: replyTarget?.id,
      });
      trackChatMessageSent("sticker", targetRoomId);
      return true;
    },
    [
      directChatTargetUserId,
      effectiveSocketRoomId,
      requestMyRooms,
      resolvedShareJesusRoomId,
      routeRoomId,
      t,
      user?.id,
    ],
  );

  // Личный фон чата (виден только мне): меню «⋮» -> «Фон чату»; хранится в профиле, приходит вместе с ним
  const tChatBg = useTranslations("chatBackground");
  const chatBgKey = chatRoomBackgroundKey({ routeRoomId, directUserId: directChatTargetUserId });
  const chatBg = useResolvedChatBackground(chatBgKey);
  // фон чата рисует корневой слой (AppBackground) на всё окно; здесь только сообщаем ему ключ
  usePublishChatBackgroundKey(chatBgKey);
  const [isChatMenuOpen, setIsChatMenuOpen] = useState(false);
  const [isChatBgOpen, setIsChatBgOpen] = useState(false);
  const [isBubbleStylesOpen, setIsBubbleStylesOpen] = useState(false);
  const tBubbleStyles = useTranslations("bubbleStyles");
  useEffect(() => {
    if (!isChatMenuOpen) return;
    const close = () => setIsChatMenuOpen(false);
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsChatMenuOpen(false);
    };
    document.addEventListener("click", close);
    window.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("click", close);
      window.removeEventListener("keydown", onEscape);
    };
  }, [isChatMenuOpen]);
  const [isMessageSearchOpen, setIsMessageSearchOpen] = useState(false);
  /* «Овечка реакций» прячется только из шапки: реакции и список непросмотренных копятся как раньше. */
  const [isReactionSheepOn, setIsReactionSheepOn] = useState(() => {
    try {
      return window.localStorage.getItem(REACTION_SHEEP_KEY) !== "0";
    } catch {
      return true; // сервер или недоступное хранилище
    }
  });
  const toggleReactionSheep = () => {
    const next = !isReactionSheepOn;
    setIsReactionSheepOn(next);
    try {
      window.localStorage.setItem(REACTION_SHEEP_KEY, next ? "1" : "0");
    } catch {
      /* выбор действует до перезагрузки */
    }
  };
  const reactionSheep =
    isReactionSheepOn && likeAlerts.length > 0 ? (
      <LikeSheep count={likeAlerts.length} label={t("likeSheepAria", { count: likeAlerts.length })} onOpen={openNextLike} />
    ) : null;
  const chatMenu = chatBgKey ? (
    <div className={styles.gameMenuWrap}>
      <button
        type="button"
        className={styles.gameButton}
        onClick={(event) => {
          event.stopPropagation();
          setIsChatMenuOpen((prev) => !prev);
        }}
        aria-label={tChatBg("menu")}
        aria-haspopup="menu"
        aria-expanded={isChatMenuOpen}
        title={tChatBg("menu")}
      >
        <MoreVertical size={18} strokeWidth={2.1} aria-hidden />
      </button>
      {isChatMenuOpen ? (
        <div className={styles.gameMenu} role="menu" onClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            className={styles.gameMenuItem}
            role="menuitem"
            onClick={() => {
              setIsChatMenuOpen(false);
              setIsMessageSearchOpen(true);
            }}
          >
            <span>{t("messageSearch.menuItem")}</span>
          </button>
          {canUseBubbleStyles() ? (
            <button
              type="button"
              className={styles.gameMenuItem}
              role="menuitem"
              onClick={() => {
                setIsChatMenuOpen(false);
                setIsBubbleStylesOpen(true);
              }}
            >
              <span>{tBubbleStyles("title")}</span>
            </button>
          ) : null}
          <button
            type="button"
            className={`${styles.gameMenuItem} ${styles.menuItemChatBg}`}
            role="menuitem"
            onClick={() => {
              setIsChatMenuOpen(false);
              setIsChatBgOpen(true);
            }}
          >
            <span>{tChatBg("roomTitle")}</span>
          </button>
          <button
            type="button"
            className={styles.gameMenuItem}
            role="menuitemcheckbox"
            aria-checked={isReactionSheepOn}
            onClick={toggleReactionSheep}
          >
            <span>{t("reactionSheep")}</span>
            <span className={styles.menuSwitch} aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  ) : null;

  const wideChatLayout = useMediaQuery("(min-width: 1024px)", false);
  /** Оверлей учасників лише на вузькому екрані; у глобальному чаті на десктопі — колонка `inline`. */
  const participantsOverlayOpen =
    isParticipantsDrawerOpen && (roomId !== GLOBAL_ROOM_ID || !wideChatLayout);

  const messagingPane = (
    <ChatWindow
      reportable={roomId === GLOBAL_ROOM_ID}
      messages={messages}
      audioRoomId={effectiveSocketRoomId ?? undefined}
      onLoadOlder={handleLoadOlder}
      hasMoreOlder={hasMoreOlder}
      loadingOlder={loadingOlder}
      revealOnMount={skeletonWasShown}
      pendingUploads={chatUploads.items.filter(
        (item) => !item.roomId || item.roomId === effectiveSocketRoomId,
      )}
      onCancelUpload={chatUploads.cancel}
      onRetryUpload={chatUploads.retry}
      onRetryUnsent={handleRetryUnsent}
      onDismissUnsent={handleDismissUnsent}
      currentUsername={user?.username}
      currentUser={user}
      withSenderAvatars
      senderActivityLabel={(senderId) => {
        const activity = userActivities.get(senderId);
        return activity ? t(`userActivity.${userActivityKey(activity)}`) : undefined;
      }}
      resolveAvatarUrl={(senderId) =>
        resolvePublicAvatarUrl(
          users.find((existingUser) => existingUser.id === senderId)?.avatarUrl,
        )
      }
      onAvatarClick={handleOpenDmFromAvatar}
      onReplyMessage={handleReplyMessage}
      onMissingReferencedMessage={handleMissingReferencedMessage}
      onEditMessage={handleStartEditMessage}
      onDeleteMessage={handleDeleteMessage}
      onTogglePin={canPinMessages ? handleTogglePin : undefined}
      pinnedMessageIds={pinnedMessageIds}
      systemNotes={systemNotes}
      canDeleteOwnMessages={Boolean(effectiveSocketRoomId)}
      canModerateMessages={canModerateMessages}
      topBanner={shareJesusParchmentBanner}
      typingStatuses={typingStatuses}
      gameActivities={visibleGameActivities}
      onJoinGame={handleJoinGame}
      readReceiptMessageId={readReceiptMessageId}
      readReceiptUsersByMessageId={readReceiptUsersByMessageId}
      readReceiptAvatarSrc={resolvePublicAvatarUrl(
        directChatTargetUser?.avatarUrl,
      )}
      readReceiptLabel={t("readReceipt")}
      onOpenReaders={handleOpenReaders}
      onToggleReaction={handleToggleReaction}
      resolveReactionAvatarUrl={resolveReactionAvatarUrl}
      resolveReactionUserLabel={resolveReactionUserLabel}
      roomKey={effectiveSocketRoomId ?? routeRoomId}
      hideSenderNames={hideSenderNamesInMessages}
      hideOwnSenderName={hideOwnSenderNameInGlobal}
      senderNameMode={
        useCompactSenderNamesInGlobal ? "compact-above" : "inline"
      }
      jumpToMessageRef={jumpToMessageRef}
    />
  );

  /** Все чаты, кроме заметок себе (личные, общий, «Уголок»): зимнее оформление со снежными рамками и украшениями. */
  const isDmWinter = routeRoomId !== user?.id;

  return (
    <div className={styles.chatScene} data-dm-winter={isDmWinter ? "" : undefined}>
      <section className={`${styles.chat} container`} data-has-chat-bg={chatBg.id !== "default" ? "" : undefined}>
        <div className={styles.headerGlass} data-dm-header={isDmWinter ? "" : undefined}>
          <div className={styles.header} data-weather-ignore>
            <div
              className={`${styles.headerContent} ${headerPresenceClass} ${globalOnlineStatusHighlight ? styles.globalOnlineStatus : ""}`}
            >
              <Link href="/chat">
                <Image
                  className={styles.backIcon}
                  src="/back-icon.svg"
                  alt={t("backAlt")}
                  width={24}
                  height={24}
                />
              </Link>
              {canOpenDirectUserProfile ? (
                <button
                  type="button"
                  className={`${headerAvatarClassName} ${styles.headerAvatarButton}`}
                  onClick={() => setIsUserProfileOpen(true)}
                  aria-label={t("profileButtonAria", { name: resolvedTitle })}
                >
                  <AvatarWithFallback
                    src={headerAvatarSrc}
                    initials={getInitials(resolvedTitle)}
                    colorSeed={
                      directChatTargetUser?.id ?? roomId ?? resolvedTitle
                    }
                    width={40}
                    height={40}
                    imageClassName={styles.avatarPhoto}
                    fallbackClassName={styles.avatarLetterFallback}
                    loading="eager"
                    fallbackTint="onError"
                  />
                </button>
              ) : (
                <div className={headerAvatarClassName}>
                  <AvatarWithFallback
                    src={headerAvatarSrc}
                    initials={getInitials(resolvedTitle)}
                    colorSeed={
                      directChatTargetUser?.id ?? roomId ?? resolvedTitle
                    }
                    width={40}
                    height={40}
                    imageClassName={styles.avatarPhoto}
                    fallbackClassName={styles.avatarLetterFallback}
                    loading="eager"
                    fallbackTint="onError"
                  />
                </div>
              )}
              <div className={styles.wrapContent}>
                <div className={styles.titleRow}>
                  <h2 className={styles.chatName}>{resolvedTitle}</h2>
                </div>
                {statusLine ? (
                  <span className={styles.status}>{statusLine}</span>
                ) : null}
              </div>
              {roomId === GLOBAL_ROOM_ID ? (
                <div className={styles.headerActions}>
                  {reactionSheep}
                  <GlobalGamesMenu
                    onOpenGuessSolo={handleOpenGuess}
                    wrapClassName={styles.gameMenuWrap}
                    buttonClassName={styles.gameButton}
                    menuClassName={styles.gameMenu}
                    itemClassName={styles.gameMenuItem}
                    iconClassName={styles.gameMenuIcon}
                    onNotice={setSendNotice}
                  />
                  <button
                    type="button"
                    className={styles.participantsButton}
                    onClick={() => setIsParticipantsDrawerOpen(true)}
                    aria-label={t("participantsTitle")}
                    title={t("participantsTitle")}
                  >
                    <Image
                      src="/icon-profile.svg"
                      alt=""
                      width={18}
                      height={18}
                      className={styles.participantsIcon}
                      aria-hidden
                    />
                  </button>
                  {chatMenu}
                </div>
              ) : null}
              {directChatTargetUser ? (
                <div className={styles.headerActions}>
                  {reactionSheep}
                  <div className={styles.gameMenuWrap}>
                    <button
                      type="button"
                      className={styles.gameButton}
                      onClick={(event) => {
                        event.stopPropagation();
                        setIsGameMenuOpen((prev) => !prev);
                      }}
                      aria-label="Игры"
                      aria-haspopup="menu"
                      aria-expanded={isGameMenuOpen}
                      title="Игры"
                    >
                      <Gamepad2 size={18} strokeWidth={2.1} aria-hidden />
                    </button>
                    {isGameMenuOpen ? (
                      <div
                        className={styles.gameMenu}
                        role="menu"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <button
                          type="button"
                          className={styles.gameMenuItem}
                          role="menuitem"
                          onClick={handleOpenFlock}
                        >
                          <GameMenuIcon game="flock" className={styles.gameMenuIcon} />
                          <span>{tFlock("title")}</span>
                        </button>
                        <button
                          type="button"
                          className={styles.gameMenuItem}
                          role="menuitem"
                          onClick={() => { setIsGameMenuOpen(false); router.push("/games/kingdom"); }}
                        >
                          <GameMenuIcon game="kingdom" className={styles.gameMenuIcon} />
                          <span>{tGames("kingdom.title")}</span>
                        </button>
                        <button
                          type="button"
                          className={styles.gameMenuItem}
                          role="menuitem"
                          onClick={handleOpenPuzzle}
                        >
                          <GameMenuIcon game="puzzle" className={styles.gameMenuIcon} />
                          <span>{tPuzzle("title")}</span>
                        </button>
                        <button
                          type="button"
                          className={styles.gameMenuItem}
                          role="menuitem"
                          onClick={handleOpenGuess}
                        >
                          <GameMenuIcon game="guess" className={styles.gameMenuIcon} />
                          <span>{tGuess("title")}</span>
                        </button>
                        <button
                          type="button"
                          className={styles.gameMenuItem}
                          role="menuitem"
                          onClick={handleOpenQuiz}
                        >
                          <GameMenuIcon game="quiz" className={styles.gameMenuIcon} />
                          <span>{tQuiz("title")}</span>
                        </button>
                        <button
                          type="button"
                          className={styles.gameMenuItem}
                          role="menuitem"
                          onClick={() => handleOpenDoodle()}
                        >
                          <GameMenuIcon game="doodle" className={styles.gameMenuIcon} />
                          <span>Doodle</span>
                        </button>
                      </div>
                    ) : null}
                  </div>
                  {chatMenu}
                </div>
              ) : null}
              {roomId !== GLOBAL_ROOM_ID && !directChatTargetUser && (chatMenu || reactionSheep) ? (
                <div className={styles.headerActions}>
                  {reactionSheep}
                  {chatMenu}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {!authError ? <SheepPlayer /> : null}
        {imageDraft ? (
          <ImageSendSheet files={imageDraft} onFilesChange={setImageDraft} onClose={() => setImageDraft(null)} onSend={handleSendImages} />
        ) : null}

        <ChatMessageSearch
          open={isMessageSearchOpen}
          roomId={(isMessageSearchOpen ? joinedRoomRef.current : undefined) ?? roomId}
          onClose={() => setIsMessageSearchOpen(false)}
          onPick={(messageId) => jumpToMessageRef.current?.(messageId)}
        />

        {!authError && !isHistoryLoading && pins.length > 0 ? (
          <PinnedBar pins={pins} onOpen={(messageId) => jumpToMessageRef.current?.(messageId)} />
        ) : null}

        {authError ? (
          <p className={styles.stateMessage}>{authError}</p>
        ) : isHistoryLoading ? (
          <ChatSkeleton
            visible={showSkeleton}
            stalledHint={historyStalled ? t("historyStalledHint") : undefined}
            onRefresh={handleManualHistoryRefresh}
          />
        ) : roomId === GLOBAL_ROOM_ID ? (
          <div className={styles.chatSplit}>
            <div className={styles.chatSplitMain}>{messagingPane}</div>
            {isParticipantsDrawerOpen && wideChatLayout ? (
              <OnlineUsersDrawer
                variant="inline"
                open
                onClose={() => setIsParticipantsDrawerOpen(false)}
                participants={participants}
                exactLastSeen={roomId !== GLOBAL_ROOM_ID}
                title={t("participantsTitle")}
                onParticipantClick={handleParticipantClick}
                onQueryChange={isGlobalRoom ? setParticipantSearch : undefined}
                hasMore={isGlobalRoom && directoryPager.hasMore}
                loadingMore={directoryPager.loading}
                onLoadMore={directoryPager.loadMore}
              />
            ) : null}
          </div>
        ) : (
          messagingPane
        )}

        <div className={styles.composerDock}>
          <div className={styles.composerGlass} data-dm-composer={isDmWinter ? "" : undefined}>
            <MessageInput
              winter={isDmWinter}
              onSend={handleSend}
              onSaveEdit={handleSaveEditedMessage}
              editingMessage={editingMessage}
              replyToMessage={replyToMessage}
              onCancelReply={() => setReplyToMessage(null)}
              onCancelEdit={() => setEditingMessage(null)}
              onSelectFiles={handleSelectAttachments}
              disabled={
                routeRoomId === SHARE_WITH_JESUS_SLUG &&
                !resolvedShareJesusRoomId
              }
              placeholder={
                routeRoomId === SHARE_WITH_JESUS_SLUG &&
                !resolvedShareJesusRoomId
                  ? t("composerConnecting")
                  : t("composerPlaceholder")
              }
              onTypingActivity={
                isSocketConnected && !authError
                  ? handleTypingActivity
                  : undefined
              }
              onVoiceRecordingActivity={
                isSocketConnected && !authError
                  ? handleVoiceRecordingActivity
                  : undefined
              }
              onSendVoice={
                authError || routeRoomId === user?.id
                  ? undefined
                  : handleSendVoice
              }
              onSendImage={
                authError || routeRoomId === user?.id
                  ? undefined
                  : handleSendImage
              }
              onSendSticker={
                authError || routeRoomId === user?.id
                  ? undefined
                  : handleSendSticker
              }
              onStartVideoRecording={
                authError || routeRoomId === user?.id
                  ? undefined
                  : startVideoRecording
              }
              onStopVideoRecording={
                authError || routeRoomId === user?.id
                  ? undefined
                  : stopVideoRecording
              }
              isVideoRecording={isVideoRecording}
            />
            {sendNotice ? (
              <p className={styles.sendNotice}>{sendNotice}</p>
            ) : autoGamePending ? (
              <p className={styles.sendNotice} role="status">
                {t("gameConnecting")}
              </p>
            ) : null}
          </div>
        </div>
        {isBubbleStylesOpen ? <BubbleStyleSettings onClose={() => setIsBubbleStylesOpen(false)} /> : null}
        {isChatBgOpen && chatBgKey ? (
          /* Пока вместо старых личных фонов чата - те же фоны приложения, что и в профиле. */
          <DesignBackgroundSettings onClose={() => setIsChatBgOpen(false)} />
        ) : null}
        <VideoNoteScene
          open={isVideoSceneOpen}
          isRecording={isVideoRecording}
          isUploading={isVideoUploading}
          elapsedSeconds={videoElapsedSeconds}
          maxDurationSeconds={videoMaxDurationSeconds}
          facingMode={videoFacingMode}
          isSwitchingCamera={isSwitchingVideoCamera}
          previewVideoRef={previewVideoRef}
          onSwitchCamera={switchVideoCamera}
          onStop={stopVideoRecording}
          onClose={closeVideoRecordingScene}
        />
        <OnlineUsersDrawer
          open={participantsOverlayOpen}
          onClose={() => setIsParticipantsDrawerOpen(false)}
          participants={participants}
          exactLastSeen={roomId !== GLOBAL_ROOM_ID}
          title={t("participantsTitle")}
          onParticipantClick={handleParticipantClick}
          onQueryChange={isGlobalRoom ? setParticipantSearch : undefined}
          hasMore={isGlobalRoom && directoryPager.hasMore}
          loadingMore={directoryPager.loading}
          onLoadMore={directoryPager.loadMore}
        />

        {isAvatarPreviewOpen && canOpenAvatarPreview ? (
          <div
            className={styles.avatarPreviewOverlay}
            onClick={() => setIsAvatarPreviewOpen(false)}
          >
            <div
              className={styles.avatarPreviewCard}
              role="dialog"
              aria-modal="true"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className={styles.avatarPreviewClose}
                onClick={() => setIsAvatarPreviewOpen(false)}
                aria-label="Закрыть просмотр аватара"
              >
                ×
              </button>
              <AvatarWithFallback
                src={headerAvatarSrc}
                initials={getInitials(resolvedTitle)}
                colorSeed={directChatTargetUser?.id ?? roomId ?? resolvedTitle}
                width={220}
                height={220}
                imageClassName={styles.avatarPreviewImage}
                fallbackClassName={styles.avatarPreviewFallback}
                loading="eager"
                fallbackTint="onError"
              />
            </div>
          </div>
        ) : null}

        <ReadersSheet
          open={readersSheetData !== null}
          onClose={() => setReadersMessageId(null)}
          readers={readersSheetData?.readers ?? []}
          reactions={readersSheetData?.reactions ?? []}
          onSelectUser={(userId) => {
            setReadersMessageId(null);
            if (userId !== user?.id) setPeekProfileUserId(userId);
          }}
        />
        {showUserProfileModal && profileModalUser ? (
          <div
            className={`${styles.avatarPreviewOverlay} ${styles.profilePreviewOverlay}`}
            onClick={closeUserProfileModal}
          >
            <div
              className={styles.profilePreviewCard}
              role="dialog"
              aria-modal="true"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className={styles.avatarPreviewClose}
                onClick={closeUserProfileModal}
                aria-label={t("profileCloseAria")}
              >
                ×
              </button>

              {canOpenBigAvatarFromProfile ? (
                <button
                  type="button"
                  className={styles.profilePreviewAvatarButton}
                  onClick={() => {
                    setIsUserProfileOpen(false);
                    setPeekProfileUserId(null);
                    setIsAvatarPreviewOpen(true);
                  }}
                  aria-label="Открыть большую аватарку"
                >
                  <AvatarWithFallback
                    src={profileModalAvatarSrc}
                    initials={getInitials(profileModalTitle)}
                    colorSeed={
                      profileModalUser.id ?? roomId ?? profileModalTitle
                    }
                    width={88}
                    height={88}
                    imageClassName={styles.profilePreviewAvatar}
                    fallbackClassName={styles.profilePreviewAvatarFallback}
                    loading="eager"
                    fallbackTint="onError"
                  />
                </button>
              ) : (
                <AvatarWithFallback
                  src={profileModalAvatarSrc}
                  initials={getInitials(profileModalTitle)}
                  colorSeed={profileModalUser.id ?? roomId ?? profileModalTitle}
                  width={88}
                  height={88}
                  imageClassName={styles.profilePreviewAvatar}
                  fallbackClassName={styles.profilePreviewAvatarFallback}
                  loading="eager"
                  fallbackTint="onError"
                />
              )}

              <div className={styles.profilePreviewIdentity}>
                <h3 className={styles.profilePreviewTitle}>
                  {profileModalTitle}
                </h3>
                <p className={styles.profilePreviewHandle}>
                  @{profileModalUser.username ?? t("anonymousUser")}
                </p>
                {profileModalUser.bio?.trim() ? (
                  <p className={styles.profilePreviewBio}>
                    {profileModalUser.bio.trim()}
                  </p>
                ) : null}
              </div>

              <div className={styles.profilePreviewFacts}>
                <div className={styles.profilePreviewFact}>
                  <span className={styles.profilePreviewFactLabel}>
                    {t("profileJoinedAt")}
                  </span>
                  <span className={styles.profilePreviewFactValue}>
                    {profileModalJoinedAt ?? t("profileNoData")}
                  </span>
                </div>
                <div className={styles.profilePreviewFact}>
                  <span className={styles.profilePreviewFactLabel}>
                    {t("profileDaysLabel")}
                  </span>
                  <span className={styles.profilePreviewFactValue}>
                    {profileModalDaysInApp ?? t("profileNoData")}
                  </span>
                </div>
                <div className={styles.profilePreviewFact}>
                  <span className={styles.profilePreviewFactLabel}>
                    {t("profileLastRead")}
                  </span>
                  <span
                    className={
                      profileModalLastRead
                        ? styles.profilePreviewFactValue
                        : styles.profilePreviewFactValueMuted
                    }
                  >
                    {profileModalLastRead ?? t("profileNoData")}
                  </span>
                </div>
              </div>

              <ProfileProgress
                stats={profileStatsQuery.data}
                loading={profileStatsQuery.isLoading}
              />

              {peekProfileUserId ? (
                <button
                  type="button"
                  className={styles.profilePreviewWriteButton}
                  onClick={handleProfileModalWrite}
                >
                  {t("profileWriteMessage")}
                </button>
              ) : null}
              {profileModalUser.id && profileModalUser.id !== user?.id ? (
                <button
                  type="button"
                  className={styles.profilePreviewWriteButton}
                  onClick={() => {
                    const id = profileModalUser.id;
                    closeUserProfileModal();
                    router.push(`/profile/${id}`);
                  }}
                >
                  {tCollection("openProfile")}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
        {isDoodleOpen ? (
          <DoodleMiniGame
            open
            myScore={myDoodleScore}
            peerScore={peerDoodleScore}
            peerName={
              directChatTargetUser?.nickname ??
              directChatTargetUser?.username ??
              t("peerFallback")
            }
            peerState={peerDoodleState}
            peerStateSource={peerDoodleStateRef}
            seed={doodleSeed}
            reward={doodleReward}
            pingMs={gamePingMs}
            onClose={() => setIsDoodleOpen(false)}
            onScoreChange={handleDoodleScoreChange}
            onStateChange={handleDoodleStateChange}
          />
        ) : null}
        {isGuessOpen ? (
          <GuessCharacterMiniGame
            open
            roomId={effectiveSocketRoomId}
            // eslint-disable-next-line react-hooks/refs -- як і Doodle: підписуємось на поточний живий сокет кімнати
            socket={isSocketConnected ? socketRef.current : null}
            userId={user?.id ?? ""}
            peerName={
              directChatTargetUser?.nickname ??
              directChatTargetUser?.username ??
              t("peerFallback")
            }
            soloOnly={roomId === GLOBAL_ROOM_ID}
            onClose={() => setIsGuessOpen(false)}
          />
        ) : null}
        {isQuizOpen ? (
          <BibleQuizDuel
            open
            roomId={effectiveSocketRoomId}
            // eslint-disable-next-line react-hooks/refs -- як і Doodle: підписуємось на поточний живий сокет кімнати
            socket={isSocketConnected ? socketRef.current : null}
            userId={user?.id ?? ""}
            peerName={
              directChatTargetUser?.nickname ??
              directChatTargetUser?.username ??
              t("peerFallback")
            }
            onClose={() => setIsQuizOpen(false)}
          />
        ) : null}
        {isPuzzleOpen ? (
          <PuzzleMiniGame
            open
            roomId={effectiveSocketRoomId}
            // eslint-disable-next-line react-hooks/refs -- як і Doodle: підписуємось на поточний живий сокет кімнати
            socket={isSocketConnected ? socketRef.current : null}
            userId={user?.id ?? ""}
            peerName={
              directChatTargetUser?.nickname ??
              directChatTargetUser?.username ??
              t("peerFallback")
            }
            myName={user?.nickname ?? user?.username}
            myAvatarUrl={resolvePublicAvatarUrl(user?.avatarUrl)}
            peerAvatarUrl={resolvePublicAvatarUrl(directChatTargetUser?.avatarUrl)}
            onClose={() => setIsPuzzleOpen(false)}
          />
        ) : null}
        {isFlockOpen ? (
          <FlockMiniGame
            open
            userId={user?.id ?? ""}
            onClose={() => setIsFlockOpen(false)}
          />
        ) : null}
      </section>
    </div>
  );
}
