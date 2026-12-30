"use client";

import {
  memo,
  useCallback,
  useMemo,
  useState,
  type MouseEvent,
} from "react";
import Image from "next/image";
import { Pause, Play, RotateCw, X } from "lucide-react";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import {
  type AppReactionType,
  type Message,
  isMessageFromCurrentUser,
} from "@/types/message";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/useHydrated";
import { getInitials } from "@/lib/utils";
import ChannelLinkCard, { HideChannelTitle, parseChannelLink } from "@/components/Channels/ChannelLinkCard";
import styles from "@/components/MessageBubble/MessageBubble.module.scss";
import { BUBBLE_STYLES_WITH_CHARACTER, DEFAULT_BUBBLE_STYLE, type BubbleStyleId } from "@/lib/bubbleStyles";
import sharedStyles from "@/components/ChatShared/ChatShared.module.scss";
import MessageActionMenu from "@/components/ChatShared/MessageActionMenu";
import { reportMessage } from "@/lib/reportMessage";
import ReactionPills from "@/components/ChatShared/ReactionPills";
import ReplyQuote from "@/components/ChatShared/ReplyQuote";
import { CHAT_REACTIONS, HEART_REACTION } from "@/components/ChatShared/chatReactions";
import { replyPreviewText } from "@/components/ChatShared/replyPreview";
import { useMessageGestures } from "@/components/ChatShared/useMessageGestures";
import {
  buildVerseReference,
  parseVerseSharePayload,
} from "@/lib/verseShareMessage";
import { Link } from "@/i18n/navigation";
import { VOICE_META_PREFIX, VOICE_META_SUFFIX } from "@/lib/voiceMessage";
import { parseStickerMessagePayload } from "@/lib/stickerMessage";
import { isEmojiOnly } from "@/lib/emojiOnly";
import { parseFlockInvite } from "@/lib/flockInviteMessage";
import FlockInviteCard from "@/components/FlockMiniGame/FlockInviteCard";
import GameInviteCard from "@/components/FlockMiniGame/GameInviteCard";
import KingdomInviteCard from "@/components/KingdomGame/KingdomInviteCard";
import { parseKingdomInvite } from "@/lib/kingdomInviteMessage";
import { parseGameInvite, type PairGameId } from "@/lib/gameInviteMessage";
import { parseVoiceMessageUrl } from "@/lib/voiceMessage";
import { stripLegacyReplyPrefix } from "@/lib/legacyReplyPrefix";
import ChatImage from "@/components/ChatImage/ChatImage";
import FileBubble from "@/components/FileBubble/FileBubble";
import VoiceMessageBubble from "@/components/VoiceMessageBubble/VoiceMessageBubble";
import { ScriptureText } from "@/components/ScriptureText/ScriptureText";
import VideoSheep from "@/components/VideoSheep/VideoSheep";
import BookMessageBubble from "@/components/BookMessageBubble/BookMessageBubble";
import { getFileDisplayName, isAudioFileName } from "@/lib/audioFileTrack";
import { type AudioTrack, usePlayer, usePlayerTime } from "@/providers/playerContext";
import { bookFormatFromName, isBookFileName, toRawCloudinaryUrl } from "@/lib/book/bookFile";
import { fetchBookFile, shareOrDownloadBook, canShareFiles } from "@/lib/book/shareFile";

type MessageBubbleProps = {
  message: Message;
  currentUsername?: string;
  currentUser?: { id: string; username: string; nickname?: string } | null;
  /** Відкрити фото у повноекранному перегляді (галерея чату). */
  onOpenImage?: (message: Message) => void;
  /** Фото альбому (разом із цим повідомленням першим): рендеряться сіткою. */
  albumMessages?: Message[];
  avatarSrc?: string;
  onAvatarClick?: (message: Message) => void;
  /** «Грати» на карточці-запрошенні в парну гру. */
  onPlayGameInvite?: (game: PairGameId) => void;
  onReply?: (message: Message) => void;
  onDelete?: (message: Message) => void;
  /** Чужое сообщение можно отправить модераторам (общий чат). */
  reportable?: boolean;
  onEdit?: (message: Message) => void;
  /** Закрепить / открепить сообщение (меню); `pin` - нужное состояние. Нет обработчика - пункта нет. */
  onTogglePin?: (message: Message, pin: boolean) => void;
  isPinned?: boolean;
  canDeleteOwnMessage?: boolean;
  canDeleteAnyMessage?: boolean;
  showReadReceipt?: boolean;
  readReceiptUsers?: Array<{ id: string; avatarSrc?: string; label?: string }>;
  readReceiptAvatarSrc?: string;
  readReceiptLabel?: string;
  /** Тап по відмітці «прочитано» відкриває список «Переглянули». */
  onOpenReaders?: (message: Message) => void;
  onToggleReaction?: (message: Message, reaction: AppReactionType) => void;
  /** «Не надіслано»: повторити відправку (той самий clientMessageId — без дубля) / прибрати. */
  onRetryUnsent?: (message: Message) => void;
  onDismissUnsent?: (message: Message) => void;
  onReplyPreviewClick?: (replyMessageId: string) => void;
  resolveReactionAvatarUrl?: (userId: string) => string | undefined;
  resolveReactionUserLabel?: (userId: string) => string | undefined;
  isHighlighted?: boolean;
  hideSenderName?: boolean;
  /** Чем занят автор в приложении (рядом с ником). */
  activityLabel?: string;
  hideOwnSenderName?: boolean;
  senderNameMode?: "inline" | "compact-above";
  /** Стиль пузыря отправителя (уже с учётом доступа и настройки зрителя); default - обычный. */
  bubbleStyle?: BubbleStyleId;
  /** Первое сообщение группы подряд идущих сообщений одного человека: здесь рисуется персонаж стиля. */
  bubbleGroupStart?: boolean;
};

const URL_REGEX = /((?:https?:\/\/|www\.)[^\s<]+)/gi;

type LinkChunk =
  | { type: "text"; value: string }
  | { type: "link"; value: string; href: string };

function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

function normalizeHref(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function splitMessageWithLinks(content: string): LinkChunk[] {
  const chunks: LinkChunk[] = [];
  let lastIndex = 0;
  URL_REGEX.lastIndex = 0;

  for (const match of content.matchAll(URL_REGEX)) {
    const matched = match[0];
    const start = match.index ?? 0;
    if (start > lastIndex) {
      chunks.push({ type: "text", value: content.slice(lastIndex, start) });
    }

    const clean = matched.replace(/[),.;!?]+$/, "");
    const suffix = matched.slice(clean.length);
    chunks.push({ type: "link", value: clean, href: normalizeHref(clean) });
    if (suffix) {
      chunks.push({ type: "text", value: suffix });
    }
    lastIndex = start + matched.length;
  }

  if (lastIndex < content.length) {
    chunks.push({ type: "text", value: content.slice(lastIndex) });
  }

  if (chunks.length === 0) {
    return [{ type: "text", value: content }];
  }

  return chunks;
}

function extractYoutubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    if (host === "youtu.be") {
      const id = parsed.pathname.replace(/^\//, "").split("/")[0];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }

    if (host.includes("youtube.com")) {
      if (parsed.pathname === "/watch") {
        const id = parsed.searchParams.get("v");
        return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
      }
      if (parsed.pathname.startsWith("/shorts/")) {
        const id = parsed.pathname.split("/")[2];
        return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
      }
      if (parsed.pathname.startsWith("/embed/")) {
        const id = parsed.pathname.split("/")[2];
        return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

function LinkPreviewCard({ href }: { href: string }) {
  const channelLink = parseChannelLink(href);
  if (channelLink) return <ChannelLinkCard {...channelLink} />;

  let hostname = href;
  try {
    hostname = new URL(href).hostname.replace(/^www\./, "");
  } catch {
    // keep fallback hostname = href
  }

  const youtubeEmbedUrl = extractYoutubeEmbedUrl(href);

  if (youtubeEmbedUrl) {
    return (
      <div className={styles.linkPreviewWrap} data-bubble-control>
        <div className={styles.youtubeFrameWrap}>
          <iframe
            src={youtubeEmbedUrl}
            className={styles.youtubeFrame}
            title="YouTube preview"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
        <a
          className={styles.linkPreviewCard}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
        >
          <span className={styles.linkPreviewTitle}>YouTube</span>
          <span className={styles.linkPreviewUrl}>{hostname}</span>
        </a>
      </div>
    );
  }

  return (
    <a
      className={styles.linkPreviewCard}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      data-bubble-control
    >
      <span className={styles.linkPreviewTitle}>Ссылка</span>
      <span className={styles.linkPreviewUrl}>{hostname}</span>
    </a>
  );
}

function ActiveAudioProgress({ onSeek, label }: { onSeek: (seconds: number) => void; label: string }) {
  const { currentTime, duration } = usePlayerTime();
  return (
    <>
      <input
        type="range"
        className={styles.audioFileProgress}
        min={0}
        max={duration || 0}
        step={0.1}
        value={Math.min(currentTime, duration || 0)}
        onChange={(e) => {
          e.stopPropagation();
          onSeek(parseFloat(e.target.value));
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label={label}
        aria-valuetext={`${fmtTime(currentTime)} / ${fmtTime(duration)}`}
      />
      <span className={styles.audioFileTime}>
        {duration > 0 ? `${fmtTime(currentTime)} / ${fmtTime(duration)}` : fmtTime(currentTime)}
      </span>
    </>
  );
}

/** Аудиофайл в чате: сам не играет, а управляет общим плеером (один <audio> на приложение). */
function AudioFileBubble({ track, filename }: { track: AudioTrack; filename: string }) {
  const tp = useTranslations("player");
  const { currentTrack, isPlaying, isLoading, toggleTrack, seek } = usePlayer();
  const active = currentTrack?.id === track.id;
  const playing = active && isPlaying;

  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    toggleTrack(track);
  };

  return (
    <div className={styles.audioFileBubble} data-bubble-control>
      <p className={styles.audioFileTitle}>
        <span className={styles.audioFileIcon} aria-hidden>
          ♪
        </span>
        <span className={styles.audioFileName}>{filename}</span>
      </p>
      <div className={styles.audioFileControls}>
        <button
          type="button"
          className={styles.audioPlayButton}
          onClick={toggle}
          aria-label={playing ? tp("pause") : tp("play")}
          aria-busy={active && isLoading}
        >
          {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
        </button>
        {active ? (
          <ActiveAudioProgress onSeek={seek} label={tp("progress")} />
        ) : (
          <>
            <input
              type="range"
              className={styles.audioFileProgress}
              min={0}
              max={0}
              value={0}
              disabled
              aria-label={tp("progress")}
              readOnly
            />
            <span className={styles.audioFileTime}>{fmtTime(0)}</span>
          </>
        )}
      </div>
    </div>
  );
}

function SenderName({
  name,
  as,
  activity,
}: {
  name: string;
  as: "strong" | "span";
  /** «играет», «смотрит кино»…: маленькая пометка рядом с ником. */
  activity?: string;
}) {
  const Tag = as;
  return (
    <>
      <Tag>{name}</Tag>
      {activity ? <span className={styles.senderActivity}>{activity}</span> : null}
    </>
  );
}

function MessageBubble({
  message,
  currentUsername,
  currentUser,
  onOpenImage,
  albumMessages,
  avatarSrc,
  onAvatarClick,
  onPlayGameInvite,
  onReply,
  onDelete,
  onEdit,
  onTogglePin,
  isPinned,
  canDeleteOwnMessage = false,
  onRetryUnsent,
  onDismissUnsent,
  canDeleteAnyMessage = false,
  showReadReceipt = false,
  readReceiptUsers = [],
  readReceiptAvatarSrc,
  readReceiptLabel = "Просмотрено",
  onOpenReaders,
  onToggleReaction,
  onReplyPreviewClick,
  resolveReactionAvatarUrl,
  resolveReactionUserLabel,
  isHighlighted = false,
  hideSenderName = false,
  activityLabel,
  hideOwnSenderName = false,
  senderNameMode = "inline",
  bubbleStyle = DEFAULT_BUBBLE_STYLE,
  bubbleGroupStart = false,
  reportable = false,
}: MessageBubbleProps) {
  const tShared = useTranslations("chatShared");
  const tChat = useTranslations("chat");
  const hydrated = useHydrated();
  const [menuRect, setMenuRect] = useState<DOMRect | null>(null);

  const date = new Date(message.createdAt);
  const formattedDate = hydrated
    ? date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : "\u2007";

  const isOwnMessage = currentUser
    ? isMessageFromCurrentUser(message, currentUser)
    : message.sender === "me" ||
      (Boolean(currentUsername) && message.username === currentUsername) ||
      message.username === "Ты";

  const stickerPayload = parseStickerMessagePayload(message.content);
  const flockInvite = parseFlockInvite(message.content);
  const gameInvite = parseGameInvite(message.content);
  const kingdomInvite = parseKingdomInvite(message.content);
  const isMediaMessage =
    message.type === "IMAGE" ||
    message.type === "FILE" ||
    message.type === "VIDEO_NOTE" ||
    message.type === "VOICE" ||
    message.content.startsWith(VOICE_META_PREFIX);
  const stickerImagePath = stickerPayload?.path ?? null;
  // Кружки и фото без подписи показываем без фона пузыря, как стикеры.
  // Сообщение из одних эмодзи (1-5, без ответа) - тоже без пузыря и крупнее.
  const isEmojiMessage =
    (!message.type || message.type === "TEXT") &&
    !message.replyTo &&
    !stickerPayload &&
    !flockInvite &&
    !gameInvite &&
    !kingdomInvite &&
    isEmojiOnly(message.content);
  /** Подпись альбома хранится у одного из его фото. */
  const albumCaptioned = albumMessages?.find((member) => member.content?.trim());
  const albumCaption = albumCaptioned?.content.trim();
  const isBareMedia =
    message.type === "VIDEO_NOTE" ||
    (message.type === "IMAGE" && !message.content?.trim() && !albumCaption) ||
    isEmojiMessage;
  const bareClass = stickerPayload || isBareMedia ? styles.stickerBubble : "";
  const bubble = isOwnMessage
    ? `${styles.bubble} ${styles.myBubble} ${bareClass} ${isMediaMessage ? styles.mediaBubble : ""}`
    : `${styles.bubble} ${bareClass} ${isMediaMessage ? styles.mediaBubble : ""}`;

  const showAvatar = Boolean(
    avatarSrc || (onAvatarClick && message.senderId && !isOwnMessage),
  );
  const canDeleteThisMessage =
    canDeleteOwnMessage && (isOwnMessage || canDeleteAnyMessage);

  const isPlainText =
    (!message.type || message.type === "TEXT") &&
    !stickerPayload &&
    !flockInvite &&
    !gameInvite &&
    !kingdomInvite &&
    !parseVoiceMessageUrl(message.content);
  const canEditThisMessage = Boolean(isOwnMessage && onEdit && (isPlainText || message.type === "IMAGE"));
  const copyText = isPlainText ? stripLegacyReplyPrefix(message.content).trim() : "";
  const bookFileName = message.type === "FILE" ? message.content?.trim() ?? "" : "";
  const bookFormat = message.fileUrl && isBookFileName(bookFileName) ? bookFormatFromName(bookFileName) : null;
  const handleShareBook = bookFormat
    ? () => {
        const url = toRawCloudinaryUrl(message.fileUrl ?? "");
        void fetchBookFile(url, bookFileName, bookFormat)
          .then(shareOrDownloadBook)
          .catch(() => undefined);
      }
    : undefined;

  const currentUserId = currentUser?.id;
  const myReactions = useMemo(
    () =>
      new Set(
        (message.reactions ?? [])
          .filter((reaction) => currentUserId && reaction.userId === currentUserId)
          .map((reaction) => reaction.type),
      ),
    [currentUserId, message.reactions],
  );

  const gestures = useMessageGestures<HTMLElement>({
    onReply: onReply ? () => onReply(message) : undefined,
    onDoubleTap: onToggleReaction
      ? () => onToggleReaction(message, HEART_REACTION)
      : undefined,
    onOpenMenu: setMenuRect,
  });

  const closeMenu = useCallback(() => setMenuRect(null), []);

  const handleDeleteClick = () => onDelete?.(message);
  const handleEditClick = () => onEdit?.(albumCaptioned ?? message);

  const handleAvatarClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!isOwnMessage && message.senderId) {
      onAvatarClick?.(message);
    }
  };

  const handleReplyPreviewClick = () => {
    if (message.replyTo?.id) {
      onReplyPreviewClick?.(message.replyTo.id);
    }
  };

  const bubbleClassName = `${bubble} ${flockInvite || gameInvite || kingdomInvite ? styles.inviteBubble : ""} ${kingdomInvite ? styles.kingdomInviteBubble : ""} ${sharedStyles.gestureSurface} ${isHighlighted ? styles.highlightedBubble : ""}`;
  // Стиль пузыря: только атрибуты (цвета, рамки, персонаж и края - в styles/bubbleStyles.scss); стикеры без пузыря не красим.
  const styledBubble = bubbleStyle !== DEFAULT_BUBBLE_STYLE && !stickerPayload && !isBareMedia;
  const showBubbleCharacter =
    styledBubble && bubbleGroupStart && BUBBLE_STYLES_WITH_CHARACTER.has(bubbleStyle);
  /** Зимний личный чат (стили - styles/dmWinter.scss): метка пузыря и вариант украшения (0 остролист, 1 шар, 2 леденец, 3 снежинка, 4-5 без украшения), стабильный по id сообщения. */
  const winterDecoVariant = (() => {
    let h = 0;
    for (let i = 0; i < message.id.length; i += 1) h = (h * 31 + message.id.charCodeAt(i)) | 0;
    return Math.abs(h) % 6;
  })();
  const interactiveBubbleProps = {
    ref: gestures.setElement,
    ...gestures.handlers,
    ...(!stickerPayload && !isBareMedia
      ? { "data-msg-bubble": "", "data-msg-own": isOwnMessage ? "" : undefined }
      : null),
    // Карточка-приглашение показывается без пузыря: глобальные стили видов сообщений и зимний вид личных чатов её не красят.
    ...(flockInvite || gameInvite || kingdomInvite ? { "data-bubble-invite": "" } : null),
    ...(styledBubble
      ? {
          "data-bubble-style": bubbleStyle,
          "data-bubble-own": isOwnMessage ? "" : undefined,
          "data-bubble-start": showBubbleCharacter ? "" : undefined,
        }
      : null),
  };

  const bubbleBody = (
    <>
      {showBubbleCharacter ? <span data-bs-char aria-hidden /> : null}
      {!stickerPayload && !isBareMedia ? <span data-msg-deco={winterDecoVariant} aria-hidden /> : null}
      {message.replyTo ? (
        <ReplyQuote
          username={message.replyTo.username}
          text={replyPreviewText(tShared, {
            content: message.replyTo.content,
            type: message.replyTo.type,
            fileUrl: message.replyTo.fileUrl,
          })}
          deleted={message.replyTo.deleted}
          onClick={handleReplyPreviewClick}
        />
      ) : null}

      {(() => {
        const senderName = message.username || "Unknown";
        const canShowSenderName =
          !hideSenderName && !(hideOwnSenderName && isOwnMessage);
        const showCompactSender =
          senderNameMode === "compact-above" && canShowSenderName;

        if (flockInvite) {
          return (
            <FlockInviteCard
              senderName={senderName}
              arenaId={flockInvite.arenaId}
              isOwn={isOwnMessage}
            />
          );
        }

        if (kingdomInvite) {
          return <KingdomInviteCard code={kingdomInvite.code} senderName={senderName} isOwn={isOwnMessage} />;
        }

        if (gameInvite) {
          return (
            <GameInviteCard
              game={gameInvite.game}
              senderName={senderName}
              isOwn={isOwnMessage}
              createdAt={message.createdAt}
              onPlay={onPlayGameInvite}
            />
          );
        }

        if (stickerPayload) {
          return (
            <div className={styles.stickerMessage}>
              {stickerImagePath ? (
                <Image
                  src={stickerImagePath}
                  alt="Стикер"
                  width={120}
                  height={120}
                  className={styles.stickerImage}
                  loading="lazy"
                />
              ) : (
                <span className={styles.stickerFallback} aria-label="Стикер">
                  🙂
                </span>
              )}
            </div>
          );
        }

        const imgUrl = message.fileUrl?.trim();
        if (message.type === "VIDEO_NOTE" && imgUrl) {
          return (
            <div className={styles.imageMessage}>
              {showCompactSender ? (
                <p className={styles.senderCompact}>
                  <SenderName name={senderName} activity={activityLabel} as="span" />
                </p>
              ) : null}
              {canShowSenderName && !showCompactSender ? (
                <p className={styles.imageMessageMeta}>
                  <SenderName name={senderName} activity={activityLabel} as="strong" />
                  <span> — {tChat("videoNoteLabel")}</span>
                </p>
              ) : null}
              <VideoSheep src={imgUrl} />
            </div>
          );
        }

        if (message.type === "IMAGE" && imgUrl) {
          return (
            <div className={styles.imageMessage}>
              {showCompactSender ? (
                <p className={styles.senderCompact}>
                  <SenderName name={senderName} activity={activityLabel} as="span" />
                </p>
              ) : null}
              {canShowSenderName && !showCompactSender ? (
                <p className={styles.imageMessageMeta}>
                  <SenderName name={senderName} activity={activityLabel} as="strong" />
                  <span> — {tChat("photoLabel")}</span>
                </p>
              ) : null}
              {albumMessages && albumMessages.length > 1 ? (
                <div
                  className={styles.albumGrid}
                  data-count={Math.min(albumMessages.length, 4)}
                >
                  {albumMessages.map((member) => (
                    <ChatImage
                      key={member.id}
                      variant="tile"
                      src={member.fileUrl as string}
                      width={member.mediaWidth}
                      height={member.mediaHeight}
                      onOpen={
                        onOpenImage ? () => onOpenImage(member) : undefined
                      }
                    />
                  ))}
                </div>
              ) : null}
              {albumMessages && albumMessages.length > 1 ? (
                albumCaption ? <p className={styles.albumCaption}>{albumCaption}</p> : null
              ) : (
              <ChatImage
                src={imgUrl}
                width={message.mediaWidth}
                height={message.mediaHeight}
                caption={message.content?.trim() || undefined}
                onOpen={onOpenImage ? () => onOpenImage(message) : undefined}
              />
              )}
            </div>
          );
        }

        if (message.type === "FILE" && imgUrl) {
          const fallbackName = getFileDisplayName(message.content, imgUrl);

          if (isAudioFileName(fallbackName)) {
            return (
              <div className={styles.fileMessage}>
                {showCompactSender ? (
                  <p className={styles.senderCompact}>
                    <SenderName name={senderName} activity={activityLabel} as="span" />
                  </p>
                ) : null}
                {canShowSenderName && !showCompactSender ? (
                  <p className={styles.fileMessageMeta}>
                    <SenderName
                      name={senderName} activity={activityLabel}
                      as="strong"
                    />
                    <span> — {tChat("musicLabel")}</span>
                  </p>
                ) : null}
                <AudioFileBubble
                  track={{ id: message.id, audioUrl: imgUrl, title: fallbackName.replace(/\.[^.]+$/, "") || fallbackName, artist: senderName }}
                  filename={fallbackName}
                />
              </div>
            );
          }

          if (isBookFileName(fallbackName)) {
            return (
              <div className={styles.fileMessage}>
                {showCompactSender ? (
                  <p className={styles.senderCompact}>
                    <SenderName name={senderName} activity={activityLabel} as="span" />
                  </p>
                ) : null}
                {canShowSenderName && !showCompactSender ? (
                  <p className={styles.fileMessageMeta}>
                    <SenderName
                      name={senderName} activity={activityLabel}
                      as="strong"
                    />
                    <span> — {tChat("bookLabel")}</span>
                  </p>
                ) : null}
                <BookMessageBubble
                  fileUrl={imgUrl}
                  filename={fallbackName}
                  fileSize={message.fileSize}
                  format={bookFormatFromName(fallbackName) ?? "pdf"}
                />
              </div>
            );
          }

          return (
            <div className={styles.fileMessage}>
              {showCompactSender ? (
                <p className={styles.senderCompact}>
                  <SenderName name={senderName} activity={activityLabel} as="span" />
                </p>
              ) : null}
              {canShowSenderName && !showCompactSender ? (
                <p className={styles.fileMessageMeta}>
                  <SenderName name={senderName} activity={activityLabel} as="strong" />
                  <span> — {tChat("fileLabel")}</span>
                </p>
              ) : null}
              <FileBubble
                href={imgUrl}
                fileName={fallbackName}
                fileSize={message.fileSize}
              />
            </div>
          );
        }

        const rawUrl = message.content.trim();
        if (
          rawUrl.startsWith(VOICE_META_PREFIX) &&
          rawUrl.endsWith(VOICE_META_SUFFIX)
        ) {
          const cleanUrl = rawUrl
            .replace(VOICE_META_PREFIX, "")
            .replace(VOICE_META_SUFFIX, "");
          let playerSrc = cleanUrl;
          try {
            playerSrc = decodeURIComponent(cleanUrl);
          } catch {
            /* бекенд кладе encodeURIComponent(URL); якщо рядок уже «голий» — лишаємо cleanUrl */
          }
          return (
            <VoiceMessageBubble
              username={senderName}
              src={playerSrc}
              isOwn={isOwnMessage}
              message={message}
              currentUserId={currentUser?.id}
              hideSenderName={showCompactSender || !canShowSenderName}
              compactSenderLabel={showCompactSender ? senderName : undefined}
            />
          );
        }

        const verseShare = parseVerseSharePayload(message.content);
        if (!verseShare.payload) {
          const showInlineAuthor = canShowSenderName && !showCompactSender;
          const chunks = splitMessageWithLinks(message.content);
          const previewLinks = Array.from(
            new Set(
              chunks
                .filter(
                  (chunk): chunk is Extract<LinkChunk, { type: "link" }> =>
                    chunk.type === "link",
                )
                .map((chunk) => chunk.href),
            ),
          ).slice(0, 2);
          // Ссылка на канал отдельной строкой заменяется карточкой; внутри фразы остаётся как есть.
          const channelHrefs = new Set(previewLinks.filter((href) => parseChannelLink(href)));
          const textChunks = chunks.filter((chunk, idx) => {
            if (chunk.type !== "link" || !channelHrefs.has(chunk.href)) return true;
            const before = chunks[idx - 1]?.value ?? "";
            const after = chunks[idx + 1]?.value ?? "";
            return !((before === "" || /\n[ \t]*$/.test(before)) && (after === "" || /^[ \t]*(\n|$)/.test(after)));
          });
          const cardOnly = textChunks.length < chunks.length;
          const plainText = textChunks.every((chunk) => chunk.type === "text") ? textChunks.map((chunk) => chunk.value).join("").trim() : null;
          const textNodes = (cardOnly && plainText === "" ? [] : textChunks).map((chunk, idx) =>
            chunk.type === "text" ? (
              <span key={`txt-${idx}`}>{cardOnly ? chunk.value.replace(/\n{2,}/g, "\n").replace(idx === 0 ? /^\s+/ : /$^/, "").replace(idx === textChunks.length - 1 ? /\s+$/ : /$^/, "") : chunk.value}</span>
            ) : (
              <a
                key={`lnk-${idx}`}
                className={styles.inlineLink}
                href={chunk.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => event.stopPropagation()}
                data-bubble-control
              >
                {chunk.value}
              </a>
            ),
          );
          const sharedChannel = cardOnly && plainText && channelHrefs.size === 1 ? parseChannelLink([...channelHrefs][0]) : null;
          return (
            <>
              {showCompactSender ? (
                <p className={styles.senderCompact}>
                  <SenderName name={senderName} activity={activityLabel} as="span" />
                </p>
              ) : null}
              <p className={`${styles.messageContent} ${isEmojiMessage ? styles.emojiOnly : ""}`}>
                {showInlineAuthor ? (
                  <>
                    <SenderName
                      name={senderName} activity={activityLabel}
                      as="strong"
                    />
                    <span>:</span>
                  </>
                ) : null}
                {showInlineAuthor ? " " : null}
                {sharedChannel ? (
                  <HideChannelTitle link={sharedChannel} text={plainText ?? ""}>
                    {textNodes}
                  </HideChannelTitle>
                ) : (
                  textNodes
                )}
              </p>
              {previewLinks.length > 0 ? (
                <div className={styles.linkPreviewList}>
                  {previewLinks.map((href) => (
                    <LinkPreviewCard key={href} href={href} />
                  ))}
                </div>
              ) : null}
            </>
          );
        }

        return (
          <>
            {showCompactSender ? (
              <p className={styles.senderCompact}>
                <SenderName name={senderName} activity={activityLabel} as="span" />
              </p>
            ) : null}
            {verseShare.payload.bookId ? (
              <Link
                href={`/bible/${verseShare.payload.bookId}?chapter=${verseShare.payload.chapter}&verse=${verseShare.payload.verses[0]}`}
                className={styles.verseShareCard}
              >
                {canShowSenderName && !showCompactSender ? (
                  <p className={styles.verseShareAuthor}>
                    <SenderName name={senderName} activity={activityLabel} as="span" />{" "}
                    поделился стихом
                  </p>
                ) : null}
                <p className={styles.verseShareReference}>
                  {buildVerseReference(verseShare.payload)}
                </p>
                <ScriptureText
                  html={verseShare.payload.text}
                  className={styles.verseShareText}
                />
              </Link>
            ) : (
              <div className={styles.verseShareCard}>
                {canShowSenderName && !showCompactSender ? (
                  <p className={styles.verseShareAuthor}>
                    <SenderName name={senderName} activity={activityLabel} as="span" />{" "}
                    поделился стихом
                  </p>
                ) : null}
                <p className={styles.verseShareReference}>
                  {buildVerseReference(verseShare.payload)}
                </p>
                <ScriptureText
                  html={verseShare.payload.text}
                  className={styles.verseShareText}
                />
              </div>
            )}
          </>
        );
      })()}

      <div className={styles.metaRow}>
        <div className={styles.metaRowTrailing}>
          <span className={styles.date}>
            {formattedDate}
            {message.isEdited ? ` · ${tShared("edited")}` : ""}
          </span>
        </div>
      </div>

      {message.deliveryStatus === "failed" ? (
        <div className={styles.unsentRow} role="alert">
          <span className={styles.unsentText}>{tChat("messageNotSent")}</span>
          <button
            type="button"
            className={styles.unsentRetry}
            onClick={() => onRetryUnsent?.(message)}
          >
            <RotateCw size={14} aria-hidden /> {tChat("uploadRetry")}
          </button>
          <button
            type="button"
            className={styles.unsentDismiss}
            onClick={() => onDismissUnsent?.(message)}
            aria-label={tChat("uploadDismiss")}
            title={tChat("uploadDismiss")}
          >
            <X size={14} aria-hidden />
          </button>
        </div>
      ) : null}

      {onToggleReaction || (message.reactions?.length ?? 0) > 0 ? (
        <ReactionPills
          reactions={message.reactions ?? []}
          currentUserId={currentUserId}
          resolveUser={(userId) => ({
            avatarSrc: resolveReactionAvatarUrl?.(userId),
            label: resolveReactionUserLabel?.(userId) ?? "",
          })}
          onToggle={(emoji) => onToggleReaction?.(message, emoji)}
          align={isOwnMessage ? "start" : "end"}
        />
      ) : null}

      {isOwnMessage && showReadReceipt ? (
        <div
          className={`${styles.readReceiptRow} ${onOpenReaders ? styles.readReceiptButton : ""}`}
          aria-label={readReceiptLabel}
          {...(onOpenReaders
            ? {
                role: "button",
                tabIndex: 0,
                "data-bubble-control": true,
                onClick: (event: React.MouseEvent) => {
                  event.stopPropagation();
                  onOpenReaders(message);
                },
                onKeyDown: (event: React.KeyboardEvent) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpenReaders(message);
                  }
                },
              }
            : {})}
        >
          {readReceiptUsers.length > 0 ? (
            <>
              <span className={styles.readReceiptAvatarStack}>
                {readReceiptUsers.slice(0, 3).map((reader) => (
                  <AvatarWithFallback
                    key={reader.id}
                    src={reader.avatarSrc}
                    initials={getInitials(reader.label ?? "U")}
                    colorSeed={reader.id}
                    width={12}
                    height={12}
                    imageClassName={styles.readReceiptAvatarImg}
                    fallbackClassName={styles.readReceiptAvatarFallback}
                    fallbackTag="span"
                    fallbackTint="onError"
                  />
                ))}
              </span>
              <span className={styles.readReceiptText}>
                {readReceiptUsers.length === 1
                  ? readReceiptLabel
                  : String(readReceiptUsers.length)}
              </span>
            </>
          ) : (
            <>
              <AvatarWithFallback
                src={readReceiptAvatarSrc}
                initials="•"
                colorSeed={message.id}
                width={12}
                height={12}
                imageClassName={styles.readReceiptAvatarImg}
                fallbackClassName={styles.readReceiptAvatarFallback}
                fallbackTag="span"
                fallbackTint="onError"
              />
              <span className={styles.readReceiptText}>{readReceiptLabel}</span>
            </>
          )}
        </div>
      ) : null}
    </>
  );

  const menu = menuRect ? (
    <MessageActionMenu
      anchorRect={menuRect}
      reactions={CHAT_REACTIONS}
      extendedReactions
      myReactions={myReactions}
      onReact={(emoji) => onToggleReaction?.(message, emoji)}
      onReply={onReply ? () => onReply(message) : undefined}
      copyText={copyText || undefined}
      onShare={handleShareBook}
      shareMode={canShareFiles() ? "share" : "download"}
      onEdit={canEditThisMessage ? handleEditClick : undefined}
      onTogglePin={
        onTogglePin && !message.deliveryStatus ? () => onTogglePin(message, !isPinned) : undefined
      }
      isPinned={isPinned}
      onDelete={canDeleteThisMessage ? handleDeleteClick : undefined}
      onReport={reportable && !isOwnMessage && !message.deliveryStatus ? () => reportMessage(message.id) : undefined}
      onClose={closeMenu}
    />
  ) : null;

  if (isOwnMessage) {
    return (
      <>
        <article className={bubbleClassName} {...interactiveBubbleProps}>
          {bubbleBody}
        </article>
        {menu}
      </>
    );
  }

  if (showAvatar) {
    return (
      <article className={styles.row}>
        <button
          type="button"
          className={styles.avatarBtn}
          onClick={handleAvatarClick}
          aria-label={`Написать ${message.handle ? `@${message.handle}` : message.username}`}
        >
          <AvatarWithFallback
            src={avatarSrc}
            initials={getInitials(message.username)}
            colorSeed={message.senderId ?? message.username ?? "?"}
            width={36}
            height={36}
            imageClassName={styles.avatarImg}
            fallbackClassName={styles.avatarFallback}
            fallbackTag="span"
            fallbackTint="onError"
          />
        </button>
        <div className={bubbleClassName} {...interactiveBubbleProps}>
          {bubbleBody}
        </div>
        {menu}
      </article>
    );
  }

  return (
    <>
      <article className={bubbleClassName} {...interactiveBubbleProps}>
        {bubbleBody}
      </article>
      {menu}
    </>
  );
}

export default memo(MessageBubble);
