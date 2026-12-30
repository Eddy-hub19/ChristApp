"use client";

import { trackFeature } from "@/lib/features";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { fetchMemorizeOverview, memorizeQueryKey } from "@/lib/memorize/api";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { Brain, ChevronRight, Dices, Gamepad2, ListChecks, Settings, Users } from "lucide-react";
import {
  BG_BLUR_MAX,
  DESIGN_BACKGROUNDS,
  getBgBlur,
  getDesignBackground,
  setBgBlur,
  setDesignBackground,
  type DesignBackgroundId,
} from "@/lib/designBackground";
import Verse from "@/components/Verse/Verse";
import styles from "./BibleReader.module.scss";
import Image from "next/image";
import { useAutoHideOnScroll } from "@/hooks/useAutoHideOnScroll";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ensureUsers } from "@/lib/queries/usersQueries";
import { getDirectTargetUserId } from "@/lib/chatRooms";
import type { QueryClient } from "@tanstack/react-query";
import {
  bibleBooksQueryKey,
  bibleChapterTextQueryKey,
  bibleStaticQueryOptions,
  bibleTranslationsQueryKey,
  fetchBibleBooksForQuery,
  fetchBibleChapterTextForQuery,
  fetchBibleTranslationsForQuery,
  type BibleTranslationItem,
} from "@/lib/queries/bibleQueries";
import { pickTranslationShortName } from "@/lib/bibleTranslationForLang";
import {
  defaultTranslationForLang,
  filterAllowedTranslations,
  readSavedTranslation,
  resolveTranslationForLang,
  saveTranslation,
} from "@/lib/bibleTranslations";
import { useFullscreenMode } from "@/contexts/TabBarOverlayContext";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Link } from "@/i18n/navigation";
import BibleSearchTab from "@/components/BibleSearch/BibleSearchTab";
import BibleReadingSkeleton from "@/components/BibleReadingSkeleton/BibleReadingSkeleton";
import { useAuth } from "@/hooks/useAuth";
import { usePresenceSocket } from "@/components/PresenceSocket/PresenceSocket";
import {
  createShareTargetsFromRooms,
  type RoomSocketItem,
  type ShareTarget,
} from "@/lib/chatRooms";
import {
  clearVerseSelectionClipboard,
  getSelectedVersesClipboardText,
} from "@/components/Verse/Verse";
import { serializeVerseSharePayload } from "@/lib/verseShareMessage";
import ShareButton from "@/components/ShareButton/ShareButton";
import { sharePaths } from "@/lib/share/links";
import {
  VERSE_HIGHLIGHT_STORAGE_KEY,
  isValidHighlightHex,
} from "@/lib/verseHighlightStorage";
import {
  BIBLE_LAST_READ_STORAGE_KEY,
  BIBLE_READING_PROGRESS_CHANGED_EVENT,
  chapterProgressKey,
  getReadChapterKeySet,
  markBibleChapterCompleted,
  syncBibleProgressToServer,
} from "@/lib/bibleReadingProgress";
import {
  BIBLE_FONT_MAX,
  BIBLE_FONT_MIN,
  BIBLE_LINE_HEIGHTS,
  DEFAULT_BIBLE_READER_SETTINGS,
  readBibleReaderSettings,
  saveBibleReaderSettings,
  type BibleReaderSettings,
} from "@/lib/bibleReaderSettings";
import { track } from "@/lib/analytics";
import {
  foldText,
  getBookInfo,
  isOldTestamentBook,
  resolveBookId,
} from "@/lib/bibleBooks";
import VerseCommentarySheet from "./VerseCommentarySheet";
import { commentaryChapterQueryOptions } from "@/lib/queries/commentaryQueries";
import { scripturePlainText } from "@/lib/sanitizeScriptureHtml";
import {
  deleteSavedVerse,
  saveVerse,
  setVerseHighlights,
  updateSavedVerseNote,
  type SavedVerseRow,
  type VerseHighlightRow,
  trackBibleRead,
} from "@/lib/versesApi";
import {
  fetchSavedVersesForQuery,
  fetchVerseHighlightsForQuery,
  savedVersesQueryKey,
  verseHighlightsQueryKey,
} from "@/lib/queries/versesQueries";

const BibleQuiz = dynamic(() => import("@/components/BibleQuiz/BibleQuiz"), { ssr: false });

type VerseType = {
  pk: number;
  verse: number;
  text: string;
};

type BookType = {
  id: string;
  name: string;
  chapters: number;
};

type ModalStep =
  | "testament"
  | "books"
  | "chapters"
  | "search"
  | "translation"
  | "saved"
  | "study"
  | "games"
  | "random"
  | "memorize";

/** Раздел «Заучивание» грузится только при открытии вкладки: основной чанк Библии не растёт. */
const ShareToChatModal = dynamic(() => import("@/components/Verse/ShareToChatModal"), { ssr: false });
const BibleGames = dynamic(() => import("./BibleGames"), { ssr: false });
const BibleRandomizer = dynamic(() => import("@/components/BibleRandomizer/BibleRandomizer"), { ssr: false });
const MemorizeSection = dynamic(() => import("@/components/Memorize/MemorizeSection"), { ssr: false });

const SHOW_VERSE_ACTIONS = true;
const SESSION_HIGHLIGHTS_KEY = "bible-reader-highlights";

function resolveLastReadBookAndChapter(
  books: BookType[],
): { book: BookType; chapter: number } | null {
  if (!books.length) return null;

  let bookToLoad = books[0];
  let chapterToLoad = 1;

  try {
    const raw = window.localStorage.getItem(BIBLE_LAST_READ_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        bookId?: string;
        chapter?: number;
      };
      const found = books.find((b) => b.id === parsed.bookId);
      if (found) bookToLoad = found;
      if (parsed.chapter) chapterToLoad = parsed.chapter;
    }
  } catch {
    // ігноруємо
  }

  const maxChapter = bookToLoad.chapters;
  if (chapterToLoad < 1 || chapterToLoad > maxChapter) chapterToLoad = 1;

  return { book: bookToLoad, chapter: chapterToLoad };
}

/** Книги з кешу RQ без очікування useQuery (важливо при remount після виходу з вкладки). */
function getCachedBooks(
  queryClient: QueryClient,
  translation: string,
): BookType[] {
  return (
    queryClient.getQueryData<BookType[]>(bibleBooksQueryKey(translation)) ?? []
  );
}

type BibleReaderProps = {
  initialBookId?: string;
  initialChapterId?: number;
  initialVerseId?: number;
  /** Перевод из присланной ссылки: действует, пока не выбран другой, и не заменяет сохранённый выбор. */
  initialTranslation?: string;
};

export default function BibleReader({
  initialBookId,
  initialChapterId,
  initialVerseId,
  initialTranslation,
}: BibleReaderProps = {}) {
  const tChat = useTranslations("chat");
  const tSearch = useTranslations("bibleSection");
  const tBg = useTranslations("designBackground");
  const lang = useLocale();
  const { user, users } = useAuth();
  const { socket } = usePresenceSocket();
  const queryClient = useQueryClient();
  /** Після layout: вмикаємо запити на клієнті без зайвого кадру зі скелетом за наявності кешу. */
  const [isMounted, setIsMounted] = useState(false);

  const [translation, setTranslation] = useState(
    () => initialTranslation ?? defaultTranslationForLang(lang),
  );
  const linkedTranslation = useRef(initialTranslation);

  const [currentBook, setCurrentBook] = useState<BookType | null>(null);
  const [currentChapter, setCurrentChapter] = useState(1);

  const [highlights, setHighlights] = useState<Set<string>>(new Set());
  const [isHighlightsHydrated, setIsHighlightsHydrated] = useState(false);

  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  /** Глава, выпавшая в «Открой Писание»: ссылкой на неё делятся с отдельной карточкой. */
  const [randomPick, setRandomPick] = useState<string | null>(null);
  const tShare = useTranslations("share.button");
  const [activeActionsVerseKey, setActiveActionsVerseKey] = useState<
    string | null
  >(null);
  const [shareTargets, setShareTargets] = useState<ShareTarget[]>([]);
  const [highlightStorageEpoch, setHighlightStorageEpoch] = useState(0);
  const [modalStep, setModalStep] = useState<ModalStep>("testament");
  const [quizOpen, setQuizOpen] = useState(false);
  useEffect(() => {
    if (quizOpen) trackFeature("quiz");
    else if (modalStep === "memorize") trackFeature("memorize");
    else if (modalStep === "random") trackFeature("wheel");
  }, [quizOpen, modalStep]);
  /** На телефоні під час читання нижній навбар прихований (у вікні вибору книги/пошуку він знову видимий). На ПК навбар лишається. Лампочку теми лишаємо. */
  const isMobileLayout = useMediaQuery("(max-width: 767px)");
  useFullscreenMode(isMobileLayout && !isSelectorOpen, { keepThemeToggle: true });
  const [selectedTestament, setSelectedTestament] = useState<"old" | "new">(
    "old",
  );
  /** Книга, выбранная в окне навигации (не меняет читалку, пока не выбрана глава). */
  const [pickerBook, setPickerBook] = useState<BookType | null>(null);
  const [bookFilter, setBookFilter] = useState("");
  const [readKeys, setReadKeys] = useState<Set<string>>(new Set());
  const [settings, setSettings] = useState<BibleReaderSettings>(
    DEFAULT_BIBLE_READER_SETTINGS,
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  /** Фон и размытие меняются прямо в настройках чтения (те же значения, что в «Настройках» приложения). */
  const [bgBlur, setBgBlurState] = useState(0);
  const [bgId, setBgId] = useState<DesignBackgroundId | null>(null);
  useEffect(() => {
    if (!isSettingsOpen) return;
    setBgBlurState(getBgBlur());
    setBgId(getDesignBackground());
  }, [isSettingsOpen]);
  const changeBgBlur = (v: number) => {
    setBgBlurState(v);
    setBgBlur(v);
  };
  const chooseBg = (id: DesignBackgroundId) => {
    setBgId(id);
    setDesignBackground(id);
  };
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSettings(readBibleReaderSettings());
    const sync = () => setReadKeys(getReadChapterKeySet());
    sync();
    window.addEventListener(BIBLE_READING_PROGRESS_CHANGED_EVENT, sync);
    return () =>
      window.removeEventListener(BIBLE_READING_PROGRESS_CHANGED_EVENT, sync);
  }, []);

  const updateSettings = useCallback((patch: Partial<BibleReaderSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveBibleReaderSettings(next);
      return next;
    });
  }, []);

  const touchStartX = useRef(0);
  const versesSectionRef = useRef<HTMLDivElement | null>(null);
  const chapterReadSentinelRef = useRef<HTMLDivElement | null>(null);
  /** Щоб не перезаписувати книгу/главу при кожному новому reference `books` з useQuery. */
  const readerLayoutTranslationRef = useRef<string | null>(null);

  /** Текст толкования, который отправляем в чат кнопкой «Поделиться» в окне толкования. */
  const [commentaryShareText, setCommentaryShareText] = useState<string | null>(null);

  // ===== ЗАВАНТАЖЕННЯ ГЛАВИ =====
  const loadChapter = useCallback((book: BookType, chapter: number) => {
    setCurrentBook(book);
    setCurrentChapter(chapter);
    window.scrollTo({ top: 0, behavior: "smooth" });

    localStorage.setItem(
      BIBLE_LAST_READ_STORAGE_KEY,
      JSON.stringify({ bookId: book.id, chapter, bookName: book.name }),
    );
  }, []);

  // ===== ПІДСВІЧУВАННЯ =====
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(SESSION_HIGHLIGHTS_KEY);
      if (!raw) return setHighlights(new Set());
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return setHighlights(new Set());
      setHighlights(new Set(parsed.filter((x: any) => typeof x === "string")));
    } catch {
      setHighlights(new Set());
    } finally {
      setIsHighlightsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHighlightsHydrated || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        SESSION_HIGHLIGHTS_KEY,
        JSON.stringify(Array.from(highlights)),
      );
    } catch {}
  }, [highlights, isHighlightsHydrated]);

  const { data: translations = [] } = useQuery({
    queryKey: bibleTranslationsQueryKey,
    queryFn: fetchBibleTranslationsForQuery,
    enabled: isMounted,
    ...bibleStaticQueryOptions,
  });

  useEffect(() => {
    if (!translations.length) {
      return;
    }
    const list = translations as BibleTranslationItem[];
    // Збережений вибір діє, лише якщо переклад досі дозволений і є в API; інакше — дефолт мови.
    const linked = linkedTranslation.current;
    const candidate = linked ?? resolveTranslationForLang(readSavedTranslation(lang), lang);
    const next = list.some((t) => t.short_name === candidate)
      ? candidate
      : pickTranslationShortName(list, lang);
    setTranslation(next);
    if (!linked) saveTranslation(lang, next);
  }, [lang, translations]);

  const { data: books = [] } = useQuery({
    queryKey: bibleBooksQueryKey(translation),
    queryFn: () => fetchBibleBooksForQuery(translation),
    enabled: isMounted && Boolean(translation),
    ...bibleStaticQueryOptions,
  });

  /**
   * Клієнт + позиція читання до відмальовування: при поверненні з «Чатів» кеш книг уже в QueryClient,
   * а useQuery з enabled:false ще не віддав би data — без цього щоразу скелетон.
   */
  useEffect(() => {
    track("bible_open");
  }, []);

  useLayoutEffect(() => {
    setIsMounted(true);

    const fromCache = getCachedBooks(queryClient, translation);
    const list = fromCache.length > 0 ? fromCache : books;
    if (!list.length) return;

    const translationChanged =
      readerLayoutTranslationRef.current !== translation;
    readerLayoutTranslationRef.current = translation;

    if (initialBookId) {
      const targetBook = list.find((b) => b.id === initialBookId);
      if (targetBook) {
        setCurrentBook(targetBook);
        setCurrentChapter(initialChapterId ?? 1);
        return;
      }
    }

    const resolved = resolveLastReadBookAndChapter(list);
    if (!resolved) return;

    if (translationChanged) {
      setCurrentBook(resolved.book);
      setCurrentChapter(resolved.chapter);
      return;
    }

    setCurrentBook((prev) => prev ?? resolved.book);
  }, [queryClient, translation, books]);

  // ===== ФІЛЬТР ЗАПОВІТУ =====
  const oldTestamentBooks = useMemo(
    () => books.filter((b) => isOldTestamentBook(b.id)),
    [books],
  );
  const newTestamentBooks = useMemo(
    () => books.filter((b) => !isOldTestamentBook(b.id)),
    [books],
  );
  const testamentBooks =
    selectedTestament === "old" ? oldTestamentBooks : newTestamentBooks;

  // ===== НАВІГАЦІЯ =====
  const isFirstChapter = currentBook
    ? currentChapter === 1 && books[0]?.id === currentBook.id
    : false;
  const isLastChapter = currentBook
    ? currentChapter === currentBook.chapters
    : false;
  const isLastBook = currentBook
    ? books[books.length - 1]?.id === currentBook.id
    : false;

  /** Соседняя глава (для подписей «Дальше · Иоанна 4» и стрелок). */
  const adjacent = useCallback(
    (dir: 1 | -1): { book: BookType; chapter: number } | null => {
      if (!currentBook) return null;
      const next = currentChapter + dir;
      if (next >= 1 && next <= currentBook.chapters) {
        return { book: currentBook, chapter: next };
      }
      const idx = books.findIndex((b) => b.id === currentBook.id);
      const other = books[idx + dir];
      if (!other) return null;
      return { book: other, chapter: dir === 1 ? 1 : other.chapters };
    },
    [currentBook, currentChapter, books],
  );

  // Админ-статистика «самые читаемые книги»: глава считается прочитанной, если её держат открытой хотя бы 6 секунд.
  const readBookId = currentBook?.id;
  useEffect(() => {
    if (!readBookId) return;
    const timer = window.setTimeout(() => trackBibleRead(readBookId, currentChapter), 6000);
    return () => window.clearTimeout(timer);
  }, [readBookId, currentChapter]);

  const goNext = useCallback(() => {
    const t = adjacent(1);
    if (t) loadChapter(t.book, t.chapter);
  }, [adjacent, loadChapter]);

  const goPrev = useCallback(() => {
    const t = adjacent(-1);
    if (t) loadChapter(t.book, t.chapter);
  }, [adjacent, loadChapter]);

  const getHighlightKey = (bookId: string, chapter: number, verse: number) =>
    `${bookId}|${chapter}|${verse}`;

  const handleVerseClick = useCallback(
    (verse: number) => {
      if (!currentBook) return;

      const key = getHighlightKey(currentBook.id, currentChapter, verse);

      setHighlights((prev) => {
        const next = new Set(prev);

        next.has(key) ? next.delete(key) : next.add(key);
        return next;
      });
    },
    [currentBook, currentChapter],
  );

  const requestShareTargets = useCallback(() => {
    if (!socket?.connected) {
      return;
    }
    socket.emit("getMyRooms", { withLastMessageAt: true });
  }, [socket]);

  useEffect(() => {
    if (!socket) {
      setShareTargets([]);
      return;
    }

    const onMyRooms = (payload: { rooms?: RoomSocketItem[] }) => {
      // каталог содержит только первую страницу: собеседников личных чатов добираем по id (повторный myRooms подставит имена)
      ensureUsers(
        queryClient,
        (payload.rooms ?? []).map((room) => getDirectTargetUserId(room.title, user?.id)),
      );
      const mapped = createShareTargetsFromRooms({
        rooms: payload.rooms ?? [],
        currentUserId: user?.id,
        users: users.map((existingUser) => ({
          id: existingUser.id,
          username: existingUser.username,
          nickname: existingUser.nickname,
          avatarUrl: existingUser.avatarUrl,
        })),
        labels: {
          globalChatTitle: tChat("globalChatTitle"),
          shareWithJesusTitle: tChat("shareWithJesusTitle"),
          directChatFallback: tChat("chatFallback"),
        },
      });
      setShareTargets(mapped);
    };

    socket.on("myRooms", onMyRooms);
    return () => {
      socket.off("myRooms", onMyRooms);
    };
  }, [queryClient, socket, tChat, user?.id, users]);

  const handleShareCommentary = useCallback(
    (target: ShareTarget): boolean => {
      if (!socket?.connected || !commentaryShareText) return false;
      socket.emit("sendMessage", { roomId: target.roomId, content: commentaryShareText });
      return true;
    },
    [socket, commentaryShareText],
  );

  const handleOpenShare = useCallback(() => {
    requestShareTargets();
    setIsShareModalOpen(true);
  }, [requestShareTargets]);

  /** Выделенные стихи текущей главы; без выделения - тот, чьё меню открыто. */
  const selectedShareVerses = useCallback((): number[] => {
    if (!currentBook) return [1];
    const selected = Array.from(highlights)
      .map((key) => {
        const [bookId, chapterValue, verseValue] = key.split("|");
        if (bookId !== currentBook.id || Number(chapterValue) !== currentChapter) return null;
        const parsed = Number(verseValue);
        return Number.isFinite(parsed) ? parsed : null;
      })
      .filter((value): value is number => value !== null)
      .sort((left, right) => left - right);
    if (selected.length > 0) return selected;
    const [, chapterValue, verseValue] = activeActionsVerseKey?.split("|") ?? [];
    const parsed = Number(verseValue);
    return [Number(chapterValue) === currentChapter && Number.isFinite(parsed) ? parsed : 1];
  }, [currentBook, highlights, currentChapter, activeActionsVerseKey]);

  const handleShareToTarget = useCallback(
    (target: ShareTarget): boolean => {
      if (!socket?.connected || !currentBook) {
        return false;
      }

      const lines = getSelectedVersesClipboardText().trim();
      const verses = selectedShareVerses();
      const textToSend = lines || "Стих";
      const content = serializeVerseSharePayload({
        bookName: currentBook.name,
        bookId: currentBook.id,
        chapter: currentChapter,
        verses,
        text: textToSend,
      });

      socket.emit("sendMessage", { roomId: target.roomId, content });
      return true;
    },
    [socket, currentBook, currentChapter, selectedShareVerses],
  );

  const touchStartY = useRef(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isSelectorOpen || isSettingsOpen) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    // Только горизонтальный свайп: вертикальная прокрутка не листает главы.
    if (Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * 0.5) return;
    if (dx > 0) goPrev();
    else goNext();
  };

  const versesQueryKey = bibleChapterTextQueryKey(
    translation,
    currentBook?.id ?? "",
    currentChapter,
  );

  const { data: verses, isLoading: versesIsLoading } = useQuery({
    queryKey: versesQueryKey,
    queryFn: () =>
      fetchBibleChapterTextForQuery(
        translation,
        currentBook!.id,
        currentChapter,
      ),
    enabled: isMounted && Boolean(currentBook),
    placeholderData: () =>
      queryClient.getQueryData<VerseType[]>(versesQueryKey),
    ...bibleStaticQueryOptions,
  });

  // ===== ПОДСВЕТКА И ЗАКЛАДКИ (на сервере, общие для всех устройств) =====
  const { data: highlightRows } = useQuery({
    queryKey: verseHighlightsQueryKey(),
    queryFn: fetchVerseHighlightsForQuery,
    enabled: isMounted && Boolean(user),
    staleTime: 5 * 60 * 1000,
  });
  const { data: savedRows = [] } = useQuery<SavedVerseRow[]>({
    queryKey: savedVersesQueryKey(),
    queryFn: fetchSavedVersesForQuery,
    enabled: isMounted && Boolean(user),
    staleTime: 60 * 1000,
  });

  // Толкование Лопухина: заранее грузим только список стихов с толкованием, текст - по клику.
  const bookNumber = currentBook ? getBookInfo(currentBook.id)?.num : undefined;
  const { data: commentaryIndex } = useQuery({
    ...commentaryChapterQueryOptions(bookNumber ?? 0, currentChapter),
    enabled: isMounted && Boolean(user) && bookNumber !== undefined,
  });
  const commentaryVerses = useMemo(() => {
    const set = new Set<number>();
    for (const [from, to] of commentaryIndex?.ranges ?? []) {
      for (let v = from; v <= to; v++) set.add(v);
    }
    return set;
  }, [commentaryIndex]);
  const [commentaryVerse, setCommentaryVerse] = useState<number | null>(null);
  /** Закрыть панель действий у стиха и снять выделение. */
  const dismissVerseActions = useCallback(() => {
    setHighlights(new Set());
    setActiveActionsVerseKey(null);
    clearVerseSelectionClipboard();
  }, []);
  const openCommentary = useCallback((verseNum: number) => {
    setCommentaryVerse(verseNum);
    setActiveActionsVerseKey(null);
  }, []);

  const verseRefKey = (bookId: string, chapter: number, verse: number) =>
    `${bookId}|${chapter}|${verse}`;

  const highlightMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of highlightRows ?? []) {
      m.set(verseRefKey(r.bookId, r.chapter, r.verse), r.color);
    }
    return m;
  }, [highlightRows]);

  /** Закладки по «книга|глава|стих» (название книги из любой локали приводится к коду). */
  const savedIndex = useMemo(() => {
    const m = new Map<string, SavedVerseRow[]>();
    for (const r of savedRows) {
      const id = resolveBookId(r.book);
      if (!id) continue;
      const k = verseRefKey(id, r.chapter, r.verse);
      const list = m.get(k);
      if (list) list.push(r);
      else m.set(k, [r]);
    }
    return m;
  }, [savedRows]);

  /** Разовый перенос старой подсветки из localStorage на сервер. */
  useEffect(() => {
    if (!user || highlightRows === undefined) return;
    const flagKey = `verse-highlights-migrated-v1:${user.id}`;
    try {
      if (window.localStorage.getItem(flagKey)) return;
      const raw = window.localStorage.getItem(VERSE_HIGHLIGHT_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Record<string, string>) : {};
      const groups = new Map<
        string,
        { bookId: string; chapter: number; color: string; verses: number[] }
      >();
      for (const [key, color] of Object.entries(parsed)) {
        const parts = key.split("|");
        if (parts.length < 4 || !isValidHighlightHex(color)) continue;
        const bookId = resolveBookId(parts[0]);
        const chapter = Number(parts[1]);
        const verse = Number(parts[2]);
        if (!bookId || !Number.isInteger(chapter) || !Number.isInteger(verse)) continue;
        const gk = `${bookId}|${chapter}|${color.toLowerCase()}`;
        const g = groups.get(gk) ?? { bookId, chapter, color, verses: [] };
        g.verses.push(verse);
        groups.set(gk, g);
      }
      const serverKeys = new Set(
        highlightRows.map((r) => verseRefKey(r.bookId, r.chapter, r.verse)),
      );
      const jobs = Array.from(groups.values())
        .map((g) => ({
          ...g,
          verses: g.verses.filter(
            (v) => !serverKeys.has(verseRefKey(g.bookId, g.chapter, v)),
          ),
        }))
        .filter((g) => g.verses.length > 0);
      void Promise.all(
        jobs.map((g) => setVerseHighlights(g.bookId, g.chapter, g.verses, g.color)),
      )
        .then(() => {
          window.localStorage.setItem(flagKey, "1");
          if (jobs.length > 0) {
            void queryClient.invalidateQueries({ queryKey: verseHighlightsQueryKey() });
          }
        })
        .catch(() => undefined);
    } catch {
      // localStorage недоступен - переносить нечего
    }
  }, [user, highlightRows, queryClient]);

  const memomizedVerses = useMemo(() => {
    if (!currentBook || !verses) return [];

    return verses.map((v: any) => {
      const refKey = verseRefKey(currentBook.id, currentChapter, v.verse);
      const saved = savedIndex.get(refKey);
      return {
        ...v,
        selected: highlights.has(
          getHighlightKey(currentBook.id, currentChapter, v.verse),
        ),
        color: highlightMap.get(refKey) ?? null,
        bookmarked: Boolean(saved?.length),
        hasCommentary: commentaryVerses.has(v.verse),
        note: saved?.find((r) => r.note)?.note ?? null,
      };
    });
  }, [verses, highlights, currentBook, currentChapter, highlightMap, savedIndex, commentaryVerses]);

  const applyHighlightColorToSelection = useCallback(
    (color: string | null, options?: { closeToolbar?: boolean }) => {
      if (typeof window === "undefined" || !currentBook) {
        return;
      }

      const closeToolbar = options?.closeToolbar !== false;

      const targetVerseNums = new Set<number>();
      for (const k of highlights) {
        const [bookId, ch, v] = k.split("|");
        if (bookId !== currentBook.id || Number(ch) !== currentChapter) {
          continue;
        }
        const n = Number(v);
        if (Number.isFinite(n)) {
          targetVerseNums.add(n);
        }
      }
      if (targetVerseNums.size === 0 && activeActionsVerseKey) {
        const parts = activeActionsVerseKey.split("|");
        if (parts.length >= 3 && Number(parts[1]) === currentChapter) {
          const n = Number(parts[2]);
          if (Number.isFinite(n)) {
            targetVerseNums.add(n);
          }
        }
      }
      if (targetVerseNums.size === 0) return;

      const value = color && isValidHighlightHex(color) ? color.toLowerCase() : null;
      const nums = Array.from(targetVerseNums);
      const bookId = currentBook.id;
      const chapter = currentChapter;

      // Мгновенно показываем цвет, затем подтверждаем на сервере.
      queryClient.setQueryData<VerseHighlightRow[]>(
        verseHighlightsQueryKey(),
        (prev = []) => {
          const rest = prev.filter(
            (r) =>
              !(r.bookId === bookId && r.chapter === chapter && targetVerseNums.has(r.verse)),
          );
          return value
            ? [...rest, ...nums.map((verse) => ({ bookId, chapter, verse, color: value }))]
            : rest;
        },
      );
      void setVerseHighlights(bookId, chapter, nums, value).catch(() => {
        void queryClient.invalidateQueries({ queryKey: verseHighlightsQueryKey() });
      });

      if (closeToolbar) {
        setHighlights(new Set());
        setActiveActionsVerseKey(null);
        clearVerseSelectionClipboard();
      }
    },
    [activeActionsVerseKey, currentBook, currentChapter, highlights, queryClient],
  );

  // ===== ЗАКЛАДКИ И ЗАМЕТКИ =====
  const [noteTarget, setNoteTarget] = useState<{ verse: number; text: string } | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);

  /** Свежие значения для колбэков Verse (он мемоизирован и не перерисовывается из-за новых функций). */
  const bookmarkCtx = useRef({ currentBook, currentChapter, savedIndex, verses, translation });
  bookmarkCtx.current = { currentBook, currentChapter, savedIndex, verses, translation };

  const removeBookmark = useCallback(
    (verseNum: number) => {
      const { currentBook: book, currentChapter: ch, savedIndex: idx } = bookmarkCtx.current;
      if (!book) return;
      const rows = idx.get(verseRefKey(book.id, ch, verseNum)) ?? [];
      if (!rows.length) return;
      const ids = new Set(rows.map((r) => r.id));
      queryClient.setQueryData<SavedVerseRow[]>(savedVersesQueryKey(), (prev = []) =>
        prev.filter((r) => !ids.has(r.id)),
      );
      void Promise.all(rows.map((r) => deleteSavedVerse(r.id)))
        .catch(() => undefined)
        .finally(() => {
          void queryClient.invalidateQueries({ queryKey: savedVersesQueryKey() });
        });
    },
    [queryClient],
  );

  const openNote = useCallback((verseNum: number) => {
    const { currentBook: book, currentChapter: ch, savedIndex: idx, verses: vs } = bookmarkCtx.current;
    if (!book) return;
    const row = (vs as VerseType[] | undefined)?.find((x) => x.verse === verseNum);
    if (!row) return;
    const existing = idx.get(verseRefKey(book.id, ch, verseNum))?.find((r) => r.note);
    setNoteDraft(existing?.note ?? "");
    setNoteTarget({ verse: verseNum, text: row.text });
    setActiveActionsVerseKey(null);
  }, []);

  // ===== ЗАУЧИВАНИЕ =====
  const tMem = useTranslations("memorize");
  const memorizeOverview = useQuery({
    queryKey: memorizeQueryKey(),
    queryFn: fetchMemorizeOverview,
    enabled: !!user,
    staleTime: 60_000,
  });
  const memorizeDue = memorizeOverview.data?.dueCount ?? 0;
  const [memorizeNotice, setMemorizeNotice] = useState<string | null>(null);
  const memorizeNoticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showMemorizeNotice = useCallback((text: string) => {
    setMemorizeNotice(text);
    if (memorizeNoticeTimer.current) clearTimeout(memorizeNoticeTimer.current);
    memorizeNoticeTimer.current = setTimeout(() => setMemorizeNotice(null), 4000);
  }, []);
  useEffect(() => () => {
    if (memorizeNoticeTimer.current) clearTimeout(memorizeNoticeTimer.current);
  }, []);

  /** Добавляет стих или несколько подряд (до 5) в заучивание. Модуль с запросами грузится только по нажатию. */
  const memorizeVerses = useCallback(
    async (bookId: string, chapter: number, verseNums: number[], tr: string) => {
      const nums = [...new Set(verseNums)].sort((a, b) => a - b);
      if (nums.length === 0) return;
      const max = 5;
      if (nums.length > max) return showMemorizeNotice(tMem("errRange", { max }));
      if (nums[nums.length - 1] - nums[0] + 1 !== nums.length) return showMemorizeNotice(tMem("errNotContiguous"));
      showMemorizeNotice(tMem("adding"));
      try {
        const { addMemorizeVerse } = await import("@/lib/memorize/api");
        await addMemorizeVerse({ translation: tr, bookId, chapter, verseStart: nums[0], verseEnd: nums[nums.length - 1] });
        void queryClient.invalidateQueries({ queryKey: memorizeQueryKey() });
        showMemorizeNotice(tMem("added"));
      } catch (e) {
        const code = (e as { code?: string | null; status?: number }).code;
        const status = (e as { status?: number }).status;
        showMemorizeNotice(
          code === "duplicate"
            ? tMem("errDuplicate")
            : code === "limit_reached"
              ? tMem("errLimit", { max: 50 })
              : code === "range_too_long"
                ? tMem("errRange", { max })
                : status === 429
                  ? tMem("errRate")
                  : status === 401
                    ? tMem("errLogin")
                    : tMem("errGeneric"),
        );
      }
      dismissVerseActions();
    },
    [queryClient, showMemorizeNotice, tMem, dismissVerseActions],
  );

  const memorizeCtx = useRef({ highlights, activeActionsVerseKey });
  memorizeCtx.current = { highlights, activeActionsVerseKey };
  /** Кнопка «Заучивать» в панели стиха: выбранные стихи главы (или тот, на котором открыта панель). */
  const memorizeSelection = useCallback(() => {
    const { currentBook: book, currentChapter: ch, translation: tr } = bookmarkCtx.current;
    if (!book) return;
    const { highlights: hl, activeActionsVerseKey: active } = memorizeCtx.current;
    const nums: number[] = [];
    for (const k of hl) {
      const [b, c, v] = k.split("|");
      if (b === book.id && Number(c) === ch && Number.isFinite(Number(v))) nums.push(Number(v));
    }
    if (nums.length === 0 && active) {
      const parts = active.split("|");
      if (parts.length >= 3 && Number(parts[1]) === ch && Number.isFinite(Number(parts[2]))) nums.push(Number(parts[2]));
    }
    void memorizeVerses(book.id, ch, nums, tr);
  }, [memorizeVerses]);

  const submitNote = useCallback(
    async (note: string) => {
      const { currentBook: book, currentChapter: ch, savedIndex: idx, translation: tr } =
        bookmarkCtx.current;
      if (!book || !noteTarget || noteSaving) return;
      setNoteSaving(true);
      try {
        const rows = idx.get(verseRefKey(book.id, ch, noteTarget.verse)) ?? [];
        const target = rows.find((r) => r.translation === tr) ?? rows[0];
        if (target) {
          await updateSavedVerseNote(target.id, note);
        } else if (note.trim()) {
          // Заметка к ещё не сохранённому стиху - сначала кладём его в закладки.
          const created = (await saveVerse(book.name, ch, noteTarget.verse, noteTarget.text, tr)) as SavedVerseRow;
          await updateSavedVerseNote(created.id, note);
        }
        await queryClient.invalidateQueries({ queryKey: savedVersesQueryKey() });
        setNoteTarget(null);
      } catch {
        // оставляем окно открытым, чтобы текст не потерялся
      } finally {
        setNoteSaving(false);
      }
    },
    [noteTarget, noteSaving, queryClient],
  );

  const hasVersesData = verses !== undefined;

  useEffect(() => {
    if (!currentBook || (versesIsLoading && !hasVersesData)) return;
    const el = versesSectionRef.current;
    if (el) {
      el.scrollTop = 0;
    }
  }, [currentBook?.id, currentChapter, versesIsLoading, hasVersesData]);

  const didScrollToInitialVerseRef = useRef(false);
  useEffect(() => {
    if (!initialVerseId || didScrollToInitialVerseRef.current) return;
    if (!currentBook || versesIsLoading || !hasVersesData) return;
    if (
      currentBook.id !== initialBookId ||
      currentChapter !== (initialChapterId ?? 1)
    )
      return;
    const el = document.getElementById(`verse-${initialVerseId}`);
    if (!el) return;
    didScrollToInitialVerseRef.current = true;
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [
    initialVerseId,
    initialBookId,
    initialChapterId,
    currentBook,
    currentChapter,
    versesIsLoading,
    hasVersesData,
  ]);

  /** Вірш/діапазон, до якого треба прокрутити й який підсвітити після переходу з пошуку. */
  const [pendingVerse, setPendingVerse] = useState<{
    bookId: string;
    chapter: number;
    verse: number;
    verseTo?: number;
  } | null>(null);

  const openFromSearch = useCallback(
    (bookId: string, chapter: number, verse?: number, verseTo?: number) => {
      const target = books.find((b) => b.id === bookId);
      if (!target) return;
      const safeChapter = Math.min(Math.max(1, chapter), target.chapters);
      loadChapter(target, safeChapter);
      setPendingVerse(verse ? { bookId, chapter: safeChapter, verse, verseTo } : null);
      setIsSelectorOpen(false);
      setModalStep("testament");
    },
    [books, loadChapter],
  );

  useEffect(() => {
    if (!pendingVerse || !currentBook || versesIsLoading || !hasVersesData) return;
    if (
      currentBook.id !== pendingVerse.bookId ||
      currentChapter !== pendingVerse.chapter
    )
      return;
    const el = document.getElementById(`verse-${pendingVerse.verse}`);
    if (!el) return;

    const last =
      pendingVerse.verseTo && pendingVerse.verseTo > pendingVerse.verse
        ? pendingVerse.verseTo
        : pendingVerse.verse;
    const flashed: HTMLElement[] = [];
    for (let n = pendingVerse.verse; n <= last; n++) {
      const node = document.getElementById(`verse-${n}`);
      if (node) flashed.push(node);
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      for (const node of flashed) node.setAttribute("data-verse-flash", "1");
    });
    const timer = window.setTimeout(() => {
      for (const node of flashed) node.removeAttribute("data-verse-flash");
      setPendingVerse(null);
    }, 2800);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      for (const node of flashed) node.removeAttribute("data-verse-flash");
    };
  }, [pendingVerse, currentBook, currentChapter, versesIsLoading, hasVersesData]);

  /** Стрілки глав ховаються, поки гортаємо вниз, і повертаються після паузи / скролу вгору / в кінці глави. */
  const floatingNavScrolledAway = useAutoHideOnScroll(
    versesSectionRef,
    [
      currentBook?.id,
      currentChapter,
      versesIsLoading,
      hasVersesData,
      memomizedVerses.length,
    ],
    { idleMs: 1000 },
  );

  /** Скелетон лише без книги або при першому завантаженні тексту глави без кешу (isMounted не потрібен — layout уже підставив книгу). */
  const showReaderSkeleton =
    !currentBook || (versesIsLoading && !hasVersesData);

  /** Глава вважається прочитаною, якщо низ тексту ~2 с у зоні видимості області прокрутки глави. */
  useEffect(() => {
    if (!currentBook || (versesIsLoading && !hasVersesData)) return;

    const root = versesSectionRef.current;
    const sentinel = chapterReadSentinelRef.current;
    if (!root || !sentinel) return;

    const bookId = currentBook.id;
    const chapter = currentChapter;

    let timer: number | undefined;
    const clearTimer = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some(
          (e) => e.isIntersecting && e.intersectionRatio >= 0.12,
        );
        if (visible) {
          if (timer === undefined) {
            timer = window.setTimeout(() => {
              markBibleChapterCompleted(bookId, chapter);
              syncBibleProgressToServer();
              track("bible_chapter_view", {
                testament: isOldTestamentBook(bookId) ? "old" : "new",
              });
              clearTimer();
            }, 2000);
          }
        } else {
          clearTimer();
        }
      },
      { root, threshold: [0, 0.12, 0.25, 0.5, 1] },
    );

    observer.observe(sentinel);
    return () => {
      clearTimer();
      observer.disconnect();
    };
  }, [currentBook, currentChapter, versesIsLoading, hasVersesData]);

  const closePicker = useCallback(() => {
    setIsSelectorOpen(false);
    setBookFilter("");
  }, []);

  /** Открыть окно навигации: сразу на главах текущей книги (одно касание до нужной главы). */
  const openPicker = useCallback(
    (step: ModalStep = "chapters") => {
      if (currentBook) {
        setPickerBook(currentBook);
        setSelectedTestament(isOldTestamentBook(currentBook.id) ? "old" : "new");
      }
      setReadKeys(getReadChapterKeySet());
      setBookFilter("");
      setModalStep(currentBook ? step : "testament");
      setIsSelectorOpen(true);
    },
    [currentBook],
  );

  /** Ссылка /bible?tab=memorize (с главной) или ?tab=study (из профиля) сразу открывает эту вкладку. */
  const memorizeLinkDone = useRef(false);
  useEffect(() => {
    if (memorizeLinkDone.current || !currentBook) return;
    const tab = new URLSearchParams(window.location.search).get("tab");
    // Заучивание доступно только вошедшим: ждём пользователя, остальные вкладки открываем сразу.
    if (tab === "memorize" && !user) return;
    memorizeLinkDone.current = true;
    if (tab !== "memorize" && tab !== "study" && tab !== "random" && tab !== "games") return;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    openPicker(tab);
  }, [user, currentBook, openPicker]);

  /** Открыли отрывок со страницы «Библейской личности» (?from=id): кнопка «назад» ведёт туда, а не в чат. */
  const [fromPerson, setFromPerson] = useState<string | null>(null);
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("from");
    if (from && /^[a-z]+(-[a-z]+)*$/.test(from)) setFromPerson(from);
  }, []);

  /** Клавиатура на ПК: ←/→ главы, / поиск, Esc закрывает окна. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      const typing =
        !!el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable);
      if (e.key === "Escape") {
        if (commentaryVerse !== null) setCommentaryVerse(null);
        else if (isSelectorOpen) closePicker();
        else if (isSettingsOpen) setIsSettingsOpen(false);
        return;
      }
      if (typing || isSelectorOpen || isShareModalOpen || commentaryVerse !== null) return;
      if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "/") {
        e.preventDefault();
        openPicker("search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    closePicker,
    commentaryVerse,
    goNext,
    goPrev,
    isSelectorOpen,
    isSettingsOpen,
    isShareModalOpen,
    openPicker,
  ]);

  /** Тонкая полоса прогресса чтения главы - без перерисовок React. */
  useEffect(() => {
    const root = versesSectionRef.current;
    const bar = progressBarRef.current;
    if (!root || !bar) return;
    const update = () => {
      const max = root.scrollHeight - root.clientHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, root.scrollTop / max)) : 0;
      bar.style.transform = `scaleX(${ratio})`;
    };
    update();
    root.addEventListener("scroll", update, { passive: true });
    return () => root.removeEventListener("scroll", update);
  }, [showReaderSkeleton, currentBook?.id, currentChapter, memomizedVerses.length]);

  const chapterIsRead = currentBook
    ? readKeys.has(chapterProgressKey(currentBook.id, currentChapter))
    : false;
  const nextTarget = adjacent(1);
  const prevTarget = adjacent(-1);

  /** Читалка: сколько глав прочитано в книге / разделе. */
  const readInBook = (b: BookType) => {
    let n = 0;
    for (let c = 1; c <= b.chapters; c++) {
      if (readKeys.has(chapterProgressKey(b.id, c))) n++;
    }
    return n;
  };

  const filterFolded = foldText(bookFilter.trim());
  const pickerBooks = filterFolded
    ? books.filter((b) => foldText(b.name).includes(filterFolded))
    : testamentBooks;

  if (showReaderSkeleton) {
    return (
      <div className={styles.loadingState}>
        <BibleReadingSkeleton variant="embedded" />
      </div>
    );
  }

  const settingsStyle = {
    "--bible-fs": `${settings.fontSize}px`,
    "--bible-lh": String(settings.lineHeight),
    "--bible-ff":
      settings.fontFamily === "serif"
        ? 'var(--reading-font, Georgia, "Iowan Old Style", "Times New Roman", serif)'
        : "var(--ui-font)",
  } as React.CSSProperties;

  const totalChapters = books.reduce((n, b) => n + b.chapters, 0);
  const testamentProgress = (list: BookType[]) => {
    let read = 0;
    let total = 0;
    for (const b of list) {
      total += b.chapters;
      read += readInBook(b);
    }
    return { read, total };
  };
  const oldProgress = testamentProgress(oldTestamentBooks);
  const newProgress = testamentProgress(newTestamentBooks);

  const modalTitle =
    modalStep === "chapters" && pickerBook
      ? pickerBook.name
      : modalStep === "books"
        ? selectedTestament === "old"
          ? tSearch("filterOld")
          : tSearch("filterNew")
        : modalStep === "search"
          ? tSearch("tabSearch")
          : modalStep === "translation"
            ? tSearch("changeTranslation")
            : modalStep === "saved"
              ? tSearch("tabBookmarks")
              : modalStep === "memorize"
                ? tSearch("studyMemorize")
                : modalStep === "games"
                  ? tSearch("studyGames")
                : modalStep === "random"
                  ? tSearch("studyRandom")
                : modalStep === "study"
                  ? tSearch("studyTitle")
                : tSearch("chooseTestament");

  const goBackInPicker = () => {
    if (modalStep === "chapters") setModalStep("books");
    else if (modalStep === "books" || modalStep === "search" || modalStep === "saved" || modalStep === "study")
      setModalStep("testament");
    else if (modalStep === "memorize" || modalStep === "games" || modalStep === "random") setModalStep("study");
    else if (modalStep === "translation") closePicker();
  };

  return (
    <section
      className={styles.bibleReader}
      /* В читалке снег нигде не скапливается (падает как обычно): шапки ложились под плашкой и мешали читать. */
      data-weather-ignore
      style={settingsStyle}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className={styles.scrollProgress} aria-hidden>
        <div ref={progressBarRef} className={styles.scrollProgressBar} />
      </div>

      {/* HEADER */}
      <div
        className={`${styles.headerCollapse} ${floatingNavScrolledAway ? styles.headerCollapseHidden : ""}`}
        inert={floatingNavScrolledAway}
      >
        <div className={styles.headerCollapseInner}>
          <div className={styles.headerBar} data-weather-ignore>
            {/* Лише телефон: навбар прихований, тож виходимо в чат цією кнопкою. */}
            <Link
              href={fromPerson ? `/bible/people/${fromPerson}` : "/chat"}
              className={`${styles.iconButton} ${fromPerson ? "" : styles.backToChat}`}
              aria-label={fromPerson ? tSearch("back") : tSearch("backToChat")}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
                <path
                  d="m15 5-7 7 7 7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>

            <button
              type="button"
              className={styles.titlePill}
              onClick={() => openPicker("chapters")}
              aria-label={tSearch("openPicker")}
              aria-haspopup="dialog"
            >
              <span className={styles.titleText}>
                {currentBook.name} <b>{currentChapter}</b>
              </span>
              {chapterIsRead && (
                <span className={styles.readBadge} title={tSearch("chapterDone")}>
                  ✓
                </span>
              )}
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden className={styles.chevron}>
                <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            <button
              type="button"
              className={styles.translationButton}
              aria-label={tSearch("changeTranslation")}
              aria-haspopup="dialog"
              onClick={() => openPicker("translation")}
            >
              {translation}
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden className={styles.chevron}>
                <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            <button
              type="button"
              className={`${styles.iconButton} ${isSettingsOpen ? styles.iconButtonActive : ""}`}
              aria-label={tSearch("readerSettings")}
              aria-expanded={isSettingsOpen}
              onClick={() => setIsSettingsOpen((v) => !v)}
            >
              <Settings size={20} strokeWidth={2} aria-hidden />
            </button>

            <button
              type="button"
              className={styles.iconButton}
              data-onboard="bible-search"
              aria-label={tSearch("searchLabel")}
              onClick={() => openPicker("search")}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* НАСТРОЙКИ ЧТЕНИЯ */}
      {isSettingsOpen && (
        <>
          <div
            className={styles.popoverBackdrop}
            onClick={() => setIsSettingsOpen(false)}
          />
          <div
            className={styles.settingsPopover}
            data-weather-ignore
            role="dialog"
            aria-label={tSearch("readerSettings")}
          >
            <div className={styles.settingsRow}>
              <span className={styles.settingsLabel}>{tSearch("fontSize")}</span>
              <div className={styles.stepper}>
                <button
                  type="button"
                  aria-label="−"
                  disabled={settings.fontSize <= BIBLE_FONT_MIN}
                  onClick={() => updateSettings({ fontSize: settings.fontSize - 1 })}
                >
                  <span style={{ fontSize: 13 }}>A</span>
                </button>
                <output>{settings.fontSize}</output>
                <button
                  type="button"
                  aria-label="+"
                  disabled={settings.fontSize >= BIBLE_FONT_MAX}
                  onClick={() => updateSettings({ fontSize: settings.fontSize + 1 })}
                >
                  <span style={{ fontSize: 20 }}>A</span>
                </button>
              </div>
            </div>
            <div className={styles.settingsRow}>
              <span className={styles.settingsLabel}>{tSearch("lineHeight")}</span>
              <div className={styles.segmented}>
                {BIBLE_LINE_HEIGHTS.map((lh, i) => (
                  <button
                    key={lh}
                    type="button"
                    aria-pressed={settings.lineHeight === lh}
                    className={settings.lineHeight === lh ? styles.segmentActive : ""}
                    onClick={() => updateSettings({ lineHeight: lh })}
                  >
                    <svg viewBox="0 0 20 16" width="20" height="16" aria-hidden>
                      {[0, 1, 2].map((n) => (
                        <path key={n} d={`M2 ${3 + n * (3 + i * 1.6)}h16`} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      ))}
                    </svg>
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.settingsRow}>
              <span className={styles.settingsLabel}>{tSearch("fontFamily")}</span>
              <div className={styles.segmented}>
                <button
                  type="button"
                  aria-pressed={settings.fontFamily === "serif"}
                  className={`${styles.fontSerif} ${settings.fontFamily === "serif" ? styles.segmentActive : ""}`}
                  onClick={() => updateSettings({ fontFamily: "serif" })}
                >
                  {tSearch("serif")}
                </button>
                <button
                  type="button"
                  aria-pressed={settings.fontFamily === "sans"}
                  className={settings.fontFamily === "sans" ? styles.segmentActive : ""}
                  onClick={() => updateSettings({ fontFamily: "sans" })}
                >
                  {tSearch("sans")}
                </button>
              </div>
            </div>
            <div className={styles.settingsBlock} data-v2-only>
              <div className={styles.settingsRow}>
                <span className={styles.settingsLabel}>{tBg("blur")}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={bgBlur > 0}
                  aria-label={tBg("blur")}
                  className={`${styles.switch} ${bgBlur > 0 ? styles.switchOn : ""}`}
                  onClick={() => changeBgBlur(bgBlur > 0 ? 0 : 12)}
                >
                  <span className={styles.switchKnob} />
                </button>
              </div>
              {bgBlur > 0 ? (
                <input
                  type="range"
                  className={styles.blurSlider}
                  aria-label={tBg("blur")}
                  min={2}
                  max={BG_BLUR_MAX}
                  step={2}
                  value={bgBlur}
                  onChange={(e) => changeBgBlur(Number(e.target.value))}
                />
              ) : null}
              <span className={styles.settingsLabel}>{tSearch("background")}</span>
              <div className={styles.bgStrip} role="radiogroup" aria-label={tSearch("background")}>
                {DESIGN_BACKGROUNDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={bgId === id}
                    aria-label={tBg(`items.${id}`)}
                    title={tBg(`items.${id}`)}
                    className={`${styles.bgThumb} ${bgId === id ? styles.bgThumbActive : ""}`}
                    data-design-thumb={id}
                    onClick={() => chooseBg(id)}
                  />
                ))}
              </div>
            </div>
            <button
              type="button"
              className={styles.resetButton}
              onClick={() => updateSettings(DEFAULT_BIBLE_READER_SETTINGS)}
            >
              {tSearch("reset")}
            </button>
          </div>
        </>
      )}

      {/* MODAL */}
      {isSelectorOpen && (
        <div className={styles.modalBackdrop} onClick={closePicker}>
          <div
            className={styles.modalSheet}
            role="dialog"
            aria-modal="true"
            aria-label={modalTitle}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.sheetGrabber} aria-hidden />
            <div className={styles.modalHeader}>
              <button
                type="button"
                className={styles.backButton}
                onClick={goBackInPicker}
                disabled={modalStep === "testament"}
                aria-label={tSearch("back")}
              >
                ← <span>{tSearch("back")}</span>
              </button>
              <div className={styles.modalTitle}>{modalTitle}</div>
              <button
                type="button"
                className={styles.closeModalButton}
                onClick={closePicker}
                aria-label={tSearch("close")}
              >
                ✕
              </button>
            </div>

            {modalStep !== "translation" && (
              <div className={styles.pickerTabs} role="tablist">
                {(
                  [
                    ["books", tSearch("tabBooks")],
                    ["search", tSearch("tabSearch")],
                    ["saved", tSearch("tabBookmarks")],
                    ["study", tSearch("tabStudy")],
                  ] as const
                ).map(([key, label]) => {
                  const active =
                    key === "books"
                      ? modalStep === "testament" || modalStep === "books" || modalStep === "chapters"
                      : modalStep === key || (key === "study" && (modalStep === "memorize" || modalStep === "games" || modalStep === "random"));
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`${styles.pickerTab} ${active ? styles.pickerTabActive : ""}`}
                      onClick={() => {
                        if (key === "books") {
                          if (!active) setModalStep(pickerBook ? "chapters" : "testament");
                        } else {
                          setModalStep(key);
                        }
                      }}
                    >
                      {label}
                      {key === "study" && memorizeDue > 0 && (
                        <span className={styles.tabCount} aria-label={tMem("due", { count: memorizeDue })}>
                          {memorizeDue}
                        </span>
                      )}
                      {key === "saved" && savedRows.length > 0 && (
                        <span className={styles.tabCount}>{savedRows.length}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {modalStep === "testament" && (
              <div className={styles.modalBody}>
                <div className={styles.testamentGrid}>
                  {(
                    [
                      ["old", tSearch("filterOld"), oldTestamentBooks.length, oldProgress],
                      ["new", tSearch("filterNew"), newTestamentBooks.length, newProgress],
                    ] as const
                  ).map(([key, label, count, prog]) => (
                    <button
                      type="button"
                      key={key}
                      className={`${styles.testamentCard} ${selectedTestament === key ? styles.active : ""}`}
                      onClick={() => {
                        setSelectedTestament(key);
                        setModalStep("books");
                      }}
                    >
                      <span className={styles.testamentName}>{label}</span>
                      <span className={styles.testamentMeta}>
                        {count} · {prog.read}/{prog.total}
                      </span>
                      <span className={styles.miniBar} aria-hidden>
                        <span style={{ width: `${prog.total ? (prog.read / prog.total) * 100 : 0}%` }} />
                      </span>
                    </button>
                  ))}
                </div>
                <p className={styles.progressNote}>
                  {tSearch("chaptersRead", { read: readKeys.size, total: totalChapters })}
                </p>
              </div>
            )}

            {modalStep === "translation" && (
              <div className={styles.modalBody}>
                <div className={styles.translationList}>
                  {filterAllowedTranslations(translations).map((t) => (
                    <button
                      type="button"
                      key={t.short_name}
                      className={`${styles.translationCard} ${translation === t.short_name ? styles.active : ""}`}
                      onClick={() => {
                        linkedTranslation.current = undefined;
                        setTranslation(t.short_name);
                        saveTranslation(lang, t.short_name);
                        track("bible_translation_change", { translation: t.short_name });
                        closePicker();
                      }}
                    >
                      <span className={styles.translationCode}>{t.short_name}</span>
                      <span className={styles.translationInfo}>
                        <span className={styles.translationFull}>{t.full_name}</span>
                        <span className={styles.bookMeta}>{t.language}</span>
                      </span>
                      {translation === t.short_name && (
                        <span className={styles.translationCheck} aria-hidden>✓</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {modalStep === "saved" && (
              <div className={styles.modalBody}>
                {savedRows.length === 0 ? (
                  <p className={styles.emptyNote}>{tSearch("bookmarksEmpty")}</p>
                ) : (
                  <ul className={styles.savedList}>
                    {savedRows.map((r) => {
                      const bookId = resolveBookId(r.book);
                      return (
                        <li key={r.id} className={styles.savedItem}>
                          <button
                            type="button"
                            className={styles.savedOpen}
                            disabled={!bookId}
                            aria-label={`${tSearch("openBookmark")}: ${r.book} ${r.chapter}:${r.verse}`}
                            onClick={() => {
                              if (bookId) openFromSearch(bookId, r.chapter, r.verse);
                            }}
                          >
                            <span className={styles.savedRef}>
                              {r.book} {r.chapter}:{r.verse}
                              <span className={styles.savedTranslation}>{r.translation}</span>
                            </span>
                            <span className={styles.savedText}>{scripturePlainText(r.text)}</span>
                            {r.note && <span className={styles.savedNote}>{r.note}</span>}
                          </button>
                          {bookId && user ? (
                            <button
                              type="button"
                              className={styles.savedMemorize}
                              onClick={() => void memorizeVerses(bookId, r.chapter, [r.verse], r.translation)}
                            >
                              {tSearch("actionMemorize")}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className={styles.savedRemove}
                            aria-label={tSearch("removeBookmark")}
                            title={tSearch("removeBookmark")}
                            onClick={() => {
                              queryClient.setQueryData<SavedVerseRow[]>(
                                savedVersesQueryKey(),
                                (prev = []) => prev.filter((x) => x.id !== r.id),
                              );
                              void deleteSavedVerse(r.id)
                                .catch(() => undefined)
                                .finally(() => {
                                  void queryClient.invalidateQueries({ queryKey: savedVersesQueryKey() });
                                });
                            }}
                          >
                            ✕
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {modalStep === "games" && (
              <div className={styles.modalBody}>
                <BibleGames user={user} />
              </div>
            )}

            {modalStep === "study" && (
              <div className={styles.modalBody}>
                <ul className={styles.studyList}>
                  {user ? (
                    <li>
                      <button type="button" className={styles.studyItem} onClick={() => setModalStep("memorize")}>
                        <span className={styles.studyIcon} aria-hidden><Brain size={22} /></span>
                        <span className={styles.studyText}>
                          <b>{tSearch("studyMemorize")}</b>
                          <small>{tSearch("studyMemorizeText")}</small>
                        </span>
                        <ChevronRight size={18} aria-hidden />
                      </button>
                    </li>
                  ) : null}
                  <li>
                    <button type="button" className={styles.studyItem} onClick={() => setQuizOpen(true)}>
                      <span className={styles.studyIcon} aria-hidden><ListChecks size={22} /></span>
                      <span className={styles.studyText}>
                        <b>{tSearch("studyQuiz")}</b>
                        <small>{tSearch("studyQuizText")}</small>
                      </span>
                      <ChevronRight size={18} aria-hidden />
                    </button>
                  </li>
                  <li>
                    <button type="button" className={styles.studyItem} onClick={() => setModalStep("random")}>
                      <span className={styles.studyIcon} aria-hidden><Dices size={22} /></span>
                      <span className={styles.studyText}>
                        <b>{tSearch("studyRandom")}</b>
                        <small>{tSearch("studyRandomText")}</small>
                      </span>
                      <ChevronRight size={18} aria-hidden />
                    </button>
                  </li>
                  <li>
                    <Link href="/bible/people" className={styles.studyItem}>
                      <span className={styles.studyIcon} aria-hidden><Users size={22} /></span>
                      <span className={styles.studyText}>
                        <b>{tSearch("studyPeople")}</b>
                        <small>{tSearch("studyPeopleText")}</small>
                      </span>
                      <ChevronRight size={18} aria-hidden />
                    </Link>
                  </li>
                  <li>
                    <button type="button" className={styles.studyItem} onClick={() => setModalStep("games")}>
                      <span className={styles.studyIcon} aria-hidden><Gamepad2 size={22} /></span>
                      <span className={styles.studyText}>
                        <b>{tSearch("studyGames")}</b>
                        <small>{tSearch("studyGamesText")}</small>
                      </span>
                      <ChevronRight size={18} aria-hidden />
                    </button>
                  </li>
                </ul>
                {quizOpen ? createPortal(<BibleQuiz open onClose={() => setQuizOpen(false)} />, document.body) : null}
              </div>
            )}

            {modalStep === "random" && (
              <div className={styles.modalBody}>
                <BibleRandomizer
                  books={books}
                  onOpen={(...args) => {
                    setRandomPick(`${args[0]}-${args[1]}`);
                    openFromSearch(...args);
                  }}
                />
              </div>
            )}

            {modalStep === "memorize" && user && (
              <div className={styles.modalBody}>
                <MemorizeSection />
              </div>
            )}

            {modalStep === "search" && (
              <div className={styles.modalBody}>
                <BibleSearchTab
                  translation={translation}
                  ready={translations.length > 0}
                  lang={lang}
                  books={books}
                  onOpen={(...args) => {
                    openFromSearch(...args);
                    setBookFilter("");
                  }}
                />
              </div>
            )}

            {modalStep === "books" && (
              <div className={styles.modalBody}>
                <input
                  type="search"
                  className={styles.bookFilter}
                  placeholder={tSearch("bookFilterPlaceholder")}
                  value={bookFilter}
                  onChange={(e) => setBookFilter(e.target.value)}
                  autoComplete="off"
                />
                {pickerBooks.length === 0 ? (
                  <p className={styles.emptyNote}>{tSearch("noBooks")}</p>
                ) : (
                  <div className={styles.booksList}>
                    {pickerBooks.map((b) => {
                      const read = readInBook(b);
                      return (
                        <button
                          type="button"
                          className={`${styles.bookButton} ${currentBook.id === b.id ? styles.active : ""}`}
                          key={b.id}
                          onClick={() => {
                            setPickerBook(b);
                            setBookFilter("");
                            setModalStep("chapters");
                          }}
                        >
                          <span className={styles.bookName}>{b.name}</span>
                          <span className={styles.bookMeta}>
                            {read > 0 ? `${read}/${b.chapters}` : b.chapters}
                          </span>
                          <span className={styles.miniBar} aria-hidden>
                            <span style={{ width: `${(read / b.chapters) * 100}%` }} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {modalStep === "chapters" && pickerBook && (
              <div className={styles.modalBody}>
                <p className={styles.progressNote}>
                  {tSearch("chooseChapter")} · {readInBook(pickerBook)}/{pickerBook.chapters}
                </p>
                <div className={styles.chaptersList}>
                  {Array.from({ length: pickerBook.chapters }, (_, i) => i + 1).map((c) => {
                    const isCurrent =
                      currentBook.id === pickerBook.id && currentChapter === c;
                    const isRead = readKeys.has(chapterProgressKey(pickerBook.id, c));
                    return (
                      <button
                        type="button"
                        className={`${styles.chapterButton} ${isCurrent ? styles.active : ""} ${isRead ? styles.read : ""}`}
                        key={c}
                        onClick={() => {
                          loadChapter(pickerBook, c);
                          closePicker();
                        }}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FLOATING NAV: нижче 900px — fixed внизу; під час прокрутки глави з'їжджають вниз */}
      <div
        className={`${styles.floatingNavRow} ${floatingNavScrolledAway ? styles.floatingNavRowHidden : ""}`}
        inert={floatingNavScrolledAway}
      >
        <div className={styles.floatingNavLeft}>
          <button
            aria-label={tSearch("prevChapter")}
            title={tSearch("prevChapter")}
            onClick={goPrev}
            className={styles.navButton}
            disabled={isFirstChapter}
          >
            <Image src="/icon-arrow-left.svg" alt="" width={24} height={24} />
          </button>
        </div>
        <div className={styles.floatingNavRight}>
          <button
            aria-label={tSearch("nextChapter")}
            title={tSearch("nextChapter")}
            onClick={goNext}
            className={styles.navButton}
            disabled={isLastBook && isLastChapter}
          >
            <Image src="/icon-arrow-right.svg" alt="" width={24} height={24} />
          </button>
        </div>
      </div>

      {/* VERSES */}
      <section ref={versesSectionRef} className={styles.versesSection}>
        <h3 className={styles.chapterHeading}>
          <span className={styles.chapterHeadingBook}>{currentBook!.name}</span>
          <span className={styles.chapterHeadingChapter}>{currentChapter}</span>
          <ShareButton
            path={
              randomPick === `${currentBook!.id}-${currentChapter}`
                ? sharePaths.randomChapter(currentBook!.id, currentChapter, translation)
                : sharePaths.chapter(currentBook!.id, currentChapter, translation)
            }
            title={`${currentBook!.name} ${currentChapter}`}
          />
        </h3>
        {memomizedVerses.map((v: any) => (
          <Verse
            key={v.pk}
            verse={v.verse}
            text={v.text}
            selected={v.selected}
            onVerseClick={handleVerseClick}
            bookName={currentBook!.name}
            chapter={currentChapter}
            translation={translation}
            id={`verse-${v.verse}`}
            showInlineActions={SHOW_VERSE_ACTIONS}
            activeActionsVerseKey={activeActionsVerseKey}
            onOpenActions={setActiveActionsVerseKey}
            onShareClick={handleOpenShare}
            highlightStorageEpoch={highlightStorageEpoch}
            onApplyHighlightColorToSelection={applyHighlightColorToSelection}
            highlightColor={user ? v.color : undefined}
            bookmarked={v.bookmarked}
            note={v.note}
            onRemoveBookmark={() => removeBookmark(v.verse)}
            onNoteClick={user ? () => openNote(v.verse) : undefined}
            onMemorizeClick={user ? memorizeSelection : undefined}
            hasCommentary={v.hasCommentary}
            onCommentaryClick={() => openCommentary(v.verse)}
            onDismissActions={dismissVerseActions}
          />
        ))}

        <nav className={styles.chapterFooter}>
          {prevTarget && (
            <button
              type="button"
              className={styles.footerPrev}
              onClick={goPrev}
            >
              <span className={styles.footerLabel}>← {tSearch("prevChapter")}</span>
              <span className={styles.footerTarget}>
                {prevTarget.book.name} {prevTarget.chapter}
              </span>
            </button>
          )}
          {nextTarget ? (
            <button
              type="button"
              className={styles.footerNext}
              onClick={goNext}
            >
              <span className={styles.footerLabel}>{tSearch("nextUp")} →</span>
              <span className={styles.footerTarget}>
                {nextTarget.book.name} {nextTarget.chapter}
              </span>
            </button>
          ) : (
            <p className={styles.endNote}>{tSearch("endOfBible")}</p>
          )}
        </nav>
        <div
          ref={chapterReadSentinelRef}
          className={styles.chapterReadSentinel}
          aria-hidden
        />
      </section>
      {commentaryVerse !== null && bookNumber !== undefined && (
        <VerseCommentarySheet
          bookNumber={bookNumber}
          bookName={currentBook.name}
          chapter={currentChapter}
          verse={commentaryVerse}
          hasIntro={Boolean(commentaryIndex?.hasIntro)}
          onClose={() => setCommentaryVerse(null)}
          onShareToChat={(text) => {
            requestShareTargets();
            setCommentaryShareText(text);
            setIsShareModalOpen(true);
          }}
        />
      )}
      {noteTarget && (
        <div className={styles.modalBackdrop} onClick={() => setNoteTarget(null)}>
          <div
            className={styles.noteSheet}
            role="dialog"
            aria-modal="true"
            aria-label={tSearch("noteTitle")}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.noteHeader}>
              <div className={styles.noteRef}>
                {currentBook.name} {currentChapter}:{noteTarget.verse}
              </div>
              <button
                type="button"
                className={styles.closeModalButton}
                onClick={() => setNoteTarget(null)}
                aria-label={tSearch("close")}
              >
                ✕
              </button>
            </div>
            <p className={styles.noteQuote}>{scripturePlainText(noteTarget.text)}</p>
            <textarea
              className={styles.noteInput}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder={tSearch("notePlaceholder")}
              maxLength={2000}
              rows={5}
              autoFocus
            />
            <div className={styles.noteActions}>
              {(savedIndex.get(verseRefKey(currentBook.id, currentChapter, noteTarget.verse)) ?? []).some(
                  (r) => r.note,
                ) && (
                  <button
                    type="button"
                    className={styles.noteDelete}
                    disabled={noteSaving}
                    onClick={() => void submitNote("")}
                  >
                    {tSearch("noteDelete")}
                  </button>
                )}
              <button
                type="button"
                className={styles.noteSave}
                disabled={noteSaving}
                onClick={() => void submitNote(noteDraft)}
              >
                {tSearch("noteSave")}
              </button>
            </div>
          </div>
        </div>
      )}
      {memorizeNotice ? (
        <div className={styles.memorizeNotice} role="status" aria-live="polite" data-weather-ignore>
          {memorizeNotice}
        </div>
      ) : null}
      {isShareModalOpen ? <ShareToChatModal
        open
        targets={shareTargets}
        onClose={() => {
          setIsShareModalOpen(false);
          setCommentaryShareText(null);
        }}
        onSelectTarget={
          commentaryShareText ? handleShareCommentary : handleShareToTarget
        }
        linkAction={
          commentaryShareText || !currentBook ? null : (
            <ShareButton
              path={(() => {
                const verses = selectedShareVerses();
                return sharePaths.verse(currentBook.id, currentChapter, verses[0], verses[verses.length - 1], translation);
              })()}
              title={`${currentBook.name} ${currentChapter}`}
              label={tShare("link")}
            />
          )
        }
      /> : null}
    </section>
  );
}
