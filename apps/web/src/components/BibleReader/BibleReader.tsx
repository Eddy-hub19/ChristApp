"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import Verse from "@/components/Verse/Verse";
import ShareToChatModal from "@/components/Verse/ShareToChatModal";
import styles from "./BibleReader.module.scss";
import Image from "next/image";
import { useAutoHideOnScroll } from "@/hooks/useAutoHideOnScroll";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { foldText, isOldTestamentBook } from "@/lib/bibleBooks";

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

type ModalStep = "testament" | "books" | "chapters" | "search" | "translation";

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
};

export default function BibleReader({
  initialBookId,
  initialChapterId,
  initialVerseId,
}: BibleReaderProps = {}) {
  const tChat = useTranslations("chat");
  const tSearch = useTranslations("bibleSection");
  const lang = useLocale();
  const { user, users } = useAuth();
  const { socket } = usePresenceSocket();
  const queryClient = useQueryClient();
  /** Після layout: вмикаємо запити на клієнті без зайвого кадру зі скелетом за наявності кешу. */
  const [isMounted, setIsMounted] = useState(false);

  const [translation, setTranslation] = useState(() =>
    defaultTranslationForLang(lang),
  );

  const [currentBook, setCurrentBook] = useState<BookType | null>(null);
  const [currentChapter, setCurrentChapter] = useState(1);

  const [highlights, setHighlights] = useState<Set<string>>(new Set());
  const [isHighlightsHydrated, setIsHighlightsHydrated] = useState(false);

  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [activeActionsVerseKey, setActiveActionsVerseKey] = useState<
    string | null
  >(null);
  const [shareTargets, setShareTargets] = useState<ShareTarget[]>([]);
  const [highlightStorageEpoch, setHighlightStorageEpoch] = useState(0);
  const [modalStep, setModalStep] = useState<ModalStep>("testament");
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
    const candidate = resolveTranslationForLang(readSavedTranslation(lang), lang);
    const next = list.some((t) => t.short_name === candidate)
      ? candidate
      : pickTranslationShortName(list, lang);
    setTranslation(next);
    saveTranslation(lang, next);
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
  }, [socket, tChat, user?.id, users]);

  const handleOpenShare = useCallback(() => {
    requestShareTargets();
    setIsShareModalOpen(true);
  }, [requestShareTargets]);

  const handleShareToTarget = useCallback(
    (target: ShareTarget): boolean => {
      if (!socket?.connected || !currentBook) {
        return false;
      }

      const lines = getSelectedVersesClipboardText().trim();
      const selectedVerseNumbers = Array.from(highlights)
        .map((key) => {
          const [bookId, chapterValue, verseValue] = key.split("|");
          if (
            bookId !== currentBook.id ||
            Number(chapterValue) !== currentChapter
          ) {
            return null;
          }
          const parsed = Number(verseValue);
          return Number.isFinite(parsed) ? parsed : null;
        })
        .filter((value): value is number => value !== null)
        .sort((left, right) => left - right);

      const fallbackVerse = (() => {
        if (!activeActionsVerseKey) return 1;
        const [, chapterValue, verseValue] = activeActionsVerseKey.split("|");
        if (Number(chapterValue) !== currentChapter) return 1;
        const parsed = Number(verseValue);
        return Number.isFinite(parsed) ? parsed : 1;
      })();

      const verses =
        selectedVerseNumbers.length > 0
          ? selectedVerseNumbers
          : [fallbackVerse];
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
    [socket, currentBook, highlights, currentChapter, activeActionsVerseKey],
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

  const memomizedVerses = useMemo(() => {
    if (!currentBook || !verses) return [];

    return verses.map((v: any) => ({
      ...v,
      selected: highlights.has(
        getHighlightKey(currentBook.id, currentChapter, v.verse),
      ),
    }));
  }, [verses, highlights, currentBook, currentChapter]);

  const applyHighlightColorToSelection = useCallback(
    (color: string | null, options?: { closeToolbar?: boolean }) => {
      if (typeof window === "undefined" || !currentBook) {
        return;
      }

      const closeToolbar = options?.closeToolbar !== false;

      const rows = verses ?? [];
      if (!rows.length) {
        return;
      }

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

      try {
        const rawValue = window.localStorage.getItem(
          VERSE_HIGHLIGHT_STORAGE_KEY,
        );
        const parsed = rawValue
          ? (JSON.parse(rawValue) as Record<string, string>)
          : {};

        for (const row of rows as VerseType[]) {
          if (!targetVerseNums.has(row.verse)) {
            continue;
          }
          const storageKey = `${currentBook.name}|${currentChapter}|${row.verse}|${row.text}`;
          if (color && isValidHighlightHex(color)) {
            parsed[storageKey] = color;
          } else {
            delete parsed[storageKey];
          }
        }

        window.localStorage.setItem(
          VERSE_HIGHLIGHT_STORAGE_KEY,
          JSON.stringify(parsed),
        );
        setHighlightStorageEpoch((e) => e + 1);
        if (closeToolbar) {
          setHighlights(new Set());
          setActiveActionsVerseKey(null);
          clearVerseSelectionClipboard();
        }
      } catch {
        // ігноруємо помилки localStorage
      }
    },
    [activeActionsVerseKey, currentBook, currentChapter, verses, highlights],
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
        if (isSelectorOpen) closePicker();
        else if (isSettingsOpen) setIsSettingsOpen(false);
        return;
      }
      if (typing || isSelectorOpen || isShareModalOpen) return;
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
            : tSearch("chooseTestament");

  const goBackInPicker = () => {
    if (modalStep === "chapters") setModalStep("books");
    else if (modalStep === "books" || modalStep === "search")
      setModalStep("testament");
    else if (modalStep === "translation") closePicker();
  };

  return (
    <section
      className={styles.bibleReader}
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
          <div className={styles.headerBar}>
            {/* Лише телефон: навбар прихований, тож виходимо в чат цією кнопкою. */}
            <Link
              href="/chat"
              className={`${styles.iconButton} ${styles.backToChat}`}
              aria-label={tSearch("backToChat")}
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
              <span className={styles.aaIcon} aria-hidden>
                A<small>a</small>
              </span>
            </button>

            <button
              type="button"
              className={styles.iconButton}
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
                <button
                  type="button"
                  className={styles.searchCard}
                  onClick={() => setModalStep("search")}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
                    <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  {tSearch("tabSearch")}
                </button>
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
      <ShareToChatModal
        open={isShareModalOpen}
        targets={shareTargets}
        onClose={() => setIsShareModalOpen(false)}
        onSelectTarget={handleShareToTarget}
      />
    </section>
  );
}
