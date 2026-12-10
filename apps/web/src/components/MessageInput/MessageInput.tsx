"use client";

import { ATTACHMENT_ACCEPT } from "@/lib/chatMedia";
import { useTranslations } from "next-intl";
import { useTabBarOverlayOptional } from "@/contexts/TabBarOverlayContext";
import {
  chatComposerTabLayoutMediaQuery,
  useMediaQuery,
} from "@/hooks/useMediaQuery";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent,
} from "react";
import { chatMessagePreview } from "@/lib/chatMessagePreview";
import ReplyBanner from "@/components/ChatShared/ReplyBanner";
import { replyPreviewText } from "@/components/ChatShared/replyPreview";
import { stripLegacyReplyPrefix } from "@/lib/legacyReplyPrefix";
import styles from "@/components/MessageInput/MessageInput.module.scss";
import Image from "next/image";
import type { Message } from "@/types/message";
import VoiceRecordingBar from "@/components/VoiceInput/VoiceInput";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import StickerPicker, {
  type StickerItem,
} from "@/components/StickerPicker/StickerPicker";
import SheepRecordButton from "@/components/SheepRecordButton/SheepRecordButton";

type ComposerMode = "text" | "voice";

type MessageInputProps = {
  onSend: (text: string, replyToMessage?: Message | null) => Promise<boolean>;
  onSaveEdit?: (messageId: string, text: string) => Promise<boolean>;
  editingMessage?: Message | null;
  replyToMessage?: Message | null;
  onCancelReply?: () => void;
  onCancelEdit?: () => void;
  disabled?: boolean;
  placeholder?: string;
  /** Сигнал для індикатора «друкує» (debounce всередині). */
  onTypingActivity?: (isActivelyTyping: boolean) => void;
  /**
   * Голосові повідомлення: при порожньому полі праворуч показується мікрофон (як у Telegram).
   * Після успішного надсилання повертайте true.
   */
  onSendVoice?: (blob: Blob) => void | Promise<boolean>;
  /** Зображення в чат (кнопка скріпки ліворуч). */
  onSendImage?: (file: File) => void | Promise<boolean>;
  onSelectFiles?: (files: File[]) => void | Promise<void>;
  onSendSticker?: (
    sticker: StickerItem,
    replyToMessage?: Message | null,
  ) => void | Promise<boolean>;
  onVoiceRecordingActivity?: (active: boolean) => void;
  onStartVideoRecording?: () => void | Promise<void>;
  onStopVideoRecording?: () => void | Promise<void>;
  isVideoRecording?: boolean;
  /** Зимний вид личного чата: скрепка отдельной круглой кнопкой, в поле «стикеры, микрофон» (порядок меняется только визуально-структурно, логика та же). */
  winter?: boolean;
};

const MAX_MESSAGE_LENGTH = 2000;
const MAX_TEXTAREA_HEIGHT = 140;
/** Свайп уліво далі цього порога — відпускання скасовує запис. */
const VOICE_CANCEL_THRESHOLD_PX = 90;
/** Свайп угору далі цього порога — запис фіксується, тримати кнопку більше не треба. */
const VOICE_LOCK_THRESHOLD_PX = 70;

/**
 * Страховка після відправки: зазвичай фокус і так лишається в полі (кнопка не забирає його
 * на pointerdown), але якщо браузер усе ж зняв фокус — повертаємо без прокрутки сторінки.
 */
function focusComposerTextarea(textarea: HTMLTextAreaElement | null) {
  if (!textarea || document.activeElement === textarea) return;
  textarea.focus({ preventScroll: true });
  window.setTimeout(() => {
    if (document.activeElement !== textarea)
      textarea.focus({ preventScroll: true });
  }, 0);
}

function handleSendPointerDown(event: PointerEvent<HTMLButtonElement>) {
  event.preventDefault();
}

export default function MessageInput({
  onSend,
  onSaveEdit,
  editingMessage,
  replyToMessage,
  onCancelReply,
  onCancelEdit,
  disabled = false,
  placeholder,
  onTypingActivity,
  onSendVoice,
  onSendImage,
  onSelectFiles,
  onSendSticker,
  onVoiceRecordingActivity,
  onStartVideoRecording,
  onStopVideoRecording,
  isVideoRecording = false,
  winter = false,
}: MessageInputProps) {
  const t = useTranslations("chat");
  const tShared = useTranslations("chatShared");
  const tabBarOverlay = useTabBarOverlayOptional();
  const tabBarOverlayRef = useRef(tabBarOverlay);
  tabBarOverlayRef.current = tabBarOverlay;
  const [value, setValue] = useState("");
  const [isSending, setIsSending] = useState(false);
  const isSendingRef = useRef(false);
  const [mode, setMode] = useState<ComposerMode>("text");
  const [recordMode, setRecordMode] = useState<"voice" | "sheep">("voice");
  /** Запис зафіксовано свайпом угору: кнопку можна відпустити. */
  const [isVoiceLocked, setIsVoiceLocked] = useState(false);
  /** Палець відведено вліво за поріг — відпускання скасує запис. */
  const [isVoiceCancelArmed, setIsVoiceCancelArmed] = useState(false);
  const [voiceCancelProgress, setVoiceCancelProgress] = useState(0);
  const isVoiceCancelArmedRef = useRef(false);
  const isVoiceLockedRef = useRef(false);
  /** Кнопку ще тримають. Запит дозволу на мікрофон асинхронний — палець може встигнути піднятись. */
  const isVoiceHoldActiveRef = useRef(false);
  const [isStickerPickerOpen, setIsStickerPickerOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const stickerDockRef = useRef<HTMLDivElement | null>(null);
  const typingSentRef = useRef(false);
  const onTypingActivityRef = useRef(onTypingActivity);
  onTypingActivityRef.current = onTypingActivity;
  const hasText = value.trim().length > 0;
  const narrowViewport = useMediaQuery(chatComposerTabLayoutMediaQuery());
  const sendOnEnter = !narrowViewport;
  const voiceEnabled = Boolean(onSendVoice);
  const sheepVideoEnabled = Boolean(
    onStartVideoRecording && onStopVideoRecording,
  );
  const imageEnabled = Boolean(onSendImage);
  const filesEnabled = Boolean(onSelectFiles);
  const stickerEnabled = Boolean(onSendSticker);
  const composerPlaceholder = placeholder ?? t("composerDefaultPlaceholder");

  const onSendVoiceRef = useRef(onSendVoice);
  onSendVoiceRef.current = onSendVoice;
  const onVoiceRecordingActivityRef = useRef(onVoiceRecordingActivity);
  onVoiceRecordingActivityRef.current = onVoiceRecordingActivity;

  const resetVoiceGestureState = () => {
    isVoiceCancelArmedRef.current = false;
    isVoiceLockedRef.current = false;
    isVoiceHoldActiveRef.current = false;
    setIsVoiceCancelArmed(false);
    setIsVoiceLocked(false);
    setVoiceCancelProgress(0);
  };

  const deliverVoiceBlob = async (blob: Blob | null) => {
    resetVoiceGestureState();
    onVoiceRecordingActivityRef.current?.(false);
    if (!blob || !onSendVoiceRef.current) {
      return;
    }
    try {
      await Promise.resolve(onSendVoiceRef.current(blob));
    } catch {
      // помилку показує сам чат
    }
  };

  const voiceRecorder = useVoiceRecorder({
    onAutoStop: (blob) => {
      void deliverVoiceBlob(blob);
    },
  });

  const isVoiceRecordingActive = voiceRecorder.isRecording;

  useEffect(() => {
    return () => {
      if (typingSentRef.current) {
        typingSentRef.current = false;
        onTypingActivityRef.current?.(false);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      tabBarOverlayRef.current?.setChatComposerFocused(false);
    };
  }, []);

  useEffect(() => {
    if (disabled) {
      setMode("text");
      setIsStickerPickerOpen(false);
    }
  }, [disabled]);

  useEffect(() => {
    if (!voiceEnabled) {
      setMode("text");
    }
  }, [voiceEnabled]);

  useEffect(() => {
    if (mode === "voice") {
      setIsStickerPickerOpen(false);
    }
  }, [mode]);

  // Запис перервали ззовні (вимкнули чат, забрали дозвіл) — повертаємо звичайне поле.
  useEffect(() => {
    if (!isVoiceRecordingActive && mode === "voice") {
      setMode("text");
      resetVoiceGestureState();
    }
  }, [isVoiceRecordingActive, mode]);

  // Підставляємо текст у поле лише при вході в редагування. Інакше "messageEdited" з сервера
  // (оновлює editingMessage вже після збереження) повторно заливав би старий текст у поле.
  const syncedEditIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!editingMessage) {
      syncedEditIdRef.current = null;
      return;
    }
    if (syncedEditIdRef.current === editingMessage.id) {
      return;
    }
    syncedEditIdRef.current = editingMessage.id;
    setMode("text");
    setIsStickerPickerOpen(false);
    // У полі редагування — лише текст: старий префікс [[reply:…]] сюди не потрапляє.
    setValue(stripLegacyReplyPrefix(editingMessage.content));
    requestAnimationFrame(() => {
      textareaRef.current?.focus({ preventScroll: true });
    });
  }, [editingMessage]);

  useEffect(() => {
    if (!isStickerPickerOpen) {
      return;
    }

    const handlePointerDownOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (stickerDockRef.current?.contains(target)) {
        return;
      }
      setIsStickerPickerOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDownOutside);
    document.addEventListener("touchstart", handlePointerDownOutside);
    return () => {
      document.removeEventListener("mousedown", handlePointerDownOutside);
      document.removeEventListener("touchstart", handlePointerDownOutside);
    };
  }, [isStickerPickerOpen]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea || mode !== "text") return;

    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
  }, [value, mode]);

  useEffect(() => {
    if (!onTypingActivity || disabled || mode !== "text" || isSending) {
      return;
    }

    if (!value.trim()) {
      if (typingSentRef.current) {
        typingSentRef.current = false;
        onTypingActivity(false);
      }
      return;
    }

    if (!typingSentRef.current) {
      typingSentRef.current = true;
      onTypingActivity(true);
    }

    const idleTimer = window.setTimeout(() => {
      typingSentRef.current = false;
      onTypingActivity(false);
    }, 2200);

    return () => window.clearTimeout(idleTimer);
  }, [value, onTypingActivity, disabled, mode, isSending]);

  const submit = async () => {
    const text = value.trim();
    if (!text || disabled) return;
    if (isSendingRef.current) return;

    isSendingRef.current = true;
    setIsSending(true);
    try {
      const isSent = editingMessage
        ? await onSaveEdit?.(editingMessage.id, text)
        : await onSend(text, replyToMessage);
      if (isSent) {
        setValue("");
        if (editingMessage) {
          onCancelEdit?.();
        } else {
          onCancelReply?.();
        }
        if (mode === "text") {
          focusComposerTextarea(textareaRef.current);
        }
      }
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  };

  /** Затиснули кнопку: одразу починаємо запис (голос) або відео-кружок. */
  const handleRecordHoldStart = async () => {
    if (disabled) return;

    if (recordMode !== "voice") {
      await Promise.resolve(onStartVideoRecording?.());
      return;
    }
    if (!voiceEnabled) return;

    resetVoiceGestureState();
    isVoiceHoldActiveRef.current = true;
    const started = await voiceRecorder.start();
    if (!started) {
      isVoiceHoldActiveRef.current = false;
      return;
    }

    // Встигли відпустити, поки чекали дозволу — такий «запис» ні про що, кидаємо його.
    if (!isVoiceHoldActiveRef.current) {
      voiceRecorder.cancel();
      return;
    }

    setMode("voice");
    onVoiceRecordingActivityRef.current?.(true);
  };

  /** Свайп: уліво — скасувати, угору — зафіксувати запис без утримання. */
  const handleRecordHoldMove = ({ dx, dy }: { dx: number; dy: number }) => {
    if (recordMode !== "voice" || !voiceRecorder.isRecording) return;
    if (isVoiceLockedRef.current) return;

    if (-dy >= VOICE_LOCK_THRESHOLD_PX && -dx < VOICE_CANCEL_THRESHOLD_PX) {
      isVoiceLockedRef.current = true;
      isVoiceHoldActiveRef.current = false;
      setIsVoiceLocked(true);
      setIsVoiceCancelArmed(false);
      isVoiceCancelArmedRef.current = false;
      setVoiceCancelProgress(0);
      return;
    }

    const leftShift = Math.max(0, -dx);
    setVoiceCancelProgress(Math.min(1, leftShift / VOICE_CANCEL_THRESHOLD_PX));
    const armed = leftShift >= VOICE_CANCEL_THRESHOLD_PX;
    if (armed !== isVoiceCancelArmedRef.current) {
      isVoiceCancelArmedRef.current = armed;
      setIsVoiceCancelArmed(armed);
    }
  };

  /** Відпустили кнопку: надсилаємо, якщо жест не скасував і не зафіксував запис. */
  const handleRecordHoldEnd = async () => {
    isVoiceHoldActiveRef.current = false;

    if (recordMode !== "voice") {
      if (!disabled) {
        await Promise.resolve(onStopVideoRecording?.());
      }
      return;
    }

    if (!voiceRecorder.isRecording) {
      resetVoiceGestureState();
      return;
    }

    // Зафіксований запис живе далі — його завершать кнопками в панелі.
    if (isVoiceLockedRef.current) {
      return;
    }

    if (isVoiceCancelArmedRef.current) {
      voiceRecorder.cancel();
      resetVoiceGestureState();
      onVoiceRecordingActivityRef.current?.(false);
      setMode("text");
      return;
    }

    const blob = await voiceRecorder.stop();
    await deliverVoiceBlob(blob);
    setMode("text");
  };

  const handleLockedVoiceSend = async () => {
    const blob = await voiceRecorder.stop();
    await deliverVoiceBlob(blob);
    setMode("text");
  };

  const handleLockedVoiceCancel = () => {
    voiceRecorder.cancel();
    resetVoiceGestureState();
    onVoiceRecordingActivityRef.current?.(false);
    setMode("text");
  };

  const handleImageFileChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFiles = event.target.files
      ? Array.from(event.target.files)
      : [];
    event.target.value = "";
    await handleSelectedFiles(selectedFiles);
  };

  /** Общий путь для кнопки-скрепки и drag-and-drop: файлы сразу уходят туда же, куда и при выборе через скрепку. */
  const handleSelectedFiles = async (selectedFiles: File[]) => {
    if (!selectedFiles.length || disabled) return;

    if (onSelectFiles) {
      try {
        await Promise.resolve(onSelectFiles(selectedFiles));
      } catch {
        // onSelectFiles показує помилку зовні
      }
      return;
    }

    const firstImageFile = selectedFiles.find((file) =>
      file.type.startsWith("image/"),
    );
    if (!firstImageFile || !onSendImage) {
      window.alert(t("pickImageFile"));
      return;
    }
    try {
      await Promise.resolve(onSendImage(firstImageFile));
    } catch {
      // onSendImage показує помилку зовні
    }
  };

  const handleSelectedFilesRef = useRef(handleSelectedFiles);
  handleSelectedFilesRef.current = handleSelectedFiles;
  const dropEnabled = (imageEnabled || filesEnabled) && !disabled;
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  // Перетаскивание файлов с компьютера в окно чата: подсветка поверх экрана и отправка при отпускании.
  useEffect(() => {
    if (!dropEnabled) return;
    let depth = 0;
    const hasFiles = (event: DragEvent) =>
      Boolean(event.dataTransfer?.types?.includes("Files"));
    const onDragEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth += 1;
      setIsDraggingFiles(true);
    };
    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    };
    const onDragLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setIsDraggingFiles(false);
    };
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setIsDraggingFiles(false);
      void handleSelectedFilesRef.current(
        Array.from(event.dataTransfer?.files ?? []),
      );
    };
    document.addEventListener("dragenter", onDragEnter);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("dragleave", onDragLeave);
    document.addEventListener("drop", onDrop);
    return () => {
      document.removeEventListener("dragenter", onDragEnter);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("dragleave", onDragLeave);
      document.removeEventListener("drop", onDrop);
      setIsDraggingFiles(false);
    };
  }, [dropEnabled]);

  const handleStickerSelect = async (sticker: StickerItem) => {
    if (!onSendSticker || disabled) return;
    try {
      const result = await Promise.resolve(
        onSendSticker(sticker, replyToMessage),
      );
      if (result !== false) {
        setIsStickerPickerOpen(false);
        if (replyToMessage) onCancelReply?.();
      }
    } catch {
      // помилку показуємо зовні
    }
  };

  const replyText = replyToMessage
    ? replyPreviewText(tShared, {
        content: replyToMessage.content,
        type: replyToMessage.type,
        fileUrl: replyToMessage.fileUrl,
      })
    : "";

  const messageRowClass =
    mode === "voice" && voiceEnabled
      ? `${styles.message} ${styles.messageVoice}`
      : styles.message;

  const hiddenFileInput = (
    <input
      ref={imageFileInputRef}
      type="file"
      accept={ATTACHMENT_ACCEPT}
      multiple
      className={styles.visuallyHidden}
      tabIndex={-1}
      aria-hidden
      onChange={(event) => void handleImageFileChange(event)}
    />
  );
  const clipButton = (
    <button
      type="button"
      className={winter ? styles.winterRound : styles.iconButton}
      aria-label={t("attachFileAria")}
      title={
        filesEnabled || imageEnabled
          ? t("attachFileTitle")
          : t("attachSoonTitle")
      }
      disabled={
        disabled || mode === "voice" || (!imageEnabled && !filesEnabled)
      }
      onClick={() => imageFileInputRef.current?.click()}
    >
      <Image
        src="/icon-attachment.svg"
        alt=""
        width={20}
        height={20}
        className={styles.iconGraphic}
      />
    </button>
  );
  const composerField = (
    <>
      {isVoiceRecordingActive ? (
        <VoiceRecordingBar
          stream={voiceRecorder.stream}
          seconds={voiceRecorder.seconds}
          isLocked={isVoiceLocked}
          isCancelArmed={isVoiceCancelArmed}
          cancelProgress={voiceCancelProgress}
          onCancel={handleLockedVoiceCancel}
          onSend={() => void handleLockedVoiceSend()}
        />
      ) : (
        <textarea
          ref={textareaRef}
          data-chat-composer
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onFocus={() => tabBarOverlayRef.current?.setChatComposerFocused(true)}
          onBlur={() => tabBarOverlayRef.current?.setChatComposerFocused(false)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") {
              return;
            }
            if (sendOnEnter) {
              if (event.shiftKey) {
                return;
              }
              event.preventDefault();
              void submit();
              return;
            }
            if (event.metaKey || event.ctrlKey) {
              event.preventDefault();
              void submit();
            }
          }}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={composerPlaceholder}
          className={styles.input}
          aria-label={t("composerMessageAria")}
          // Не readOnly під час відправки: на iOS зміна readOnly у фокусованого поля закриває
          // клавіатуру. Повторну відправку й так блокує isSendingRef у submit().
          readOnly={disabled}
        />
      )}
    </>
  );
  const trailingButton = (
    <>
      {hasText && !isVoiceRecordingActive ? (
        <button
          type="button"
          className={`${winter ? styles.winterRound : styles.iconButton}${isSending ? ` ${styles.iconButtonSending}` : ""}`}
          aria-label={t("sendMessageAria")}
          aria-busy={isSending || undefined}
          onPointerDown={handleSendPointerDown}
          onClick={() => void submit()}
          disabled={disabled}
        >
          <Image
            src="/icon-send.svg"
            className={styles.iconGraphic}
            alt=""
            width={20}
            height={20}
          />
        </button>
      ) : voiceEnabled ? (
        sheepVideoEnabled ? (
          <SheepRecordButton
            winter={winter}
            mode={recordMode}
            disabled={disabled}
            isRecording={isVideoRecording || voiceRecorder.isRecording}
            isLocked={isVoiceLocked}
            onToggleMode={() => {
              setRecordMode((prev) => (prev === "voice" ? "sheep" : "voice"));
            }}
            onHoldStart={() => void handleRecordHoldStart()}
            onHoldMove={handleRecordHoldMove}
            onHoldEnd={() => void handleRecordHoldEnd()}
          />
        ) : (
          <SheepRecordButton
            winter={winter}
            mode="voice"
            disabled={disabled}
            isRecording={voiceRecorder.isRecording}
            isLocked={isVoiceLocked}
            onToggleMode={() => undefined}
            onHoldStart={() => void handleRecordHoldStart()}
            onHoldMove={handleRecordHoldMove}
            onHoldEnd={() => void handleRecordHoldEnd()}
          />
        )
      ) : (
        <button
          type="button"
          className={`${winter ? styles.winterRound : styles.iconButton}${isSending ? ` ${styles.iconButtonSending}` : ""}`}
          aria-label={t("sendMessageAria")}
          aria-busy={isSending || undefined}
          onPointerDown={handleSendPointerDown}
          onClick={() => void submit()}
          disabled={disabled || !hasText}
        >
          <Image
            src="/icon-send.svg"
            className={styles.iconGraphic}
            alt=""
            width={20}
            height={20}
          />
        </button>
      )}
    </>
  );
  const stickerDockEl = (
    <>
      {stickerEnabled ? (
        <div className={styles.stickerDock} ref={stickerDockRef}>
          <button
            type="button"
            className={winter ? styles.winterRound : styles.iconButton}
            data-onboard="chat-sticker"
            aria-label={t("openStickersAria")}
            title={t("stickersTitle")}
            onClick={() => setIsStickerPickerOpen((prev) => !prev)}
            disabled={disabled || mode === "voice"}
          >
            <Image
              src="/stickers/icon-stick.png"
              alt=""
              width={24}
              height={24}
              className={styles.stickerIconGraphic}
            />
          </button>
          {isStickerPickerOpen ? (
            <div className={styles.stickerPickerWrap}>
              <StickerPicker
                onSelect={(sticker) => void handleStickerSelect(sticker)}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );

  return (
    <div className={styles.messageComposer}>
      {editingMessage ? (
        <div className={styles.replyingTo}>
          <div className={styles.replyingToMeta}>
            <span className={styles.replyingToLabel}>
              {t("editingMessageBanner")}
            </span>
            <span className={styles.replyingToText}>
              {chatMessagePreview(
                {
                  content: editingMessage.content,
                  type: editingMessage.type,
                  fileUrl: editingMessage.fileUrl,
                },
                tShared,
              )}
            </span>
          </div>
          <button
            type="button"
            className={styles.replyingToClose}
            aria-label={t("cancelEditAria")}
            onClick={onCancelEdit}
          >
            ×
          </button>
        </div>
      ) : null}
      {replyToMessage && onCancelReply ? (
        <ReplyBanner
          username={replyToMessage.username}
          text={replyText}
          onCancel={onCancelReply}
        />
      ) : null}

      {voiceRecorder.error ? (
        <div className={styles.voiceError} role="alert">
          <span>
            {voiceRecorder.error === "permission"
              ? t("voicePermissionDenied")
              : voiceRecorder.error === "unsupported"
                ? t("voiceUnsupported")
                : t("voiceRecordFailed")}
          </span>
          <button
            type="button"
            className={styles.voiceErrorClose}
            onClick={voiceRecorder.clearError}
            aria-label={t("close")}
          >
            ×
          </button>
        </div>
      ) : null}

      {isDraggingFiles ? (
        <div className={styles.dropOverlay} aria-hidden>
          <span className={styles.dropOverlayLabel}>{t("dropFilesHere")}</span>
        </div>
      ) : null}

      {winter ? (
        <div className={`${styles.composerRow} ${styles.composerRowWinter}`}>
          {hiddenFileInput}
          {clipButton}
          <div className={`${messageRowClass} ${styles.messageWinter}`}>
            {composerField}
            {stickerDockEl}
            {trailingButton}
          </div>
        </div>
      ) : (
        <div className={styles.composerRow}>
          <div className={messageRowClass}>
            {hiddenFileInput}
            {clipButton}
            {composerField}
            {trailingButton}
          </div>
          {stickerDockEl}
        </div>
      )}
    </div>
  );
}
