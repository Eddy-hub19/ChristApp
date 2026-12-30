"use client";

import LikeSheep from "./LikeSheep";
import ImageViewer, { type ViewerImage } from "@/components/ImageViewer/ImageViewer";
import PendingUploadBubble from "@/components/PendingUploadBubble/PendingUploadBubble";
import type { PendingUpload } from "@/hooks/useChatUploads";
import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  formatChatDateSeparator,
  localDayKey,
} from "@/lib/chatDateSeparator";
import GameIcon from "@/lib/games/gameIcons";
import { groupGameActivities, type GameActivity } from "@/lib/games/gameActivity";
import type { GameId } from "@/lib/games/gameRegistry";
import { isMessageFromCurrentUser, type AppReactionType, type Message } from "@/types/message";
import {
  DEFAULT_BUBBLE_STYLE,
  canUseBubbleStyles,
  resolveBubbleStyle,
  useBubbleStylesVersion,
  useShowOthersBubbleStyles,
  type BubbleStyleId,
} from "@/lib/bubbleStyles";
import styles from "@/components/ChatWindow/ChatWindow.module.scss";
import { anchorToBottom } from "@/lib/bottomAnchor";
import MessageBubble from "@/components/MessageBubble/MessageBubble";
import { audioTrackFromMessage } from "@/lib/audioFileTrack";
import { type AudioTrack, usePlayer } from "@/providers/playerContext";

type ChatWindowProps = {
  messages: Message[];
  /** Комната, чьи аудиофайлы складываются в очередь плеера; без поля очередь не регистрируется. */
  audioRoomId?: string;
  /** Постраничная подгрузка вверх: вызывается, когда список прокручен почти к началу и есть более старые сообщения. */
  onLoadOlder?: () => void;
  hasMoreOlder?: boolean;
  loadingOlder?: boolean;
  /** Плавно проявити список (fade) — після скелетона, щоб заміна не різала око. */
  revealOnMount?: boolean;
  currentUsername?: string;
  currentUser?: { id: string; username: string; nickname?: string } | null;
  /** Аватарки співрозмовників (наприклад, у загальному чаті). */
  withSenderAvatars?: boolean;
  /** Чем занят автор сообщения в приложении («играет», «смотрит кино»…): показываем рядом с ником. */
  senderActivityLabel?: (senderId: string) => string | undefined;
  resolveAvatarUrl?: (senderId: string) => string | undefined;
  onAvatarClick?: (message: Message) => void;
  onReplyMessage?: (message: Message) => void;
  /** `album` - усі фото альбому, якщо видаляють його. */
  onDeleteMessage?: (message: Message, album?: Message[]) => void;
  onEditMessage?: (message: Message) => void;
  /** Закрепление в меню сообщения (нет обработчика - пункта нет, например в Киношке). */
  onTogglePin?: (message: Message, pin: boolean) => void;
  pinnedMessageIds?: ReadonlySet<string>;
  canDeleteOwnMessages?: boolean;
  canModerateMessages?: boolean;
  reportable?: boolean;
  /** Прокрутка до повідомлення (наприклад, з прев'ю відповіді). */
  jumpToMessageRef?: MutableRefObject<((messageId: string) => void) | null>;
  /** Сколько моих сообщений получили реакцию (овечки справа снизу) и обработчик клика по сердечку. */
  likeAlertCount?: number;
  onOpenLikeAlert?: () => void;
  /** Медіа, що ще вантажиться або не відправилось (прогрес, скасування, повтор). */
  pendingUploads?: PendingUpload[];
  onCancelUpload?: (localId: string) => void;
  onRetryUpload?: (localId: string) => void;
  /** Контент над списком повідомлень (наприклад, привітання в особливому чаті). */
  topBanner?: ReactNode;
  /** Статуси активності співрозмовників у кімнаті. */
  typingStatuses?: Array<{ username: string; activity: "text" | "voice" }>;
  /** Інші учасники, які зараз грають (без власної активності та без тих, хто саме друкує). */
  gameActivities?: GameActivity[];
  /** Разовые системные строки в потоке («X закрепил(а) сообщение»): живут до перезагрузки, в историю не пишутся. */
  systemNotes?: Array<{ id: string; text: string }>;
  onJoinGame?: (game: GameId, sessionId: string) => void;
  readReceiptMessageId?: string | null;
  readReceiptUsersByMessageId?: Map<
    string,
    Array<{ id: string; avatarSrc?: string; label?: string }>
  >;
  readReceiptAvatarSrc?: string;
  readReceiptLabel?: string;
  onOpenReaders?: (message: Message) => void;
  onToggleReaction?: (message: Message, reaction: AppReactionType) => void;
  onRetryUnsent?: (message: Message) => void;
  onDismissUnsent?: (message: Message) => void;
  resolveReactionAvatarUrl?: (userId: string) => string | undefined;
  resolveReactionUserLabel?: (userId: string) => string | undefined;
  onMissingReferencedMessage?: (messageId: string) => void;
  roomKey?: string;
  /** Скільки останніх повідомлень вважати «recent» (нижче розділювача). */
  recentMessagesCount?: number;
  hideSenderNames?: boolean;
  hideOwnSenderName?: boolean;
  senderNameMode?: "inline" | "compact-above";
};

/** Мінімум повідомлень у кімнаті, щоб показати лінію Recent. */
const MIN_MESSAGES_FOR_RECENT_LINE = 14;
const DEFAULT_RECENT_MESSAGES_COUNT = 12;
const SCROLL_DOWN_TRIGGER_MESSAGES = 20;
const CHAT_VERTICAL_GAP_PX = 14;
const AUTO_SCROLL_FOLLOW_DISTANCE_PX = 80;
/** Сообщения одного человека дальше друг от друга во времени - уже новая группа (персонаж стиля рисуется снова). */
const BUBBLE_GROUP_GAP_MS = 5 * 60_000;

const NO_READERS: never[] = [];

/** За сколько пикселей до верха списка начинаем подгружать более старые сообщения. */
const LOAD_OLDER_TRIGGER_PX = 400;

function ChatWindow({
  messages,
  audioRoomId,
  onLoadOlder,
  hasMoreOlder = false,
  loadingOlder = false,
  currentUsername,
  currentUser,
  withSenderAvatars = false,
  senderActivityLabel,
  resolveAvatarUrl,
  onAvatarClick,
  onReplyMessage,
  onDeleteMessage,
  onEditMessage,
  onTogglePin,
  pinnedMessageIds,
  canDeleteOwnMessages = false,
  canModerateMessages = false,
  reportable = false,
  topBanner,
  typingStatuses = [],
  gameActivities = [],
  systemNotes = [],
  onJoinGame,
  readReceiptMessageId,
  readReceiptUsersByMessageId,
  readReceiptAvatarSrc,
  readReceiptLabel,
  onOpenReaders,
  onToggleReaction,
  onRetryUnsent,
  onDismissUnsent,
  resolveReactionAvatarUrl,
  resolveReactionUserLabel,
  onMissingReferencedMessage,
  roomKey,
  recentMessagesCount = DEFAULT_RECENT_MESSAGES_COUNT,
  hideSenderNames = false,
  hideOwnSenderName = false,
  senderNameMode = "inline",
  jumpToMessageRef,
  likeAlertCount = 0,
  onOpenLikeAlert,
  pendingUploads,
  onCancelUpload,
  onRetryUpload,
  revealOnMount = false,
}: ChatWindowProps) {
  const { setRoomQueue } = usePlayer();
  const audioTracks = useMemo(() => {
    if (!audioRoomId) return null;
    const list: AudioTrack[] = [];
    for (const message of messages) {
      const track = audioTrackFromMessage(message, audioRoomId);
      if (track) list.push(track);
    }
    return list;
  }, [messages, audioRoomId]);
  useEffect(() => {
    if (audioRoomId && audioTracks) setRoomQueue(audioRoomId, audioTracks);
  }, [audioRoomId, audioTracks, setRoomQueue]);
  useEffect(
    () => () => {
      if (audioRoomId) setRoomQueue(audioRoomId, null);
    },
    [audioRoomId, setRoomQueue],
  );

  const t = useTranslations("chat");
  const lang = useLocale();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const didInitialScrollRef = useRef(false);
  const messageRefs = useRef<Map<string, HTMLElement>>(new Map());
  const [highlightedMessageId, setHighlightedMessageId] = useState<
    string | null
  >(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const highlightTimerRef = useRef<number | null>(null);
  const shouldFollowBottomRef = useRef(true);

  const formatTypingLine = (
    statuses: Array<{ username: string; activity: "text" | "voice" }>,
  ) => {
    if (statuses.length === 0) {
      return "";
    }
    if (statuses.length === 1) {
      const one = statuses[0];
      return one.activity === "voice"
        ? t("typingVoiceStatus", { name: one.username })
        : t("typingTextStatus", { name: one.username });
    }
    const names = statuses.map((item) => item.username);
    if (names.length === 2) {
      return t("typingTwo", { first: names[0], second: names[1] });
    }
    const last = names[names.length - 1];
    const head = names.slice(0, -1).join(", ");
    return t("typingMany", { head, last });
  };

  /**
   * Альбоми: фото одного відправника, надіслані поспіль (до 2 хв між ними, без відповіді та підпису),
   * показуються однією сіткою. Лідер групи — перше фото; решта не рендеряться окремими пузирями.
   */
  const { albumByLeaderId, albumHiddenIds } = useMemo(() => {
    const byLeader = new Map<string, Message[]>();
    const hidden = new Set<string>();
    let current: Message[] = [];
    const flush = () => {
      if (current.length > 1) {
        byLeader.set(current[0].id, current);
        current.slice(1).forEach((m) => hidden.add(m.id));
      }
      current = [];
    };
    // альбомы, отправленные одним действием, собираются по albumId; старые фото - по соседству и без подписи
    const sent = new Map<string, Message[]>();
    for (const m of messages) {
      if (m.type !== "IMAGE" || !m.fileUrl || !m.albumId) continue;
      const key = `${m.senderId}:${m.albumId}`;
      sent.set(key, [...(sent.get(key) ?? []), m]);
    }
    for (const group of sent.values()) {
      if (group.length < 2) continue;
      byLeader.set(group[0].id, group);
      group.slice(1).forEach((m) => hidden.add(m.id));
    }
    const groupable = (m: Message) =>
      m.type === "IMAGE" && Boolean(m.fileUrl) && !m.albumId && !m.replyTo && !m.content?.trim();
    for (const message of messages) {
      const last = current[current.length - 1];
      const joins =
        last &&
        groupable(message) &&
        message.senderId === last.senderId &&
        message.username === last.username &&
        current.length < 10 &&
        Math.abs(
          new Date(message.createdAt).getTime() - new Date(last.createdAt).getTime(),
        ) <= 2 * 60 * 1000;
      if (joins) {
        current.push(message);
      } else {
        flush();
        if (groupable(message)) current = [message];
      }
    }
    flush();
    return { albumByLeaderId: byLeader, albumHiddenIds: hidden };
  }, [messages]);

  /** Підпис роздільника перед першим повідомленням кожного нового дня. */
  const dateSeparatorByMessageId = useMemo(() => {
    const separators = new Map<string, string>();
    const now = new Date();
    const labels = {
      today: t("dateToday"),
      yesterday: t("dateYesterday"),
    };

    let previousDayKey: string | null = null;
    for (const message of messages) {
      const createdAt = new Date(message.createdAt);
      if (Number.isNaN(createdAt.getTime())) {
        continue;
      }
      const dayKey = localDayKey(createdAt);
      if (dayKey !== previousDayKey) {
        separators.set(
          message.id,
          formatChatDateSeparator(createdAt, now, lang, labels),
        );
        previousDayKey = dayKey;
      }
    }
    return separators;
  }, [messages, lang, t]);

  // Стили пузырей: стиль каждого сообщения и «первое в группе» (персонаж рисуем один раз на группу одного автора).
  const bubbleStylesVersion = useBubbleStylesVersion();
  const showOthersBubbleStyles = useShowOthersBubbleStyles();
  const viewerBubbleStylesAllowed = canUseBubbleStyles();
  const bubbleInfoById = useMemo(() => {
    const map = new Map<string, { style: BubbleStyleId; start: boolean }>();
    if (!viewerBubbleStylesAllowed) return map;
    void bubbleStylesVersion; // пересчёт при смене стиля кем угодно
    let prevKey: string | null = null;
    let prevAt = 0;
    for (const message of messages) {
      const key = message.senderId ?? message.username;
      const at = new Date(message.createdAt).getTime();
      const style = resolveBubbleStyle({
        senderId: message.senderId,
        isOwn: currentUser ? isMessageFromCurrentUser(message, currentUser) : message.sender === "me",
        fallback: message.bubbleStyle,
        viewerAllowed: true,
        showOthers: showOthersBubbleStyles,
      });
      const start =
        key !== prevKey || dateSeparatorByMessageId.has(message.id) || !(at - prevAt < BUBBLE_GROUP_GAP_MS);
      if (style !== DEFAULT_BUBBLE_STYLE) map.set(message.id, { style, start });
      prevKey = key;
      prevAt = at;
    }
    return map;
  }, [messages, currentUser, viewerBubbleStylesAllowed, bubbleStylesVersion, showOthersBubbleStyles, dateSeparatorByMessageId]);

  const recentSplitIndex = useMemo(() => {
    const n = messages.length;
    const tail = Math.max(1, Math.min(recentMessagesCount, n - 1));
    if (n < MIN_MESSAGES_FOR_RECENT_LINE || tail >= n) {
      return null;
    }
    return n - tail;
  }, [messages.length, recentMessagesCount]);

  useEffect(() => {
    didInitialScrollRef.current = false;
    shouldFollowBottomRef.current = true;
    messageRefs.current.clear();
    setHighlightedMessageId(null);
    setShowScrollDown(false);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
  }, [roomKey]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const typingStatusesKey = typingStatuses
    .map((item) => `${item.username}:${item.activity}`)
    .join("|");
  const systemNotesKey = systemNotes.map((note) => note.id).join("|");
  const gameActivityKey = gameActivities
    .map((item) => `${item.userId}:${item.game}:${item.joinable ? 1 : 0}`)
    .join("|");

  /**
   * Прокрутка лише самого списку. `scrollIntoView` прокручує ще й усі батьківські контейнери
   * та сторінку — на iOS з відкритою клавіатурою через це «їхав» увесь екран разом із шапкою.
   */
  const scrollListToBottom = useCallback((behavior: ScrollBehavior) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior });
  }, []);

  /**
   * Якорь к низу при изменении высоты списка (клавиатура открылась/закрылась, появилась плашка): держим расстояние от
   * последнего сообщения до низа неизменным, как в Telegram, - сообщения «уезжают» вверх вместе с полем ввода, а не
   * обрезаются снизу. Экран чата плавно меняет высоту (transition), ResizeObserver срабатывает на каждом кадре, поэтому
   * сообщения следуют за клавиатурой без скачка.
   */
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    return anchorToBottom(container);
  }, []);

  const lastMessageIdRef = useRef<string | number | undefined>(undefined);

  useLayoutEffect(() => {
    if (!didInitialScrollRef.current) {
      scrollListToBottom("auto");
      didInitialScrollRef.current = true;
      shouldFollowBottomRef.current = true;
      lastMessageIdRef.current = messages[messages.length - 1]?.id;
      return;
    }

    // Своё новое сообщение всегда тянет вниз (только у отправителя), чужие - только если мы у низа.
    const last = messages[messages.length - 1];
    const lastId = last?.id;
    const appended = lastId !== undefined && lastId !== lastMessageIdRef.current;
    lastMessageIdRef.current = lastId;
    const ownAppended =
      appended && last && (currentUser ? isMessageFromCurrentUser(last, currentUser) : last.sender === "me");
    if (ownAppended) {
      shouldFollowBottomRef.current = true;
      scrollListToBottom("smooth");
      return;
    }

    if (shouldFollowBottomRef.current) {
      scrollListToBottom("smooth");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, typingStatusesKey, gameActivityKey, systemNotesKey, scrollListToBottom]);

  const estimateScrollDownThresholdPx = useCallback(() => {
    const lastMessages = messages.slice(-SCROLL_DOWN_TRIGGER_MESSAGES);
    if (lastMessages.length === 0) {
      return 0;
    }

    const measuredHeight = lastMessages.reduce((total, message) => {
      const element = messageRefs.current.get(message.id);
      return total + (element?.offsetHeight ?? 0);
    }, 0);

    const fallbackAverageHeight = 76;
    const fallbackHeight = fallbackAverageHeight * lastMessages.length;
    const baseHeight = measuredHeight > 0 ? measuredHeight : fallbackHeight;
    const gapHeight =
      Math.max(0, lastMessages.length - 1) * CHAT_VERTICAL_GAP_PX;

    return baseHeight + gapHeight;
  }, [messages]);

  const updateScrollDownVisibility = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const distanceFromBottom =
      container.scrollHeight - container.clientHeight - container.scrollTop;
    shouldFollowBottomRef.current =
      distanceFromBottom <= AUTO_SCROLL_FOLLOW_DISTANCE_PX;
    const thresholdPx = estimateScrollDownThresholdPx();
    setShowScrollDown(distanceFromBottom > thresholdPx);
  }, [estimateScrollDownThresholdPx]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const onScroll = () => updateScrollDownVisibility();
    container.addEventListener("scroll", onScroll, { passive: true });
    updateScrollDownVisibility();

    return () => {
      container.removeEventListener("scroll", onScroll);
    };
  }, [updateScrollDownVisibility]);

  useEffect(() => {
    updateScrollDownVisibility();
  }, [messages.length, updateScrollDownVisibility]);

  // Подгрузка старых сообщений при прокрутке вверх. Позицию «якорим»: после вставки сверху список не должен прыгать.
  const olderStateRef = useRef({ onLoadOlder, hasMoreOlder, loadingOlder });
  useEffect(() => {
    olderStateRef.current = { onLoadOlder, hasMoreOlder, loadingOlder };
  });
  const olderAnchorRef = useRef<{ scrollHeight: number; scrollTop: number; firstId: string | undefined } | null>(null);

  const requestOlder = useCallback(() => {
    const container = scrollContainerRef.current;
    const state = olderStateRef.current;
    if (!container || !state.onLoadOlder || !state.hasMoreOlder || state.loadingOlder) return;
    if (container.scrollTop > LOAD_OLDER_TRIGGER_PX) return;
    olderAnchorRef.current = {
      scrollHeight: container.scrollHeight,
      scrollTop: container.scrollTop,
      firstId: messages[0]?.id,
    };
    state.onLoadOlder();
  }, [messages]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const onScrollTop = () => requestOlder();
    container.addEventListener("scroll", onScrollTop, { passive: true });
    return () => container.removeEventListener("scroll", onScrollTop);
  }, [requestOlder]);

  // Короткий список (не заполняет экран) или уже у верха после загрузки: проверяем ещё раз.
  useEffect(() => {
    if (hasMoreOlder && !loadingOlder) requestOlder();
  }, [hasMoreOlder, loadingOlder, requestOlder]);

  const firstMessageId = messages[0]?.id;
  useLayoutEffect(() => {
    const anchor = olderAnchorRef.current;
    const container = scrollContainerRef.current;
    if (!anchor || !container || anchor.firstId === firstMessageId) return;
    container.scrollTop = anchor.scrollTop + (container.scrollHeight - anchor.scrollHeight);
    olderAnchorRef.current = null;
  }, [firstMessageId]);

  /**
   * Клавіатура (і будь-яка інша зміна висоти списку) не має ховати останнє повідомлення:
   * якщо людина стояла біля низу — тримаємо її там.
   */
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => {
      if (!shouldFollowBottomRef.current) {
        return;
      }
      scrollListToBottom("auto");
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [scrollListToBottom]);

  /**
   * Клавіатура ховається лише за бажанням людини (як у Telegram):
   * тап по порожньому місцю списку або свайп списку вниз. Нові повідомлення та перерисовки її не чіпають.
   */
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const SWIPE_DOWN_DISMISS_PX = 36;
    let startY: number | null = null;
    let startX = 0;

    const composerFocused = () => {
      const active = document.activeElement;
      return active instanceof HTMLElement && active.hasAttribute("data-chat-composer")
        ? active
        : null;
    };

    const onTouchStart = (event: TouchEvent) => {
      startY = event.touches[0]?.clientY ?? null;
      startX = event.touches[0]?.clientX ?? 0;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (startY === null) return;
      const touch = event.touches[0];
      if (!touch) return;
      const dy = touch.clientY - startY;
      const dx = Math.abs(touch.clientX - startX);
      if (dy > SWIPE_DOWN_DISMISS_PX && dy > dx * 1.5) {
        composerFocused()?.blur();
        startY = null;
      }
    };

    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target) return;
      // Тап по повідомленню, кнопці, посиланню тощо — не «порожнє місце».
      if (
        target.closest(
          "[data-chat-message], button, a, input, textarea, select, audio, video, [role='button']",
        )
      ) {
        return;
      }
      composerFocused()?.blur();
    };

    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchmove", onTouchMove, { passive: true });
    container.addEventListener("click", onClick);
    return () => {
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("click", onClick);
    };
  }, []);

  const galleryImages = useMemo<ViewerImage[]>(
    () =>
      messages
        .filter((m) => m.type === "IMAGE" && m.fileUrl)
        .map((m) => ({
          id: m.id,
          src: m.fileUrl as string,
          caption:
            m.content?.trim() ||
            (m.albumId ? messages.find((o) => o.albumId === m.albumId && o.senderId === m.senderId && o.content?.trim())?.content.trim() : undefined),
          fileName: `photo-${m.id.slice(0, 8)}.jpg`,
        })),
    [messages],
  );
  const [viewerImageId, setViewerImageId] = useState<string | null>(null);
  const viewerIndex = viewerImageId
    ? galleryImages.findIndex((image) => image.id === viewerImageId)
    : -1;
  const openImage = useCallback((message: Message) => setViewerImageId(message.id), []);

  const pendingCount = pendingUploads?.length ?? 0;
  const prevPendingCountRef = useRef(0);
  useEffect(() => {
    if (pendingCount > prevPendingCountRef.current) {
      scrollListToBottom("smooth");
    }
    prevPendingCountRef.current = pendingCount;
  }, [pendingCount, scrollListToBottom]);

  const pendingBlock = pendingUploads?.length
    ? pendingUploads.map((item) => (
        <PendingUploadBubble
          key={item.localId}
          item={item}
          onCancel={(id) => onCancelUpload?.(id)}
          onRetry={(id) => onRetryUpload?.(id)}
        />
      ))
    : null;

  const systemNotesBlock =
    systemNotes.length > 0 ? (
      <>
        {systemNotes.map((note) => (
          <div key={note.id} className={styles.systemNote} role="status">
            {note.text}
          </div>
        ))}
      </>
    ) : null;

  const typingLine = formatTypingLine(typingStatuses);
  const typingBlock =
    typingLine !== "" ? (
      <div className={styles.typingLane} role="status" aria-live="polite">
        <span className={styles.typingLaneText}>{typingLine}</span>
        <span className={styles.typingDots} aria-hidden>
          <span className={styles.typingDot} />
          <span className={styles.typingDot} />
          <span className={styles.typingDot} />
        </span>
      </div>
    ) : null;

  const gameActivityGroups = groupGameActivities(gameActivities);
  const gameActivityBlock =
    gameActivityGroups.lines.length > 0 ? (
      <>
        {gameActivityGroups.lines.map((line, index) => {
          const game = t(`gameActivity.games.${line.game}`);
          const text =
            line.names.length === 1
              ? t("gameActivity.playingOne", { name: line.names[0], game })
              : line.names.length === 2
                ? t("gameActivity.playingTwo", {
                    first: line.names[0],
                    second: line.names[1],
                    game,
                  })
                : t("gameActivity.playingMany", {
                    head: line.names.slice(0, -1).join(", "),
                    last: line.names[line.names.length - 1],
                    game,
                  });
          const hidden = index === gameActivityGroups.lines.length - 1 ? gameActivityGroups.hiddenLines : 0;
          return (
            <div key={line.game} className={`${styles.typingLane} ${styles.gameLane}`} role="status" aria-live="polite">
              <GameIcon game={line.game} className={styles.gameLaneIcon} size={16} />
              <span className={styles.typingLaneText}>{text}</span>
              {hidden > 0 ? (
                <span className={styles.gameLaneMore}>{t("gameActivity.more", { count: hidden })}</span>
              ) : null}
              {line.joinable && line.sessionId && onJoinGame ? (
                <button
                  type="button"
                  className={styles.gameJoinButton}
                  onClick={() => onJoinGame(line.game, line.sessionId as string)}
                >
                  {t("gameActivity.join")}
                </button>
              ) : null}
            </div>
          );
        })}
      </>
    ) : null;

  const setMessageRef = (messageId: string, element: HTMLElement | null) => {
    if (!element) {
      messageRefs.current.delete(messageId);
      return;
    }
    messageRefs.current.set(messageId, element);
  };

  const navigateToReferencedMessage = useCallback(
    (messageId: string) => {
      // Користувач свідомо йде до цитати — не даємо автопрокрутці "до низу" перебити це,
      // коли нові (дозавантажені) повідомлення змінять messages.length.
      shouldFollowBottomRef.current = false;
      const target = messageRefs.current.get(messageId);
      if (!target) {
        onMissingReferencedMessage?.(messageId);
        return;
      }

      // Центруємо повідомлення в межах списку, не зачіпаючи прокрутку сторінки (див. scrollListToBottom).
      const container = scrollContainerRef.current;
      if (container) {
        const targetRect = target.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        const top =
          container.scrollTop +
          (targetRect.top - containerRect.top) -
          (container.clientHeight - targetRect.height) / 2;
        container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      }
      setHighlightedMessageId(messageId);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedMessageId((prev) => (prev === messageId ? null : prev));
      }, 1700);
    },
    [onMissingReferencedMessage],
  );

  useEffect(() => {
    if (!jumpToMessageRef) {
      return;
    }
    jumpToMessageRef.current = navigateToReferencedMessage;
    return () => {
      jumpToMessageRef.current = null;
    };
  }, [jumpToMessageRef, navigateToReferencedMessage]);

  // Стабильная ссылка: иначе стрелка на каждом рендере списка заставляет перерисовываться все пузыри.
  const handlePlayGameInvite = useCallback(
    (game: Parameters<NonNullable<typeof onJoinGame>>[0]) => onJoinGame?.(game, ""),
    [onJoinGame],
  );

  const renderBubble = (message: Message) => {
    const dateSeparatorLabel = dateSeparatorByMessageId.get(message.id);
    return (
      <Fragment key={message.id}>
        {dateSeparatorLabel ? (
          <div className={styles.dateSeparator} role="separator">
            <span className={styles.dateSeparatorLabel}>
              {dateSeparatorLabel}
            </span>
          </div>
        ) : null}
        {albumHiddenIds.has(message.id) ? null : renderBubbleBody(message)}
      </Fragment>
    );
  };

  const renderBubbleBody = (message: Message) =>
    // Старые системные записи («Пропущенный звонок») не показываем: звонков в приложении больше нет.
    message.type === "SYSTEM" ? null : (
    <div
      ref={(element) => {
        setMessageRef(message.id, element);
        // Решта фото альбому ведуть до того самого елемента (перехід до цитати).
        albumByLeaderId
          .get(message.id)
          ?.slice(1)
          .forEach((member) => setMessageRef(member.id, element));
      }}
      data-chat-message
    >
      {(() => {
        const readReceiptUsers =
          readReceiptUsersByMessageId?.get(message.id) ?? NO_READERS;
        return (
          <MessageBubble
            message={message}
            currentUsername={currentUsername}
            currentUser={currentUser}
            onOpenImage={openImage}
            albumMessages={albumByLeaderId.get(message.id)}
            avatarSrc={
              withSenderAvatars && message.senderId
                ? resolveAvatarUrl?.(message.senderId)
                : undefined
            }
            onAvatarClick={withSenderAvatars ? onAvatarClick : undefined}
            activityLabel={message.senderId ? senderActivityLabel?.(message.senderId) : undefined}
            onPlayGameInvite={onJoinGame ? handlePlayGameInvite : undefined}
            onReply={onReplyMessage}
            onReplyPreviewClick={navigateToReferencedMessage}
            onDelete={
              onDeleteMessage
                ? (target: Message) => onDeleteMessage(target, albumByLeaderId.get(target.id)?.filter((m) => m.albumId))
                : undefined
            }
            onEdit={onEditMessage}
            onTogglePin={onTogglePin}
            isPinned={pinnedMessageIds?.has(message.id)}
            canDeleteOwnMessage={canDeleteOwnMessages}
            canDeleteAnyMessage={canModerateMessages}
            reportable={reportable}
            showReadReceipt={Boolean(
              readReceiptUsers.length ||
              (readReceiptMessageId &&
                (readReceiptMessageId === message.id ||
                  Boolean(albumByLeaderId.get(message.id)?.some((m) => m.id === readReceiptMessageId)))),
            )}
            readReceiptUsers={readReceiptUsers}
            readReceiptAvatarSrc={readReceiptAvatarSrc}
            readReceiptLabel={readReceiptLabel}
            onOpenReaders={onOpenReaders}
            onToggleReaction={onToggleReaction}
            onRetryUnsent={onRetryUnsent}
            onDismissUnsent={onDismissUnsent}
            resolveReactionAvatarUrl={resolveReactionAvatarUrl}
            resolveReactionUserLabel={resolveReactionUserLabel}
            isHighlighted={highlightedMessageId === message.id}
            hideSenderName={hideSenderNames}
            hideOwnSenderName={hideOwnSenderName}
            senderNameMode={senderNameMode}
            bubbleStyle={bubbleInfoById.get(message.id)?.style}
            bubbleGroupStart={bubbleInfoById.get(message.id)?.start}
          />
        );
      })()}
    </div>
    );

  const handleScrollToBottom = useCallback(() => {
    scrollListToBottom("smooth");
  }, [scrollListToBottom]);

  return (
    <div className={`${styles.chatWindowFrame} ${revealOnMount ? styles.chatWindowReveal : ""}`}>
      <div className={styles.chatWindow} ref={scrollContainerRef}>
        {topBanner ? <div className={styles.topBanner}>{topBanner}</div> : null}
        {messages.length === 0 ? (
          <>
            <p className={styles.empty}>{topBanner ? "" : t("chatEmpty")}</p>
            {pendingBlock}
            {systemNotesBlock}
            {typingBlock}
            {gameActivityBlock}
            <div ref={bottomRef} />
          </>
        ) : (
          <>
            {recentSplitIndex == null ? (
              messages.map((message) => renderBubble(message))
            ) : (
              <>
                {messages
                  .slice(0, recentSplitIndex)
                  .map((message) => renderBubble(message))}
                <div
                  className={styles.recentDivider}
                  role="separator"
                  aria-label={t("recentDividerAria")}
                >
                  <span className={styles.recentDividerLine} aria-hidden />
                  <span className={styles.recentDividerLabel}>
                    {t("recentDividerLabel")}
                  </span>
                  <span className={styles.recentDividerLine} aria-hidden />
                </div>
                {messages
                  .slice(recentSplitIndex)
                  .map((message) => renderBubble(message))}
              </>
            )}
            {pendingBlock}
            {systemNotesBlock}
            {typingBlock}
            {gameActivityBlock}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {viewerIndex >= 0 ? (
        <ImageViewer
          images={galleryImages}
          index={viewerIndex}
          onIndexChange={(next) => setViewerImageId(galleryImages[next]?.id ?? null)}
          onClose={() => setViewerImageId(null)}
        />
      ) : null}

      {onOpenLikeAlert ? (
        <LikeSheep count={likeAlertCount} raised={showScrollDown} label={t("likeSheepAria", { count: likeAlertCount })} onOpen={onOpenLikeAlert} />
      ) : null}

      {showScrollDown ? (
        <button
          type="button"
          className={styles.scrollDownButton}
          onClick={handleScrollToBottom}
          aria-label={t("scrollToLatestAria")}
          title={t("scrollToLatest")}
        >
          <span aria-hidden>↓</span>
          <span>{t("scrollToLatest")}</span>
        </button>
      ) : null}
    </div>
  );
}

export default memo(ChatWindow);
